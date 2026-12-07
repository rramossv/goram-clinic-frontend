import type { CitaResponse } from '@/types'
import { cn } from '@/lib/utils'
import { estadoConfirmacion, horaSV, mensajeConfirmacion, type EstadoConfirmacion } from '@/lib/agenda-en-linea'
import { enlaceWhatsApp, telefonoWhatsApp } from '@/lib/whatsapp'
import { usePais, useZonaHoraria } from '@/lib/pais'
import { Button } from '@/components/ui/button'
import { IconoWhatsApp } from '@/components/whatsapp-boton'
import { CheckCircle2, Globe, MailQuestion, MailX, Clock4, XCircle } from 'lucide-react'

const ETIQUETAS: Record<EstadoConfirmacion, { texto: string; clase: string; icono: typeof CheckCircle2 } | null> = {
  confirmada: { texto: 'Confirmó', clase: 'bg-exito-suave text-exito', icono: CheckCircle2 },
  cancelada: { texto: 'Canceló', clase: 'bg-peligro-suave text-destructive', icono: XCircle },
  'sin-respuesta': { texto: 'Sin respuesta', clase: 'bg-aviso-suave text-aviso', icono: MailQuestion },
  'sin-correo': { texto: 'Sin correo', clase: 'bg-muted text-muted-foreground', icono: MailX },
  'por-enviar': null,
  'no-aplica': null,
}

/** Chip corto para la lista del dia: confirmo, sin respuesta, sin correo. */
export function ChipConfirmacion({ cita, className }: { cita: CitaResponse; className?: string }) {
  const e = ETIQUETAS[estadoConfirmacion(cita)]
  if (!e) return null
  const Icono = e.icono
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', e.clase, className)}>
      <Icono className="size-3" />
      {e.texto}
    </span>
  )
}

export function ChipEnLinea({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full bg-info-suave px-2 py-0.5 text-[11px] font-semibold text-info', className)}>
      <Globe className="size-3" />
      En línea
    </span>
  )
}

/** Abre WhatsApp con el pedido de confirmacion (y el enlace) ya escrito. */
export function BotonConfirmarWhatsApp({ cita, clinica, size = 'sm', etiqueta = 'Pedir confirmación' }: {
  cita: CitaResponse
  clinica?: string | null
  size?: 'sm' | 'default'
  etiqueta?: string
}) {
  const pais = usePais()
  const zona = useZonaHoraria()
  const telefono = telefonoWhatsApp(cita.pacienteTelefono, pais.prefijo, pais.digitosTelefono)
  if (!telefono) {
    return <span className="text-xs text-muted-foreground">Sin WhatsApp registrado</span>
  }
  return (
    <Button size={size} variant="outline" asChild>
      <a href={enlaceWhatsApp(telefono, mensajeConfirmacion({ cita, clinica, zona }))} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
        <IconoWhatsApp className="size-4 text-[#1a9e55]" />
        {etiqueta}
      </a>
    </Button>
  )
}

/** Bloque del detalle de la cita: en que va la confirmacion y que hacer. */
export function BloqueConfirmacion({ cita, clinica, correoAutomatico }: { cita: CitaResponse; clinica?: string | null; correoAutomatico: boolean }) {
  const zona = useZonaHoraria()
  const estado = estadoConfirmacion(cita)
  if (estado === 'no-aplica') return null
  const hora = (iso: string) => horaSV(iso, zona)

  const textos: Record<Exclude<EstadoConfirmacion, 'no-aplica'>, { icono: typeof CheckCircle2; tono: string; titulo: string; detalle?: string }> = {
    confirmada: {
      icono: CheckCircle2,
      tono: 'bg-exito-suave/70 text-exito',
      titulo: cita.confirmadaPorPacienteEn ? `El paciente confirmó su asistencia (${hora(cita.confirmadaPorPacienteEn)})` : 'Cita confirmada',
    },
    cancelada: {
      icono: XCircle,
      tono: 'bg-peligro-suave/70 text-destructive',
      titulo: 'El paciente canceló desde su enlace',
      detalle: 'El espacio quedó libre en la agenda.',
    },
    'sin-respuesta': {
      icono: MailQuestion,
      tono: 'bg-aviso-suave/80 text-aviso',
      titulo: 'El paciente no ha respondido el correo de confirmación',
      detalle: cita.confirmacionEnviadaEn ? `Se lo enviamos a las ${hora(cita.confirmacionEnviadaEn)}. Escríbale por WhatsApp para no perder el espacio.` : undefined,
    },
    'sin-correo': {
      icono: MailX,
      tono: 'bg-muted text-muted-foreground',
      titulo: 'Sin correo: pida la confirmación por WhatsApp',
      detalle: 'El mensaje también le pide su correo para las próximas citas.',
    },
    'por-enviar': {
      icono: Clock4,
      tono: 'bg-info-suave/70 text-info',
      titulo: correoAutomatico ? 'El correo de confirmación sale el día de la cita a las 7:00 a. m.' : 'Pendiente de confirmar',
    },
  }
  const t = textos[estado]
  const Icono = t.icono
  const mostrarWhatsApp = estado === 'sin-respuesta' || estado === 'sin-correo' || estado === 'por-enviar'

  return (
    <div className={cn('flex flex-col gap-2 rounded-md px-3 py-2.5', t.tono)}>
      <div className="flex items-start gap-2">
        <Icono className="mt-0.5 size-4 shrink-0" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{t.titulo}</p>
          {t.detalle && <p className="mt-0.5 text-foreground/75">{t.detalle}</p>}
        </div>
      </div>
      {mostrarWhatsApp && (
        <div className="pl-6">
          <BotonConfirmarWhatsApp cita={cita} clinica={clinica} etiqueta="Pedir confirmación por WhatsApp" />
        </div>
      )}
    </div>
  )
}
