// Prueba gratis de 7 dias sin tarjeta (campana de anuncios: /prueba o ?trial=7).

export const DIAS_PRUEBA = 7

/** Dias que quedan contando hoy (1 = hoy es el ultimo). pruebaHasta es el fin del dia 7. */
export function diasRestantes(pruebaHasta: string, ahora = Date.now()) {
  return Math.max(0, Math.ceil((new Date(pruebaHasta).getTime() - ahora) / 864e5))
}

/**
 * "Dra. Martinez" si el nombre ya trae el titulo; si no, el nombre tal cual.
 * No se adivina Dr. o Dra. a partir del nombre.
 */
export function saludoMedico(nombre: string | null | undefined) {
  const limpio = (nombre ?? '').trim().split(/\s+/).join(' ')
  const m = limpio.match(/^(dra?)\.?\s+(.+)$/i)
  if (!m) return limpio
  const titulo = m[1].toLowerCase() === 'dra' ? 'Dra.' : 'Dr.'
  const partes = m[2].split(' ')
  return `${titulo} ${partes[partes.length - 1]}`
}
