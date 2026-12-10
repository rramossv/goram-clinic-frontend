// Las fotos se optimizan en el telefono antes de subir: una foto de 3-5 MB
// queda en ~100-250 KB (WebP, lado mayor 1600 px), suficiente para leer un
// resultado de laboratorio y ahorrar espacio y datos moviles.

const LADO_MAX = 1600
const LADO_MIN = 1200
const OBJETIVO = 250 * 1024
const CALIDADES = [0.72, 0.62, 0.52, 0.42]

function cargar(archivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    // el navegador aplica la rotacion de la camara (EXIF) al dibujar
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la foto'))
    }
    img.src = url
  })
}

function aBlob(canvas: HTMLCanvasElement, tipo: string, calidad: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, tipo, calidad))
}

async function codificar(img: HTMLImageElement, lado: number): Promise<Blob> {
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * escala))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * escala))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la foto')
  ctx.fillStyle = '#fff' // fondo blanco para PNG con transparencia
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  let mejor: Blob | null = null
  for (const q of CALIDADES) {
    // Safari antiguo no codifica WebP y devuelve PNG: ahi se usa JPEG
    let b = await aBlob(canvas, 'image/webp', q)
    if (!b || b.type !== 'image/webp') b = await aBlob(canvas, 'image/jpeg', q)
    if (!b) continue
    mejor = b
    if (b.size <= OBJETIVO) break
  }
  if (!mejor) throw new Error('No se pudo procesar la foto')
  return mejor
}

export function esFoto(archivo: File) {
  return archivo.type.startsWith('image/')
}

/** Devuelve la foto optimizada (WebP, o JPEG si el navegador no tiene WebP). */
export async function comprimirFoto(archivo: File): Promise<File> {
  const img = await cargar(archivo)
  let blob = await codificar(img, LADO_MAX)
  if (blob.size > OBJETIVO) blob = await codificar(img, LADO_MIN)
  // si la original ya era mas liviana (foto pequena), se queda la original
  const final = archivo.size <= blob.size && /^image\/(jpeg|png|webp)$/.test(archivo.type) ? archivo : blob
  const ext = final.type === 'image/webp' ? 'webp' : final.type === 'image/png' ? 'png' : 'jpg'
  const base = archivo.name.replace(/\.[^.]+$/, '') || 'foto'
  return new File([final], `${base}.${ext}`, { type: final.type })
}

export function pesoLegible(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
