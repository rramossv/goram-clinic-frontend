import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { AgendaPublica, DiaDisponible, ReservaHecha } from '@/types'
import { cn } from '@/lib/utils'
import { paisDe } from '@/lib/pais'
import { diaLargoSV, enlaceGoogleCalendar, fechaDeDia, horaDelDiaSV, horaSV } from '@/lib/agenda-en-linea'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { CalendarCheck2, CalendarPlus, CalendarX2, Check, ChevronLeft, Clock, MapPin, Phone, Stethoscope } from 'lucide-react'

const RECORDAR = 'goram_agendar_datos'

interface Datos {
  nombre: string
  telefono: string
  email: string
  motivo: string
}

function leerDatos(): Datos {
  try {
    const guardado = JSON.parse(localStorage.getItem(RECORDAR) ?? '{}') as Partial<Datos>
    return { nombre: guardado.nombre ?? '', telefono: guardado.telefono ?? '', email: guardado.email ?? '', motivo: '' }
  } catch {
    return { nombre: '', telefono: '', email: '', motivo: '' }
  }
}

function iniciales(nombre: string) {
  return nombre
    .replace(/^(dra?\.?|doctora?|lic\.?)\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

function Encabezado({ agenda }: { agenda: AgendaPublica | null }) {
  return (
    <header className="bg-sidebar pb-16 pt-6 text-sidebar-foreground">
      <div className="mx-auto flex max-w-xl items-center gap-4 px-4">
        {agenda?.logo ? (
          <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <img src={agenda.logo} alt="" className="max-h-full max-w-full object-contain" />
          </div>
        ) : (
          <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <Stethoscope className="size-7 text-white/80" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">Agende su cita en línea</p>
          {agenda ? (
            <h1 className="mt-0.5 text-xl font-semibold leading-tight text-white text-balance">{agenda.clinica}</h1>
          ) : (
            <Skeleton className="mt-1 h-6 w-48 bg-white/15" />
          )}
          {agenda?.direccion && (
            <p className="mt-1 flex items-start gap-1.5 text-sm text-white/70">
              <MapPin className="mt-0.5 size-3.5 shrink-0" />
              <span>{agenda.direccion}</span>
            </p>
          )}
        </div>
      </div>
    </header>
  )
}

function Paso({ numero, titulo, children, derecha }: { numero?: number; titulo: string; children: React.ReactNode; derecha?: React.ReactNode }) {
  return (
    <section className="border-b px-5 py-5 last:border-b-0">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-tinta">
          {numero !== undefined && <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{numero}</span>}
          {titulo}
        </h2>
        {derecha}
      </div>
      {children}
    </section>
  )
}

export function AgendarPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [agenda, setAgenda] = useState<AgendaPublica | null>(null)
  const zona = agenda?.zonaHoraria
  const [estado, setEstado] = useState<'cargando' | 'lista' | 'no-existe' | 'error'>('cargando')
  const [medicoId, setMedicoId] = useState<string | null>(null)
  const [dias, setDias] = useState<DiaDisponible[] | null>(null)
  const [diaSel, setDiaSel] = useState<string | null>(null)
  const [horaSel, setHoraSel] = useState<string | null>(null)
  const [datos, setDatos] = useState<Datos>(leerDatos)
  const [trampa, setTrampa] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hecha, setHecha] = useState<ReservaHecha | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    apiFetch<AgendaPublica>(`/api/v1/publico/agenda/${encodeURIComponent(slug)}`, { auth: false })
      .then((a) => {
        setAgenda(a)
        setEstado('lista')
        document.title = `Agendar cita · ${a.clinica}`
        if (a.medicos.length === 1) setMedicoId(a.medicos[0].id)
      })
      .catch((err) => setEstado(err instanceof ApiRequestError && err.status === 404 ? 'no-existe' : 'error'))
  }, [slug])

  function cargarHoras(id: string, mantenerDia = false) {
    setDias(null)
    apiFetch<DiaDisponible[]>(`/api/v1/publico/agenda/${encodeURIComponent(slug)}/disponibilidad?doctorId=${id}&dias=31`, { auth: false })
      .then((d) => {
        setDias(d)
        setDiaSel((actual) => (mantenerDia && actual && d.some((x) => x.fecha === actual) ? actual : (d[0]?.fecha ?? null)))
      })
      .catch(() => setDias([]))
  }

  useEffect(() => {
    if (!medicoId) return
    setHoraSel(null)
    cargarHoras(medicoId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicoId])

  useEffect(() => {
    if (horaSel) setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [horaSel])

  const medico = agenda?.medicos.find((m) => m.id === medicoId) ?? null
  const horasDelDia = useMemo(() => dias?.find((d) => d.fecha === diaSel)?.horas ?? [], [dias, diaSel])
  const grupos = useMemo(() => {
    const manana = horasDelDia.filter((h) => horaDelDiaSV(h, zona) < 12)
    const tarde = horasDelDia.filter((h) => horaDelDiaSV(h, zona) >= 12)
    return [
      { titulo: 'Mañana', horas: manana },
      { titulo: 'Tarde', horas: tarde },
    ].filter((g) => g.horas.length)
  }, [horasDelDia, zona])

  async function agendar(e: FormEvent) {
    e.preventDefault()
    if (!medicoId || !horaSel) return
    setEnviando(true)
    setError(null)
    try {
      const r = await apiFetch<ReservaHecha>(`/api/v1/publico/agenda/${encodeURIComponent(slug)}/citas`, {
        method: 'POST',
        auth: false,
        body: { doctorId: medicoId, fechaHora: horaSel, ...datos, motivo: datos.motivo || null, sitioWeb: trampa || null },
      })
      try {
        localStorage.setItem(RECORDAR, JSON.stringify({ nombre: datos.nombre, telefono: datos.telefono, email: datos.email }))
      } catch {
        /* navegador sin almacenamiento: no pasa nada */
      }
      setHecha(r)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      const mensaje = err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo agendar la cita.') : 'No se pudo conectar. Revise su internet e intente de nuevo.'
      setError(mensaje)
      if (err instanceof ApiRequestError && err.status === 409 && mensaje.includes('ocupar')) {
        setHoraSel(null)
        cargarHoras(medicoId, true)
      }
    } finally {
      setEnviando(false)
    }
  }

  if (estado === 'no-existe' || estado === 'error') {
    return (
      <div className="min-h-svh bg-carton">
        <Encabezado agenda={null} />
        <main className="mx-auto -mt-10 max-w-xl px-4 pb-10">
          <div className="rounded-xl border bg-card px-6 py-10 text-center shadow-sm">
            <CalendarX2 className="mx-auto size-10 text-muted-foreground" />
            <p className="mt-3 font-semibold text-tinta">{estado === 'no-existe' ? 'Esta agenda no está disponible' : 'No pudimos cargar la agenda'}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {estado === 'no-existe' ? 'Revise el enlace o comuníquese directamente con la clínica.' : 'Revise su conexión a internet y vuelva a intentarlo.'}
            </p>
          </div>
        </main>
      </div>
    )
  }

  if (hecha) {
    return (
      <div className="min-h-svh bg-carton">
        <Encabezado agenda={agenda} />
        <main className="mx-auto -mt-10 max-w-xl px-4 pb-12">
          <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-exito-suave text-exito">
                <Check className="size-7" strokeWidth={2.5} />
              </div>
              <h2 className="mt-4 text-xl font-semibold text-tinta">¡Listo, {datos.nombre.trim().split(/\s+/)[0]}! Su cita quedó agendada</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Le enviamos los datos a <span className="font-medium text-foreground">{hecha.email}</span>.
              </p>
            </div>
            <div className="mx-5 mb-5 rounded-lg border bg-carton/50 px-4 py-4">
              <p className="text-lg font-semibold text-tinta">{diaLargoSV(hecha.fechaHora, zona)}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[15px] text-tinta">
                <Clock className="size-4 text-muted-foreground" />
                {horaSV(hecha.fechaHora, zona)} · {hecha.doctor}
              </p>
              {hecha.direccion && (
                <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {hecha.direccion}
                </p>
              )}
            </div>
            <div className="mx-5 mb-5 flex gap-3 rounded-lg bg-info-suave/70 px-4 py-3 text-sm text-tinta">
              <CalendarCheck2 className="mt-0.5 size-4 shrink-0 text-info" />
              <p>La mañana de su cita le escribiremos a su correo para que confirme su asistencia con un toque.</p>
            </div>
            <div className="grid gap-2 border-t px-5 py-5 sm:grid-cols-2">
              <Button variant="outline" asChild>
                <a
                  href={enlaceGoogleCalendar({
                    titulo: `Cita con ${hecha.doctor}`,
                    inicio: hecha.fechaHora,
                    minutos: hecha.duracionMinutos,
                    lugar: [hecha.clinica, hecha.direccion].filter(Boolean).join(', '),
                    detalle: `Ver, confirmar o cancelar: ${window.location.origin}/cita/${hecha.token}`,
                  })}
                  target="_blank"
                  rel="noreferrer"
                >
                  <CalendarPlus />
                  Agregar a mi calendario
                </a>
              </Button>
              <Button asChild>
                <Link to={`/cita/${hecha.token}`}>Ver o cancelar mi cita</Link>
              </Button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const pasoHora = agenda && agenda.medicos.length > 1 ? 2 : undefined

  return (
    <div className="min-h-svh bg-carton">
      <Encabezado agenda={agenda} />
      <main className="mx-auto -mt-10 max-w-xl px-4 pb-12">
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          {estado === 'cargando' && (
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          )}

          {agenda && agenda.medicos.length === 0 && (
            <div className="px-6 py-10 text-center">
              <CalendarX2 className="mx-auto size-9 text-muted-foreground" />
              <p className="mt-3 font-semibold text-tinta">Por ahora no hay horarios en línea</p>
              {agenda.telefono && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Llame para agendar: <a className="font-medium text-primary" href={`tel:${agenda.telefono}`}>{agenda.telefono}</a>
                </p>
              )}
            </div>
          )}

          {agenda && agenda.medicos.length > 1 && (
            <Paso numero={1} titulo="¿Con quién desea su cita?">
              <div className="grid gap-2">
                {agenda.medicos.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMedicoId(m.id)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors',
                      medicoId === m.id ? 'border-primary bg-info-suave/60 ring-1 ring-primary' : 'hover:border-primary/40 hover:bg-carton/40',
                    )}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sidebar text-sm font-semibold text-white">{iniciales(m.nombre)}</span>
                    <span className="min-w-0">
                      <span className="block font-medium text-tinta">{m.nombre}</span>
                      {m.especialidad && <span className="block text-sm text-muted-foreground">{m.especialidad}</span>}
                    </span>
                    {medicoId === m.id && <Check className="ml-auto size-5 text-primary" />}
                  </button>
                ))}
              </div>
            </Paso>
          )}

          {medico && (
            <Paso
              numero={pasoHora}
              titulo="Elija día y hora"
              derecha={agenda && agenda.medicos.length === 1 ? <span className="truncate text-sm text-muted-foreground">{medico.nombre}</span> : null}
            >
              {dias === null && (
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-[74px] w-[62px] shrink-0 rounded-lg" />
                    ))}
                  </div>
                  <Skeleton className="h-24 w-full" />
                </div>
              )}
              {dias?.length === 0 && (
                <p className="rounded-lg bg-carton/60 px-4 py-5 text-center text-sm text-muted-foreground">
                  No quedan horas libres en las próximas semanas.
                  {agenda?.telefono && (
                    <>
                      {' '}Llame a la clínica: <a className="font-medium text-primary" href={`tel:${agenda.telefono}`}>{agenda.telefono}</a>
                    </>
                  )}
                </p>
              )}
              {dias && dias.length > 0 && (
                <>
                  <div className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
                    {dias.map((d) => {
                      const f = fechaDeDia(d.fecha)
                      const activo = d.fecha === diaSel
                      return (
                        <button
                          key={d.fecha}
                          type="button"
                          onClick={() => {
                            setDiaSel(d.fecha)
                            setHoraSel(null)
                          }}
                          className={cn(
                            'flex w-[62px] shrink-0 snap-start flex-col items-center rounded-lg border py-2 transition-colors',
                            activo ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/50',
                          )}
                        >
                          <span className={cn('text-[11px] font-semibold uppercase tracking-wide', activo ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                            {f.toLocaleDateString('es-SV', { weekday: 'short' }).replace('.', '')}
                          </span>
                          <span className="text-xl font-semibold leading-tight">{f.getDate()}</span>
                          <span className={cn('text-[11px]', activo ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                            {f.toLocaleDateString('es-SV', { month: 'short' }).replace('.', '')}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  {diaSel && <p className="mt-4 text-sm font-medium text-tinta">{diaLargoSV(fechaDeDia(diaSel).toISOString(), zona)}</p>}
                  <div className="mt-2 flex flex-col gap-3">
                    {grupos.map((g) => (
                      <div key={g.titulo}>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{g.titulo}</p>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {g.horas.map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => setHoraSel(h)}
                              className={cn(
                                'rounded-md border py-2.5 text-sm font-medium tabular-nums transition-colors',
                                horaSel === h ? 'border-primary bg-primary text-primary-foreground' : 'text-tinta hover:border-primary/50 hover:bg-info-suave/40',
                              )}
                            >
                              {horaSV(h, zona)}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Paso>
          )}

          {medico && horaSel && (
            <form ref={formRef} onSubmit={agendar} className="scroll-mt-4 border-t bg-carton/30 px-5 py-5">
              <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-tinta">
                    {diaLargoSV(horaSel, zona)} · {horaSV(horaSel, zona)}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{medico.nombre}</p>
                </div>
                <button type="button" onClick={() => setHoraSel(null)} className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary">
                  <ChevronLeft className="size-4" />
                  Cambiar
                </button>
              </div>
              <h2 className="mb-3 text-[15px] font-semibold text-tinta">Sus datos</h2>
              <div className="grid gap-3.5">
                <div className="grid gap-1.5">
                  <Label htmlFor="nombre">Nombre completo del paciente</Label>
                  <Input id="nombre" required minLength={3} maxLength={120} autoComplete="name" value={datos.nombre} onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="telefono">WhatsApp</Label>
                  <Input id="telefono" required inputMode="tel" autoComplete="tel" placeholder={paisDe(agenda?.pais).telefonoEjemplo} value={datos.telefono} onChange={(e) => setDatos((d) => ({ ...d, telefono: e.target.value }))} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="email">Correo electrónico</Label>
                  <Input id="email" required type="email" autoComplete="email" placeholder="nombre@correo.com" value={datos.email} onChange={(e) => setDatos((d) => ({ ...d, email: e.target.value }))} />
                  <p className="text-xs text-muted-foreground">Aquí le llegan los datos de la cita y el aviso para confirmarla.</p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="motivo">
                    Motivo <span className="font-normal text-muted-foreground">(opcional)</span>
                  </Label>
                  <Input id="motivo" maxLength={200} placeholder="Ej. control, fiebre, vacunas" value={datos.motivo} onChange={(e) => setDatos((d) => ({ ...d, motivo: e.target.value }))} />
                </div>
                {/* campo trampa: invisible para personas, los robots lo llenan */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
                  <label htmlFor="sitio-web">Sitio web</label>
                  <input id="sitio-web" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} />
                </div>
              </div>
              {error && <p className="mt-4 rounded-md bg-peligro-suave px-3 py-2 text-sm text-destructive">{error}</p>}
              <Button type="submit" size="lg" className="mt-5 h-12 w-full text-[15px]" disabled={enviando}>
                {enviando ? 'Agendando…' : `Agendar para las ${horaSV(horaSel, zona)}`}
              </Button>
            </form>
          )}
        </div>

        {agenda?.telefono && (
          <p className="mt-5 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <Phone className="size-3.5" />
            ¿Prefiere llamar? <a href={`tel:${agenda.telefono}`} className="font-medium text-primary">{agenda.telefono}</a>
          </p>
        )}
        <p className="mt-3 text-center text-xs text-muted-foreground/80">Agenda en línea por GoRam Clinic</p>
      </main>
    </div>
  )
}
