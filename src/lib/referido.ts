// Programa de referidos: quien llega con ?ref=CODIGO (a la landing o directo
// al registro) queda marcado por 30 dias, aunque se registre otro dia.

const CLAVE = 'goram_invitacion'
const DIAS = 30

export function guardarInvitacionDeUrl() {
  try {
    const codigo = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase()
    if (codigo && /^[A-Z0-9]{4,12}$/.test(codigo)) {
      localStorage.setItem(CLAVE, JSON.stringify({ codigo, vence: Date.now() + DIAS * 864e5 }))
    }
  } catch {
    // sin almacenamiento: el codigo igual viaja en la URL del registro
  }
}

export function invitacionGuardada(): string | null {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as { codigo: string; vence: number } | null
    if (!dato || dato.vence < Date.now()) return null
    return dato.codigo
  } catch {
    return null
  }
}

export function olvidarInvitacion() {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    // nada que borrar
  }
}

export const enlaceDeInvitacion = (codigo: string) => `${window.location.origin}/registro?ref=${codigo}`
