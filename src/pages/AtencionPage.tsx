import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { aCie11 } from '@/lib/cie11'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { CitaResponse, ConsultaResponse, DiagnosticoItem, PacienteResponse, PlantillaConsulta, PlantillaConsultaDatos, RecetaItem } from '@/types'
import { edadDe, fechaLarga } from '@/lib/clinica'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { TextareaDictable } from '@/components/consultas/dictado'
import { PageHeader } from '@/components/page-header'
import { AvatarPaciente } from '@/components/avatar-paciente'
import { EstadoChip } from '@/components/estado-chip'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SIGNOS_VACIOS, SignosVitalesEditor, signosANumeros, signosATexto, type SignosTexto } from '@/components/consultas/signos-vitales-editor'
import { DiagnosticoEditor } from '@/components/consultas/diagnostico-editor'
import { RecetaEditor, detalleItem } from '@/components/consultas/receta-editor'
import { ArchivosPaciente } from '@/components/expediente/archivos-paciente'
import { WhatsAppBoton } from '@/components/whatsapp-boton'
import { mensajeIndicaciones } from '@/lib/whatsapp'
import { ExpedienteLateral } from '@/components/consultas/expediente-lateral'
import { ResumenConsulta } from '@/components/consultas/resumen-consulta'
import { ConsultarFarmaciasBoton } from '@/components/farmacias/farmacias'
import { FacturaFormDialog } from '@/components/facturas/factura-form-dialog'
import { toast } from 'sonner'
import { usePais } from '@/lib/pais'
import { useAuth } from '@/lib/auth-context'
import { NotaNom004 } from '@/components/consultas/nota-nom004'
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  FileBadge,
  FilePlus2,
  FileText,
  LayoutTemplate,
  Pencil,
  Printer,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react'

interface Formulario {
  motivoConsulta: string
  notas: string
  examenFisico: string
  signos: SignosTexto
  diagnosticos: DiagnosticoItem[]
  diagnostico: string
  recetaItems: RecetaItem[]
  receta: string
  indicaciones: string
  proximoControl: string
  pronostico: string
}

const VACIO: Formulario = {
  motivoConsulta: '',
  notas: '',
  examenFisico: '',
  signos: SIGNOS_VACIOS,
  diagnosticos: [],
  diagnostico: '',
  recetaItems: [],
  receta: '',
  indicaciones: '',
  proximoControl: '',
  pronostico: '',
}

const claveBorrador = (citaId: string) => `goram_borrador_consulta_${citaId}`

function desdeConsulta(c: ConsultaResponse): Formulario {
  return {
    motivoConsulta: c.motivoConsulta ?? '',
    notas: c.notas ?? '',
    examenFisico: c.examenFisico ?? '',
    signos: signosATexto(c),
    diagnosticos: c.diagnosticos,
    diagnostico: c.diagnostico ?? '',
    recetaItems: c.recetaItems.map((r) => ({ ...r, dosis: r.dosis ?? '', frecuencia: r.frecuencia ?? '', duracion: r.duracion ?? '', indicaciones: r.indicaciones ?? '' })),
    receta: c.receta ?? '',
    indicaciones: c.indicaciones ?? '',
    proximoControl: c.proximoControl ?? '',
    pronostico: c.pronostico ?? '',
  }
}

const nulo = (t: string | null | undefined) => (t && t.trim() ? t.trim() : null)

function sumarDias(dias: number) {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function abrirDocumento(tipo: 'receta' | 'constancia' | 'incapacidad' | 'referencia', citaId: string) {
  window.open(`/imprimir/${tipo}/${citaId}`, '_blank', 'noopener')
}

function Hoja({ titulo, descripcion, accion, children, className }: { titulo: string; descripcion?: string; accion?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-3 border-t px-4 py-5 first:border-t-0 sm:px-6', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[0.9375rem] font-semibold text-tinta">{titulo}</h2>
          {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
        </div>
        {accion}
      </div>
      {children}
    </section>
  )
}

function HojaOpcional({ titulo, conDatos, descripcion, accion, children }: {
  titulo: string
  conDatos: boolean
  descripcion?: string
  accion?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <details className="group border-t">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 hover:bg-accent/50 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm font-semibold text-tinta">
          {titulo}
          <span className="text-xs font-normal text-muted-foreground">{conDatos ? 'Con datos' : 'Opcional'}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-5 sm:px-6">
        {(descripcion || accion) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
            {accion}
          </div>
        )}
        {children}
      </div>
    </details>
  )
}

export function AtencionPage() {
  const { citaId } = useParams<{ citaId: string }>()
  const navigate = useNavigate()
  const [cita, setCita] = useState<CitaResponse | null>(null)
  const [paciente, setPaciente] = useState<PacienteResponse | null>(null)
  const [consulta, setConsulta] = useState<ConsultaResponse | null>(null)
  const [historial, setHistorial] = useState<ConsultaResponse[]>([])
  const [frecuentes, setFrecuentes] = useState<RecetaItem[]>([])
  const [plantillas, setPlantillas] = useState<PlantillaConsulta[]>([])
  const [cargando, setCargando] = useState(true)
  const [editando, setEditando] = useState(false)
  const [recienGuardada, setRecienGuardada] = useState(false)
  const [form, setForm] = useState<Formulario>(VACIO)
  const [enviando, setEnviando] = useState(false)
  const [mostrarErrorPresion, setMostrarErrorPresion] = useState(false)
  const [borradorGuardadoEn, setBorradorGuardadoEn] = useState<Date | null>(null)
  const [plantillaDialogo, setPlantillaDialogo] = useState(false)
  const [nombrePlantilla, setNombrePlantilla] = useState('')
  const [facturarAbierto, setFacturarAbierto] = useState(false)
  const pais = usePais()
  const { sesion } = useAuth()
  const recetaFoco = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)
  const sucio = useRef(false)

  useEffect(() => {
    if (!citaId) return
    let cancelado = false
    ;(async () => {
      setCargando(true)
      try {
        const c = await apiFetch<CitaResponse>(`/api/v1/citas/${citaId}`)
        const [p, h, f, pl] = await Promise.all([
          apiFetch<PacienteResponse>(`/api/v1/pacientes/${c.pacienteId}`),
          apiFetch<ConsultaResponse[]>(`/api/v1/consultas/por-paciente/${c.pacienteId}`),
          apiFetch<RecetaItem[]>('/api/v1/consultas/medicamentos-frecuentes').catch(() => []),
          apiFetch<PlantillaConsulta[]>('/api/v1/plantillas-consulta').catch(() => []),
        ])
        if (cancelado) return
        const actual = h.find((x) => x.citaId === citaId) ?? null
        // abrir la atencion de una cita de hoy la pasa a "En consulta"
        if (!actual && ['PROGRAMADA', 'CONFIRMADA', 'EN_ESPERA'].includes(c.estado) && new Date(c.fechaHora).toDateString() === new Date().toDateString()) {
          apiFetch<CitaResponse>(`/api/v1/citas/${c.id}/estado`, { method: 'PATCH', body: { estado: 'EN_CONSULTA' } })
            .then((nueva) => !cancelado && setCita(nueva))
            .catch(() => {})
        }
        setCita(c)
        setPaciente(p)
        setConsulta(actual)
        setHistorial(h.filter((x) => x.citaId !== citaId && x.citaFechaHora < c.fechaHora))
        setFrecuentes(f)
        setPlantillas(pl)

        const base = actual ? desdeConsulta(actual) : { ...VACIO, motivoConsulta: c.motivo ?? '' }
        let inicial = base
        let restaurado = false
        try {
          const crudo = localStorage.getItem(claveBorrador(citaId))
          if (crudo) {
            const b = JSON.parse(crudo) as { guardadoEn: string; form: Formulario }
            const referencia = actual ? (actual.actualizadoEn ?? actual.creadoEn) : null
            if (!actual?.firmadaEn && (!referencia || b.guardadoEn > referencia)) {
              inicial = { ...VACIO, ...b.form }
              restaurado = true
            } else {
              localStorage.removeItem(claveBorrador(citaId))
            }
          }
        } catch {
          // borrador ilegible: se ignora
        }
        setForm(inicial)
        setEditando(!actual || restaurado)
        if (restaurado) {
          toast('Recuperamos el borrador que quedó sin guardar', {
            action: {
              label: 'Descartar',
              onClick: () => {
                localStorage.removeItem(claveBorrador(citaId))
                setForm(base)
                setEditando(!actual)
              },
            },
          })
        }
      } catch (err) {
        toast.error(err instanceof ApiRequestError && err.status === 403 ? 'No tiene acceso a las notas clínicas' : 'No se pudo abrir la consulta')
        navigate('/consultas')
      } finally {
        if (!cancelado) setCargando(false)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [citaId, navigate])

  const actualizar = useCallback(<K extends keyof Formulario>(campo: K, valor: Formulario[K]) => {
    sucio.current = true
    setForm((f) => ({ ...f, [campo]: valor }))
  }, [])

  // borrador automatico: si se cierra la pestana o se va la luz, no se pierde nada
  useEffect(() => {
    if (!editando || !citaId || !sucio.current) return
    const t = setTimeout(() => {
      try {
        localStorage.setItem(claveBorrador(citaId), JSON.stringify({ guardadoEn: new Date().toISOString(), form }))
        setBorradorGuardadoEn(new Date())
      } catch {
        // almacenamiento lleno o bloqueado: el borrador es una ayuda, no un requisito
      }
    }, 700)
    return () => clearTimeout(t)
  }, [form, editando, citaId])

  // Ctrl+S / Cmd+S guarda
  useEffect(() => {
    if (!editando) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        formRef.current?.requestSubmit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editando])

  const edad = useMemo(() => (paciente ? edadDe(paciente.fechaNacimiento) : null), [paciente])

  function datosPlantilla(): PlantillaConsultaDatos {
    return {
      motivoConsulta: nulo(form.motivoConsulta),
      notas: nulo(form.notas),
      examenFisico: nulo(form.examenFisico),
      diagnosticos: form.diagnosticos,
      diagnostico: nulo(form.diagnostico),
      recetaItems: form.recetaItems.filter((r) => r.medicamento.trim()).map(limpiarItem),
      indicaciones: nulo(form.indicaciones),
    }
  }

  function aplicarPlantilla(p: PlantillaConsulta) {
    const d = p.datos
    const unir = (actual: string, nuevo: string | null) => (!nuevo ? actual : actual.trim() ? `${actual.trim()}\n${nuevo}` : nuevo)
    sucio.current = true
    setForm((f) => ({
      ...f,
      motivoConsulta: f.motivoConsulta.trim() ? f.motivoConsulta : (d.motivoConsulta ?? ''),
      notas: unir(f.notas, d.notas),
      examenFisico: unir(f.examenFisico, d.examenFisico),
      diagnosticos: [
        ...f.diagnosticos,
        ...d.diagnosticos.map(aCie11).filter((n) => !f.diagnosticos.some((x) => x.codigo === n.codigo && x.descripcion === n.descripcion)),
      ],
      diagnostico: unir(f.diagnostico, d.diagnostico),
      recetaItems: [...f.recetaItems.filter((r) => r.medicamento.trim()), ...d.recetaItems.map((r) => ({ ...r }))],
      indicaciones: unir(f.indicaciones, d.indicaciones),
    }))
    setEditando(true)
    toast.success(`Plantilla «${p.nombre}» aplicada`)
  }

  async function guardarPlantilla(e: FormEvent) {
    e.preventDefault()
    try {
      const nueva = await apiFetch<PlantillaConsulta>('/api/v1/plantillas-consulta', { method: 'POST', body: { nombre: nombrePlantilla.trim(), datos: datosPlantilla() } })
      setPlantillas((ps) => [...ps, nueva].sort((a, b) => a.nombre.localeCompare(b.nombre)))
      setPlantillaDialogo(false)
      setNombrePlantilla('')
      toast.success('Plantilla guardada; la encuentra en el menú Plantillas')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar la plantilla') : 'No se pudo conectar con el servidor')
    }
  }

  async function eliminarPlantilla(p: PlantillaConsulta) {
    try {
      await apiFetch(`/api/v1/plantillas-consulta/${p.id}`, { method: 'DELETE' })
      setPlantillas((ps) => ps.filter((x) => x.id !== p.id))
      toast.success(`Plantilla «${p.nombre}» eliminada`)
    } catch {
      toast.error('No se pudo eliminar la plantilla')
    }
  }

  async function guardar(e: { preventDefault(): void }, imprimirDespues = false) {
    e.preventDefault()
    if (!cita) return
    const s = signosANumeros(form.signos)
    if ((s.presionSistolica === null) !== (s.presionDiastolica === null)) {
      const panelSignos = formRef.current?.querySelector('#signos-vitales')?.closest('details')
      if (panelSignos) {
        panelSignos.open = true
        panelSignos.querySelector<HTMLInputElement>(s.presionSistolica === null
          ? '[aria-label="Presión sistólica"]'
          : '[aria-label="Presión diastólica"]')?.focus()
      }
      setMostrarErrorPresion(true)
      return
    }
    setMostrarErrorPresion(false)
    // la pestana de impresion se abre dentro del clic: si se abre despues de
    // esperar al servidor, el navegador la bloquea como ventana emergente
    const ventana = imprimirDespues ? window.open('', '_blank') : null
    setEnviando(true)
    const body = {
      citaId: cita.id,
      motivoConsulta: nulo(form.motivoConsulta),
      notas: nulo(form.notas),
      examenFisico: nulo(form.examenFisico),
      ...s,
      diagnosticos: form.diagnosticos,
      diagnostico: nulo(form.diagnostico),
      recetaItems: form.recetaItems.filter((r) => r.medicamento.trim()).map(limpiarItem),
      receta: nulo(form.receta),
      indicaciones: nulo(form.indicaciones),
      proximoControl: form.proximoControl || null,
      pronostico: nulo(form.pronostico),
    }
    try {
      const guardada = consulta
        ? await apiFetch<ConsultaResponse>(`/api/v1/consultas/${consulta.id}`, { method: 'PUT', body })
        : await apiFetch<ConsultaResponse>('/api/v1/consultas', { method: 'POST', body })
      localStorage.removeItem(claveBorrador(cita.id))
      sucio.current = false
      setBorradorGuardadoEn(null)
      setRecienGuardada(!consulta)
      setConsulta(guardada)
      setForm(desdeConsulta(guardada))
      setEditando(false)
      if (!consulta) setCita({ ...cita, estado: 'COMPLETADA' })
      toast.success(consulta ? 'Cambios guardados' : 'Consulta registrada; la cita quedó como atendida')
      if (ventana) ventana.location.href = `/imprimir/receta/${cita.id}?imprimir=1`
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      ventana?.close()
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'Revise los datos: hay un valor fuera de rango') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  if (cargando || !cita || !paciente) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-14 w-80" />
        <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
          <Skeleton className="h-96" />
          <Skeleton className="h-[32rem]" />
        </div>
      </div>
    )
  }

  const tieneReceta = (consulta?.recetaItems.length ?? 0) > 0 || !!consulta?.receta
  const anterior = historial[0] ?? null

  const menuDocumentos = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Printer />
          Documentos
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem disabled={!consulta || !tieneReceta} onSelect={() => abrirDocumento('receta', cita.id)}>
          <FileText />
          Receta médica
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!consulta} onSelect={() => abrirDocumento('constancia', cita.id)}>
          <FileBadge />
          Hacer constancia médica
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!consulta} onSelect={() => abrirDocumento('referencia', cita.id)}>
          <FileText />
          Hacer referencia médica
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!consulta} onSelect={() => abrirDocumento('incapacidad', cita.id)}>
          <FilePlus2 />
          Incapacidad médica
        </DropdownMenuItem>
        {!consulta && <p className="px-2 py-1.5 text-xs text-muted-foreground">Guarde la consulta para emitir documentos.</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const menuPlantillas = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <LayoutTemplate />
          Plantillas
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Usar una plantilla</DropdownMenuLabel>
        {plantillas.length === 0 && <p className="px-2 pb-2 text-xs text-muted-foreground">Todavía no tiene plantillas. Guarde una consulta típica para reutilizarla.</p>}
        {plantillas.map((p) => (
          <DropdownMenuItem key={p.id} onSelect={() => aplicarPlantilla(p)} className="group justify-between">
            <span className="truncate">{p.nombre}</span>
            <button
              type="button"
              aria-label={`Eliminar plantilla ${p.nombre}`}
              className="rounded p-1 text-muted-foreground opacity-60 group-hover:opacity-100 hover:bg-background hover:text-destructive"
              onClick={(ev) => {
                ev.preventDefault()
                ev.stopPropagation()
                eliminarPlantilla(p)
              }}
            >
              <Trash2 className="size-3.5" />
            </button>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setPlantillaDialogo(true)} disabled={!editando}>
          <BookmarkPlus />
          Guardar esta consulta como plantilla
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <PageHeader
        className={editando ? "gap-2 pb-3 sm:pb-4" : undefined}
        inicio={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Volver" className="-ml-2" onClick={() => navigate(-1)}>
              <ArrowLeft />
            </Button>
            <AvatarPaciente id={paciente.id} nombre={paciente.nombre} tamano="lg" />
          </div>
        }
        titulo={paciente.nombre}
        descripcion={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="first-letter:uppercase">
              {new Date(cita.fechaHora).toLocaleString('es-SV', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} · {cita.doctorNombre}
            </span>
            <EstadoChip estado={cita.estado} />
          </span>
        }
        acciones={
          <>
            {editando && menuPlantillas}
            {(!editando || consulta) && menuDocumentos}
            {!editando && consulta && !recienGuardada && (consulta.recetaItems.length > 0 || consulta.indicaciones) && (
              <WhatsAppBoton
                pacienteId={paciente.id}
                etiqueta="Indicaciones"
                mensaje={(p) =>
                  mensajeIndicaciones({
                    paciente: p.nombre,
                    doctor: cita.doctorNombre,
                    medicamentos: consulta.recetaItems.map((r) => ({ medicamento: r.medicamento, detalle: detalleItem(r) })),
                    indicaciones: consulta.indicaciones,
                    proximoControl: consulta.proximoControl,
                  })
                }
              />
            )}
            {!editando && (
              <>
                <Button variant="outline" onClick={() => setFacturarAbierto(true)}>
                  <Receipt />
                  Facturar
                </Button>
                {!consulta?.firmadaEn && (
                  <Button onClick={() => setEditando(true)}>
                    <Pencil />
                    Editar consulta
                  </Button>
                )}
              </>
            )}
          </>
        }
      />

      {recienGuardada && !editando && (
        <div className="flex flex-col gap-3 rounded-lg bg-exito-suave px-4 py-3 ring-1 ring-exito/20 ring-inset sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-medium text-exito">
            <CheckCircle2 className="size-5" />
            Consulta registrada. ¿Qué sigue?
          </p>
          <div className="flex flex-wrap gap-2">
            {tieneReceta && (
              <Button size="sm" onClick={() => abrirDocumento('receta', cita.id)}>
                <FileText />
                Ver y compartir receta
              </Button>
            )}
            {consulta && (consulta.recetaItems.length > 0 || consulta.indicaciones) && (
              <WhatsAppBoton
                size="sm"
                pacienteId={paciente.id}
                etiqueta="Enviar indicaciones"
                mensaje={(p) =>
                  mensajeIndicaciones({
                    paciente: p.nombre,
                    doctor: cita.doctorNombre,
                    medicamentos: consulta.recetaItems.map((r) => ({ medicamento: r.medicamento, detalle: detalleItem(r) })),
                    indicaciones: consulta.indicaciones,
                    proximoControl: consulta.proximoControl,
                  })
                }
              />
            )}
            <Button size="sm" variant="outline" onClick={() => setFacturarAbierto(true)}>
              <Receipt />
              Facturar consulta
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/panel">Volver a la hoja del día</Link>
            </Button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
          <ExpedienteLateral paciente={paciente} anteriores={historial} compacto={editando} />
          <div className="rounded-lg border bg-card p-4">
            <ArchivosPaciente pacienteId={paciente.id} titulo="Exámenes y fotos" compacto />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
        {!editando && consulta ? (
          <article className="rounded-lg border bg-card px-4 py-6 sm:px-8">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b pb-4">
              <h2 className="text-[0.9375rem] font-semibold text-tinta">Nota clínica</h2>
              <p className="text-xs text-muted-foreground">
                Registrada el {fechaLarga(consulta.creadoEn)}
                {consulta.actualizadoEn && ` · editada el ${fechaLarga(consulta.actualizadoEn)}`}
                {' · '}código <span className="font-mono">{consulta.codigoVerificacion}</span>
              </p>
            </div>
            <ResumenConsulta consulta={consulta} edad={edad} />
            {pais.nom004 && (
              <NotaNom004
                consulta={consulta}
                puedeFirmar={sesion?.usuarioId === cita.doctorId}
                onCambio={(c) => {
                  setConsulta(c)
                  setForm(desdeConsulta(c))
                }}
              />
            )}
          </article>
        ) : (
          <form
            ref={formRef}
            onSubmit={(e) => guardar(e)}
            onInvalidCapture={(e) => {
              const panel = (e.target as HTMLElement).closest('details')
              if (panel) panel.open = true
            }}
            className="relative rounded-lg border bg-card"
          >
            <Hoja titulo="Consulta por" className="py-3 sm:py-4">
              <TextareaDictable
                aria-label="Consulta por"
                rows={2}
                value={form.motivoConsulta}
                onValueChange={(v) => actualizar('motivoConsulta', v)}
                placeholder="¿Por qué consulta hoy? En palabras del paciente."
                className="text-[15px]"
              />
            </Hoja>

            <Hoja titulo="Presente enfermedad">
              <TextareaDictable
                aria-label="Presente enfermedad"
                id="notas"
                rows={3}
                value={form.notas}
                onValueChange={(v) => actualizar('notas', v)}
                placeholder="Inicio, evolución y características de los síntomas…"
                className="min-h-24 text-base [field-sizing:content]"
              />
            </Hoja>

            <HojaOpcional titulo="Signos vitales" conDatos={Object.values(form.signos).some(Boolean)} descripcion={anterior ? `Los valores de la consulta anterior (${new Date(anterior.citaFechaHora).toLocaleDateString('es-SV', { day: 'numeric', month: 'short' })}) se muestran debajo de cada campo.` : 'Los valores fuera de rango se marcan solos.'}>
              <div id="signos-vitales">
                {mostrarErrorPresion && Boolean(form.signos.presionSistolica) !== Boolean(form.signos.presionDiastolica) && (
                  <p role="alert" className="mb-3 rounded-lg bg-peligro-suave px-3 py-2 text-sm text-destructive">
                    Complete la presión arterial con los dos valores.
                  </p>
                )}
                <SignosVitalesEditor valor={form.signos} onChange={(v) => actualizar('signos', v)} edad={edad} anteriores={anterior} />
              </div>
            </HojaOpcional>

            <HojaOpcional titulo="Examen físico" conDatos={Boolean(form.examenFisico.trim())}>
              <TextareaDictable aria-label="Examen físico" id="examen" rows={3} value={form.examenFisico} onValueChange={(v) => actualizar('examenFisico', v)} placeholder="Hallazgos por sistemas…" />
            </HojaOpcional>

            <Hoja titulo="Diagnóstico">
              <DiagnosticoEditor valor={form.diagnosticos} onChange={(v) => actualizar('diagnosticos', v)} />
              <Textarea aria-label="Impresión clínica" rows={2} value={form.diagnostico} onChange={(e) => actualizar('diagnostico', e.target.value)} placeholder="Impresión clínica o comentario (opcional)" />
            </Hoja>

            <HojaOpcional
              titulo="Receta"
              conDatos={Boolean(form.receta.trim() || form.recetaItems.some((item) => item.medicamento.trim()))}
              descripcion="Sale impresa con su membrete, firma y un código QR de verificación."
              accion={<ConsultarFarmaciasBoton terminoInicial={() => form.recetaItems[recetaFoco.current]?.medicamento ?? form.recetaItems[0]?.medicamento ?? ''} />}
            >
              <RecetaEditor valor={form.recetaItems} onChange={(v) => actualizar('recetaItems', v)} frecuentes={frecuentes} onFoco={(i) => (recetaFoco.current = i)} />
              {form.receta && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="receta-texto" className="text-xs text-muted-foreground">Receta anterior (texto libre)</Label>
                  <Textarea id="receta-texto" rows={3} value={form.receta} onChange={(e) => actualizar('receta', e.target.value)} />
                </div>
              )}
            </HojaOpcional>

            {pais.nom004 && (
              <HojaOpcional titulo="Pronóstico" conDatos={Boolean(form.pronostico.trim())}>
                <TextareaDictable rows={2} value={form.pronostico} onValueChange={(v) => actualizar('pronostico', v)} placeholder="Ej. Bueno para la vida y la función; reservado a evolución" />
              </HojaOpcional>
            )}

            <HojaOpcional titulo="Indicaciones y próximo control" conDatos={Boolean(form.indicaciones.trim() || form.proximoControl)}>
              <TextareaDictable rows={3} value={form.indicaciones} onValueChange={(v) => actualizar('indicaciones', v)} placeholder="Dieta, reposo, signos de alarma, exámenes a realizar…" />
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor="control" className="mr-1 text-sm">Próximo control</Label>
                <Input id="control" type="date" value={form.proximoControl} min={form.proximoControl === consulta?.proximoControl ? undefined : sumarDias(0)} onChange={(e) => actualizar('proximoControl', e.target.value)} className="w-44" />
                {[
                  ['1 semana', 7],
                  ['2 semanas', 14],
                  ['1 mes', 30],
                  ['3 meses', 90],
                ].map(([etiqueta, dias]) => (
                  <Button key={etiqueta} type="button" size="sm" variant={form.proximoControl === sumarDias(dias as number) ? 'default' : 'outline'} onClick={() => actualizar('proximoControl', sumarDias(dias as number))}>
                    {etiqueta}
                  </Button>
                ))}
                {form.proximoControl && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => actualizar('proximoControl', '')}>
                    Quitar
                  </Button>
                )}
              </div>
            </HojaOpcional>

            <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-3 rounded-b-lg border-t md:bottom-0 bg-card/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-muted-foreground">
                {borradorGuardadoEn ? `Borrador guardado en este equipo a las ${borradorGuardadoEn.toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' })}` : 'Se guarda un borrador mientras escribe'}
                <span className="hidden md:inline"> · Ctrl+S / ⌘S para guardar</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {consulta && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      localStorage.removeItem(claveBorrador(cita.id))
                      sucio.current = false
                      setForm(desdeConsulta(consulta))
                      setEditando(false)
                    }}
                  >
                    Cancelar
                  </Button>
                )}
                <Button type="button" variant="outline" disabled={enviando || !form.recetaItems.some((r) => r.medicamento.trim())} onClick={(e) => guardar(e, true)}>
                  <Printer />
                  Guardar e imprimir receta
                </Button>
                <Button type="submit" disabled={enviando}>
                  <Save />
                  {enviando ? 'Guardando…' : consulta ? 'Guardar cambios' : 'Registrar consulta'}
                </Button>
              </div>
            </div>
          </form>
        )}
        </div>
      </div>

      <Dialog open={plantillaDialogo} onOpenChange={setPlantillaDialogo}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={guardarPlantilla}>
            <DialogHeader>
              <DialogTitle>Guardar como plantilla</DialogTitle>
              <DialogDescription>
                Se guardan el motivo, la evolución, el examen, los diagnósticos, la receta y las indicaciones. Los signos vitales no, porque son de cada paciente.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2 py-4">
              <Label htmlFor="nombre-plantilla">Nombre</Label>
              <Input id="nombre-plantilla" autoFocus required maxLength={120} value={nombrePlantilla} onChange={(e) => setNombrePlantilla(e.target.value)} placeholder="Ej. Control de hipertensión" />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setPlantillaDialogo(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!nombrePlantilla.trim()}>
                Guardar plantilla
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <FacturaFormDialog
        open={facturarAbierto}
        onOpenChange={setFacturarAbierto}
        pacientePreseleccionado={paciente.id}
        onGuardado={() => {
          setFacturarAbierto(false)
          toast.success('Factura registrada')
        }}
      />
    </div>
  )
}

function limpiarItem(r: RecetaItem): RecetaItem {
  return {
    medicamento: r.medicamento.trim(),
    dosis: nulo(r.dosis),
    frecuencia: nulo(r.frecuencia),
    duracion: nulo(r.duracion),
    indicaciones: nulo(r.indicaciones),
  }
}
