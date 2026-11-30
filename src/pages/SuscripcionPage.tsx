import { useEffect, useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { BilleteraResponse, PagoResponse, PlanResponse, SuscripcionResponse } from '@/types'
import { enlaceDeInvitacion } from '@/lib/referido'
import { PageHeader, Seccion } from '@/components/page-header'
import { EstadoChip } from '@/components/estado-chip'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Check, Copy, MessageCircle, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'

const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString('es-SV', { day: 'numeric', month: 'long', year: 'numeric' })
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' })
const dinero = (n: number) => `$${Number(n).toFixed(2)}`

function mensajePagoExitoso(pago: PagoResponse) {
  if (pago.cubiertoBilletera > 0 && pago.monto > 0) {
    return `Pago listo: ${dinero(pago.cubiertoBilletera)} de su billetera y ${dinero(pago.monto)} a su tarjeta`
  }
  if (pago.cubiertoBilletera > 0) return `Este mes lo cubrió su billetera de referidos (${dinero(pago.cubiertoBilletera)})`
  return 'Pago procesado, suscripción activa'
}

/** Programa de referidos: su enlace, su saldo y quién se ha registrado con él. */
function InviteYGane({ billetera }: { billetera: BilleteraResponse }) {
  const enlace = enlaceDeInvitacion(billetera.codigo)
  const premio = dinero(billetera.premioPorInvitada)
  const mensaje = `Le recomiendo GoRam Clinic: agenda, expedientes, recetas y facturas de su consultorio en un solo lugar. Regístrese con mi enlace: ${enlace}`
  const pagadas = billetera.invitadas.filter((i) => i.premiadaEn).length

  function copiar() {
    navigator.clipboard
      .writeText(enlace)
      .then(() => toast.success('Enlace copiado'))
      .catch(() => toast.error('No se pudo copiar. Seleccione el enlace y cópielo a mano.'))
  }

  return (
    <Seccion titulo="Invite y gane">
      <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-lg border bg-card lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4 p-5">
          <div>
            <p className="font-semibold text-tinta">Recomiende GoRam Clinic a otros médicos</p>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">
              Por cada consultorio o clínica que se suscriba con su enlace, usted recibe{' '}
              <strong className="font-semibold text-tinta">{premio}</strong> en su billetera cuando pague su primer mes. El saldo se
              descuenta solo de su mensualidad.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center rounded-md border bg-muted/50 px-3 py-2">
              <span className="truncate font-mono text-[13px] text-tinta select-all">{enlace}</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={copiar} className="flex-1 sm:flex-none">
                <Copy />
                Copiar
              </Button>
              <Button asChild className="flex-1 sm:flex-none">
                <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle />
                  WhatsApp
                </a>
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-1 border-t bg-muted/30 p-5 lg:border-t-0 lg:border-l">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Wallet className="size-3.5" />
            Saldo en su billetera
          </p>
          <p className="text-3xl font-semibold tracking-[-0.02em] text-tinta tabular-nums">{dinero(billetera.saldo)}</p>
          <p className="text-sm text-muted-foreground">
            {billetera.saldo > 0
              ? billetera.proximoCobroTarjeta === 0
                ? 'Cubre por completo su próxima mensualidad.'
                : `Próxima mensualidad: ${dinero(billetera.precioPlan)} − ${dinero(billetera.saldo)} = ${dinero(billetera.proximoCobroTarjeta)} a su tarjeta.`
              : 'Cuando alguien pague con su enlace, el saldo aparece aquí.'}
          </p>
        </div>
      </div>

      {billetera.invitadas.length > 0 && (
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="flex items-baseline justify-between border-b px-5 py-3">
            <p className="text-sm font-semibold text-tinta">Registrados con su enlace</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {pagadas} de {billetera.invitadas.length} ya pagaron
            </p>
          </div>
          <ul className="divide-y">
            {billetera.invitadas.map((i) => (
              <li key={i.nombreClinica + i.registradaEn} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-tinta">{i.nombreClinica}</p>
                  <p className="text-xs text-muted-foreground">Se registró el {fechaCorta(i.registradaEn)}</p>
                </div>
                {i.premiadaEn ? (
                  <span className="shrink-0 font-semibold text-exito tabular-nums">+{dinero(i.monto ?? 0)}</span>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">Aún no paga</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {billetera.movimientos.some((m) => m.tipo === 'PAGO_MENSUALIDAD') && (
        <details className="group rounded-lg border bg-card">
          <summary className="cursor-pointer list-none px-5 py-3 text-sm font-medium text-tinta marker:hidden">
            Movimientos de su billetera
          </summary>
          <ul className="divide-y border-t">
            {billetera.movimientos.map((m, n) => (
              <li key={n} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-tinta">{m.descripcion}</p>
                  <p className="text-xs text-muted-foreground">{fechaCorta(m.creadoEn)}</p>
                </div>
                <span className={cn('shrink-0 font-medium tabular-nums', m.monto > 0 ? 'text-exito' : 'text-muted-foreground')}>
                  {m.monto > 0 ? '+' : '−'}
                  {dinero(Math.abs(m.monto))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Seccion>
  )
}

function caracteristicas(plan: PlanResponse) {
  return [
    plan.limiteDoctores === null ? 'Médicos ilimitados' : plan.limiteDoctores === 1 ? '1 médico' : `Hasta ${plan.limiteDoctores} médicos`,
    plan.limiteUsuarios === null ? 'Usuarios ilimitados' : `${plan.limiteUsuarios} usuarios en total`,
    plan.limitePacientes === null ? 'Pacientes ilimitados' : `Hasta ${plan.limitePacientes} pacientes`,
    plan.incluyeFacturacionElectronica ? 'Facturación electrónica DTE' : 'Factura interna',
  ]
}

export function SuscripcionPage() {
  const [suscripcion, setSuscripcion] = useState<SuscripcionResponse | null>(null)
  const [planes, setPlanes] = useState<PlanResponse[]>([])
  const [cargando, setCargando] = useState(true)
  const [pagando, setPagando] = useState(false)
  const [planElegido, setPlanElegido] = useState<PlanResponse | null>(null)
  const [cambiando, setCambiando] = useState(false)
  const [billetera, setBilletera] = useState<BilleteraResponse | null>(null)

  async function cargar() {
    setCargando(true)
    try {
      const [s, p] = await Promise.all([
        apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual'),
        apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false }),
      ])
      setSuscripcion(s)
      setPlanes(p)
      apiFetch<BilleteraResponse>('/api/v1/suscripciones/billetera').then(setBilletera).catch(() => setBilletera(null))
    } catch {
      toast.error('No se pudo cargar la suscripción')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  async function pagar() {
    setPagando(true)
    try {
      const pago = await apiFetch<PagoResponse>('/api/v1/suscripciones/pagar', { method: 'POST' })
      if (pago.estado === 'PENDIENTE' && pago.enlacePago) {
        // Wompi cobra en su propia pagina y regresa a /pago-wompi
        window.location.assign(pago.enlacePago)
        return
      }
      if (pago.estado === 'EXITOSO') toast.success(mensajePagoExitoso(pago))
      else toast.error(pago.mensaje ?? 'El pago no se pudo procesar. Revise su tarjeta e intente de nuevo.', { duration: 10000 })
      cargar()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo procesar el pago') : 'No se pudo conectar con el servidor')
    } finally {
      setPagando(false)
    }
  }

  async function cambiarPlan() {
    if (!planElegido) return
    setCambiando(true)
    try {
      await apiFetch('/api/v1/suscripciones/cambiar-plan', { method: 'POST', body: { planCodigo: planElegido.codigo } })
      toast.success(`Ahora está en el plan ${planElegido.nombre}`)
      setPlanElegido(null)
      cargar()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo cambiar el plan') : 'No se pudo conectar con el servidor')
      setPlanElegido(null)
    } finally {
      setCambiando(false)
    }
  }

  if (cargando && !suscripcion) {
    return <Skeleton className="h-64 w-full" />
  }

  if (!suscripcion) {
    return <p className="text-sm text-muted-foreground">No se encontró información de suscripción.</p>
  }

  const actual = planes.find((p) => p.codigo === suscripcion.planCodigo)

  return (
    <div className="flex flex-col gap-8">
      <PageHeader titulo="Suscripción" descripcion="Su plan de GoRam Clinic, su próximo cobro y los planes disponibles." />

      <Seccion titulo="Plan actual">
        <div className="flex flex-col gap-4 rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <p className="text-lg font-semibold text-tinta">Plan {suscripcion.planNombre}</p>
              <EstadoChip estado={suscripcion.estado} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {actual && `$${Number(suscripcion.precioMensual).toFixed(2)} al mes · `}
              Desde el {fechaLarga(suscripcion.fechaInicio)} · Próximo cobro el {fechaLarga(suscripcion.proximaFechaCobro)}
            </p>
            {suscripcion.precioEspecial && (
              <p className="mt-1 text-sm text-tinta">
                Precio especial para su clínica <span className="text-muted-foreground line-through tabular-nums">{dinero(suscripcion.precioPlan)}</span>{' '}
                <span className="font-semibold tabular-nums">{dinero(suscripcion.precioMensual)}</span>. Se mantiene mientras siga en este plan.
              </p>
            )}
            {billetera && billetera.saldo > 0 && (
              <p className="mt-1 text-sm text-exito">
                Con su saldo de referidos, a su tarjeta irán solo {dinero(billetera.proximoCobroTarjeta)}.
              </p>
            )}
          </div>
          {suscripcion.estado === 'PENDIENTE_PAGO' && (
            <Button onClick={pagar} disabled={pagando}>
              {pagando ? 'Procesando...' : 'Pagar ahora'}
            </Button>
          )}
        </div>
        {suscripcion.estado === 'SUSPENDIDA' && (
          <p role="alert" className="rounded-md bg-peligro-suave px-4 py-3 text-sm text-destructive">
            Su cuenta está suspendida por falta de pago. Realice el pago para reactivarla.
          </p>
        )}
      </Seccion>

      {billetera && <InviteYGane billetera={billetera} />}

      <Seccion titulo="Cambiar de plan">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {planes.map((plan) => {
            const esActual = plan.codigo === suscripcion.planCodigo
            return (
              <div
                key={plan.id}
                className={cn('flex flex-col rounded-lg border bg-card p-5', esActual && 'border-primary ring-1 ring-primary')}
              >
                <p className="font-semibold text-tinta">{plan.nombre}</p>
                <p className="mt-2 text-2xl font-semibold text-tinta [font-variant-numeric:tabular-nums]">
                  ${Number(plan.precioMensual).toFixed(0)}
                  <span className="text-sm font-normal text-muted-foreground"> /mes</span>
                </p>
                <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
                  {caracteristicas(plan).map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-exito" />
                      {c}
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-5"
                  variant={esActual ? 'outline' : 'default'}
                  disabled={esActual}
                  onClick={() => setPlanElegido(plan)}
                >
                  {esActual ? 'Su plan actual' : `Cambiar a ${plan.nombre}`}
                </Button>
              </div>
            )
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          El cambio se aplica de inmediato. El nuevo precio se cobra a partir de su próxima renovación.
        </p>
      </Seccion>

      <AlertDialog open={planElegido !== null} onOpenChange={(o) => !o && setPlanElegido(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cambiar al plan {planElegido?.nombre}</AlertDialogTitle>
            <AlertDialogDescription>
              Pagará ${Number(planElegido?.precioMensual ?? 0).toFixed(2)} al mes desde su próximo cobro (
              {fechaLarga(suscripcion.proximaFechaCobro)}). Los límites del nuevo plan aplican desde ahora.
              {suscripcion.precioEspecial && ' Su precio especial es solo para el plan actual: al cambiar, pagará el precio normal del nuevo plan.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={cambiarPlan} disabled={cambiando}>
              Confirmar cambio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
