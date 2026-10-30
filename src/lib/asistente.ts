import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'

export interface MensajeAsistente {
  rol: 'usuario' | 'asistente'
  texto: string
}

interface RespuestaAsistente {
  respuesta: string
  pantalla: string | null
  sugerencias: string[]
  origen: string
}

export const SALUDO =
  'Buen día. Soy el asistente de ayuda de GoRam Clinic. Dígame qué quiere hacer en el sistema y le explico dónde tocar, o le enseño a usarlo paso a paso.'

export const SUGERENCIAS_INICIALES = [
  'Enséñeme a usarlo',
  '¿Cómo agendo una cita?',
  '¿Cómo hago una receta?',
  '¿Dónde pongo mi firma y mi logo?',
  '¿Cómo activo los avisos en el teléfono?',
]

export const CORREO_SOPORTE = 'goramclinic.app@gmail.com'

const CLAVE = 'goram_ayuda_conversacion'

interface Estado {
  mensajes: MensajeAsistente[]
  sugerencias: string[]
}

function leer(): Estado | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE)
    return crudo ? (JSON.parse(crudo) as Estado) : null
  } catch {
    return null
  }
}

/** Conversacion con el asistente de ayuda; sobrevive a cambiar de pantalla dentro de la sesion. */
export function useAsistente() {
  const inicial = leer()
  const [mensajes, setMensajes] = useState<MensajeAsistente[]>(inicial?.mensajes ?? [{ rol: 'asistente', texto: SALUDO }])
  const [sugerencias, setSugerencias] = useState<string[]>(inicial?.sugerencias ?? SUGERENCIAS_INICIALES)
  const [pensando, setPensando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enCurso = useRef(false)

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify({ mensajes, sugerencias }))
    } catch {
      // la conversacion se pierde al recargar; no es grave
    }
  }, [mensajes, sugerencias])

  const preguntar = useCallback(
    async (texto: string) => {
      const limpio = texto.trim().slice(0, 500)
      if (!limpio || enCurso.current) return
      enCurso.current = true
      setError(null)
      const historial: MensajeAsistente[] = [...mensajes, { rol: 'usuario', texto: limpio }]
      setMensajes(historial)
      setSugerencias([])
      setPensando(true)
      try {
        const r = await apiFetch<RespuestaAsistente>('/api/v1/asistente', {
          method: 'POST',
          // el saludo es local: no hace falta mandarlo
          body: { mensajes: historial.slice(1).slice(-14) },
        })
        setMensajes((m) => [...m, { rol: 'asistente', texto: r.respuesta }])
        setSugerencias(r.sugerencias.length ? r.sugerencias : SUGERENCIAS_INICIALES)
      } catch (err) {
        const limite = err instanceof ApiRequestError && err.status === 429
        setError(limite ? 'Conversamos bastante en poco tiempo. Vuelva a escribirme en unos minutos.' : 'No pude responder en este momento. Revise su conexión e intente de nuevo.')
        setSugerencias([limpio])
      } finally {
        setPensando(false)
        enCurso.current = false
      }
    },
    [mensajes],
  )

  const reiniciar = useCallback(() => {
    setMensajes([{ rol: 'asistente', texto: SALUDO }])
    setSugerencias(SUGERENCIAS_INICIALES)
    setError(null)
  }, [])

  return { mensajes, sugerencias, pensando, error, preguntar, reiniciar }
}

export type Asistente = ReturnType<typeof useAsistente>
