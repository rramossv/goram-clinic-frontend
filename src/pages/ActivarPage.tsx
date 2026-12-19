import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import type { PagoResponse, PlanResponse, PruebaResumen, SuscripcionResponse } from '@/types'
import { saludoMedico } from '@/lib/prueba'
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
 * Al registrarse por el flujo normal (o si la mensualidad no se pudo cobrar)
 * la clinica llega aqui y activa su suscripcion antes de usar el sistema.
 * Con prueba gratis llega al vencer el dia 7 (o antes, desde el banner): la
 * pantalla le muestra lo que ya hizo y el pago es el mismo de siempre.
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
  const [prueba, setPrueba] = useState<PruebaResumen | null>(null)
  const esAdmin = sesion?.rol === 'ADMIN_CLINICA'

  useEffect(() => {
    document.title = 'Activar suscripción · GoRam Clinic'
    Promise.all([apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual'), apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })])
      .then(([s, p]) => {
        // durante la prueba gratis se puede activar antes de que venza (boton del banner)
        if (!s.requierePago && !s.pruebaHasta) {
          navigate('/panel', { replace: true })
          return
        }
        if (s.pruebaHasta) {
          apiFetch<PruebaResumen>('/api/v1/suscripciones/prueba').then(setPrueba).catch(() => {})
        }
        setSuscripcion(s)
        // un consultorio ve los planes de consultorio y una clinica los de clinica
        // (el plan que ya tiene siempre aparece)
        const prefijo = sesion?.tipoPractica === 'INDIVIDUAL' ? 'CONSULTORIO' : sesion?.tipoPractica === 'CLINICA' ? 'CLINICA' : null
        setPlanes(prefijo ? p.filter((x) => x.codigo.startsWith(prefijo) || x.codigo === s.planCodigo) : p)
        setElegido(s.planCodigo)
      })
      .catch(() => setError('No se pudo cargar su suscripción. Revise su conexión y recargue la página.'))
  }, [navigate, sesion?.tipoPractica])

  useEffect(() => {
    if (!listo) return
    const t = setTimeout(() => navigate('/panel', { replace: true }), 1400)
    return () => clearTimeout(t)
  }, [listo, navigate])

  const plan = planes.find((p) => p.codigo === elegido) ?? null
  // el plan actual puede tener un precio pactado con GoRam
  const precioDe = (p: PlanResponse) => Number(suscripcion && p.codigo === suscripcion.planCodigo ? suscripcion.precioMensual : p.precioMensual)
  const enPrueba = !!suscripcion?.pruebaHasta
  const reactivar = suscripcion?.estado === 'SUSPENDIDA' && !enPrueba
  const nombre = saludoMedico(prueba?.nombreAdmin ?? sesion?.nombre)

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

          {enPrueba ? (
            <>
              <h1>{prueba?.vencida === false ? 'Active su plan cuando quiera' : 'Su prueba gratis terminó'}</h1>
              <p className="gx-sub">
                {prueba
                  ? `${nombre ? `${nombre}, en` : 'En'} ${prueba.vencida ? 'estos 7 días' : prueba.dia === 1 ? 'su primer día' : `sus ${prueba.dia} días de prueba`} agendó ${prueba.citas} ${prueba.citas === 1 ? 'cita' : 'citas'} y creó ${prueba.pacientes} ${prueba.pacientes === 1 ? 'expediente' : 'expedientes'}.`
                  : 'Cargando su resumen…'}
              </p>
              {prueba && (
                <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[var(--gx-filete)] bg-[var(--gx-filete)] text-center">
                  {(
                    [
                      [prueba.citas, prueba.citas === 1 ? 'cita' : 'citas'],
                      [prueba.pacientes, prueba.pacientes === 1 ? 'expediente' : 'expedientes'],
                      [prueba.recetas, prueba.recetas === 1 ? 'receta' : 'recetas'],
                    ] as const
                  ).map(([n, t]) => (
                    <div key={t} className="bg-white px-2 py-3">
                      <dt className="sr-only">{t}</dt>
                      <dd className="text-2xl font-semibold text-[var(--gx-tinta)] tabular-nums">{n}</dd>
                      <dd className="text-xs text-[var(--gx-texto2)]">{t}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="mt-4 flex items-start gap-2 text-sm text-[var(--gx-texto2)]">
                <Lock className="mt-0.5 size-4 shrink-0 text-[var(--gx-azul)]" aria-hidden="true" />
                Todo sigue guardado: pacientes, citas y recetas. Al activar su plan continúa justo donde se quedó.
              </p>
            </>
          ) : (
            <>
              <h1>{reactivar ? 'Reactive su suscripción' : 'Active su consultorio'}</h1>
              <p className="gx-sub">
                {reactivar
                  ? 'No pudimos cobrar su mensualidad. Pague para seguir usando el sistema; su información está intacta.'
                  : `La cuenta de ${sesion?.clinicaNombre ?? 'su clínica'} ya está creada. Elija su plan y active su suscripción.`}
              </p>
            </>
          )}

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
              <button type="button" className="gx-boton" disabled={pagando || !plan || listo} onClick={pagar}>
                {pagando ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Abriendo el pago seguro…
                  </>
                ) : (
                  <>
                    {enPrueba
                      ? `Continuar por $${plan ? precioDe(plan).toFixed(0) : ''}/mes`
                      : `Pagar $${plan ? precioDe(plan).toFixed(2) : ''} y activar cobro mensual`}
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <p className="text-center text-xs leading-relaxed text-[var(--gx-texto2)]">
                Paso 1: pague este mes en la página segura de Wompi (Banco Agrícola). Paso 2: guarde su tarjeta y se cobra sola cada
                mes. Puede cancelarlo cuando quiera desde Suscripción.
              </p>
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
