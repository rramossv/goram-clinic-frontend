import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import type { AgendaEnLineaConfig, CitaResponse } from '@/types'

// Agenda en linea: las horas siempre en la hora de El Salvador, aunque el
// paciente abra el enlace desde otro pais.
export const ZONA_SV = 'America/El_Salvador'

export function horaSV(iso: string, zona?: string | null) {
  return new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit', timeZone: zona || ZONA_SV })
}

export function diaLargoSV(iso: string, zona?: string | null) {
  const texto = new Date(iso).toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zona || ZONA_SV })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** "2026-12-08" -> fecha local a mediodia (evita saltos de dia por zona). */
export function fechaDeDia(dia: string) {
  return new Date(`${dia}T12:00:00`)
}

/** Hora (0-23) en El Salvador, para agrupar en manana / tarde. */
export function horaDelDiaSV(iso: string, zona?: string | null) {
  return Number(new Date(iso).toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: zona || ZONA_SV })) % 24
}

export function enlaceCitaPaciente(token: string) {
  return `${window.location.origin}/cita/${token}`
}

/** Evento listo en Google Calendar (sirve desde Android y desde la web). */
export function enlaceGoogleCalendar(opciones: { titulo: string; inicio: string; minutos: number; lugar?: string | null; detalle?: string }) {
  const formato = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const inicio = new Date(opciones.inicio)
  const fin = new Date(inicio.getTime() + opciones.minutos * 60_000)
  const p = new URLSearchParams({ action: 'TEMPLATE', text: opciones.titulo, dates: `${formato(inicio)}/${formato(fin)}` })
  if (opciones.lugar) p.set('location', opciones.lugar)
  if (opciones.detalle) p.set('details', opciones.detalle)
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0]

/** El doctor pide la confirmacion por WhatsApp: con el enlace y, si falta, el pedido del correo. */
export function mensajeConfirmacion(opciones: { cita: CitaResponse; clinica?: string | null; zona?: string | null }) {
  const { cita, zona } = opciones
  const hoy = new Date().toDateString() === new Date(cita.fechaHora).toDateString()
  const cuando = hoy ? `hoy a las ${horaSV(cita.fechaHora, zona)}` : `el ${diaLargoSV(cita.fechaHora, zona).toLowerCase()} a las ${horaSV(cita.fechaHora, zona)}`
  return [
    `Hola ${primerNombre(cita.pacienteNombre)}, le saludamos de ${opciones.clinica ?? 'su consultorio'}.`,
    `Tiene cita con ${cita.doctorNombre} ${cuando}. ¿Nos confirma su asistencia?`,
    `Puede confirmar o cancelar con un toque aquí: ${enlaceCitaPaciente(cita.tokenPaciente)}`,
    cita.pacienteEmail ? null : 'Y si nos comparte su correo, ahí le enviaremos los datos y la confirmación de sus próximas citas.',
  ]
    .filter(Boolean)
    .join('\n')
}

export type EstadoConfirmacion = 'confirmada' | 'cancelada' | 'sin-respuesta' | 'por-enviar' | 'sin-correo' | 'no-aplica'

/** En que va la confirmacion de una cita, para mostrarselo al doctor. */
export function estadoConfirmacion(cita: CitaResponse): EstadoConfirmacion {
  if (cita.canceladaPorPacienteEn) return 'cancelada'
  if (cita.confirmadaPorPacienteEn || cita.estado === 'CONFIRMADA') return 'confirmada'
  if (cita.estado !== 'PROGRAMADA') return 'no-aplica'
  if (cita.confirmacionEnviadaEn) return 'sin-respuesta'
  if (!cita.pacienteEmail) return 'sin-correo'
  return 'por-enviar'
}

let cache: Promise<AgendaEnLineaConfig | null> | null = null

/** Configuracion de la agenda en linea de la clinica (una sola peticion por sesion de pagina). */
export function useAgendaEnLinea() {
  const [config, setConfig] = useState<AgendaEnLineaConfig | null>(null)
  useEffect(() => {
    cache ??= apiFetch<AgendaEnLineaConfig>('/api/v1/agenda-en-linea').catch(() => null)
    let vivo = true
    cache.then((c) => vivo && setConfig(c))
    return () => {
      vivo = false
    }
  }, [])
  return config
}

export function olvidarAgendaEnLinea() {
  cache = null
}
