// Registro de la prueba de 7 dias (campana de anuncios). Solo 4 datos y todo
// en una pantalla de celular: el resto (nombre del consultorio, especialidad)
// se pide despues, en la bienvenida, y se puede saltar.
// FormularioPrueba vive tambien dentro de /prueba (sin cambiar de pagina);
// RegistroPrueba es la pagina /registro?trial=7 con el mismo formulario.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { MarcaGoRam } from '@/components/marca'
import { cookiesMeta, idEvento, rastrear, rastrearPropio } from '@/lib/metaPixel'
import { campanaGuardada, origenCampana } from '@/lib/campana'
import { anotarPaso, nuevoIntento } from '@/lib/embudo'
import { olvidarInvitacion, invitacionGuardada } from '@/lib/referido'
import { cn } from '@/lib/utils'

type Campo = 'nombre' | 'email' | 'telefono' | 'password'

const PRECIOS: Record<string, number> = { CONSULTORIO: 30, CONSULTORIO_PRO: 50 }

/** 8 digitos de El Salvador, con el guion puesto mientras escribe. Acepta pegar +503. */
function formatearTelefono(valor: string) {
  let d = valor.replace(/\D/g, '')
  if (d.length > 8 && d.startsWith('503')) d = d.slice(3)
  d = d.slice(0, 8)
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d
}

function validar(v: Record<Campo, string>): Partial<Record<Campo, string>> {
  const e: Partial<Record<Campo, string>> = {}
  if (v.nombre.trim().length < 3) e.nombre = 'Escriba su nombre, como aparecerá en sus recetas.'
  if (!v.email.trim()) e.email = 'Escriba su correo.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Revise el correo, por ejemplo nombre@gmail.com.'
  const d = v.telefono.replace(/\D/g, '')
  if (!d) e.telefono = 'Escriba su WhatsApp.'
  else if (d.length !== 8 || !'267'.includes(d[0])) e.telefono = 'Son 8 dígitos, por ejemplo 7000-0000.'
  if (v.password.length < 8) e.password = 'Mínimo 8 caracteres.'
  return e
}

// "Correo: ya hay una cuenta...; WhatsApp: ..." -> errores por campo
const ETIQUETAS: Record<string, Campo> = { Nombre: 'nombre', Correo: 'email', WhatsApp: 'telefono', 'Contraseña': 'password' }
function erroresDelServidor(mensaje: string) {
  const porCampo: Partial<Record<Campo, string>> = {}
  const sueltos: string[] = []
  for (const parte of mensaje.split('; ')) {
    const i = parte.indexOf(': ')
    const campo = i > 0 ? ETIQUETAS[parte.slice(0, i)] : undefined
    if (campo) {
      const texto = parte.slice(i + 2)
      porCampo[campo] = texto.charAt(0).toUpperCase() + texto.slice(1) + (texto.endsWith('.') ? '' : '.')
    } else sueltos.push(parte)
  }
  return { porCampo, general: sueltos.join(' ') || null }
}

function Fila({
  id,
  etiqueta,
  error,
  children,
}: {
  id: Campo
  etiqueta: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-medium text-tinta">
        {etiqueta}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] leading-snug text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

const claseInput = (conError: boolean) =>
  cn(
    'h-11 w-full rounded-lg border bg-white px-3 text-base text-tinta outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70',
    'focus:border-primary focus:ring-[3px] focus:ring-primary/20',
    conError ? 'border-destructive focus:border-destructive focus:ring-destructive/15' : 'border-input',
  )

export type FormularioPruebaRef = { enfocar: () => void }

type FormularioProps = {
  plan: string
  /** 'landing': dentro de /prueba (la pagina ya manda su ViewContent). */
  variante?: 'pagina' | 'landing'
  encabezado?: ReactNode
  className?: string
}

export const FormularioPrueba = forwardRef<FormularioPruebaRef, FormularioProps>(function FormularioPrueba(
  { plan: planPedido, variante = 'pagina', encabezado, className },
  ref,
) {
  const { login } = useAuth()
  const navigate = useNavigate()
  const plan = PRECIOS[planPedido] ? planPedido : 'CONSULTORIO'
  const [valores, setValores] = useState<Record<Campo, string>>({ nombre: '', email: '', telefono: '', password: '' })
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({})
  const [general, setGeneral] = useState<ReactNode>(null)
  const [verClave, setVerClave] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [intentoEnvio, setIntentoEnvio] = useState(false)
  const intento = useRef(nuevoIntento())
  const empezo = useRef(false)
  const completo = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const refs = {
    nombre: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    telefono: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }

  useImperativeHandle(ref, () => ({
    enfocar() {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      const primero = (['nombre', 'email', 'telefono', 'password'] as Campo[]).find((c) => !valores[c]) ?? 'nombre'
      window.setTimeout(() => refs[primero].current?.focus({ preventScroll: true }), 350)
    },
  }))

  useEffect(() => {
    const inicio = Date.now()
    if (variante === 'pagina') rastrear('ViewContent', { content_name: 'Registro prueba 7 dias' })
    anotarPaso('ABRIO', intento.current, true)

    // VIO: el formulario de verdad estuvo en pantalla (no solo que abrio la pagina)
    let visto = false
    const el = formRef.current
    const obs =
      el && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([e]) => {
              if (e.isIntersecting && !visto) {
                visto = true
                anotarPaso('VIO', intento.current, true)
                rastrearPropio('FormularioVisto', { content_name: plan })
                obs?.disconnect()
              }
            },
            { threshold: 0.4 },
          )
        : null
    if (el && obs) obs.observe(el)

    // SALIO: cuantos segundos estuvo antes de irse (cada vez que esconde la pagina; vale el mayor)
    const alEsconder = () => {
      if (document.visibilityState === 'hidden' && !completo.current) {
        anotarPaso('SALIO', intento.current, true, { segundos: Math.round((Date.now() - inicio) / 1000) })
      }
    }
    document.addEventListener('visibilitychange', alEsconder)
    return () => {
      obs?.disconnect()
      document.removeEventListener('visibilitychange', alEsconder)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function cambiar(campo: Campo, valor: string) {
    // Meta: InitiateCheckout cuando empieza a escribir, no al abrir la pagina
    if (!empezo.current && valor) {
      empezo.current = true
      rastrear('InitiateCheckout', { content_name: plan, value: PRECIOS[plan], currency: 'USD' })
      anotarPaso('EMPEZO', intento.current, true)
    }
    const nuevos = { ...valores, [campo]: campo === 'telefono' ? formatearTelefono(valor) : valor }
    setValores(nuevos)
    // despues del primer intento, el error se quita en cuanto se corrige
    if (intentoEnvio && errores[campo]) setErrores((e) => ({ ...e, [campo]: validar(nuevos)[campo] }))
  }

  function enfocarPrimero(e: Partial<Record<Campo, string>>) {
    const primero = (['nombre', 'email', 'telefono', 'password'] as Campo[]).find((c) => e[c])
    if (primero) refs[primero].current?.focus()
  }

  async function enviar(event: FormEvent) {
    event.preventDefault()
    if (enviando) return
    setIntentoEnvio(true)
    setGeneral(null)
    rastrearPropio('RegistroEnviado', { content_name: plan })
    anotarPaso('ENVIO', intento.current, true)

    const locales = validar(valores)
    setErrores(locales)
    if (Object.keys(locales).length > 0) {
      const campos = Object.keys(locales).join(',')
      anotarPaso('ERROR_CLIENTE', intento.current, true, { tipoError: 'VALIDACION', campo: campos })
      rastrearPropio('RegistroError', { tipo: 'validacion', campo: campos })
      enfocarPrimero(locales)
      return
    }

    setEnviando(true)
    const email = valores.email.trim()
    const eventoPrueba = idEvento()
    const campana = campanaGuardada()
    const { fbp, fbc } = cookiesMeta(campana?.fbclid, campana?.en)
    try {
      await apiFetch('/api/v1/clinicas/registro', {
        method: 'POST',
        auth: false,
        body: {
          nombreClinica: null,
          nombreAdmin: valores.nombre.trim(),
          emailAdmin: email,
          password: valores.password,
          telefono: valores.telefono,
          planCodigo: plan,
          tipoPractica: 'INDIVIDUAL',
          adminAtiendePacientes: true,
          codigoReferido: invitacionGuardada(),
          pais: 'SV',
          prueba: true,
          metaEventId: eventoPrueba,
          fbp,
          fbc,
          origen: origenCampana(),
          intento: intento.current,
        },
      })
    } catch (err) {
      setEnviando(false)
      if (err instanceof ApiRequestError && err.body?.message) {
        const { porCampo, general: suelto } = erroresDelServidor(err.body.message)
        setErrores(porCampo)
        rastrearPropio('RegistroError', { tipo: err.status === 409 ? 'correo_existe' : `http_${err.status}`, campo: Object.keys(porCampo).join(',') })
        if (err.status === 409 && porCampo.email) {
          setGeneral(
            <>
              ¿Ya tiene cuenta?{' '}
              <Link to="/login" className="font-semibold underline underline-offset-2">
                Inicie sesión aquí
              </Link>
            </>,
          )
        } else if (suelto) setGeneral(suelto)
        enfocarPrimero(porCampo)
      } else {
        anotarPaso('ERROR_RED', intento.current, true, { tipoError: err instanceof ApiRequestError ? `HTTP_${err.status}` : 'SIN_CONEXION' })
        rastrearPropio('RegistroError', { tipo: 'sin_conexion' })
        setGeneral('No pudimos conectar. Revise su internet e intente de nuevo; sus datos siguen aquí.')
      }
      return
    }

    completo.current = true
    olvidarInvitacion()
    rastrear('CompleteRegistration', { content_name: plan, value: PRECIOS[plan], currency: 'USD', status: 'prueba' })
    rastrear('StartTrial', { value: PRECIOS[plan], currency: 'USD', predicted_ltv: PRECIOS[plan] * 12 }, eventoPrueba)
    try {
      await login(email, valores.password)
      navigate('/bienvenida', { replace: true })
    } catch {
      // la cuenta ya existe: si el inicio automatico falla, que entre a mano
      navigate('/login', { replace: true })
    }
  }

  const err = (c: Campo) => (errores[c] ? { 'aria-invalid': true, 'aria-describedby': `${c}-error` } : {})

  return (
        <form ref={formRef} id="registro" noValidate onSubmit={enviar} className={cn('flex scroll-mt-4 flex-col gap-3', className)}>
          {(encabezado || plan === 'CONSULTORIO_PRO') && (
            <div>
              {encabezado}
              {plan === 'CONSULTORIO_PRO' && (
                <p className="mt-1 text-[13px] text-muted-foreground">Plan Consultorio Pro · lo puede cambiar después</p>
              )}
            </div>
          )}

          <Fila id="nombre" etiqueta="Su nombre" error={errores.nombre}>
            <input
              ref={refs.nombre}
              id="nombre"
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              placeholder="Ej. Dra. Ana Martínez"
              className={claseInput(!!errores.nombre)}
              value={valores.nombre}
              onChange={(e) => cambiar('nombre', e.target.value)}
              {...err('nombre')}
            />
          </Fila>

          <Fila id="email" etiqueta="Correo" error={errores.email}>
            <input
              ref={refs.email}
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="nombre@gmail.com"
              className={claseInput(!!errores.email)}
              value={valores.email}
              onChange={(e) => cambiar('email', e.target.value)}
              {...err('email')}
            />
          </Fila>

          <Fila id="telefono" etiqueta="WhatsApp" error={errores.telefono}>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-base text-muted-foreground" aria-hidden="true">
                +503
              </span>
              <input
                ref={refs.telefono}
                id="telefono"
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                enterKeyHint="next"
                placeholder="7000-0000"
                className={cn(claseInput(!!errores.telefono), 'pl-[3.6rem] tabular-nums')}
                value={valores.telefono}
                onChange={(e) => cambiar('telefono', e.target.value)}
                {...err('telefono')}
              />
            </div>
          </Fila>

          <Fila id="password" etiqueta="Contraseña" error={errores.password}>
            <div className="relative">
              <input
                ref={refs.password}
                id="password"
                name="new-password"
                type={verClave ? 'text' : 'password'}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="Mínimo 8 caracteres"
                className={cn(claseInput(!!errores.password), 'pr-12')}
                value={valores.password}
                onChange={(e) => cambiar('password', e.target.value)}
                {...err('password')}
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                aria-label={verClave ? 'Ocultar contraseña' : 'Ver contraseña'}
                aria-pressed={verClave}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground hover:text-tinta"
              >
                {verClave ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </Fila>

          {general && (
            <p role="alert" className="rounded-lg bg-destructive/8 px-3 py-2 text-[13px] leading-snug text-destructive">
              {general}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary text-[17px] font-semibold text-primary-foreground shadow-sm transition-[background-color,transform] hover:bg-primary/90 active:scale-[0.99] disabled:opacity-80"
          >
            {enviando && <Loader2 className="size-5 animate-spin" />}
            {enviando ? 'Creando su cuenta…' : 'Empezar mi prueba gratis'}
          </button>

          <p className="text-center text-[11.5px] tracking-tight text-muted-foreground">Sin tarjeta · Cancele cuando quiera · Le ayudamos a configurarlo</p>
          <p className="text-center text-[11.5px] leading-snug text-muted-foreground/90">
            Al continuar acepta los{' '}
            <a href="/terminos" target="_blank" rel="noopener" className="underline underline-offset-2">
              Términos
            </a>{' '}
            y el{' '}
            <a href="/privacidad" target="_blank" rel="noopener" className="underline underline-offset-2">
              Aviso de privacidad
            </a>
            .
          </p>
        </form>
  )
})

/** Pagina /registro?trial=7: el mismo formulario, solo con la marca arriba. */
export function RegistroPrueba({ planInicial }: { planInicial: string | null }) {
  const { sesion } = useAuth()
  // solo quien ya tenia sesion al abrir el formulario va directo al panel
  const [yaTeniaSesion] = useState(() => !!sesion)
  if (yaTeniaSesion) return <Navigate to="/panel" replace />

  return (
    <div className="flex min-h-[100svh] justify-center bg-carton px-4 pt-4 pb-6 sm:items-center sm:py-10">
      <div className="w-full max-w-[400px]">
        <Link to="/prueba" className="mb-3 flex w-fit items-center gap-2 font-semibold text-tinta">
          <MarcaGoRam className="size-7" />
          <span>
            GR <span className="text-primary">Clinic</span>
          </span>
        </Link>

        <FormularioPrueba
          plan={planInicial ?? 'CONSULTORIO'}
          className="sm:rounded-2xl sm:border sm:bg-card sm:p-7 sm:shadow-sm"
          encabezado={
            <h1 className="font-heading text-[22px] leading-tight font-semibold text-balance text-tinta">
              Pruebe GR Clinic 7 días gratis, sin tarjeta
            </h1>
          }
        />

        <p className="mt-4 text-center text-sm text-muted-foreground">
          ¿Ya tiene cuenta?{' '}
          <Link to="/login" className="font-medium text-tinta underline underline-offset-4">
            Inicie sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
