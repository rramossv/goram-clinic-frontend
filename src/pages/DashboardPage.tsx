import { useEffect, useState } from 'react'
import { useAgendaEnLinea } from '@/lib/agenda-en-linea'
import { BotonConfirmarWhatsApp, ChipConfirmacion, ChipEnLinea } from '@/components/agenda/confirmacion-cita'
import { Link, useNavigate } from 'react-router-dom'
import { esConsultorio, etiquetaRol, puede, useAuth } from '@/lib/auth-context'
import { CitaFormDialog } from '@/components/agenda/cita-form-dialog'
import { CitaDetailDialog } from '@/components/agenda/cita-detail-dialog'
import { SinCitaDialog } from '@/components/agenda/sin-cita-dialog'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { ESTADOS_POR_ATENDER, type CitaResponse, type FacturaResponse, type PacienteResponse, type SuscripcionResponse } from '@/types'
import { PrimerosPasos } from '@/components/primeros-pasos'
import { toast } from 'sonner'
import { Seccion } from '@/components/page-header'
import { AvatarPaciente } from '@/components/avatar-paciente'
import { EstadoChip } from '@/components/estado-chip'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertTriangle, ArrowRight, Armchair, CalendarDays, CalendarPlus, ChevronRight, Clock3, Stethoscope, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'

function esHoy(fechaIso: string) {
  const fecha = new Date(fechaIso)
  const ahora = new Date()
  return (
    fecha.getFullYear() === ahora.getFullYear() &&
    fecha.getMonth() === ahora.getMonth() &&
    fecha.getDate() === ahora.getDate()
  )
}

function esEsteMes(fechaIso: string) {
  const fecha = new Date(fechaIso)
  const ahora = new Date()
  return fecha.getFullYear() === ahora.getFullYear() && fecha.getMonth() === ahora.getMonth()
}

function saludo() {
  const hora = new Date().getHours()
  if (hora < 12) return 'Buenos días'
  if (hora < 18) return 'Buenas tardes'
  return 'Buenas noches'
}

const dinero = (valor: number) =>
  `$${valor.toLocaleString('es-SV', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })

function prioridadDeAtencion(estado: CitaResponse['estado']) {
  if (estado === 'EN_ESPERA') return 0
  if (estado === 'EN_CONSULTA') return 1
  if (ESTADOS_POR_ATENDER.includes(estado)) return 2
  return 3
}

function ordenarPorAtencion(a: CitaResponse, b: CitaResponse) {
  const prioridad = prioridadDeAtencion(a.estado) - prioridadDeAtencion(b.estado)
  if (prioridad !== 0) return prioridad
  if (a.estado === 'EN_ESPERA' && a.llegadaEn && b.llegadaEn) {
    return new Date(a.llegadaEn).getTime() - new Date(b.llegadaEn).getTime()
      || a.fechaHora.localeCompare(b.fechaHora)
  }
  if (a.estado === 'EN_ESPERA' && Boolean(a.llegadaEn) !== Boolean(b.llegadaEn)) {
    return a.llegadaEn ? -1 : 1
  }
  return a.fechaHora.localeCompare(b.fechaHora)
}


function FilaResumen({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-3 last:border-b-0">
      <div>
        <p className="text-sm text-foreground">{etiqueta}</p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
      </div>
      <p className="text-lg font-semibold text-tinta [font-variant-numeric:tabular-nums]">{valor}</p>
    </div>
  )
}

export function DashboardPage() {
  const { sesion } = useAuth()
  const consultorio = esConsultorio(sesion)
  const [citasHoy, setCitasHoy] = useState<CitaResponse[]>([])
  const [citasMes, setCitasMes] = useState(0)
  const [ingresosMes, setIngresosMes] = useState(0)
  const [pacientesNuevos, setPacientesNuevos] = useState(0)
  const [totalPacientes, setTotalPacientes] = useState(0)
  const [suscripcion, setSuscripcion] = useState<SuscripcionResponse | null>(null)
  const [cargando, setCargando] = useState(true)
  const [recarga, setRecarga] = useState(0)
  const [nuevaCitaAbierta, setNuevaCitaAbierta] = useState(false)
  const [sinCitaAbierta, setSinCitaAbierta] = useState(false)
  const [citaDetalle, setCitaDetalle] = useState<CitaResponse | null>(null)
  const [sinCerrar, setSinCerrar] = useState<CitaResponse[]>([])
  const [, setReloj] = useState(0)
  const navigate = useNavigate()
  const clinico = puede(sesion, 'clinico')
  const agendaEnLinea = useAgendaEnLinea()
  const correoAutomatico = agendaEnLinea?.planIncluye ?? false

  // los minutos de espera se actualizan solos
  useEffect(() => {
    const t = setInterval(() => setReloj((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])

  async function cambiarEstado(cita: CitaResponse, estado: string, mensaje: string) {
    try {
      await apiFetch(`/api/v1/citas/${cita.id}/estado`, { method: 'PATCH', body: { estado } })
      toast.success(mensaje)
      setRecarga((n) => n + 1)
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo actualizar la cita') : 'No se pudo conectar con el servidor')
    }
  }

  useEffect(() => {
    if (sesion?.rol === 'SUPER_ADMIN') {
      setCargando(false)
      return
    }

    Promise.all([
      apiFetch<CitaResponse[]>('/api/v1/citas'),
      apiFetch<FacturaResponse[]>('/api/v1/facturas'),
      apiFetch<PacienteResponse[]>('/api/v1/pacientes'),
      apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual'),
    ])
      .then(([citas, facturas, pacientes, suscripcionData]) => {
        setCitasHoy(citas.filter((c) => esHoy(c.fechaHora)).sort((a, b) => a.fechaHora.localeCompare(b.fechaHora)))
        const inicioHoy = new Date()
        inicioHoy.setHours(0, 0, 0, 0)
        setSinCerrar(
          citas
            .filter((c) => ESTADOS_POR_ATENDER.includes(c.estado) && new Date(c.fechaHora) < inicioHoy)
            .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
        )
        setCitasMes(citas.filter((c) => esEsteMes(c.fechaHora) && c.estado !== 'CANCELADA').length)
        setIngresosMes(
          facturas
            .filter((f) => f.estado === 'EMITIDA' && esEsteMes(f.creadoEn))
            .reduce((suma, f) => suma + f.total, 0),
        )
        setPacientesNuevos(pacientes.filter((p) => esEsteMes(p.creadoEn)).length)
        setTotalPacientes(pacientes.filter((p) => p.activo).length)
        setSuscripcion(suscripcionData)
      })
      .catch(() => {})
      .finally(() => setCargando(false))
  }, [sesion, recarga])

  const ahora = Date.now()
  // la siguiente cita aun por atender: se resalta como el folder que sigue
  const siguienteId = citasHoy.find(
    (c) => new Date(c.fechaHora).getTime() + c.duracionMinutos * 60000 > ahora && ['PROGRAMADA', 'CONFIRMADA'].includes(c.estado),
  )?.id
  const pendientesHoy = citasHoy.filter((c) => ESTADOS_POR_ATENDER.includes(c.estado)).length
  const citasPorAtencion = [...citasHoy].sort(ordenarPorAtencion)
  const enEspera = citasPorAtencion.filter((c) => c.estado === 'EN_ESPERA')
  const minutosEspera = (c: CitaResponse) => (c.llegadaEn ? Math.max(0, Math.round((ahora - new Date(c.llegadaEn).getTime()) / 60000)) : 0)
  const maxEspera = enEspera.reduce((m, c) => Math.max(m, minutosEspera(c)), 0)
  const mes = new Date().toLocaleDateString('es-SV', { month: 'long' })
  // citas de hoy que siguen sin confirmar: el doctor puede escribirles por WhatsApp
  const porConfirmar = citasHoy.filter((c) => c.estado === 'PROGRAMADA' && new Date(c.fechaHora).getTime() > ahora)

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header className="relative isolate overflow-hidden rounded-2xl bg-[#081f2a] px-5 py-6 text-white shadow-lg shadow-black/10 sm:px-8 sm:py-8 lg:px-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_95%_5%,#12636a_0%,transparent_60%)]" />
        <img
          src="/goram-isotipo.jpg"
          alt=""
          className="pointer-events-none absolute top-1/2 right-0 -z-10 hidden h-[155%] w-auto -translate-y-1/2 opacity-70 [mask-image:linear-gradient(to_right,transparent,black_30%,black_85%,transparent)] md:block"
        />
        <div className="max-w-xl">
          <p className="mb-2 text-xs font-semibold tracking-[0.13em] text-[#9ae7dc] uppercase">Hoja del día</p>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            {saludo()}{sesion?.nombre ? `, ${sesion.nombre}` : ''}
          </h1>
          <p className="mt-2 text-sm text-[#c7e2e4] sm:text-base">
            {cargando ? etiquetaRol(sesion) : new Date().toLocaleDateString('es-SV', {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              className="bg-[#a2f6e7] text-[#0a3034] shadow-sm hover:bg-[#c1fff0]"
              onClick={() => setSinCitaAbierta(true)}
            >
              <UserPlus />
              Paciente sin cita
            </Button>
            <Button
              variant="outline"
              className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
              onClick={() => setNuevaCitaAbierta(true)}
            >
              <CalendarPlus />
              Agendar cita
            </Button>
          </div>
        </div>
      </header>

      {sesion?.rol !== 'SUPER_ADMIN' && (
        <dl className="grid grid-cols-3 divide-x overflow-hidden rounded-xl border bg-card shadow-sm">
          {[
            { etiqueta: 'Citas hoy', valor: citasHoy.length, icon: CalendarDays },
            { etiqueta: 'Por atender', valor: pendientesHoy, icon: Clock3 },
            { etiqueta: 'En espera', valor: enEspera.length, icon: Armchair },
          ].map(({ etiqueta, valor, icon: Icon }) => (
            <div key={etiqueta} className="min-w-0 p-3 sm:flex sm:items-center sm:gap-3 sm:p-4">
              <Icon className="mb-2 size-5 shrink-0 text-primary sm:mb-0 sm:size-10 sm:rounded-lg sm:bg-accent sm:p-2.5" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-muted-foreground sm:text-sm">{etiqueta}</dt>
                <dd className="mt-0.5 text-xl leading-tight font-semibold tabular-nums text-tinta sm:text-2xl">
                  {cargando ? '—' : valor}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}

      {sesion?.rol !== 'SUPER_ADMIN' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
          <Seccion
            titulo={consultorio && sesion?.rol !== 'RECEPCIONISTA' ? 'Mis pacientes de hoy' : 'Pacientes de hoy'}
            accion={
              <Link to="/agenda" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Ver agenda completa
                <ArrowRight className="size-3.5" />
              </Link>
            }
          >
            {enEspera.length > 0 && (
              <div className="flex items-center gap-3 rounded-lg bg-aviso-suave px-4 py-2.5 text-sm text-aviso ring-1 ring-aviso/25 ring-inset">
                <Armchair className="size-4 shrink-0" />
                <span>
                  <span className="font-semibold">
                    {enEspera.length} {enEspera.length === 1 ? 'paciente en sala de espera' : 'pacientes en sala de espera'}
                  </span>
                  {maxEspera > 0 && ` · espera más larga: ${maxEspera} min`}
                </span>
              </div>
            )}
            <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
              {cargando ? (
                <div className="flex flex-col divide-y">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                      <Skeleton className="h-4 w-14" />
                      <Skeleton className="h-4 w-8" />
                      <Skeleton className="h-4 flex-1" />
                    </div>
                  ))}
                </div>
              ) : citasHoy.length === 0 ? (
                <div className="flex flex-col items-start gap-3 px-5 py-8">
                  <p className="font-medium text-tinta">Su agenda de hoy está libre.</p>
                  <p className="max-w-md text-sm text-muted-foreground">
                    Las citas de hoy y los pacientes que lleguen sin cita aparecerán aquí, por orden de llegada.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-1">
                    <Link to="/agenda">Abrir la agenda</Link>
                  </Button>
                </div>
              ) : (
                <ol className="divide-y">
                  {citasPorAtencion.map((cita) => {
                    const esSiguiente = cita.id === siguienteId
                    return (
                      <li
                        key={cita.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setCitaDetalle(cita)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget || !['Enter', ' '].includes(e.key)) return
                          e.preventDefault()
                          setCitaDetalle(cita)
                        }}
                        className={cn(
                          'grid cursor-pointer grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors duration-150 hover:bg-accent/45 sm:grid-cols-[5.5rem_auto_minmax(9rem,1fr)_minmax(0,auto)] sm:px-5',
                          esSiguiente && 'bg-info-suave/60',
                          cita.estado === 'EN_ESPERA' && 'bg-aviso-suave/50',
                          cita.estado === 'EN_CONSULTA' && 'bg-info-suave/70',
                          ['COMPLETADA', 'CANCELADA', 'NO_ASISTIO'].includes(cita.estado) && 'opacity-70',
                        )}
                      >
                        <div className="flex flex-col">
                          <time className="text-[15px] font-semibold whitespace-nowrap text-tinta">{hora(cita.fechaHora)}</time>
                          <span className="text-xs text-muted-foreground">
                            {cita.origen === 'SIN_CITA' ? 'llegó' : `${cita.duracionMinutos} min`}
                          </span>
                        </div>
                        <AvatarPaciente id={cita.pacienteId} nombre={cita.pacienteNombre} className="hidden sm:inline-flex" />
                        <div className="min-w-0">
                          <Link
                            to={`/pacientes/${cita.pacienteId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate font-medium text-tinta hover:underline"
                          >
                            {cita.pacienteNombre}
                          </Link>
                          <p className="truncate text-sm text-muted-foreground">
                            {cita.motivo || 'Sin motivo registrado'}
                            {!consultorio && ` · ${cita.doctorNombre}`}
                          </p>
                        </div>
                        <div className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto sm:justify-end">
                          {esSiguiente && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-primary-foreground uppercase">
                              <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
                              Siguiente
                            </span>
                          )}
                          {cita.estado === 'EN_ESPERA' && (
                            <span className={cn('text-xs font-medium tabular-nums', minutosEspera(cita) >= 20 ? 'text-destructive' : 'text-aviso')}>
                              Espera {minutosEspera(cita)} min
                            </span>
                          )}
                          {cita.origen === 'EN_LINEA' && <ChipEnLinea />}
                          {cita.origen === 'SIN_CITA' && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Sin cita</span>
                          )}
                          {correoAutomatico && cita.estado === 'PROGRAMADA' && <ChipConfirmacion cita={cita} />}
                          {cita.estado !== 'PROGRAMADA' && <EstadoChip estado={cita.estado} />}
                          {['PROGRAMADA', 'CONFIRMADA'].includes(cita.estado) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation()
                                cambiarEstado(cita, 'EN_ESPERA', `${cita.pacienteNombre} está en sala de espera`)
                              }}
                            >
                              <Armchair />
                              Llegó
                            </Button>
                          )}
                          {clinico && ['EN_ESPERA', 'EN_CONSULTA'].includes(cita.estado) && (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/atencion/${cita.id}`)
                              }}
                            >
                              <Stethoscope />
                              {cita.estado === 'EN_CONSULTA' ? 'Continuar' : 'Atender'}
                            </Button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </Seccion>

          <div className="flex flex-col gap-8">
            {correoAutomatico && porConfirmar.length > 0 && (
              <Seccion titulo="Por confirmar hoy">
                <div className="flex flex-col rounded-lg border bg-card">
                  <p className="border-b px-4 py-3 text-sm text-muted-foreground">
                    {porConfirmar.some((c) => c.confirmacionEnviadaEn)
                      ? 'Les enviamos el correo de confirmación y aún no responden. Escríbales para no perder el espacio.'
                      : 'Desde las 7:00 a. m. les pedimos confirmar por correo. Si no tienen correo, escríbales por WhatsApp.'}
                  </p>
                  <ul className="divide-y">
                    {porConfirmar.map((c) => (
                      <li key={c.id} className="flex flex-col gap-2 px-4 py-3">
                        <button type="button" onClick={() => setCitaDetalle(c)} className="flex items-center justify-between gap-3 text-left">
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-tinta">{c.pacienteNombre}</span>
                            <span className="text-sm text-muted-foreground">{hora(c.fechaHora)}</span>
                          </span>
                          <ChipConfirmacion cita={c} className="shrink-0" />
                        </button>
                        <BotonConfirmarWhatsApp cita={c} clinica={sesion?.clinicaNombre} etiqueta="Pedir confirmación" />
                      </li>
                    ))}
                  </ul>
                </div>
              </Seccion>
            )}
            {sinCerrar.length > 0 && (
              <Seccion titulo="Citas sin cerrar">
                <div className="flex flex-col rounded-lg border bg-card">
                  <p className="flex items-start gap-2 border-b px-4 py-3 text-sm text-aviso">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {sinCerrar.length === 1 ? 'Una cita de días anteriores' : `${sinCerrar.length} citas de días anteriores`} sin registrar. Ciérrelas para que sus reportes sean exactos.
                  </p>
                  <ul className="divide-y">
                    {sinCerrar.slice(0, 4).map((c) => (
                      <li key={c.id} className="flex flex-col gap-2 px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <AvatarPaciente id={c.pacienteId} nombre={c.pacienteNombre} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-tinta">{c.pacienteNombre}</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(c.fechaHora).toLocaleDateString('es-SV', { day: 'numeric', month: 'short' })} · {hora(c.fechaHora)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {clinico && (
                            <Button size="sm" variant="outline" onClick={() => navigate(`/atencion/${c.id}`)}>
                              Registrar consulta
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => cambiarEstado(c, 'NO_ASISTIO', 'Marcada como no asistió')}>
                            No asistió
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => cambiarEstado(c, 'CANCELADA', 'Cita cancelada')}>
                            Cancelar
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {sinCerrar.length > 4 && (
                    <Link to="/consultas" className="flex items-center justify-between border-t px-4 py-2.5 text-sm font-medium text-primary hover:bg-accent/40">
                      Ver las {sinCerrar.length} pendientes
                      <ChevronRight className="size-4" />
                    </Link>
                  )}
                </div>
              </Seccion>
            )}

            {puede(sesion, 'administrar') && <PrimerosPasos />}

            <Seccion titulo={`Resumen de ${mes}`}>
              <div className="rounded-xl border bg-card px-4 shadow-sm">
                {cargando ? (
                  <div className="flex flex-col gap-3 py-4">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                  </div>
                ) : (
                  <>
                    <FilaResumen etiqueta="Ingresos facturados" valor={dinero(ingresosMes)} detalle="Facturas emitidas" />
                    <FilaResumen etiqueta="Citas del mes" valor={String(citasMes)} detalle="Sin contar canceladas" />
                    <FilaResumen
                      etiqueta="Pacientes nuevos"
                      valor={String(pacientesNuevos)}
                      detalle={`${totalPacientes} pacientes activos en total`}
                    />
                  </>
                )}
              </div>
            </Seccion>

            {suscripcion && puede(sesion, 'administrar') && (
              <Seccion
                titulo="Suscripción"
                accion={
                  <Link to="/suscripcion" className="text-sm font-medium text-primary hover:underline">
                    Detalle
                  </Link>
                }
              >
                <div className="flex flex-col gap-3 rounded-lg border bg-carton/60 px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-tinta">Plan {suscripcion.planNombre}</p>
                    <EstadoChip estado={suscripcion.estado} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Próximo cobro el{' '}
                    <time className="text-foreground">
                      {new Date(suscripcion.proximaFechaCobro).toLocaleDateString('es-SV', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </time>
                  </p>
                </div>
              </Seccion>
            )}
          </div>
        </div>
      )}
      <CitaFormDialog
        open={nuevaCitaAbierta}
        onOpenChange={setNuevaCitaAbierta}
        onGuardado={() => {
          setNuevaCitaAbierta(false)
          setRecarga((n) => n + 1)
        }}
      />
      <SinCitaDialog
        open={sinCitaAbierta}
        onOpenChange={setSinCitaAbierta}
        onGuardado={() => {
          setSinCitaAbierta(false)
          setRecarga((n) => n + 1)
        }}
      />
      <CitaDetailDialog
        cita={citaDetalle}
        onOpenChange={(open) => !open && setCitaDetalle(null)}
        onActualizada={() => {
          setCitaDetalle(null)
          setRecarga((n) => n + 1)
        }}
      />
    </div>
  )
}
