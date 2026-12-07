// Pais de la clinica: cambia etiquetas, formatos y la hora. Los textos de
// El Salvador son exactamente los de siempre; una sesion o respuesta sin
// pais (anteriores a la expansion) se trata como El Salvador.
import { useAuth } from '@/lib/auth-context'

export type CodigoPais = 'SV' | 'GT' | 'HN' | 'NI' | 'CR' | 'PA' | 'MX'

export interface ZonaHoraria {
  id: string
  nombre: string
}

export interface Pais {
  codigo: CodigoPais
  nombre: string
  bandera: string
  /** codigo telefonico internacional, sin "+" */
  prefijo: string
  /** digitos de un numero local (sin el codigo del pais) */
  digitosTelefono: number
  /** documento del paciente: "DUI", "DPI", "CURP" */
  documento: string
  /** etiqueta del campo en la ficha completa del paciente */
  documentoFicha: string
  documentoEjemplo?: string
  /** registro tributario de la clinica: "NIT", "RTN", "RFC" */
  nit: string
  /** el registro tributario es obligatorio al registrarse */
  nitObligatorio: boolean
  /** abreviatura del registro del medico en la receta */
  registro: string
  /** etiqueta del campo en el perfil del medico */
  registroCampo: string
  telefonoEjemplo: string
  /** zonas horarias; la primera es la de defecto */
  zonas: ZonaHoraria[]
  /** expediente completo de la NOM-004-SSA3-2012 (historia clinica, notas firmadas, consentimiento con testigos) */
  nom004: boolean
}

const zona = (id: string, nombre: string): ZonaHoraria => ({ id, nombre })

export const PAISES: Record<CodigoPais, Pais> = {
  SV: {
    codigo: 'SV', nombre: 'El Salvador', bandera: '🇸🇻', prefijo: '503', digitosTelefono: 8,
    documento: 'DUI', documentoFicha: 'Documento (DUI/NIT)', nit: 'NIT', nitObligatorio: true,
    registro: 'J.V.P.M.', registroCampo: 'N.º de J.V.P.M.', telefonoEjemplo: '7123-4567',
    zonas: [zona('America/El_Salvador', 'El Salvador')], nom004: false,
  },
  GT: {
    codigo: 'GT', nombre: 'Guatemala', bandera: '🇬🇹', prefijo: '502', digitosTelefono: 8,
    documento: 'DPI', documentoFicha: 'Documento (DPI/NIT)', nit: 'NIT', nitObligatorio: true,
    registro: 'Colegiado', registroCampo: 'N.º de colegiado', telefonoEjemplo: '5123-4567',
    zonas: [zona('America/Guatemala', 'Guatemala')], nom004: false,
  },
  HN: {
    codigo: 'HN', nombre: 'Honduras', bandera: '🇭🇳', prefijo: '504', digitosTelefono: 8,
    documento: 'DNI', documentoFicha: 'Documento (DNI/RTN)', nit: 'RTN', nitObligatorio: true,
    registro: 'Colegiado', registroCampo: 'N.º de colegiado', telefonoEjemplo: '9123-4567',
    zonas: [zona('America/Tegucigalpa', 'Honduras')], nom004: false,
  },
  NI: {
    codigo: 'NI', nombre: 'Nicaragua', bandera: '🇳🇮', prefijo: '505', digitosTelefono: 8,
    documento: 'Cédula', documentoFicha: 'Cédula de identidad', nit: 'RUC', nitObligatorio: true,
    registro: 'Cód. MINSA', registroCampo: 'Código MINSA', telefonoEjemplo: '8123-4567',
    zonas: [zona('America/Managua', 'Nicaragua')], nom004: false,
  },
  CR: {
    codigo: 'CR', nombre: 'Costa Rica', bandera: '🇨🇷', prefijo: '506', digitosTelefono: 8,
    documento: 'Cédula', documentoFicha: 'Cédula de identidad', nit: 'Cédula jurídica o física', nitObligatorio: true,
    registro: 'Cód. médico', registroCampo: 'Código del Colegio de Médicos', telefonoEjemplo: '8123-4567',
    zonas: [zona('America/Costa_Rica', 'Costa Rica')], nom004: false,
  },
  PA: {
    codigo: 'PA', nombre: 'Panamá', bandera: '🇵🇦', prefijo: '507', digitosTelefono: 8,
    documento: 'Cédula', documentoFicha: 'Cédula de identidad', nit: 'RUC', nitObligatorio: true,
    registro: 'Reg.', registroCampo: 'N.º de registro (idoneidad)', telefonoEjemplo: '6123-4567',
    zonas: [zona('America/Panama', 'Panamá')], nom004: false,
  },
  MX: {
    codigo: 'MX', nombre: 'México', bandera: '🇲🇽', prefijo: '52', digitosTelefono: 10,
    documento: 'CURP', documentoFicha: 'CURP', documentoEjemplo: 'LOPM900101MDFPRR09', nit: 'RFC', nitObligatorio: true,
    registro: 'Céd. prof.', registroCampo: 'Cédula profesional', telefonoEjemplo: '55 1234 5678',
    zonas: [
      zona('America/Mexico_City', 'Centro (CDMX, Guadalajara, Monterrey)'),
      zona('America/Cancun', 'Sureste (Quintana Roo)'),
      zona('America/Mazatlan', 'Pacífico (Sinaloa, Nayarit, BCS)'),
      zona('America/Hermosillo', 'Sonora'),
      zona('America/Tijuana', 'Noroeste (Baja California)'),
    ],
    nom004: true,
  },
}

export const LISTA_PAISES = Object.values(PAISES)

export function paisDe(codigo: string | null | undefined): Pais {
  return PAISES[(codigo ?? 'SV') as CodigoPais] ?? PAISES.SV
}

/** "J.V.P.M. n.º 1234" / "Colegiado n.º 1234" / "Céd. prof. 1234" */
export function registroMedico(pais: Pais, numero: string) {
  return pais.codigo === 'MX' ? `${pais.registro} ${numero}` : `${pais.registro} n.º ${numero}`
}

/** Pais de la clinica de la sesion actual (El Salvador si no hay). */
export function usePais(): Pais {
  const { sesion } = useAuth()
  return paisDe(sesion?.pais)
}

/** Zona horaria de la clinica de la sesion (la del pais si no hay). */
export function useZonaHoraria(): string {
  const { sesion } = useAuth()
  return sesion?.zonaHoraria ?? paisDe(sesion?.pais).zonas[0].id
}
