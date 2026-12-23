import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { MarcaGoRam } from '@/components/marca'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { paisDe } from '@/lib/pais'
import { DIAS_PRUEBA, diasRestantes } from '@/lib/prueba'
import { enlaceWhatsApp, telefonoWhatsApp } from '@/lib/whatsapp'
import { toast } from 'sonner'
import { EmbudoRegistro } from '@/components/admin/embudo-registro'
import { Ban, Banknote, CheckCircle2, Clock, Copy, Gift, History, LogOut, MoreHorizontal, RotateCcw, Search, Tag, Users } from 'lucide-react'

interface Clinica {
  id: string
  nombre: string
  nit: string
  tipoPractica: string
  estadoClinica: 'ACTIVO' | 'SUSPENDIDO'
  registradaEn: string
  adminNombre: string | null
  adminEmail: string | null
  telefono: string | null
  plan: string | null
  precioMensual: number | null
  estadoSuscripcion: string | null
  requierePago: boolean
  proximaFechaCobro: string | null
  ultimoPagoEn: string | null
  usuarios: number
  pacientes: number
  consultas30Dias: number
  codigoReferido: string
  /** lo que gana por cada invitada que paga */
  premioReferido: number
  saldoBilletera: number
  invitadas: number
  invitadasPagadas: number
  invitadaPor: string | null
  /** precioMensual es pactado con GoRam; precioPlan es el de lista */
  precioEspecial: boolean
  precioPlan: number | null
  /** tarjeta afiliada al cobro automatico de Wompi */
  cobroAutomatico: boolean
  pais: string
  /** prueba gratis de 7 dias (campana); null si entro pagando */
  pruebaHasta: string | null
  /** citas agendadas en total */
  citas: number
}

interface Resumen {
  clinicas: number
  activas: number
  porCobrar: number
  suspendidas: number
  ingresoMensual: number
  nuevasEsteMes: number
  cobradoEsteMes: number
  /** gastos de operar GoRam al mes (los anuales repartidos en 12) */
  gastoMensual: number
  gananciaMensual: number
}

interface Gasto {
  id: string
  concepto: string
  monto: number
  frecuencia: 'MENSUAL' | 'ANUAL'
  alMes: number
}

interface PagoAdmin {
  id: string
  monto: number
  metodo: string
  estado: string
  referencia: string | null
  creadoEn: string
}

type Filtro = 'todas' | 'activas' | 'cobrar' | 'suspendidas'

/** la cuenta de demostracion (DemoSeedService.EMAIL): el resumen no la cuenta */
const CORREO_DEMO = 'consultorio.demo@goram.sv'

const dinero = (n: number) => `$${Number(n).toLocaleString('es-SV', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

type EstadoPrueba = 'activa' | 'vencida' | 'pago'

/** Estado de una clinica que entro por la prueba gratis; null si entro pagando. */
function estadoPrueba(c: Clinica): EstadoPrueba | null {
  if (!c.pruebaHasta) return null
  if (c.ultimoPagoEn) return 'pago'
  return new Date(c.pruebaHasta).getTime() > Date.now() ? 'activa' : 'vencida'
}

const diaDePrueba = (c: Clinica) => Math.min(DIAS_PRUEBA, DIAS_PRUEBA - diasRestantes(c.pruebaHasta!) + 1)

function estadoDe(c: Clinica): { etiqueta: string; tono: 'exito' | 'aviso' | 'peligro' } {
  if (c.estadoClinica === 'SUSPENDIDO') return { etiqueta: 'Suspendida por GoRam', tono: 'peligro' }
  if (estadoPrueba(c) === 'activa') return { etiqueta: `En prueba · día ${diaDePrueba(c)} de ${DIAS_PRUEBA}`, tono: 'aviso' }
  if (estadoPrueba(c) === 'vencida') return { etiqueta: 'Prueba vencida', tono: 'aviso' }
  if (c.estadoSuscripcion === 'SUSPENDIDA') return { etiqueta: 'Suspendida por falta de pago', tono: 'peligro' }
  if (c.requierePago) return { etiqueta: c.ultimoPagoEn ? 'Pago vencido' : 'Esperando primer pago', tono: 'aviso' }
  if (c.estadoSuscripcion === 'PENDIENTE_PAGO') return { etiqueta: 'En gracia', tono: 'aviso' }
  return { etiqueta: 'Al día', tono: 'exito' }
}

const TONOS = {
  exito: 'bg-exito-suave text-exito ring-exito/20',
  aviso: 'bg-aviso-suave text-[color-mix(in_oklch,var(--aviso),black_35%)] ring-aviso/25',
  peligro: 'bg-peligro-suave text-destructive ring-destructive/20',
}

/** Panel del dueño de GoRam: clinicas, cobros y estado. */
export function AdminPage() {
  const { sesion, logout } = useAuth()
  const [clinicas, setClinicas] = useState<Clinica[] | null>(null)
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [busqueda, setBusqueda] = useState('')
  const [cobrar, setCobrar] = useState<Clinica | null>(null)
  const [historial, setHistorial] = useState<{ clinica: Clinica; pagos: PagoAdmin[] | null } | null>(null)
  const [premio, setPremio] = useState<Clinica | null>(null)
  const [precio, setPrecio] = useState<Clinica | null>(null)

  async function cargar() {
    try {
      const [c, r] = await Promise.all([apiFetch<Clinica[]>('/api/v1/admin/clinicas'), apiFetch<Resumen>('/api/v1/admin/resumen')])
      setClinicas(c)
      setResumen(r)
    } catch {
      toast.error('No se pudo cargar el panel')
    }
  }

  useEffect(() => {
    document.title = 'Administración · GoRam Clinic'
    cargar()
  }, [])

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return (clinicas ?? []).filter((c) => {
      const e = estadoDe(c)
      const pasa =
        filtro === 'todas' ||
        (filtro === 'activas' && e.tono === 'exito') ||
        (filtro === 'cobrar' && e.tono === 'aviso') ||
        (filtro === 'suspendidas' && e.tono === 'peligro')
      return pasa && (!q || [c.nombre, c.nit, c.adminEmail, c.adminNombre, c.telefono].some((v) => v?.toLowerCase().includes(q)))
    })
  }, [clinicas, filtro, busqueda])

  async function cambiarEstado(c: Clinica, activa: boolean) {
    try {
      const nueva = await apiFetch<Clinica>(`/api/v1/admin/clinicas/${c.id}/estado`, { method: 'POST', body: { activa } })
      setClinicas((l) => l?.map((x) => (x.id === c.id ? nueva : x)) ?? null)
      toast.success(activa ? `${c.nombre} puede volver a ingresar` : `${c.nombre} quedó suspendida`)
      apiFetch<Resumen>('/api/v1/admin/resumen').then(setResumen).catch(() => {})
    } catch {
      toast.error('No se pudo cambiar el estado')
    }
  }

  async function verPagos(c: Clinica) {
    setHistorial({ clinica: c, pagos: null })
    try {
      const pagos = await apiFetch<PagoAdmin[]>(`/api/v1/admin/clinicas/${c.id}/pagos`)
      setHistorial({ clinica: c, pagos })
    } catch {
      setHistorial({ clinica: c, pagos: [] })
    }
  }

  const filtros: { id: Filtro; etiqueta: string; cuenta: number | undefined }[] = [
    { id: 'todas', etiqueta: 'Todas', cuenta: resumen?.clinicas },
    { id: 'activas', etiqueta: 'Al día', cuenta: resumen?.activas },
    { id: 'cobrar', etiqueta: 'Por cobrar', cuenta: resumen?.porCobrar },
    { id: 'suspendidas', etiqueta: 'Suspendidas', cuenta: resumen?.suspendidas },
  ]

  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-30 border-b bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 md:px-8">
          <MarcaGoRam />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-sidebar-accent-foreground">GoRam Clinic</p>
            <p className="text-xs text-sidebar-foreground/70">Administración</p>
          </div>
          <span className="hidden text-sm text-sidebar-foreground/80 sm:block">{sesion?.email}</span>
          <Button variant="ghost" size="sm" onClick={logout} className="text-sidebar-foreground hover:bg-white/10 hover:text-white">
            <LogOut />
            Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1320px] flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.015em] text-tinta">Clínicas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Quién está activo, quién debe y cuánto entra cada mes.</p>
        </div>

        {/* resumen como libro contable: una sola franja, sin tarjetas de metricas. Sin la cuenta demo. */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
          {(
            [
              ['Entra cada mes', resumen ? dinero(resumen.ingresoMensual) : null, 'Suma de las mensualidades al día', null],
              ['Gastos del mes', resumen ? dinero(resumen.gastoMensual) : null, 'Servidor, dominio y demás (los anuales ÷ 12)', null],
              [
                'Ganancia del mes',
                resumen ? dinero(resumen.gananciaMensual) : null,
                'Lo que entra menos los gastos',
                resumen ? (resumen.gananciaMensual >= 0 ? 'text-exito' : 'text-destructive') : null,
              ],
              ['Cobrado este mes', resumen ? dinero(resumen.cobradoEsteMes) : null, 'Pagos recibidos desde el día 1', null],
              ['Clínicas al día', resumen ? `${resumen.activas} de ${resumen.clinicas}` : null, `${resumen?.nuevasEsteMes ?? 0} nuevas este mes`, null],
              ['Por cobrar', resumen ? String(resumen.porCobrar) : null, 'Sin pagar o con el pago vencido', null],
            ] as const
          ).map(([titulo, valor, detalle, tono]) => (
            <div key={titulo} className="bg-card px-4 py-3.5 sm:px-5">
              <dt className="text-xs font-medium text-muted-foreground">{titulo}</dt>
              <dd className={cn('mt-1 text-xl font-semibold text-tinta tabular-nums', tono)}>{valor ?? <Skeleton className="h-7 w-24" />}</dd>
              <dd className="mt-0.5 text-xs text-muted-foreground">{detalle}</dd>
            </div>
          ))}
        </dl>

        <EmbudoRegistro />
        {clinicas && <PruebasSeccion clinicas={clinicas} />}

        <GastosSeccion onCambio={() => apiFetch<Resumen>('/api/v1/admin/resumen').then(setResumen).catch(() => {})} />

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Filtrar clínicas">
            {filtros.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  filtro === f.id ? 'bg-card text-tinta shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {f.etiqueta}
                {f.cuenta !== undefined && <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{f.cuenta}</span>}
              </button>
            ))}
          </div>
          <div className="relative md:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, NIT o correo…" className="pl-9" />
          </div>
        </div>

        {clinicas === null ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : visibles.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-card px-5 py-12 text-center">
            <p className="font-medium text-tinta">{clinicas.length === 0 ? 'Todavía no hay clínicas registradas' : 'Ninguna clínica coincide'}</p>
            <p className="mt-1 text-sm text-muted-foreground">{clinicas.length === 0 ? 'Cuando un consultorio se registre aparecerá aquí.' : 'Pruebe con otro filtro o búsqueda.'}</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-lg border bg-card">
            {visibles.map((c) => {
              const e = estadoDe(c)
              return (
                <li key={c.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-tinta" title={paisDe(c.pais).nombre}>
                        <span className="mr-1.5" aria-hidden="true">{paisDe(c.pais).bandera}</span>
                        {c.nombre}
                      </p>
                      {c.adminEmail === CORREO_DEMO && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Demo · no cuenta en las cifras</span>
                      )}
                      <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', TONOS[e.tono])}>
                        {e.tono === 'exito' ? <CheckCircle2 className="size-3" /> : e.tono === 'aviso' ? <Clock className="size-3" /> : <Ban className="size-3" />}
                        {e.etiqueta}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {[c.adminNombre, c.adminEmail, c.telefono].filter(Boolean).join(' · ')}
                    </p>
                    {(c.invitadas > 0 || c.saldoBilletera > 0 || c.invitadaPor) && (
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {c.invitadaPor && <span>Invitada por {c.invitadaPor}</span>}
                        {c.invitadas > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Gift className="size-3" />
                            Invitó {c.invitadas} · {c.invitadasPagadas === 1 ? '1 pagó' : `${c.invitadasPagadas} pagaron`}
                          </span>
                        )}
                        {c.saldoBilletera > 0 && <span className="tabular-nums">Saldo {dinero(c.saldoBilletera)}</span>}
                      </p>
                    )}
                  </div>
                  <dl className="grid grid-cols-3 gap-x-6 gap-y-1 text-sm sm:grid-cols-4 lg:w-[34rem] lg:shrink-0">
                    <div>
                      <dt className="text-xs text-muted-foreground">Plan</dt>
                      <dd className="font-medium text-tinta">
                        {c.plan ?? '—'}
                        {c.precioMensual !== null && (
                          <span className={cn('ml-1 font-normal tabular-nums', c.precioEspecial ? 'text-primary' : 'text-muted-foreground')} title={c.precioEspecial ? 'Precio especial' : undefined}>
                            ${Number(c.precioMensual).toFixed(0)}
                            {c.precioEspecial && ' ★'}
                          </span>
                        )}
                        {c.cobroAutomatico && (
                          <span className="ml-1.5 rounded bg-exito/10 px-1 py-px text-[10px] font-semibold tracking-wide text-exito uppercase" title="Cobro automático con Wompi activo">
                            Auto
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Próximo cobro</dt>
                      <dd className="text-tinta tabular-nums">{fecha(c.proximaFechaCobro)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Uso (30 días)</dt>
                      <dd className="text-tinta tabular-nums">{c.consultas30Dias} consultas</dd>
                    </div>
                    <div className="hidden sm:block">
                      <dt className="text-xs text-muted-foreground">Pacientes</dt>
                      <dd className="inline-flex items-center gap-1 text-tinta tabular-nums">
                        <Users className="size-3.5 text-muted-foreground" />
                        {c.pacientes}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex gap-2 lg:shrink-0">
                    {e.tono !== 'exito' && c.estadoClinica === 'ACTIVO' && (
                      <Button size="sm" onClick={() => setCobrar(c)}>
                        <Banknote />
                        Registrar pago
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon-sm" aria-label={`Más acciones para ${c.nombre}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem onSelect={() => setCobrar(c)}>
                          <Banknote />
                          Registrar pago
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => verPagos(c)}>
                          <History />
                          Ver pagos
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setPremio(c)}>
                          <Gift />
                          Premio por invitar · {dinero(c.premioReferido)}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setPrecio(c)} disabled={c.precioMensual === null}>
                          <Tag />
                          Precio especial{c.precioEspecial && c.precioMensual !== null ? ` · ${dinero(c.precioMensual)}` : ''}
                        </DropdownMenuItem>
                        {c.adminEmail && (
                          <DropdownMenuItem onSelect={() => navigator.clipboard.writeText(c.adminEmail!).then(() => toast.success('Correo copiado'))}>
                            <Copy />
                            Copiar correo
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        {c.estadoClinica === 'ACTIVO' ? (
                          <DropdownMenuItem variant="destructive" onSelect={() => cambiarEstado(c, false)}>
                            <Ban />
                            Suspender acceso
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onSelect={() => cambiarEstado(c, true)}>
                            <RotateCcw />
                            Reactivar acceso
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>

      <PagoManualDialog
        clinica={cobrar}
        onCerrar={() => setCobrar(null)}
        onGuardado={(nueva) => {
          setClinicas((l) => l?.map((x) => (x.id === nueva.id ? nueva : x)) ?? null)
          apiFetch<Resumen>('/api/v1/admin/resumen').then(setResumen).catch(() => {})
        }}
      />

      <PremioDialog
        clinica={premio}
        onCerrar={() => setPremio(null)}
        onGuardado={(nueva) => setClinicas((l) => l?.map((x) => (x.id === nueva.id ? nueva : x)) ?? null)}
      />

      <PrecioDialog
        clinica={precio}
        onCerrar={() => setPrecio(null)}
        onGuardado={(nueva) => {
          setClinicas((l) => l?.map((x) => (x.id === nueva.id ? nueva : x)) ?? null)
          apiFetch<Resumen>('/api/v1/admin/resumen').then(setResumen).catch(() => {})
        }}
      />

      <Dialog open={historial !== null} onOpenChange={(a) => !a && setHistorial(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Pagos de {historial?.clinica.nombre}</DialogTitle>
            <DialogDescription>Del más reciente al más antiguo.</DialogDescription>
          </DialogHeader>
          {historial?.pagos === null ? (
            <Skeleton className="h-24" />
          ) : historial?.pagos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Esta clínica todavía no tiene pagos.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {historial?.pagos.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-tinta">{fecha(p.creadoEn)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.metodo === 'MANUAL'
                        ? 'Registrado a mano'
                        : p.metodo === 'BILLETERA'
                          ? 'Cubierto con saldo de referidos'
                          : p.metodo === 'WOMPI'
                            ? p.estado === 'PENDIENTE'
                              ? 'Wompi · esperando pago'
                              : p.estado === 'FALLIDO'
                                ? 'Wompi · no se generó el enlace'
                                : 'Tarjeta · Wompi'
                            : p.metodo}{' '}
                      {p.referencia && `· ${p.referencia}`}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-semibold tabular-nums',
                      p.estado === 'EXITOSO' ? 'text-tinta' : p.estado === 'PENDIENTE' ? 'text-muted-foreground' : 'text-destructive line-through',
                    )}
                  >
                    {dinero(p.monto)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

const ESTADO_PRUEBA: Record<EstadoPrueba, { etiqueta: string; clase: string }> = {
  activa: { etiqueta: 'Activa', clase: TONOS.aviso },
  vencida: { etiqueta: 'Vencida', clase: TONOS.peligro },
  pago: { etiqueta: 'Pagó', clase: TONOS.exito },
}

/** Clinicas que entraron por la prueba gratis de la campana: para darles seguimiento por telefono. */
function PruebasSeccion({ clinicas }: { clinicas: Clinica[] }) {
  const enPrueba = clinicas.filter((c) => c.pruebaHasta)
  if (enPrueba.length === 0) return null
  const cuenta = (e: EstadoPrueba) => enPrueba.filter((c) => estadoPrueba(c) === e).length
  return (
    <section className="rounded-lg border bg-card" aria-labelledby="pruebas-titulo">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <h2 id="pruebas-titulo" className="font-semibold text-tinta">
          Clínicas en prueba gratis
        </h2>
        <p className="text-xs text-muted-foreground tabular-nums">
          {cuenta('activa')} en prueba · {cuenta('vencida')} vencidas · {cuenta('pago')} pagaron
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium sm:px-5">Clínica</th>
              <th className="px-3 py-2 font-medium">Teléfono</th>
              <th className="px-3 py-2 font-medium">Día de prueba</th>
              <th className="px-3 py-2 font-medium">Uso</th>
              <th className="px-4 py-2 font-medium sm:px-5">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {enPrueba.map((c) => {
              const e = estadoPrueba(c)!
              const pais = paisDe(c.pais)
              const wa = telefonoWhatsApp(c.telefono, pais.prefijo, pais.digitosTelefono)
              return (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 sm:px-5">
                    <p className="font-medium text-tinta">{c.nombre}</p>
                    <p className="text-xs text-muted-foreground">{[c.adminNombre, fecha(c.registradaEn)].filter(Boolean).join(' · ')}</p>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {c.telefono ? (
                      wa ? (
                        <a
                          href={enlaceWhatsApp(wa, `Hola ${c.adminNombre ?? ''}, le saluda el equipo de GoRam Clinic. ¿Cómo le va con su prueba gratis?`)}
                          target="_blank"
                          rel="noopener"
                          className="text-primary hover:underline"
                        >
                          {c.telefono}
                        </a>
                      ) : (
                        c.telefono
                      )
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{e === 'activa' ? `${diaDePrueba(c)} de ${DIAS_PRUEBA}` : e === 'vencida' ? `Venció ${fecha(c.pruebaHasta)}` : '—'}</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {c.citas} {c.citas === 1 ? 'cita' : 'citas'} · {c.pacientes} {c.pacientes === 1 ? 'expediente' : 'expedientes'}
                  </td>
                  <td className="px-4 py-2.5 sm:px-5">
                    <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', ESTADO_PRUEBA[e].clase)}>{ESTADO_PRUEBA[e].etiqueta}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const FRECUENCIA = { MENSUAL: 'al mes', ANUAL: 'al año' } as const

/** Gastos de operar GoRam (servidor, dominio...): se restan del ingreso para la ganancia del mes. */
function GastosSeccion({ onCambio }: { onCambio: () => void }) {
  const [gastos, setGastos] = useState<Gasto[] | null>(null)
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [frecuencia, setFrecuencia] = useState<Gasto['frecuencia']>('MENSUAL')
  const [enviando, setEnviando] = useState(false)

  async function cargar() {
    try {
      setGastos(await apiFetch<Gasto[]>('/api/v1/admin/gastos'))
    } catch {
      setGastos([])
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  function limpiar() {
    setEditando(null)
    setConcepto('')
    setMonto('')
    setFrecuencia('MENSUAL')
  }

  function editar(g: Gasto) {
    setEditando(g.id)
    setConcepto(g.concepto)
    setMonto(Number(g.monto).toFixed(2))
    setFrecuencia(g.frecuencia)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const body = { concepto: concepto.trim(), monto: Number(monto), frecuencia }
      if (editando) await apiFetch(`/api/v1/admin/gastos/${editando}`, { method: 'PUT', body })
      else await apiFetch('/api/v1/admin/gastos', { method: 'POST', body })
      toast.success(editando ? 'Gasto actualizado' : 'Gasto agregado')
      limpiar()
      await cargar()
      onCambio()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar el gasto') : 'No hay conexión con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  async function borrar(g: Gasto) {
    if (!window.confirm(`¿Quitar "${g.concepto}" de los gastos?`)) return
    try {
      await apiFetch(`/api/v1/admin/gastos/${g.id}`, { method: 'DELETE' })
      if (editando === g.id) limpiar()
      await cargar()
      onCambio()
    } catch {
      toast.error('No se pudo quitar el gasto')
    }
  }

  const total = (gastos ?? []).reduce((s, g) => s + Number(g.alMes), 0)

  return (
    <section className="rounded-lg border bg-card">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
      >
        <span>
          <span className="font-semibold text-tinta">Gastos del sistema</span>
          <span className="ml-2 text-sm text-muted-foreground">
            {gastos ? `${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'} · ${dinero(total)} al mes` : 'Cargando…'}
          </span>
        </span>
        <span className="text-sm font-medium text-primary">{abierto ? 'Ocultar' : 'Ver y editar'}</span>
      </button>

      {abierto && (
        <div className="flex flex-col gap-4 border-t px-4 py-4 sm:px-5">
          {gastos && gastos.length > 0 && (
            <ul className="flex flex-col divide-y">
              {gastos.map((g) => (
                <li key={g.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5', editando === g.id && 'opacity-60')}>
                  <span className="min-w-0 flex-1 font-medium text-tinta">{g.concepto}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {dinero(g.monto)} {FRECUENCIA[g.frecuencia]}
                    {g.frecuencia === 'ANUAL' && <> · {dinero(g.alMes)} al mes</>}
                  </span>
                  <span className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => editar(g)}>
                      Editar
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => borrar(g)}>
                      Quitar
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {gastos?.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay gastos registrados.</p>}

          <form onSubmit={guardar} className="grid gap-3 rounded-md bg-muted/50 p-3 sm:grid-cols-[minmax(0,1fr)_8rem_9rem_auto] sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gasto-concepto">{editando ? 'Editar gasto' : 'Nuevo gasto'}</Label>
              <Input id="gasto-concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej. Servidor, dominio, Brevo…" maxLength={120} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gasto-monto">Monto ($)</Label>
              <Input id="gasto-monto" type="number" inputMode="decimal" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gasto-frecuencia">Se paga</Label>
              <select
                id="gasto-frecuencia"
                value={frecuencia}
                onChange={(e) => setFrecuencia(e.target.value as Gasto['frecuencia'])}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="MENSUAL">Cada mes</option>
                <option value="ANUAL">Cada año</option>
              </select>
            </div>
            <div className="flex gap-2">
              {editando && (
                <Button type="button" variant="ghost" onClick={limpiar}>
                  Cancelar
                </Button>
              )}
              <Button type="submit" disabled={enviando}>
                {editando ? 'Guardar' : 'Agregar'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

/** Cuanto recibe esta clinica en su billetera por cada invitada que paga su primer mes. */
function PremioDialog({ clinica, onCerrar, onGuardado }: { clinica: Clinica | null; onCerrar: () => void; onGuardado: (c: Clinica) => void }) {
  const [monto, setMonto] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (clinica) setMonto(Number(clinica.premioReferido).toFixed(2))
  }, [clinica])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!clinica) return
    setEnviando(true)
    try {
      const nueva = await apiFetch<Clinica>(`/api/v1/admin/clinicas/${clinica.id}/premio-referido`, { method: 'POST', body: { monto: Number(monto) } })
      toast.success(`${clinica.nombre} recibirá ${dinero(nueva.premioReferido)} por cada invitada que pague`)
      onGuardado(nueva)
      onCerrar()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={clinica !== null} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar}>
          <DialogHeader>
            <DialogTitle>Premio por invitar</DialogTitle>
            <DialogDescription>
              Lo que recibe {clinica?.nombre} en su billetera cada vez que una clínica invitada paga su primer mes. Aplica a los pagos que
              vengan desde ahora.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-4">
            <Label htmlFor="premio">Monto por invitada</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
              <Input id="premio" type="number" inputMode="decimal" min={0} max={100} step="0.01" required value={monto} onChange={(e) => setMonto(e.target.value)} className="pl-7 tabular-nums" />
            </div>
            <div className="flex gap-2">
              {[3, 5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonto(m.toFixed(2))}
                  className={cn('rounded-md border px-3 py-1 text-xs font-medium transition-colors', Number(monto) === m ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary/40')}
                >
                  {dinero(m)}
                </button>
              ))}
            </div>
            {clinica && (
              <p className="text-xs text-muted-foreground">
                Su enlace: <span className="font-mono">/registro?ref={clinica.codigoReferido}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Mensualidad pactada con una clinica (amigos, convenios). Vacio = precio del plan. */
function PrecioDialog({ clinica, onCerrar, onGuardado }: { clinica: Clinica | null; onCerrar: () => void; onGuardado: (c: Clinica) => void }) {
  const [monto, setMonto] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (clinica) setMonto(clinica.precioEspecial && clinica.precioMensual !== null ? Number(clinica.precioMensual).toFixed(2) : '')
  }, [clinica])

  async function enviar(valor: number | null) {
    if (!clinica) return
    setEnviando(true)
    try {
      const nueva = await apiFetch<Clinica>(`/api/v1/admin/clinicas/${clinica.id}/precio-especial`, { method: 'POST', body: { monto: valor } })
      toast.success(
        nueva.precioEspecial
          ? `${clinica.nombre} pagará ${dinero(nueva.precioMensual ?? 0)} al mes`
          : `${clinica.nombre} vuelve al precio normal (${dinero(nueva.precioMensual ?? 0)})`,
      )
      onGuardado(nueva)
      onCerrar()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={clinica !== null} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            enviar(monto.trim() === '' ? null : Number(monto))
          }}
        >
          <DialogHeader>
            <DialogTitle>Precio especial</DialogTitle>
            <DialogDescription>
              Mensualidad pactada con {clinica?.nombre}. El plan {clinica?.plan} cuesta {dinero(clinica?.precioPlan ?? 0)}; con precio especial se
              cobra este monto desde su próximo pago. Si la clínica cambia de plan, vuelve al precio normal.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-4">
            <Label htmlFor="precio-especial">Mensualidad</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
              <Input
                id="precio-especial"
                type="number"
                inputMode="decimal"
                min={0}
                max={1000}
                step="0.01"
                placeholder={clinica?.precioPlan !== null && clinica?.precioPlan !== undefined ? Number(clinica.precioPlan).toFixed(2) : ''}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="pl-7 tabular-nums"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {clinica?.precioEspecial ? (
              <Button type="button" variant="ghost" disabled={enviando} onClick={() => enviar(null)}>
                Quitar precio especial
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={onCerrar}>
                Cancelar
              </Button>
            )}
            <Button type="submit" disabled={enviando || monto.trim() === ''}>
              {enviando ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PagoManualDialog({ clinica, onCerrar, onGuardado }: { clinica: Clinica | null; onCerrar: () => void; onGuardado: (c: Clinica) => void }) {
  const [meses, setMeses] = useState(1)
  const [referencia, setReferencia] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (clinica) {
      setMeses(1)
      setReferencia('')
    }
  }, [clinica])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!clinica) return
    setEnviando(true)
    try {
      const nueva = await apiFetch<Clinica>(`/api/v1/admin/clinicas/${clinica.id}/pago-manual`, { method: 'POST', body: { meses, referencia } })
      toast.success(`${clinica.nombre} quedó al día hasta el ${fecha(nueva.proximaFechaCobro)}`)
      onGuardado(nueva)
      onCerrar()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo registrar el pago') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  const total = clinica?.precioMensual ? Number(clinica.precioMensual) * meses : 0

  return (
    <Dialog open={clinica !== null} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar}>
          <DialogHeader>
            <DialogTitle>Registrar pago</DialogTitle>
            <DialogDescription>
              Para pagos recibidos por transferencia o en efectivo. {clinica?.nombre} quedará activa de inmediato.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label>Meses pagados</Label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMeses(m)}
                    aria-pressed={meses === m}
                    className={cn('rounded-md border py-2 text-sm font-medium transition-colors', meses === m ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary/40')}
                  >
                    {m === 1 ? '1 mes' : `${m} meses`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="referencia">Referencia</Label>
              <Input id="referencia" maxLength={200} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ej. Transferencia Banco Agrícola n.º 0042" />
            </div>
            <div className="flex items-baseline justify-between rounded-md bg-muted/60 px-3 py-2.5 text-sm">
              <span className="text-muted-foreground">
                {clinica?.plan} · {meses === 1 ? '1 mes' : `${meses} meses`}
              </span>
              <span className="text-base font-semibold text-tinta tabular-nums">{dinero(total)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Registrando…' : 'Registrar pago'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
