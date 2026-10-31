import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { Download, Eye, FilePlus2, FileX2, PencilLine, ShieldCheck, X } from 'lucide-react'

interface Evento {
  id: number
  fecha: string
  usuarioId: string | null
  usuario: string | null
  accion: 'VER' | 'CREAR' | 'EDITAR' | 'ANULAR' | 'EXPORTAR'
  entidad: string
  entidadId: string | null
  pacienteId: string | null
  pacienteNombre: string | null
  detalle: string | null
  ip: string | null
}

interface Usuario {
  id: string
  nombre: string
}

const ACCIONES = {
  VER: { icono: Eye, tono: 'bg-muted text-muted-foreground' },
  CREAR: { icono: FilePlus2, tono: 'bg-exito-suave text-exito' },
  EDITAR: { icono: PencilLine, tono: 'bg-info-suave text-info' },
  ANULAR: { icono: FileX2, tono: 'bg-peligro-suave text-destructive' },
  EXPORTAR: { icono: Download, tono: 'bg-aviso-suave text-[color-mix(in_oklch,var(--aviso),black_30%)]' },
} as const

const dia = (iso: string) => new Date(iso).toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long' })
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })

/** Registro de actividad: quien vio o cambio expedientes, consultas, facturas y personal. */
export function ActividadPage() {
  const [params, setParams] = useSearchParams()
  const pacienteId = params.get('paciente')
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [usuarioId, setUsuarioId] = useState('')
  const [dias, setDias] = useState(30)

  useEffect(() => {
    apiFetch<Usuario[]>('/api/v1/usuarios').then(setUsuarios).catch(() => setUsuarios([]))
  }, [])

  useEffect(() => {
    setEventos(null)
    const q = new URLSearchParams({ dias: String(dias), limite: '300' })
    if (pacienteId) q.set('pacienteId', pacienteId)
    if (usuarioId) q.set('usuarioId', usuarioId)
    apiFetch<Evento[]>(`/api/v1/auditoria?${q}`).then(setEventos).catch(() => setEventos([]))
  }, [pacienteId, usuarioId, dias])

  const porDia = useMemo(() => {
    const grupos = new Map<string, Evento[]>()
    ;(eventos ?? []).forEach((e) => {
      const d = new Date(e.fecha).toDateString()
      grupos.set(d, [...(grupos.get(d) ?? []), e])
    })
    return [...grupos.values()]
  }, [eventos])

  const nombrePaciente = eventos?.find((e) => e.pacienteId === pacienteId)?.pacienteNombre

  return (
    <div className="flex flex-col gap-6">
      <PageHeader titulo="Actividad" descripcion="Quién vio o modificó expedientes, consultas, facturas y usuarios. Este registro no se puede editar ni borrar." />

      <div className="flex flex-wrap items-center gap-2">
        {pacienteId && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-info-suave py-1 pr-1.5 pl-3 text-sm text-tinta ring-1 ring-primary/20">
            Expediente de <b className="font-semibold">{nombrePaciente ?? 'este paciente'}</b>
            <button type="button" aria-label="Quitar filtro de paciente" onClick={() => setParams({})} className="rounded-full p-0.5 hover:bg-background">
              <X className="size-3.5" />
            </button>
          </span>
        )}
        <select
          aria-label="Persona"
          value={usuarioId}
          onChange={(e) => setUsuarioId(e.target.value)}
          className="h-9 rounded-md border bg-card px-3 text-sm text-tinta"
        >
          <option value="">Todo el personal</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
            </option>
          ))}
        </select>
        <div className="inline-flex rounded-md bg-muted p-0.5" role="group" aria-label="Período">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dias === d}
              onClick={() => setDias(d)}
              className={cn('rounded px-3 py-1.5 text-sm font-medium', dias === d ? 'bg-card text-tinta shadow-sm' : 'text-muted-foreground hover:text-foreground')}
            >
              {d === 365 ? '1 año' : `${d} días`}
            </button>
          ))}
        </div>
      </div>

      {eventos === null ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : eventos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-card px-5 py-12 text-center">
          <ShieldCheck className="size-7 text-muted-foreground" />
          <p className="font-medium text-tinta">Sin actividad en este período</p>
          <p className="max-w-md text-sm text-muted-foreground">Cada vez que alguien abra o modifique un expediente quedará anotado aquí, con la fecha, la hora y la persona.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {porDia.map((grupo) => (
            <section key={grupo[0].fecha} className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase first-letter:uppercase">{dia(grupo[0].fecha)}</h2>
              <ol className="divide-y overflow-hidden rounded-lg border bg-card">
                {grupo.map((e) => {
                  const a = ACCIONES[e.accion] ?? ACCIONES.VER
                  return (
                    <li key={e.id} className="flex items-start gap-3 px-4 py-3 sm:items-center">
                      <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full sm:mt-0', a.tono)}>
                        <a.icono className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-tinta">
                          <b className="font-semibold">{e.usuario ?? 'Usuario eliminado'}</b> <span className="lowercase">{e.detalle}</span>
                          {e.pacienteNombre && e.pacienteId && (
                            <>
                              {' · '}
                              <Link to={`/pacientes/${e.pacienteId}`} className="font-medium text-primary hover:underline">
                                {e.pacienteNombre}
                              </Link>
                            </>
                          )}
                        </p>
                      </div>
                      <time className="shrink-0 text-xs text-muted-foreground tabular-nums" title={e.ip ? `Desde ${e.ip}` : undefined}>
                        {hora(e.fecha)}
                      </time>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
          {eventos.length >= 300 && <p className="text-center text-xs text-muted-foreground">Se muestran los 300 movimientos más recientes. Acote el período o la persona para ver más.</p>}
        </div>
      )}
    </div>
  )
}
