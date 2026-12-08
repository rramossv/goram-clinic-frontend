import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate, Navigate, Link } from 'react-router-dom'
import { useAuth, type LoginResponse } from '@/lib/auth-context'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { BotonesSociales, type CredencialSocial } from '@/components/acceso-social'
import { MarcaGoRam } from '@/components/marca'
import { ArrowLeft, ArrowRight, BellRing, CalendarCheck, Eye, EyeOff, Loader2, Lock, Mail, QrCode } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './LoginPage.css'

const CLAVE_CORREO = 'goram_correo_recordado'

function saludo(fecha = new Date()) {
  const h = fecha.getHours()
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

function leerCorreo() {
  try {
    return localStorage.getItem(CLAVE_CORREO) ?? ''
  } catch {
    return ''
  }
}

export function LoginPage() {
  const { sesion, login, iniciarConRespuesta } = useAuth()
  const navigate = useNavigate()
  const correoGuardado = leerCorreo()
  const [email, setEmail] = useState(correoGuardado)
  const [password, setPassword] = useState('')
  const [recordar, setRecordar] = useState(!!correoGuardado)
  const [verClave, setVerClave] = useState(false)
  const [mayusculas, setMayusculas] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [bienvenida, setBienvenida] = useState<string | null>(null)
  const destino = sesion?.rol === 'SUPER_ADMIN' ? '/admin' : '/panel'
  const campoClave = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.title = 'Ingresar · GoRam Clinic'
    if (correoGuardado) campoClave.current?.focus()
  }, [correoGuardado])

  useEffect(() => {
    if (!bienvenida) return
    const rapido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t = setTimeout(() => navigate(destino, { replace: true }), rapido ? 250 : 1300)
    return () => clearTimeout(t)
  }, [bienvenida, navigate, destino])

  if (sesion && !bienvenida) {
    return <Navigate to={destino} replace />
  }

  function detectarMayusculas(e: KeyboardEvent<HTMLInputElement>) {
    setMayusculas(e.getModifierState('CapsLock'))
  }

  async function conProveedor(c: CredencialSocial) {
    setError(null)
    setEnviando(true)
    try {
      const r = await apiFetch<{ sesion: LoginResponse | null; email: string; nombre: string | null }>('/api/v1/auth/social', {
        method: 'POST',
        auth: false,
        body: c,
      })
      if (r.sesion) {
        setBienvenida(iniciarConRespuesta(r.sesion).nombre)
        return
      }
      // sin cuenta con ese correo: se registra sin escribir correo ni contrasena
      navigate('/registro', { state: { social: { ...c, email: r.email, nombre: r.nombre } } })
    } catch (err) {
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo verificar su cuenta.') : 'No hay conexión con el servidor. Revise su internet e intente de nuevo.')
      setEnviando(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      const nueva = await login(email.trim(), password)
      try {
        if (recordar) localStorage.setItem(CLAVE_CORREO, email.trim())
        else localStorage.removeItem(CLAVE_CORREO)
      } catch {
        // sin almacenamiento: solo no se recuerda el correo
      }
      setBienvenida(nueva.nombre)
    } catch (err) {
      setIntento((n) => n + 1)
      if (err instanceof ApiRequestError) {
        setError(err.status === 401 ? 'El correo o la contraseña no coinciden. Revíselos e intente de nuevo.' : (err.body?.message ?? 'No se pudo iniciar sesión.'))
      } else {
        setError('No hay conexión con el servidor. Revise su internet e intente de nuevo.')
      }
      setEnviando(false)
    }
  }

  return (
    <div className="gx">
      {/* ---------- la escena ---------- */}
      <aside className="gx-escena">
        <img src="/landing/consulta-familia.webp" alt="" className="gx-foto" fetchPriority="high" />
        <div className="gx-velo" aria-hidden="true" />
        <Link to="/" className="gx-marca" aria-label="GoRam Clinic, ir al inicio">
          <MarcaGoRam className="size-9" />
          <span>
            GoRam <b>Clinic</b>
          </span>
        </Link>
        <div className="gx-escena-texto">
          <h2>Dedique su tiempo a sus pacientes.</h2>
          <ul>
            <li>
              <CalendarCheck aria-hidden="true" />
              Su agenda del día, lista al entrar
            </li>
            <li>
              <QrCode aria-hidden="true" />
              Recetas con su firma y código QR
            </li>
            <li>
              <BellRing aria-hidden="true" />
              Avisos de citas en su teléfono
            </li>
          </ul>
        </div>
      </aside>

      {/* ---------- el formulario ---------- */}
      <main className="gx-lado">
        <div className="gx-tarjeta">
          <Link to="/" className="gx-volver">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Inicio
          </Link>

          <h1>Iniciar sesión</h1>
          <p className="gx-sub">Ingrese a su consultorio.</p>

          <BotonesSociales onCredencial={conProveedor} ocupado={enviando} className="mt-6" />

          <form onSubmit={handleSubmit} className="gx-form" noValidate={false}>
            <label className="gx-campo">
              <span>Correo</span>
              <span className="gx-entrada">
                <Mail aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  autoFocus={!correoGuardado}
                  placeholder="usted@consultorio.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </span>
            </label>

            <label className="gx-campo">
              <span className="gx-campo-fila">
                Contraseña
                <Link to="/olvide-password" className="gx-enlace-chico">
                  ¿La olvidó?
                </Link>
              </span>
              <span className="gx-entrada">
                <Lock aria-hidden="true" />
                <input
                  ref={campoClave}
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Su contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={detectarMayusculas}
                  onKeyDown={detectarMayusculas}
                />
                <button
                  type="button"
                  className="gx-ojo"
                  onClick={() => setVerClave((v) => !v)}
                  aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={verClave}
                >
                  {verClave ? <EyeOff /> : <Eye />}
                </button>
              </span>
              {mayusculas && <span className="gx-aviso">Tiene activadas las mayúsculas.</span>}
            </label>

            <label className="gx-recordar">
              <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
              Recordar mi correo en este equipo
            </label>

            {error && (
              <p key={intento} role="alert" className="gx-error">
                {error}
              </p>
            )}

            <button type="submit" disabled={enviando} className="gx-boton">
              {enviando ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Verificando…
                </>
              ) : (
                <>
                  Ingresar
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="gx-registro">
            ¿Su consultorio aún no tiene cuenta? <Link to="/registro">Crear cuenta</Link>
          </p>
        </div>
        <p className="gx-pie">
          © {new Date().getFullYear()} GoRam · <Link to="/terminos">Términos</Link> · <Link to="/privacidad">Privacidad</Link>
        </p>
      </main>

      {/* ---------- bienvenida ---------- */}
      {bienvenida && (
        <div className="gx-bienvenida" role="status" aria-live="polite">
          <MarcaGoRam className="gx-bienvenida-marca" />
          <p className="gx-bienvenida-saludo">
            {saludo()}, {bienvenida.split(' ').slice(0, 3).join(' ')}
          </p>
          <p className="gx-bienvenida-sub">Preparando su hoja del día…</p>
          <span className="gx-bienvenida-barra" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
