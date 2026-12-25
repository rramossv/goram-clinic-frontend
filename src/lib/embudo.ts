// Embudo del registro: en que paso del formulario se va la gente. Cada visita
// al formulario lleva un id al azar (intento) que une sus pasos; el servidor
// anota ademas cada error y el registro completado con el mismo id. Nunca se
// manda el correo, el telefono ni la contrasena.
import { idEvento } from '@/lib/metaPixel'
import { origenCampana } from '@/lib/campana'

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080'

export type PasoRegistro = 'ABRIO' | 'VIO' | 'EMPEZO' | 'ENVIO' | 'ERROR_CLIENTE' | 'ERROR_RED' | 'SALIO'

export function nuevoIntento() {
  return idEvento()
}

export function anotarPaso(
  paso: PasoRegistro,
  intento: string,
  prueba: boolean,
  extra: { tipoError?: string; campo?: string; segundos?: number } = {},
) {
  try {
    void fetch(`${BASE}/api/v1/publico/registro-eventos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // keepalive: llega aunque la persona cierre la pagina justo despues
      keepalive: true,
      body: JSON.stringify({ paso, intento, prueba, origen: origenCampana(), ...extra }),
    }).catch(() => {})
  } catch {
    // medir nunca debe romper el registro
  }
}
