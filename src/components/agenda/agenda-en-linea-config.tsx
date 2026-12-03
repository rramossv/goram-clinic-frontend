import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { olvidarAgendaEnLinea } from '@/lib/agenda-en-linea'
import { enlaceWhatsApp } from '@/lib/whatsapp'
import type { AgendaEnLineaConfig } from '@/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { AlertTriangle, CalendarCheck2, Check, Copy, ExternalLink, MailCheck, MousePointerClick, Share2 } from 'lucide-react'

const DURACIONES = [15, 20, 30, 40, 45, 60]

function Interruptor({ activo, onCambio, id }: { activo: boolean; onCambio: (v: boolean) => void; id: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onCambio(!activo)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors', activo ? 'bg-exito' : 'bg-slate-300 dark:bg-slate-600')}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', activo ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  )
}

/** Panel de la clinica: activar la agenda en linea, su enlace y cuanto dura cada cita. */
export function AgendaEnLineaConfigPanel() {
  const [config, setConfig] = useState<AgendaEnLineaConfig | null>(null)
  const [activa, setActiva] = useState(false)
  const [slug, setSlug] = useState('')
  const [duracion, setDuracion] = useState(30)
  const [guardando, setGuardando] = useState(false)

  function aplicar(c: AgendaEnLineaConfig) {
    setConfig(c)
    setActiva(c.activa)
    setSlug(c.slug ?? c.slugSugerido)
    setDuracion(c.duracionMinutos)
  }

  useEffect(() => {
    apiFetch<AgendaEnLineaConfig>('/api/v1/agenda-en-linea')
      .then(aplicar)
      .catch(() => toast.error('No se pudo cargar la agenda en línea'))
  }, [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    try {
      const c = await apiFetch<AgendaEnLineaConfig>('/api/v1/agenda-en-linea', { method: 'PUT', body: { activa, slug, duracionMinutos: duracion } })
      aplicar(c)
      olvidarAgendaEnLinea()
      toast.success(c.activa ? 'Agenda en línea activa: ya puede compartir su enlace' : 'Agenda en línea guardada')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar') : 'No se pudo conectar con el servidor')
    } finally {
      setGuardando(false)
    }
  }

  if (!config) return <Skeleton className="h-56 w-full" />

  if (!config.planIncluye) {
    return (
      <div className="rounded-lg border bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-info-suave text-info">
            <CalendarCheck2 className="size-5" />
          </div>
          <div className="max-w-xl">
            <p className="font-semibold text-tinta">Que sus pacientes se agenden solos, a cualquier hora</p>
            <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
              <li className="flex gap-2"><MousePointerClick className="mt-0.5 size-4 shrink-0 text-primary" />Un enlace propio para WhatsApp, Instagram o Facebook: el paciente elige día y hora en tres toques.</li>
              <li className="flex gap-2"><MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />A usted le llega el aviso con nombre, WhatsApp y correo de quien agendó.</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />El día de la cita el paciente confirma por correo; si no responde, se lo recordamos para que le escriba por WhatsApp.</li>
            </ul>
            <Button asChild className="mt-4">
              <Link to="/suscripcion">Disponible en el plan Clínica · ver planes</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const enlaceGuardado = config.activa && config.enlace ? `${window.location.origin}/agendar/${config.slug}` : null
  const sinHorario = config.medicos.filter((m) => m.franjas === 0)

  async function copiar() {
    if (!enlaceGuardado) return
    try {
      await navigator.clipboard.writeText(enlaceGuardado)
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar; selecciónelo y cópielo a mano')
    }
  }

  return (
    <form onSubmit={guardar} className="rounded-lg border bg-card">
      <div className="flex items-start justify-between gap-4 p-5">
        <div>
          <Label htmlFor="agenda-activa" className="text-[15px] font-semibold text-tinta">Recibir citas en línea</Label>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Sus pacientes eligen día y hora desde un enlace, dentro de su horario de atención y sin chocar con otras citas. A usted le llega el aviso al instante.
          </p>
        </div>
        <Interruptor id="agenda-activa" activo={activa} onCambio={setActiva} />
      </div>

      {enlaceGuardado && (
        <div className="mx-5 mb-5 rounded-lg border border-exito/25 bg-exito-suave/60 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-exito">Su enlace para compartir</p>
          <p className="mt-1 break-all font-medium text-tinta">{enlaceGuardado}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={copiar}>
              <Copy />
              Copiar
            </Button>
            <Button type="button" size="sm" variant="outline" asChild>
              <a href={enlaceGuardado} target="_blank" rel="noreferrer">
                <ExternalLink />
                Ver como paciente
              </a>
            </Button>
            <Button type="button" size="sm" variant="outline" asChild>
              <a href={enlaceWhatsApp('', `Ahora puede agendar su cita en línea, a cualquier hora: ${enlaceGuardado}`)} target="_blank" rel="noreferrer">
                <Share2 />
                Compartir por WhatsApp
              </a>
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 border-t px-5 py-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="grid gap-1.5">
          <Label htmlFor="agenda-slug">Dirección del enlace</Label>
          <div className="flex items-center overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring/50">
            <span className="shrink-0 border-r bg-carton/60 px-2.5 py-2 text-sm text-muted-foreground">{window.location.host}/agendar/</span>
            <input
              id="agenda-slug"
              required
              minLength={3}
              maxLength={60}
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))}
              className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-sm outline-none"
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="agenda-duracion">Cada cita dura</Label>
          <Select value={String(duracion)} onValueChange={(v) => setDuracion(Number(v))}>
            <SelectTrigger id="agenda-duracion" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DURACIONES.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {d} minutos
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t px-5 py-4">
        <p className="mb-2 text-sm font-medium text-tinta">Quién aparece en la agenda</p>
        <ul className="grid gap-1.5">
          {config.medicos.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-tinta">{m.nombre}</span>
              {m.franjas > 0 ? (
                <span className="inline-flex items-center gap-1 text-exito"><Check className="size-4" />Con horario</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-aviso"><AlertTriangle className="size-4" />Sin horario: no aparece</span>
              )}
            </li>
          ))}
        </ul>
        {sinHorario.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Los pacientes solo ven las horas del <a href="#horario" className="font-medium text-primary">horario de atención</a>. Configúrelo arriba para cada médico.
          </p>
        )}
      </div>

      <div className="flex justify-end border-t px-5 py-4">
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  )
}
