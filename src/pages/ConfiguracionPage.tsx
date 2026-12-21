import { cn } from '@/lib/utils'
import { calcularTotales, etiquetaPrecio, EVENTO_MODO_IVA, MODOS_IVA, type ModoIva } from '@/lib/iva'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { prepararLogo } from '@/lib/imagen'
import { apiBlob, apiFetch, ApiRequestError } from '@/lib/api'
import type { ClinicaResponse, ServicioResponse } from '@/types'
import { PageHeader, Seccion } from '@/components/page-header'
import { EstadoChip } from '@/components/estado-chip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FarmaciasConfig } from '@/components/farmacias/farmacias-config'
import { HorarioEditor } from '@/components/agenda/horario-editor'
import { AgendaEnLineaConfigPanel } from '@/components/agenda/agenda-en-linea-config'
import { toast } from 'sonner'
import { paisDe } from '@/lib/pais'
import { useAuth } from '@/lib/auth-context'
import { Check, Download, ImageIcon, Pencil, Plus, Upload, X } from 'lucide-react'

const mensajeError = (err: unknown, porDefecto: string) =>
  err instanceof ApiRequestError ? (err.body?.message ?? porDefecto) : 'No se pudo conectar con el servidor'

function LogoClinica({ logo, onCambio }: { logo: string | null; onCambio: (c: ClinicaResponse) => void }) {
  const archivoRef = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)

  async function enviar(valor: string | null) {
    setSubiendo(true)
    try {
      onCambio(await apiFetch<ClinicaResponse>('/api/v1/clinica/logo', { method: 'PUT', body: { logoImagen: valor } }))
      toast.success(valor ? 'Logo actualizado' : 'Logo quitado')
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudo guardar el logo'))
    } finally {
      setSubiendo(false)
      if (archivoRef.current) archivoRef.current.value = ''
    }
  }

  async function elegir(archivo: File | undefined) {
    if (!archivo) return
    try {
      await enviar(await prepararLogo(archivo))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer la imagen')
    }
  }

  return (
    <div className="mb-5 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center">
      <div className="flex h-20 w-40 shrink-0 items-center justify-center rounded-lg border border-dashed bg-white p-2">
        {logo ? <img src={logo} alt="Logo de la clínica" className="max-h-full max-w-full object-contain" /> : <ImageIcon className="size-7 text-slate-300" />}
      </div>
      <div className="flex flex-col gap-2">
        <div>
          <p className="text-sm font-medium text-tinta">Logo para recetas y documentos</p>
          <p className="text-xs text-muted-foreground">Sale en el membrete de recetas, constancias, referencias, incapacidades y facturas. PNG o JPG; mejor con fondo transparente o blanco.</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" disabled={subiendo} onClick={() => archivoRef.current?.click()}>
            <Upload />
            {logo ? 'Cambiar logo' : 'Subir logo'}
          </Button>
          {logo && (
            <Button type="button" variant="ghost" size="sm" disabled={subiendo} onClick={() => enviar(null)}>
              Quitar
            </Button>
          )}
        </div>
        <input ref={archivoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => elegir(e.target.files?.[0])} />
      </div>
    </div>
  )
}

function DatosClinica() {
  const [clinica, setClinica] = useState<ClinicaResponse | null>(null)
  const [valores, setValores] = useState({ nombre: '', nit: '', nrc: '', giro: '', telefono: '', direccion: '' })
  const [modoIva, setModoIva] = useState<ModoIva>('INCLUIDO')
  const [zonaHoraria, setZonaHoraria] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { actualizarZona } = useAuth()

  useEffect(() => {
    apiFetch<ClinicaResponse>('/api/v1/clinica')
      .then((c) => {
        setClinica(c)
        setValores({
          nombre: c.nombre,
          nit: c.nit ?? '',
          nrc: c.nrc ?? '',
          giro: c.giro ?? '',
          telefono: c.telefono ?? '',
          direccion: c.direccion ?? '',
        })
        setModoIva(c.modoIva)
        setZonaHoraria(c.zonaHoraria ?? '')
      })
      .catch(() => toast.error('No se pudieron cargar los datos de la clínica'))
  }, [])

  function campo(nombre: keyof typeof valores) {
    return { id: nombre, value: valores[nombre], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValores((v) => ({ ...v, [nombre]: e.target.value })) }
  }

  async function guardar(event: FormEvent) {
    event.preventDefault()
    setGuardando(true)
    try {
      const c = await apiFetch<ClinicaResponse>('/api/v1/clinica', { method: 'PUT', body: { ...valores, modoIva, zonaHoraria: zonaHoraria || null } })
      setClinica(c)
      actualizarZona(c.zonaHoraria ?? null)
      window.dispatchEvent(new CustomEvent(EVENTO_MODO_IVA, { detail: c.modoIva }))
      toast.success('Datos de la clínica guardados')
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudieron guardar los datos'))
    } finally {
      setGuardando(false)
    }
  }

  if (!clinica) {
    return <Skeleton className="h-64 w-full" />
  }

  const pais = paisDe(clinica.pais)
  const esSV = pais.codigo === 'SV'

  return (
    <form onSubmit={guardar} className="rounded-lg border bg-card p-5">
      <LogoClinica logo={clinica.logoImagen} onCambio={(c) => setClinica(c)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="nombre">{clinica.tipoPractica === 'INDIVIDUAL' ? 'Nombre del consultorio' : 'Nombre de la clínica'}</Label>
          <Input required {...campo('nombre')} />
        </div>
        <div className={cn('flex flex-col gap-2', !esSV && 'sm:col-span-2')}>
          <Label htmlFor="nit">{pais.nit}{esSV && ' (opcional)'}</Label>
          <Input required={!esSV} {...campo('nit')} />
        </div>
        {esSV && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="nrc">NRC</Label>
            <Input {...campo('nrc')} />
          </div>
        )}
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="giro">Giro o especialidad</Label>
          <Input placeholder="Ej. Servicios médicos de medicina general" {...campo('giro')} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="telefono">Teléfono</Label>
          <Input inputMode="tel" {...campo('telefono')} />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="direccion">Dirección</Label>
          <Input {...campo('direccion')} />
        </div>
        {pais.zonas.length > 1 && (
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="zonaHoraria">Zona horaria</Label>
            <select
              id="zonaHoraria"
              value={zonaHoraria || pais.zonas[0].id}
              onChange={(e) => setZonaHoraria(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {pais.zonas.map((z) => (
                <option key={z.id} value={z.id}>{z.nombre}</option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Se usa para la agenda, los recordatorios y el resumen del día.</p>
          </div>
        )}
      </div>
      <fieldset className="mt-6 flex flex-col gap-2 border-t pt-5">
        <legend className="mb-1 text-sm font-semibold text-tinta">IVA en sus cobros</legend>
        <p className="mb-1 text-xs text-muted-foreground">Si tiene dudas, confírmelo con su contador.</p>
        <div className="grid gap-2 md:grid-cols-3">
          {MODOS_IVA.map((m) => (
            <label
              key={m.valor}
              className={cn(
                'flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors',
                modoIva === m.valor ? 'border-primary bg-info-suave/60 ring-1 ring-primary' : 'hover:border-primary/40',
              )}
            >
              <input type="radio" name="modoIva" value={m.valor} checked={modoIva === m.valor} onChange={() => setModoIva(m.valor)} className="mt-0.5 size-4 accent-[var(--primary)]" />
              <span>
                <span className="block text-sm font-medium text-tinta">{m.titulo}</span>
                <span className="block text-xs leading-relaxed text-muted-foreground">{m.detalle}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Estos datos aparecen en el encabezado de recetas y facturas impresas.</p>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : 'Guardar datos'}
        </Button>
      </div>
    </form>
  )
}

function ServiciosTarifas() {
  const [servicios, setServicios] = useState<ServicioResponse[] | null>(null)
  const [nombre, setNombre] = useState('')
  const [precio, setPrecio] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [edicion, setEdicion] = useState({ nombre: '', precio: '' })
  const [ocupado, setOcupado] = useState(false)
  const [modoIva, setModoIva] = useState<ModoIva>('INCLUIDO')

  useEffect(() => {
    apiFetch<ClinicaResponse>('/api/v1/clinica')
      .then((c) => setModoIva(c.modoIva))
      .catch(() => {})
    const alCambiar = (e: Event) => setModoIva((e as CustomEvent<ModoIva>).detail)
    window.addEventListener(EVENTO_MODO_IVA, alCambiar)
    return () => window.removeEventListener(EVENTO_MODO_IVA, alCambiar)
  }, [])

  function cargar() {
    apiFetch<ServicioResponse[]>('/api/v1/servicios')
      .then(setServicios)
      .catch(() => toast.error('No se pudieron cargar los servicios'))
  }

  useEffect(cargar, [])

  async function agregar(event: FormEvent) {
    event.preventDefault()
    setOcupado(true)
    try {
      await apiFetch('/api/v1/servicios', { method: 'POST', body: { nombre, precio: Number(precio) } })
      setNombre('')
      setPrecio('')
      toast.success('Servicio agregado')
      cargar()
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudo agregar el servicio'))
    } finally {
      setOcupado(false)
    }
  }

  async function guardarEdicion(id: string) {
    setOcupado(true)
    try {
      await apiFetch(`/api/v1/servicios/${id}`, { method: 'PUT', body: { nombre: edicion.nombre, precio: Number(edicion.precio) } })
      setEditandoId(null)
      cargar()
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudo guardar el servicio'))
    } finally {
      setOcupado(false)
    }
  }

  async function cambiarActivo(servicio: ServicioResponse) {
    try {
      await apiFetch(`/api/v1/servicios/${servicio.id}/activo`, { method: 'PATCH', body: { activo: !servicio.activo } })
      cargar()
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudo actualizar el servicio'))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={agregar} className="grid gap-2 rounded-lg border bg-carton/50 p-3 sm:grid-cols-[minmax(0,1fr)_9rem_auto] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="servicio-nombre" className="text-xs">Servicio</Label>
          <Input id="servicio-nombre" required placeholder="Ej. Consulta general" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="servicio-precio" className="text-xs">{etiquetaPrecio(modoIva)}</Label>
          <Input id="servicio-precio" required type="number" min={0} step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} />
        </div>
        <Button type="submit" disabled={ocupado}>
          <Plus />
          Agregar
        </Button>
      </form>

      <div className="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Servicio</TableHead>
              <TableHead className="text-right">{etiquetaPrecio(modoIva)}</TableHead>
              <TableHead className="text-right">{modoIva === 'AGREGADO' ? 'El paciente paga' : modoIva === 'INCLUIDO' ? 'De eso, IVA' : ''}</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {servicios === null && (
              <TableRow>
                <TableCell colSpan={5}><Skeleton className="h-5 w-full" /></TableCell>
              </TableRow>
            )}
            {servicios?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                  Agregue sus servicios (consulta, control, procedimientos) para facturar con un clic.
                </TableCell>
              </TableRow>
            )}
            {servicios?.map((s) =>
              editandoId === s.id ? (
                <TableRow key={s.id}>
                  <TableCell><Input aria-label="Servicio" value={edicion.nombre} onChange={(e) => setEdicion((v) => ({ ...v, nombre: e.target.value }))} /></TableCell>
                  <TableCell><Input aria-label="Precio" type="number" min={0} step="0.01" className="ml-auto w-28 text-right" value={edicion.precio} onChange={(e) => setEdicion((v) => ({ ...v, precio: e.target.value }))} /></TableCell>
                  <TableCell />
                  <TableCell />
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" aria-label="Guardar" disabled={ocupado} onClick={() => guardarEdicion(s.id)}><Check /></Button>
                    <Button size="icon" variant="ghost" aria-label="Cancelar" onClick={() => setEditandoId(null)}><X /></Button>
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow key={s.id}>
                  <TableCell className="font-medium text-tinta">{s.nombre}</TableCell>
                  <TableCell className="text-right">${Number(s.precio).toFixed(2)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {modoIva === 'AGREGADO' ? `$${calcularTotales(Number(s.precio), 'AGREGADO').total.toFixed(2)}` : modoIva === 'INCLUIDO' ? `$${calcularTotales(Number(s.precio), 'INCLUIDO').iva.toFixed(2)}` : ''}
                  </TableCell>
                  <TableCell><EstadoChip estado={s.activo ? 'ACTIVO' : 'INACTIVO'} /></TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => { setEditandoId(s.id); setEdicion({ nombre: s.nombre, precio: String(s.precio) }) }}>
                      <Pencil />
                      Editar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => cambiarActivo(s)}>
                      {s.activo ? 'Desactivar' : 'Activar'}
                    </Button>
                  </TableCell>
                </TableRow>
              ),
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function SusDatos() {
  const [descargando, setDescargando] = useState(false)
  async function descargar() {
    setDescargando(true)
    try {
      const blob = await apiBlob('/api/v1/exportar/todo')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `goram-clinic-${new Date().toISOString().slice(0, 10)}.zip`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      toast.success('Descarga lista: ábrala y verá una hoja de Excel por cada tipo de dato')
    } catch {
      toast.error('No se pudo preparar la descarga. Intente de nuevo.')
    } finally {
      setDescargando(false)
    }
  }
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl">
        <p className="font-medium text-tinta">Su información es suya</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Descargue en un solo archivo todos sus pacientes, citas, consultas y facturas, en hojas que abren directo en Excel. Sirve como respaldo propio o para llevarse sus datos cuando lo necesite.
        </p>
      </div>
      <Button variant="outline" onClick={descargar} disabled={descargando} className="shrink-0">
        <Download />
        {descargando ? 'Preparando…' : 'Descargar todo'}
      </Button>
    </div>
  )
}

export function ConfiguracionPage() {
  useEffect(() => {
    const ancla = window.location.hash.slice(1)
    if (ancla) {
      setTimeout(() => document.getElementById(ancla)?.scrollIntoView({ behavior: 'smooth' }), 400)
    }
  }, [])
  return (
    <div className="flex flex-col gap-8">
      <PageHeader titulo="Configuración" descripcion="Datos de su clínica, horario de atención, agenda en línea, servicios que cobra y farmacias de referencia." />
      <Seccion titulo="Datos de la clínica">
        <DatosClinica />
      </Seccion>
      <div id="horario" className="scroll-mt-20">
        <Seccion titulo="Horario de atención">
          <HorarioEditor />
        </Seccion>
      </div>
      <div id="agenda-en-linea" className="scroll-mt-20">
        <Seccion titulo="Agenda en línea">
          <AgendaEnLineaConfigPanel />
        </Seccion>
      </div>
      <div id="servicios" className="scroll-mt-20">
        <Seccion titulo="Servicios y tarifas">
          <ServiciosTarifas />
        </Seccion>
      </div>
      <div id="farmacias" className="scroll-mt-20">
        <Seccion titulo="Farmacias de referencia">
          <FarmaciasConfig />
        </Seccion>
      </div>
      <div id="datos" className="scroll-mt-20">
        <Seccion titulo="Sus datos">
          <SusDatos />
        </Seccion>
      </div>
    </div>
  )
}
