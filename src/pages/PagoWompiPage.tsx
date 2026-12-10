import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import type { CobroAutomaticoEstado, ConfirmacionWompi, SuscripcionResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { Check, Loader2, Mail, X } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './LoginPage.css'

const CORREO = 'soporte@goramsv.com'
const ESPERA_MS = 3000
const INTENTOS = 15

type Estado = 'confirmando' | 'pagado' | 'listo' | 'rechazado' | 'demora'

/**
 * Wompi regresa aqui despues de cobrar, con parametros firmados. Se los pasa
 * al servidor (que verifica la firma y le pregunta a Wompi) y, si aun no esta
 * confirmado, se espera unos segundos al webhook antes de dar una respuesta.
 */
export function PagoWompiPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [estado, setEstado] = useState<Estado>('confirmando')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const iniciado = useRef(false)
  const { sesion } = useAuth()
  const esAdmin = sesion?.rol === 'ADMIN_CLINICA'

  useEffect(() => {
    document.title = 'Confirmando su pago · GoRam Clinic'
    if (iniciado.current) return
    iniciado.current = true
    let cancelado = false

    async function confirmar() {
      const cuerpo = Object.fromEntries(params.entries())
      try {
        const r = await apiFetch<ConfirmacionWompi>('/api/v1/suscripciones/wompi/confirmar', { method: 'POST', body: cuerpo })
        if (r.estado === 'CONFIRMADO') return setEstado('pagado')
        if (r.estado === 'RECHAZADO') {
          setMensaje(r.mensaje)
          return setEstado('rechazado')
        }
      } catch {
        // sin respuesta: se sigue esperando el aviso de Wompi
      }
      for (let i = 0; i < INTENTOS && !cancelado; i++) {
        await new Promise((r) => setTimeout(r, ESPERA_MS))
        try {
          const s = await apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual')
          if (!s.requierePago && s.estado === 'ACTIVA') return setEstado('pagado')
        } catch {
          // reintenta
        }
      }
      if (!cancelado) setEstado('demora')
    }
    confirmar()
    return () => {
      cancelado = true
    }
  }, [params])

  // pagado el mes: el administrador guarda su tarjeta antes de entrar
  useEffect(() => {
    if (estado !== 'pagado') return
    if (!esAdmin) return setEstado('listo')
    apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico')
      .then((e) => (e.requerido ? navigate('/tarjeta', { replace: true }) : setEstado('listo')))
      .catch(() => setEstado('listo'))
  }, [estado, esAdmin, navigate])

  useEffect(() => {
    if (estado !== 'listo') return
    const t = setTimeout(() => navigate('/panel', { replace: true }), 1800)
    return () => clearTimeout(t)
  }, [estado, navigate])

  return (
    <div className="gx">
      <main className="gx-lado" style={{ gridColumn: '1 / -1' }}>
        <div className="gx-tarjeta text-center">
          <Link to="/" className="mx-auto mb-8 flex w-fit items-center gap-2 text-[var(--gx-tinta)]" aria-label="GoRam Clinic">
            <MarcaGoRam className="size-9" />
          </Link>

          {estado === 'confirmando' && (
            <div role="status" aria-live="polite">
              <Loader2 className="mx-auto size-10 animate-spin text-[var(--gx-azul)]" aria-hidden="true" />
              <h1 className="mt-5">Confirmando su pago…</h1>
              <p className="gx-sub">Estamos verificando el pago con Wompi. No cierre esta página.</p>
            </div>
          )}

          {estado === 'listo' && (
            <div role="status" aria-live="polite">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#e6f4ec] text-[#1f7a4d]">
                <Check className="size-7" aria-hidden="true" />
              </span>
              <h1 className="mt-5">¡Todo listo!</h1>
              <p className="gx-sub">Su suscripción está activa. Le llevamos a su hoja del día…</p>
            </div>
          )}

          {estado === 'pagado' && (
            <div role="status" aria-live="polite">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#e6f4ec] text-[#1f7a4d]">
                <Check className="size-7" aria-hidden="true" />
              </span>
              <h1 className="mt-5">¡Pago recibido!</h1>
              <p className="gx-sub">Un momento…</p>
            </div>
          )}

          {estado === 'rechazado' && (
            <div role="alert">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#fbeaea] text-[#b42318]">
                <X className="size-7" aria-hidden="true" />
              </span>
              <h1 className="mt-5">El pago no se completó</h1>
              <p className="gx-sub">{mensaje ?? 'Wompi no aprobó el pago. Puede intentarlo de nuevo.'}</p>
              <button type="button" className="gx-boton mt-6" onClick={() => navigate('/activar', { replace: true })}>
                Intentar de nuevo
              </button>
            </div>
          )}

          {estado === 'demora' && (
            <div role="status">
              <Loader2 className="mx-auto size-10 text-[var(--gx-azul)]" aria-hidden="true" />
              <h1 className="mt-5">Su pago se está procesando</h1>
              <p className="gx-sub">
                Wompi todavía no nos confirma el pago. Normalmente tarda unos minutos: le avisamos al activarse. No vuelva a pagar.
              </p>
              <button type="button" className="gx-boton mt-6" onClick={() => window.location.reload()}>
                Revisar de nuevo
              </button>
            </div>
          )}

          <p className="gx-registro mt-8 flex items-center justify-center gap-2">
            <Mail className="size-4" />
            ¿Dudas con su pago? <a href={`mailto:${CORREO}`}>{CORREO}</a>
          </p>
        </div>
      </main>
    </div>
  )
}
