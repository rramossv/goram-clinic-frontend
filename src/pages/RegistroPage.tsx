import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { MarcaGoRam } from '@/components/marca'
import { useAuth, type LoginResponse, type TipoPractica } from '@/lib/auth-context'
import { BotonesSociales, type CredencialSocial } from '@/components/acceso-social'
import type { PlanResponse } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Check, ChevronLeft, Gift, Stethoscope } from 'lucide-react'
import { cn } from '@/lib/utils'
import { invitacionGuardada, olvidarInvitacion } from '@/lib/referido'
import { LISTA_PAISES, paisDe, type CodigoPais } from '@/lib/pais'
import { cookiesMeta, idEvento, rastrear } from '@/lib/metaPixel'
import { campanaGuardada, origenCampana } from '@/lib/campana'
import { RegistroPrueba } from '@/components/registro/registro-prueba'

interface RegistroClinicaResponse {
  tenantId: string
  nombreClinica: string
  usuarioAdminId: string
  emailAdmin: string
  suscripcionId: string
  planCodigo: string
  estadoSuscripcion: string
}

// Los planes se dividen por tipo de practica: un doctor solo ve Consultorio y
// Consultorio Pro (1 medico); una clinica ve Clinica y Clinica Plus.
const PREFIJO_PLANES: Record<TipoPractica, string> = { INDIVIDUAL: 'CONSULTORIO', CLINICA: 'CLINICA' }
const PLAN_DEFECTO: Record<TipoPractica, string> = { INDIVIDUAL: 'CONSULTORIO', CLINICA: 'CLINICA' }

const OPCIONES_TIPO = [
  {
    tipo: 'INDIVIDUAL' as const,
    icono: Stethoscope,
    titulo: 'Consultorio individual',
    descripcion: 'Soy médico y atiendo a mis propios pacientes, solo o con una asistente.',
  },
  {
    tipo: 'CLINICA' as const,
    icono: Building2,
    titulo: 'Clínica',
    descripcion: 'Varios doctores, recepción y personal administrativo.',
  },
]

function tipoInicial(tipo: string | null, plan: string | null): TipoPractica | null {
  if (tipo === 'individual' || tipo === 'consultorio' || plan?.startsWith('CONSULTORIO')) return 'INDIVIDUAL'
  if (tipo === 'clinica' || plan?.startsWith('CLINICA')) return 'CLINICA'
  return null
}

export function RegistroPage() {
  const [searchParams] = useSearchParams()
  // campana de anuncios (/prueba): formulario corto de 4 datos, aparte
  if (searchParams.get('trial') === '7') {
    // RegistroPrueba decide: con sesion previa va al panel; recien registrado, a la bienvenida
    return <RegistroPrueba planInicial={searchParams.get('plan')} />
  }
  return <RegistroNormal />
}

function RegistroNormal() {
  const { sesion, login, iniciarConRespuesta } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const planPreseleccionado = searchParams.get('plan')
  // campana de anuncios (/prueba): 7 dias gratis sin tarjeta, entra directo al sistema
  const esPrueba = searchParams.get('trial') === '7'
  const [telefono, setTelefono] = useState('')

  const [tipoPractica, setTipoPractica] = useState<TipoPractica | null>(() =>
    tipoInicial(searchParams.get('tipo'), planPreseleccionado),
  )
  const [planes, setPlanes] = useState<PlanResponse[]>([])
  const [cargandoPlanes, setCargandoPlanes] = useState(true)
  const [planCodigo, setPlanCodigo] = useState<string | null>(null)

  // ?pais=GT desde la pagina de cada pais; sin el, El Salvador
  const [codigoPais, setCodigoPais] = useState<CodigoPais>(() => paisDe(searchParams.get('pais')?.toUpperCase()).codigo)
  const pais = paisDe(codigoPais)
  // Desde el anuncio (prueba de 7 dias) el pais ya va elegido: menos que llenar
  const [verPaises, setVerPaises] = useState(() => !esPrueba || !!searchParams.get('pais'))
  const [zonaElegida, setZonaElegida] = useState<string | null>(null)
  const zonaHoraria = zonaElegida && pais.zonas.some((z) => z.id === zonaElegida) ? zonaElegida : pais.zonas[0].id
  const [nombreClinica, setNombreClinica] = useState('')
  const [nit, setNit] = useState('')
  const [giro, setGiro] = useState('')
  const [nombreAdmin, setNombreAdmin] = useState('')
  const [adminAtiendePacientes, setAdminAtiendePacientes] = useState(false)
  const [emailAdmin, setEmailAdmin] = useState('')
  const [password, setPassword] = useState('')
  // "Continuar con Google / Apple": correo verificado, sin contrasena
  const location = useLocation()
  const [social, setSocial] = useState<(CredencialSocial & { email: string; nombre: string | null }) | null>(
    () => (location.state as { social?: CredencialSocial & { email: string; nombre: string | null } } | null)?.social ?? null,
  )
  const [verificando, setVerificando] = useState(false)
  async function conProveedor(c: CredencialSocial) {
    setError(null)
    setVerificando(true)
    try {
      const r = await apiFetch<{ sesion: LoginResponse | null; email: string; nombre: string | null }>('/api/v1/auth/social', {
        method: 'POST',
        auth: false,
        body: c,
      })
      // ya tenia cuenta con ese correo: entra directo
      if (r.sesion) iniciarConRespuesta(r.sesion)
      else setSocial({ ...c, email: r.email, nombre: r.nombre })
    } catch (err) {
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo verificar su cuenta') : 'No se pudo conectar con el servidor')
    } finally {
      setVerificando(false)
    }
  }

  useEffect(() => {
    if (!social) return
    setEmailAdmin(social.email)
    if (social.nombre) setNombreAdmin((n) => n || social.nombre!)
  }, [social])
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  // enlace de invitacion de otra clinica (programa de referidos)
  const [invitacion, setInvitacion] = useState<{ codigo: string; clinica: string } | null>(null)

  useEffect(() => {
    apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })
      .then(setPlanes)
      .catch(() => setError('No se pudieron cargar los planes. Intente de nuevo más tarde.'))
      .finally(() => setCargandoPlanes(false))
  }, [])

  useEffect(() => {
    const codigo = searchParams.get('ref')?.trim().toUpperCase() || invitacionGuardada()
    if (!codigo) return
    apiFetch<{ clinica: string }>(`/api/v1/publico/invitacion/${encodeURIComponent(codigo)}`, { auth: false })
      .then((r) => setInvitacion({ codigo, clinica: r.clinica }))
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 404) olvidarInvitacion()
      })
  }, [searchParams])

  // Meta: llego al registro
  useEffect(() => {
    rastrear('ViewContent', { content_name: esPrueba ? 'Registro prueba 7 dias' : 'Registro' })
  }, [esPrueba])

  // Meta: InitiateCheckout cuando empieza a escribir (no al abrir la pagina:
  // el plan ya viene elegido en el enlace y eso inflaba el conteo)
  const empezo = useRef(false)
  function alEscribir() {
    if (empezo.current) return
    empezo.current = true
    const plan = planes.find((p) => p.codigo === planCodigo)
    rastrear('InitiateCheckout', { value: Number(plan?.precioMensual ?? 0), currency: 'USD', content_name: plan?.nombre })
  }

  const planesVisibles = useMemo(() => {
    if (!tipoPractica) return []
    return planes.filter((p) => p.codigo.startsWith(PREFIJO_PLANES[tipoPractica]))
  }, [planes, tipoPractica])

  // Al cambiar de tipo, respeta el plan que venia en la URL si aplica a ese
  // tipo; si no, cae en el plan recomendado para ese tipo.
  useEffect(() => {
    if (!tipoPractica || planesVisibles.length === 0) return
    const codigos = planesVisibles.map((p) => p.codigo)
    if (planCodigo && codigos.includes(planCodigo)) return
    if (planPreseleccionado && codigos.includes(planPreseleccionado)) {
      setPlanCodigo(planPreseleccionado)
    } else {
      const defecto = PLAN_DEFECTO[tipoPractica]
      setPlanCodigo(codigos.includes(defecto) ? defecto : codigos[0])
    }
  }, [tipoPractica, planesVisibles])

  if (sesion) {
    return <Navigate to="/panel" replace />
  }

  const esIndividual = tipoPractica === 'INDIVIDUAL'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!planCodigo || !tipoPractica) return
    setError(null)
    setEnviando(true)
    // el mismo id va al Pixel y al servidor: Meta cuenta la prueba una sola vez
    const eventoPrueba = idEvento()
    const campana = campanaGuardada()
    const { fbp, fbc } = cookiesMeta(campana?.fbclid, campana?.en)
    try {
      await apiFetch<RegistroClinicaResponse>('/api/v1/clinicas/registro', {
        method: 'POST',
        auth: false,
        body: {
          nombreClinica,
          nit: codigoPais === 'SV' ? null : nit,
          nrc: null,
          giro: giro || null,
          nombreAdmin,
          emailAdmin,
          password: social ? null : password,
          proveedorSocial: social?.proveedor ?? null,
          idTokenSocial: social?.idToken ?? null,
          planCodigo,
          tipoPractica,
          adminAtiendePacientes: esIndividual || adminAtiendePacientes,
          codigoReferido: invitacion?.codigo ?? null,
          pais: codigoPais,
          zonaHoraria,
          prueba: esPrueba,
          telefono: telefono.trim() || null,
          metaEventId: esPrueba ? eventoPrueba : null,
          fbp,
          fbc,
          origen: origenCampana(),
        },
      })
      olvidarInvitacion()
      const plan = planes.find((p) => p.codigo === planCodigo)
      const valor = Number(plan?.precioMensual ?? 0)
      rastrear('CompleteRegistration', { content_name: plan?.nombre, value: valor, currency: 'USD', status: esPrueba ? 'prueba' : 'pago' })
      if (esPrueba) rastrear('StartTrial', { value: valor, currency: 'USD', predicted_ltv: valor * 12 }, eventoPrueba)
      if (social) {
        const r = await apiFetch<{ sesion: LoginResponse | null }>('/api/v1/auth/social', { method: 'POST', auth: false, body: social })
        if (r.sesion) iniciarConRespuesta(r.sesion)
      } else {
        await login(emailAdmin, password)
      }
      // con prueba gratis entra directo; si no, paga el primer mes antes de entrar
      navigate(esPrueba ? '/panel' : '/activar', { replace: true })
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.body?.message ?? 'No se pudo completar el registro')
      } else {
        setError('No se pudo conectar con el servidor')
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-carton p-4 py-10">
      {esPrueba && (
        <span className="flex items-center gap-2 font-semibold text-tinta">
          <MarcaGoRam className="size-8" />
          <span>
            GR <span className="text-primary">Clinic</span>
          </span>
        </span>
      )}
      <Card className="w-full max-w-2xl">
        {invitacion && (
          <div className="-mt-(--card-spacing) flex items-center gap-2.5 border-b bg-primary/[0.06] px-(--card-spacing) py-3 text-sm text-tinta">
            <Gift className="size-4 shrink-0 text-primary" />
            <span>
              Le invitó <strong className="font-semibold">{invitacion.clinica}</strong>
            </span>
          </div>
        )}
        <CardHeader>
          <CardTitle className="text-2xl">
            {esPrueba
              ? 'Empiece sus 7 días gratis'
              : tipoPractica === null
                ? 'Cree su cuenta'
                : esIndividual
                  ? 'Registre su consultorio'
                  : 'Registre su clínica'}
          </CardTitle>
          <CardDescription>
            {esPrueba
              ? 'Sin tarjeta y sin compromiso. Al día 7 usted decide si continúa; sus datos se guardan siempre.'
              : tipoPractica === null
                ? 'Primero cuéntenos cómo trabaja, para mostrarle solo lo que necesita.'
                : 'Cree su espacio en GoRam Clinic y empiece a atender a sus pacientes hoy mismo.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tipoPractica === null ? (
            <div className="flex flex-col gap-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {OPCIONES_TIPO.map(({ tipo, icono: Icono, titulo, descripcion }) => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => setTipoPractica(tipo)}
                    className="flex flex-col gap-3 rounded-lg border border-border p-5 text-left transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Icono className="size-5" />
                    </div>
                    <span className="font-medium">{titulo}</span>
                    <span className="text-sm text-muted-foreground">{descripcion}</span>
                  </button>
                ))}
              </div>
              <p className="text-center text-sm text-muted-foreground">
                ¿Ya tiene cuenta?{' '}
                <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
                  Inicie sesión
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} onInput={alEscribir} className="flex flex-col gap-6">
              <button
                type="button"
                onClick={() => {
                  setTipoPractica(null)
                  setPlanCodigo(null)
                }}
                className="-mt-2 flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
                {esIndividual ? 'Consultorio individual' : 'Clínica'} · cambiar
              </button>

              {!social && <BotonesSociales onCredencial={conProveedor} ocupado={verificando} separador="o regístrese con su correo" />}

              <div className="flex flex-col gap-2">
                <Label>Elija su plan</Label>
                {cargandoPlanes ? (
                  <p className="text-sm text-muted-foreground">Cargando planes...</p>
                ) : (
                  <div className={cn('grid gap-3', planesVisibles.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
                    {planesVisibles.map((plan) => {
                      const seleccionado = plan.codigo === planCodigo
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setPlanCodigo(plan.codigo)}
                          className={cn(
                            'flex flex-col gap-1 rounded-lg border p-4 text-left transition-colors',
                            seleccionado ? 'border-primary ring-2 ring-primary' : 'border-border hover:border-primary/50',
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{plan.nombre}</span>
                            {seleccionado && <Check className="size-4 text-primary" />}
                          </div>
                          <span className="text-lg font-semibold">${plan.precioMensual.toFixed(2)}</span>
                          <span className="text-xs text-muted-foreground">{esPrueba ? 'al mes, después de los 7 días' : 'al mes'}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {!verPaises ? (
                <button
                  type="button"
                  onClick={() => setVerPaises(true)}
                  className="-mt-2 flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <span aria-hidden="true">{pais.bandera}</span>
                  {pais.nombre} · <span className="underline underline-offset-4">¿Está en otro país?</span>
                </button>
              ) : (
              <div className="flex flex-col gap-2">
                <Label>¿En qué país está su {esIndividual ? 'consultorio' : 'clínica'}?</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
                  {LISTA_PAISES.map((p) => {
                    const elegido = p.codigo === codigoPais
                    return (
                      <button
                        key={p.codigo}
                        type="button"
                        role="radio"
                        aria-checked={elegido}
                        onClick={() => setCodigoPais(p.codigo)}
                        className={cn(
                          'flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-sm transition-colors',
                          elegido ? 'border-primary font-medium ring-2 ring-primary' : 'border-border hover:border-primary/50',
                        )}
                      >
                        <span className="text-lg leading-none" aria-hidden="true">{p.bandera}</span>
                        {p.nombre}
                      </button>
                    )
                  })}
                </div>
                {pais.zonas.length > 1 && (
                  <div className="mt-1 flex flex-col gap-2">
                    <Label htmlFor="zonaHoraria">Zona horaria</Label>
                    <select
                      id="zonaHoraria"
                      value={zonaHoraria}
                      onChange={(e) => setZonaElegida(e.target.value)}
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {pais.zonas.map((z) => (
                        <option key={z.id} value={z.id}>{z.nombre}</option>
                      ))}
                    </select>
                  </div>
                )}
                {pais.nom004 && (
                  <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                    En México el expediente sigue la NOM-004-SSA3-2012: historia clínica, notas firmadas y consentimiento informado con testigos.
                    GoRam Clinic no emite facturas CFDI del SAT; sus recibos son internos.
                  </p>
                )}
              </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="nombreClinica">{esIndividual ? 'Nombre del consultorio' : 'Nombre de la clínica'}</Label>
                  <Input
                    id="nombreClinica"
                    required
                    placeholder={esIndividual ? 'Ej. Consultorio Dra. Martinez' : 'Ej. Clínica San Rafael'}
                    value={nombreClinica}
                    onChange={(e) => setNombreClinica(e.target.value)}
                  />
                </div>
                {/* En El Salvador no se pide NIT ni NRC al registrarse: abruma y no se usa */}
                {codigoPais !== 'SV' && (
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor="nit">{pais.nit}</Label>
                    <Input id="nit" required value={nit} onChange={(e) => setNit(e.target.value)} />
                  </div>
                )}
                {!esPrueba && (
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor="giro">Giro (opcional)</Label>
                    <Input id="giro" value={giro} onChange={(e) => setGiro(e.target.value)} />
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="nombreAdmin">
                    {esIndividual ? 'Su nombre, como aparecerá en citas y recetas' : 'Su nombre (administrador de la clínica)'}
                  </Label>
                  <Input
                    id="nombreAdmin"
                    required
                    placeholder={esIndividual ? 'Ej. Dra. Ana Martinez' : undefined}
                    value={nombreAdmin}
                    onChange={(e) => setNombreAdmin(e.target.value)}
                  />
                  {!esIndividual && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={adminAtiendePacientes}
                        onChange={(e) => setAdminAtiendePacientes(e.target.checked)}
                      />
                      Yo también atiendo pacientes
                    </label>
                  )}
                </div>
                {esPrueba && (
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor="telefono">Teléfono o WhatsApp</Label>
                    <Input
                      id="telefono"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      placeholder={codigoPais === 'SV' ? 'Ej. 7000 0000' : undefined}
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Para ayudarle a configurar su consultorio si lo necesita.</p>
                  </div>
                )}
                {social ? (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 sm:col-span-2">
                    <p className="text-sm">
                      Cuenta de {social.proveedor === 'GOOGLE' ? 'Google' : 'Apple'}: <span className="font-medium">{social.email}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Entrará con su cuenta de {social.proveedor === 'GOOGLE' ? 'Google' : 'Apple'}, sin contraseña.{' '}
                      <button type="button" className="underline underline-offset-2" onClick={() => { setSocial(null); setEmailAdmin('') }}>
                        Usar otro correo
                      </button>
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="emailAdmin">Correo</Label>
                      <Input
                        id="emailAdmin"
                        type="email"
                        required
                        value={emailAdmin}
                        onChange={(e) => setEmailAdmin(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="password">Contraseña</Label>
                      <Input
                        id="password"
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <p className="text-xs leading-relaxed text-muted-foreground">
                Al crear la cuenta acepta los{' '}
                <a href="/terminos" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
                  Términos de uso
                </a>{' '}
                y el{' '}
                <a href="/privacidad" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
                  Aviso de privacidad
                </a>
                , y confirma que cuenta con el consentimiento de sus pacientes para registrar su información.
              </p>

              <Button type="submit" disabled={enviando || !planCodigo} size="lg">
                {enviando
                  ? esIndividual
                    ? 'Creando su consultorio...'
                    : 'Creando su clínica...'
                  : esPrueba
                    ? 'Empezar mis 7 días gratis'
                    : esIndividual
                      ? 'Crear mi consultorio'
                      : 'Crear mi clínica'}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                ¿Ya tiene cuenta?{' '}
                <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
                  Inicie sesión
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
