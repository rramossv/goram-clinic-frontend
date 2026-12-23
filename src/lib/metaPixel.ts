// Meta Pixel (anuncios). Solo mide las paginas publicas: portada, /prueba,
// registro e ingreso. Dentro del sistema hay datos de salud (nombres y
// expedientes de pacientes en las direcciones y botones), asi que:
//  - no hay PageView automatico al cambiar de ruta (disablePushState)
//  - no hay rastreo automatico de clics ni de la pagina (autoConfig false)
//  - useMetaPageView solo dispara en RUTAS_PUBLICAS
// La prueba iniciada y el primer pago tambien los manda el servidor
// (Conversions API) con el mismo event_id, para que Meta no los cuente doble.

const PIXEL_ID = (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim()

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue: unknown[][]
  push: Fbq
  loaded: boolean
  version: string
  disablePushState?: boolean
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

export const RUTAS_PUBLICAS = ['/', '/prueba', '/registro', '/login', '/terminos', '/privacidad']

/** Carga fbevents.js una sola vez e inicia el Pixel. Se llama en main.tsx antes del render. */
export function iniciarMetaPixel() {
  if (!PIXEL_ID || typeof window === 'undefined' || window.fbq) return
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  } as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  fbq.disablePushState = true
  window.fbq = fbq
  window._fbq = fbq

  const script = document.createElement('script')
  script.async = true
  script.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(script)

  fbq('set', 'autoConfig', false, PIXEL_ID)
  fbq('init', PIXEL_ID)
}

/** Evento estandar de Meta; eventId une este evento con el mismo enviado por el servidor. */
export function rastrear(evento: string, datos: Record<string, unknown> = {}, eventId?: string) {
  if (!window.fbq) return
  if (eventId) window.fbq('track', evento, datos, { eventID: eventId })
  else window.fbq('track', evento, datos)
}

/** Evento propio (no estandar): pasos del registro que Meta no tiene con nombre. */
export function rastrearPropio(evento: string, datos: Record<string, unknown> = {}) {
  if (!window.fbq) return
  window.fbq('trackCustom', evento, datos)
}

/** Id unico de evento (deduplicacion navegador/servidor). */
export function idEvento() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function cookie(nombre: string) {
  const fila = document.cookie.split('; ').find((c) => c.startsWith(`${nombre}=`))
  return fila ? decodeURIComponent(fila.slice(nombre.length + 1)) : null
}

/** Cookies _fbp y _fbc para que el servidor las mande a Meta. _fbc se arma con el fbclid si falta la cookie. */
export function cookiesMeta(fbclid?: string | null, fbclidEn?: number | null) {
  const fbc = cookie('_fbc') ?? (fbclid ? `fb.1.${fbclidEn ?? Date.now()}.${fbclid}` : null)
  return { fbp: cookie('_fbp'), fbc }
}
