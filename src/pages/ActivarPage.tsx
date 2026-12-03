import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import type { CobroAutomaticoEstado, PagoResponse, PlanResponse, SuscripcionResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { cn } from '@/lib/utils'
import { ArrowRight, Check, CreditCard, Loader2, LogOut, Lock, Mail } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './LoginPage.css'

const CORREO = 'soporte@goramsv.com'

function incluye(p: PlanResponse) {
  return [
    p.limiteDoctores === null ? 'Médicos sin límite' : p.limiteDoctores === 1 ? '1 médico' : `Hasta ${p.limiteDoctores} médicos`,
    p.limiteUsuarios === null ? 'Usuarios sin límite' : `${p.limiteUsuarios} usuarios en total`,
    'Agenda, expedientes, consultas y recetas con QR',
    'Dictado de consultas y avisos en su teléfono',
    ...(p.incluyeAgendaEnLinea ? ['Agenda en línea: sus pacientes se agendan y confirman solos'] : []),
  ]
}

/**
 * Sin dias de prueba: al registrarse (o si la mensualidad no se pudo cobrar)
 * la clinica llega aqui y activa su suscripcion antes de usar el sistema.
 */
export function ActivarPage() {
  const { sesion, logout } = useAuth()
  const navigate = useNavigate()
  const [suscripcion, setSuscripcion] = useState<SuscripcionResponse | null>(null)
  const [planes, setPlanes] = useState<PlanResponse[]>([])
  const [elegido, setElegido] = useState<string | null>(null)
  const [pagando, setPagando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [listo, setListo] = useState(false)
  const [automatico, setAutomatico] = useState<CobroAutomaticoEstado | null>(null)
  const esAdmin = sesion?.rol === 'ADMIN_CLINICA'

  useEffect(() => {
    document.title = 'Activar suscripción · GoRam Clinic'
    Promise.all([apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual'), apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })])
      .then(([s, p]) => {
        if (!s.requierePago) {
          navigate('/panel', { replace: true })
          return
        }
        setSuscripcion(s)
        setPlanes(p)
        setElegido(s.planCodigo)
        apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico').then(setAutomatico).catch(() => setAutomatico(null))
      })
      .catch(() => setError('No se pudo cargar su suscripción. Revise su conexión y recargue la página.'))
  }, [navigate])

  useEffect(() => {
    if (!listo) return
    const t = setTimeout(() => navigate('/panel', { replace: true }), 1400)
    return () => clearTimeout(t)
  }, [listo, navigate])

  const plan = planes.find((p) => p.codigo === elegido) ?? null
  // el plan actual puede tener un precio pactado con GoRam
  const precioDe = (p: PlanResponse) => Number(suscripcion && p.codigo === suscripcion.planCodigo ? suscripcion.precioMensual : p.precioMensual)
  const reactivar = suscripcion?.estado === 'SUSPENDIDA'

  // el tiempo que el doctor pasa en Wompi: esta pestaña espera el primer cobro
  useEffect(() => {
    if (!automatico?.activo || listo) return
    let vueltas = 0
    const t = setInterval(async () => {
      vueltas++
      try {
        const s = await apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual')
        if (!s.requierePago) {
          setListo(true)
          return
        }
        if (vueltas % 3 === 0) setAutomatico(await apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico'))
      } catch {
        // sin conexion un momento: se reintenta en la siguiente vuelta
      }
    }, 5000)
    return () => clearInterval(t)
  }, [automatico?.activo, listo])

  /** Un solo paso: la tarjeta se afilia en Wompi y se cobra cada mes. */
  async function ponerTarjeta() {
    if (!suscripcion || !plan) return
    // se abre ya (en el clic) para que el navegador no lo bloquee; la direccion llega despues
    const ventana = window.open('', '_blank')
    setPagando(true)
    setError(null)
    try {
      if (plan.codigo !== suscripcion.planCodigo) {
        await apiFetch('/api/v1/suscripciones/cambiar-plan', { method: 'POST', body: { planCodigo: plan.codigo } })
        setSuscripcion(await apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual'))
      }
      const e = await apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico', { method: 'POST' })
      setAutomatico(e)
      if (!e.url) throw new Error('sin enlace')
      if (ventana) ventana.location.href = e.url
      else window.location.assign(e.url)
    } catch (err) {
      ventana?.close()
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo abrir el pago') : 'No hay conexión con el servidor. Intente de nuevo.')
    } finally {
      setPagando(false)
    }
  }

  async function pagar() {
    if (!suscripcion || !plan) return
    setPagando(true)
    setError(null)
    try {
      if (plan.codigo !== suscripcion.planCodigo) {
        await apiFetch('/api/v1/suscripciones/cambiar-plan', { method: 'POST', body: { planCodigo: plan.codigo } })
      }
      const pago = await apiFetch<PagoResponse>('/api/v1/suscripciones/pagar', { method: 'POST' })
      if (pago.estado === 'EXITOSO') {
        setListo(true)
      } else if (pago.estado === 'PENDIENTE' && pago.enlacePago) {
        // Wompi cobra en su propia pagina y regresa a /pago-wompi
        window.location.assign(pago.enlacePago)
        return
      } else {
        setError(pago.mensaje ?? 'El pago no se pudo procesar. Revise los datos de su tarjeta e intente de nuevo.')
      }
    } catch (err) {
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo procesar el pago') : 'No hay conexión con el servidor. Intente de nuevo.')
    } finally {
      setPagando(false)
    }
  }

  return (
    <div className="gx">
      <aside className="gx-escena">
        <img src="/landing/consulta-familia.webp" alt="" className="gx-foto" />
        <div className="gx-velo" aria-hidden="true" />
        <Link to="/" className="gx-marca" aria-label="GoRam Clinic, ir al inicio">
          <MarcaGoRam className="size-9" />
          <span>
            GoRam <b>Clinic</b>
          </span>
        </Link>
        <div className="gx-escena-texto">
          <h2>Un paso y su consultorio queda listo.</h2>
          <ul>
            <li>
              <CreditCard aria-hidden="true" />
              Pago con tarjeta seguro con Wompi
            </li>
            <li>
              <Check aria-hidden="true" />
              Cambie de plan cuando lo necesite
            </li>
            <li>
              <Lock aria-hidden="true" />
              La información de su clínica, solo suya
            </li>
          </ul>
        </div>
      </aside>

      <main className="gx-lado">
        <div className="gx-tarjeta">
          {/* sin gx-volver: ese estilo se oculta en el telefono y aqui es la unica salida */}
          <button
            type="button"
            onClick={logout}
            className="mb-8 inline-flex min-h-11 items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-medium text-[var(--gx-texto2)] hover:text-[var(--gx-azul)]"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Cerrar sesión
          </button>

          <h1>{reactivar ? 'Reactive su suscripción' : 'Active su consultorio'}</h1>
          <p className="gx-sub">
            {reactivar
              ? 'No pudimos cobrar su mensualidad. Pague para seguir usando el sistema; su información está intacta.'
              : `La cuenta de ${sesion?.clinicaNombre ?? 'su clínica'} ya está creada. Elija su plan y active su suscripción.`}
          </p>

          {!suscripcion && !error && (
            <div className="mt-8 flex items-center gap-2 text-sm text-[var(--gx-texto2)]">
              <Loader2 className="size-4 animate-spin" />
              Cargando su plan…
            </div>
          )}

          {suscripcion && esAdmin && (
            <div className="mt-8 flex flex-col gap-5">
              <div role="radiogroup" aria-label="Plan" className="grid gap-2">
                {planes.map((p) => {
                  const activo = p.codigo === elegido
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={activo}
                      onClick={() => setElegido(p.codigo)}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                        activo ? 'border-[var(--gx-azul)] bg-[#eef6fc] ring-1 ring-[var(--gx-azul)]' : 'border-[var(--gx-filete)] hover:border-[#9fb6cc]',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <span className={cn('grid size-5 place-items-center rounded-full border-2', activo ? 'border-[var(--gx-azul)]' : 'border-[#b6c4d3]')}>
                          {activo && <span className="size-2.5 rounded-full bg-[var(--gx-azul)]" />}
                        </span>
                        <span className="font-semibold text-[var(--gx-tinta)]">{p.nombre}</span>
                      </span>
                      <span className="font-semibold text-[var(--gx-tinta)] tabular-nums">
                        ${precioDe(p).toFixed(0)}
                        <span className="ml-1 text-sm font-normal text-[var(--gx-texto2)]">/mes</span>
                      </span>
                    </button>
                  )
                })}
              </div>

              {plan && (
                <ul className="grid gap-1.5 text-sm text-[var(--gx-texto2)]">
                  {incluye(plan).map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <Check className="size-4 shrink-0 text-[var(--gx-azul)]" />
                      {t}
                    </li>
                  ))}
                </ul>
              )}

              {error && (
                <p role="alert" className="gx-error">
                  {error}
                </p>
              )}

              {automatico?.activo && !listo && (
                <div role="status" aria-live="polite" className="flex gap-3 rounded-xl bg-[#eef6fc] px-4 py-3 text-sm text-[var(--gx-tinta)]">
                  <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-[var(--gx-azul)]" />
                  <div>
                    {automatico.afiliado ? (
                      <p>
                        <b>Su tarjeta ya quedó registrada.</b> En cuanto Wompi haga el cobro de ${Number(automatico.monto ?? 0).toFixed(2)}, su
                        consultorio se activa solo.
                      </p>
                    ) : (
                      <p>
                        <b>Termine de poner su tarjeta en la página de Wompi.</b> Esta pantalla se activa sola en cuanto Wompi confirme el pago.
                      </p>
                    )}
                    {automatico.url && (
                      <a href={automatico.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-medium text-[var(--gx-azul)] underline-offset-2 hover:underline">
                        Abrir Wompi de nuevo
                      </a>
                    )}
                  </div>
                </div>
              )}

              {plan && precioDe(plan) === 0 ? (
                <button type="button" className="gx-boton" disabled={pagando || listo} onClick={pagar}>
                  {pagando ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Activando…
                    </>
                  ) : (
                    <>
                      Activar mi consultorio · sin costo
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              ) : (
              <>
              <button type="button" className="gx-boton" disabled={pagando || !plan || listo} onClick={ponerTarjeta}>
                {pagando ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Abriendo el pago seguro…
                  </>
                ) : (
                  <>
                    Pagar con mi tarjeta · ${plan ? precioDe(plan).toFixed(2) : ''} al mes
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <p className="text-center text-xs leading-relaxed text-[var(--gx-texto2)]">
                Ponga su tarjeta una sola vez en la página segura de Wompi (Banco Agrícola). Se cobra sola cada mes y puede cancelarlo cuando
                quiera desde Suscripción.
              </p>
              <button
                type="button"
                onClick={pagar}
                disabled={pagando || !plan || listo}
                className="self-center border-0 bg-transparent p-0 text-xs text-[var(--gx-texto2)] underline underline-offset-2 hover:text-[var(--gx-azul)]"
              >
                Prefiero pagar solo este mes
              </button>
              </>
              )}
            </div>
          )}

          {suscripcion && !esAdmin && (
            <p className="mt-8 rounded-xl bg-[var(--gx-niebla)] px-4 py-3 text-sm text-[var(--gx-tinta)]">
              La suscripción de su clínica está pendiente de pago. Pida al administrador que la active para seguir usando el sistema.
            </p>
          )}

          {error && !suscripcion && (
            <p role="alert" className="gx-error mt-8">
              {error}
            </p>
          )}

          <p className="gx-registro flex items-center gap-2">
            <Mail className="size-4" />
            ¿Dudas con su pago? <a href={`mailto:${CORREO}`}>{CORREO}</a>
          </p>
        </div>
      </main>

      {listo && (
        <div className="gx-bienvenida" role="status" aria-live="polite">
          <MarcaGoRam className="gx-bienvenida-marca" />
          <p className="gx-bienvenida-saludo">¡Su consultorio está activo!</p>
          <p className="gx-bienvenida-sub">Preparando su hoja del día…</p>
          <span className="gx-bienvenida-barra" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
