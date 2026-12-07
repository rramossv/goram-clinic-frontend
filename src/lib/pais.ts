// Pais de la clinica: solo cambia etiquetas y formatos. Los textos de
// El Salvador son exactamente los de siempre; una sesion o respuesta sin
// pais (anteriores a la expansion) se trata como El Salvador.
import { useAuth } from '@/lib/auth-context'

export type CodigoPais = 'SV' | 'GT' | 'HN'

export interface Pais {
  codigo: CodigoPais
  nombre: string
  bandera: string
  /** codigo telefonico internacional, sin "+" */
  prefijo: string
  /** documento del paciente: "DUI", "DPI", "DNI" */
  documento: string
  /** etiqueta del campo en la ficha completa del paciente */
  documentoFicha: string
  /** registro tributario de la clinica: "NIT", "RTN" */
  nit: string
  /** abreviatura del registro del medico en la receta: "J.V.P.M." / "Colegiado" */
  registro: string
  /** etiqueta del campo en el perfil del medico */
  registroCampo: string
  telefonoEjemplo: string
}

export const PAISES: Record<CodigoPais, Pais> = {
  SV: {
    codigo: 'SV',
    nombre: 'El Salvador',
    bandera: '🇸🇻',
    prefijo: '503',
    documento: 'DUI',
    documentoFicha: 'Documento (DUI/NIT)',
    nit: 'NIT',
    registro: 'J.V.P.M.',
    registroCampo: 'N.º de J.V.P.M.',
    telefonoEjemplo: '7123-4567',
  },
  GT: {
    codigo: 'GT',
    nombre: 'Guatemala',
    bandera: '🇬🇹',
    prefijo: '502',
    documento: 'DPI',
    documentoFicha: 'Documento (DPI/NIT)',
    nit: 'NIT',
    registro: 'Colegiado',
    registroCampo: 'N.º de colegiado',
    telefonoEjemplo: '5123-4567',
  },
  HN: {
    codigo: 'HN',
    nombre: 'Honduras',
    bandera: '🇭🇳',
    prefijo: '504',
    documento: 'DNI',
    documentoFicha: 'Documento (DNI/RTN)',
    nit: 'RTN',
    registro: 'Colegiado',
    registroCampo: 'N.º de colegiado',
    telefonoEjemplo: '9123-4567',
  },
}

export const LISTA_PAISES = Object.values(PAISES)

export function paisDe(codigo: string | null | undefined): Pais {
  return PAISES[(codigo ?? 'SV') as CodigoPais] ?? PAISES.SV
}

/** "J.V.P.M. n.º 1234" / "Colegiado n.º 1234" */
export function registroMedico(pais: Pais, numero: string) {
  return `${pais.registro} n.º ${numero}`
}

/** Pais de la clinica de la sesion actual (El Salvador si no hay). */
export function usePais(): Pais {
  const { sesion } = useAuth()
  return paisDe(sesion?.pais)
}
