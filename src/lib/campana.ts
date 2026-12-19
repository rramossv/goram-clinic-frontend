// UTM de los anuncios: quien llega con ?utm_source=...&utm_campaign=... (y el
// fbclid de Facebook) queda marcado 30 dias, aunque se registre otro dia o
// navegue entre paginas. El registro los guarda en la clinica.

const CLAVE = 'goram_campana'
const DIAS = 30
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const

interface Campana {
  utm: Record<string, string>
  fbclid: string | null
  /** cuando llego el clic (para armar la cookie _fbc si falta) */
  en: number
  vence: number
}

export function guardarCampanaDeUrl() {
  try {
    const q = new URLSearchParams(window.location.search)
    const utm: Record<string, string> = {}
    for (const k of UTM) {
      const v = q.get(k)?.trim()
      if (v) utm[k] = v.slice(0, 100)
    }
    const fbclid = q.get('fbclid')?.trim() || null
    if (Object.keys(utm).length === 0 && !fbclid) return
    const ahora = Date.now()
    const dato: Campana = { utm, fbclid, en: ahora, vence: ahora + DIAS * 864e5 }
    localStorage.setItem(CLAVE, JSON.stringify(dato))
  } catch {
    // sin almacenamiento: los UTM igual viajan en la URL del registro
  }
}

export function campanaGuardada(): Campana | null {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Campana | null
    return dato && dato.vence > Date.now() ? dato : null
  } catch {
    return null
  }
}

/** "utm_source=facebook&utm_campaign=..." para guardar con la clinica; null si llego sin anuncio. */
export function origenCampana(): string | null {
  return new URLSearchParams(campanaGuardada()?.utm ?? {}).toString() || null
}

/** La ruta con los UTM de la visita, para no perderlos al pasar al registro. */
export function conCampana(ruta: string) {
  const utm = campanaGuardada()?.utm
  if (!utm || Object.keys(utm).length === 0) return ruta
  const [camino, consulta = ''] = ruta.split('?')
  const q = new URLSearchParams(consulta)
  for (const [k, v] of Object.entries(utm)) if (!q.has(k)) q.set(k, v)
  return `${camino}?${q.toString()}`
}
