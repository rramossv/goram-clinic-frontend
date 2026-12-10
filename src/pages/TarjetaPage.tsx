import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import type { CobroAutomaticoEstado } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { CalendarCheck, Check, CreditCard, Loader2, Lock, LogOut, Mail, ShieldCheck } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './LoginPage.css'

const CORREO = 'soporte@goramsv.com'

/**
 * Pagado el primer mes, el administrador guarda su tarjeta en el cobro
 * mensual de Wompi antes de entrar al sistema. Wompi solo cobra en el dia de
 * pago, por eso el primer mes se paga aparte y aqui se deja lista la tarjeta.
 */
export function TarjetaPage() {
  const { sesion, logout } = useAuth()
  const navigate = useNavigate()
  const [estado, setEstado] = useState<CobroAutomaticoEstado | null>(null)
  const [abriendo, setAbriendo] = useState(false)
  const [esperando, setEsperando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    document.title = 'Guarde su tarjeta · GoRam Clinic'
    if (sesion?.rol !== 'ADMIN_CLINICA') {
      navigate('/panel', { replace: true })
      return
    }
    apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico')
      .then((e) => (e.requerido ? setEstado(e) : navigate('/panel', { replace: true })))
      .catch(() => setError('No se pudo cargar su suscripción. Revise su conexión y recargue la página.'))
  }, [navigate, sesion?.rol])

  // mientras el doctor esta en Wompi, esta pestana espera la tarjeta
  useEffect(() => {
    if (!esperando || listo) return
    const t = setInterval(async () => {
      try {
        const e = await apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico')
        if (e.afiliado || !e.requerido) setListo(true)
      } catch {
        // se reintenta
      }
    }, 5000)
    return () => clearInterval(t)
  }, [esperando, listo])

  useEffect(() => {
    if (!listo) return
    const t = setTimeout(() => navigate('/panel', { replace: true }), 1800)
    return () => clearTimeout(t)
  }, [listo, navigate])

  async function guardarTarjeta() {
    // se abre en el clic para que el navegador no la bloquee
    const ventana = window.open('', '_blank')
    setAbriendo(true)
    setError(null)
    try {
      const e = await apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico', { method: 'POST' })
      if (!e.url) throw new Error('sin enlace')
      setEsperando(true)
      if (ventana) ventana.location.href = e.url
      else window.location.assign(e.url)
    } catch (err) {
      ventana?.close()
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo abrir Wompi') : 'No hay conexión con el servidor. Intente de nuevo.')
    } finally {
      setAbriendo(false)
    }
  }

  const monto = estado?.mensualidad != null ? `$${Number(estado.mensualidad).toFixed(2)}` : ''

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
          <h2>Un último paso y no vuelve a pensar en pagos.</h2>
          <ul>
            <li>
              <ShieldCheck aria-hidden="true" />
              Su tarjeta queda en Wompi, nunca en nuestro sistema
            </li>
            <li>
              <CalendarCheck aria-hidden="true" />
              Se cobra sola el mismo día de cada mes
            </li>
            <li>
              <Lock aria-hidden="true" />
              Cancele cuando quiera desde Suscripción
            </li>
          </ul>
        </div>
      </aside>

      <main className="gx-lado">
        <div className="gx-tarjeta">
          <button
            type="button"
            onClick={logout}
            className="mb-8 inline-flex min-h-11 items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-medium text-[var(--gx-texto2)] hover:text-[var(--gx-azul)]"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Cerrar sesión
          </button>

          <ol className="mb-6 flex items-center gap-3 text-sm font-medium" aria-label="Pasos para activar">
            <li className="flex items-center gap-2 text-[#1f7a4d]">
              <span className="grid size-6 place-items-center rounded-full bg-[#e6f4ec]">
                <Check className="size-3.5" aria-hidden="true" />
              </span>
              Pago del mes
            </li>
            <li aria-hidden="true" className="h-px flex-1 bg-[var(--gx-filete)]" />
            <li className="flex items-center gap-2 text-[var(--gx-azul)]" aria-current="step">
              <span className="grid size-6 place-items-center rounded-full bg-[var(--gx-azul)] text-xs text-white">2</span>
              Su tarjeta
            </li>
          </ol>

          <h1>Guarde su tarjeta para entrar</h1>
          <p className="gx-sub">
            ¡Gracias, su pago fue recibido! Para empezar a usar {sesion?.clinicaNombre ?? 'su consultorio'} solo falta dejar su tarjeta en
            el cobro mensual de Wompi. Así su consultorio nunca se detiene por un pago pendiente.
          </p>

          {!estado && !error && (
            <div className="mt-8 flex items-center gap-2 text-sm text-[var(--gx-texto2)]">
              <Loader2 className="size-4 animate-spin" />
              Cargando…
            </div>
          )}

          {estado && (
            <div className="mt-8 flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-xl border border-[var(--gx-filete)] px-4 py-3">
                <CreditCard className="size-5 shrink-0 text-[var(--gx-azul)]" aria-hidden="true" />
                <p className="text-sm text-[var(--gx-tinta)]">
                  <b>{monto} al mes</b>, el día {estado.dia} de cada mes. Hoy no se le cobra nada más.
                </p>
              </div>

              {error && (
                <p role="alert" className="gx-error">
                  {error}
                </p>
              )}

              <button type="button" className="gx-boton" onClick={guardarTarjeta} disabled={abriendo || listo}>
                {abriendo ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
                {esperando ? 'Abrir Wompi de nuevo' : 'Guardar mi tarjeta en Wompi'}
              </button>

              {esperando && !listo && (
                <p role="status" aria-live="polite" className="flex items-center justify-center gap-2 text-sm text-[var(--gx-texto2)]">
                  <Loader2 className="size-4 animate-spin" />
                  Esperando la confirmación de Wompi…
                </p>
              )}
              <p className="text-center text-xs leading-relaxed text-[var(--gx-texto2)]">
                Se abre la página segura de Wompi (Banco Agrícola) en otra pestaña. Cuando termine, esta pantalla le deja entrar sola.
              </p>
            </div>
          )}

          {error && !estado && (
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
          <p className="gx-bienvenida-saludo">¡Todo listo!</p>
          <p className="gx-bienvenida-sub">Preparando su hoja del día…</p>
          <span className="gx-bienvenida-barra" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
