import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth-context'
import { apiFetch } from '@/lib/api'
import type { PlanResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { cn } from '@/lib/utils'
import { CalculadoraCitas } from '@/components/landing/calculadora-citas'
import { DemoAgenda } from '@/components/landing/demo-agenda'
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CalendarOff,
  Check,
  ClipboardList,
  KeyRound,
  Lock,
  MessageCircle,
  Mic,
  Plus,
  QrCode,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './LandingPage.css'

/*
 * Pagina de inicio publica. Contrato de diseno (seed 03e27317) en index.html.
 * Corporativa y clara: fotografia real, dispositivos con pantallas reales del
 * sistema y una paleta basada en el isotipo.
 */

const CORREO = 'soporte@goramsv.com'
// WhatsApp oficial de GR Clinic (+503 7552 4384)
const WHATSAPP = '50375524384'
const WHATSAPP_VISIBLE = '7552 4384'
const enlaceWhatsapp = (texto: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`

const AGENDA = [
  { icon: CalendarClock, titulo: 'Día o semana completa', texto: 'Cada cita con el nombre del paciente, la hora y el motivo de consulta.' },
  { icon: CalendarOff, titulo: 'Su horario, respetado', texto: 'Marque sus horas de atención y bloquee vacaciones o congresos.' },
  { icon: Bell, titulo: 'Sala de espera en vivo', texto: 'Recepción marca la llegada y su teléfono le avisa al instante.' },
  { icon: MessageCircle, titulo: 'Recordatorios por WhatsApp', texto: 'Un toque y el paciente recibe la fecha y hora de su cita.' },
] as const

const CONSULTA = [
  { icon: ClipboardList, texto: 'Signos vitales con el valor de la consulta anterior al lado, e IMC calculado.' },
  { icon: Stethoscope, texto: 'Diagnóstico con buscador CIE-10 y plantillas para sus consultas frecuentes.' },
  { icon: Mic, texto: 'Dicte las notas con la voz; lo escrito se guarda como borrador si se va la luz.' },
] as const

const GRUPOS = [
  {
    clave: 'consultorio',
    titulo: 'Para su consultorio',
    texto: 'Un médico, con su asistente o recepcionista.',
    icon: Stethoscope,
    filtro: (codigo: string) => codigo.startsWith('CONSULTORIO'),
  },
  {
    clave: 'clinica',
    titulo: 'Para su clínica',
    texto: 'Varios médicos, con agenda y expedientes compartidos.',
    icon: Users,
    filtro: (codigo: string) => !codigo.startsWith('CONSULTORIO'),
  },
] as const

const SEGURIDAD = [
  { icon: Lock, titulo: 'Cada clínica, aislada', texto: 'La información de su consultorio está separada en la base de datos: nadie de otra clínica puede verla.' },
  { icon: Users, titulo: 'Cada quien ve lo suyo', texto: 'Recepción agenda y cobra; las notas clínicas y los diagnósticos solo los ve el médico.' },
  { icon: QrCode, titulo: 'Privacidad en la receta', texto: 'La verificación pública de una receta solo muestra las iniciales del paciente.' },
  { icon: KeyRound, titulo: 'Acceso con su contraseña', texto: 'Cada persona entra con su propio usuario y puede recuperar su acceso por correo.' },
] as const

const PREGUNTAS = [
  ['¿Necesito instalar algo?', 'No. GR Clinic funciona en el navegador de su computadora, tablet o teléfono. Si quiere, lo agrega a la pantalla de inicio del teléfono y se abre como una app.'],
  ['¿Funciona en el teléfono?', 'Sí. En el teléfono la navegación queda abajo, al alcance del pulgar, y puede recibir avisos de sus citas y de los pacientes que llegan a sala de espera.'],
  ['¿Cómo funciona la receta con código QR?', 'Cada receta sale con su logo, su J.V.P.M., su firma y un código único. La farmacia lo escanea y confirma que la receta es auténtica, quién la firmó y qué medicamentos indica.'],
  ['¿Puedo tener asistente o varios médicos?', 'Sí. Su asistente o recepcionista tiene su propio usuario, y en los planes Clínica puede sumar varios médicos, cada uno con su agenda.'],
  ['¿Puedo cambiar de plan después?', 'Sí, desde la sección Suscripción, cuando lo necesite. Si baja a un plan más pequeño, el sistema le avisa si tiene más usuarios activos de los que ese plan permite.'],
  ['¿Funciona fuera de El Salvador?', 'Sí. También en Guatemala, Honduras, Nicaragua, Costa Rica, Panamá y México: al registrarse elige su país y el sistema usa su documento de identidad, su registro médico, su código telefónico y su hora. En México el expediente sigue la NOM-004-SSA3-2012 (historia clínica, notas firmadas y consentimiento informado con testigos). No emitimos facturas CFDI del SAT.'],
] as const

function precio(p: PlanResponse) {
  return Number(p.precioMensual).toFixed(0)
}

/** Sello de GR Clinic: una linea de pulso que se dibuja al aparecer. */
function Pulso({ claro }: { claro?: boolean }) {
  return (
    <svg className={cn('gl-pulso', claro && 'gl-pulso-claro')} viewBox="0 0 240 40" fill="none" aria-hidden="true">
      <path d="M2 22 H86 L96 22 L105 5 L116 36 L126 11 L134 22 H238" />
    </svg>
  )
}

function Marca({ claro }: { claro?: boolean }) {
  return (
    <span className={cn('gl-marca', claro && 'gl-marca-clara')}>
      <MarcaGoRam className="size-9" />
      <span>
        GR <b>Clinic</b>
      </span>
    </span>
  )
}

export function LandingPage() {
  const { sesion } = useAuth()
  const [planes, setPlanes] = useState<PlanResponse[]>([])
  const [cargandoPlanes, setCargandoPlanes] = useState(true)
  // la burbuja de WhatsApp aparece al bajar, para no tapar la portada
  const [verWhatsapp, setVerWhatsapp] = useState(false)
  useEffect(() => {
    const revisar = () => setVerWhatsapp(window.scrollY > 520)
    revisar()
    window.addEventListener('scroll', revisar, { passive: true })
    return () => window.removeEventListener('scroll', revisar)
  }, [])

  useEffect(() => {
    document.title = 'GR Clinic · Sistema para consultorios y clínicas de El Salvador'
    apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })
      // consultorios primero, luego clinicas; dentro de cada uno, por precio
      .then((p) => setPlanes([...p].sort((a, b) => Number(b.codigo.startsWith('CONSULTORIO')) - Number(a.codigo.startsWith('CONSULTORIO')) || Number(a.precioMensual) - Number(b.precioMensual))))
      .catch(() => setPlanes([]))
      .finally(() => setCargandoPlanes(false))
  }, [])

  // Aparicion suave de cada bloque al entrar en pantalla (sin JS, todo visible).
  useEffect(() => {
    if (sesion || typeof IntersectionObserver === 'undefined') return
    const bloques = document.querySelectorAll<HTMLElement>('.gl [data-aparece]')
    const obs = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('gl-visto')
            obs.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    )
    bloques.forEach((b) => {
      b.classList.add('gl-oculto')
      obs.observe(b)
    })
    return () => obs.disconnect()
  }, [sesion, cargandoPlanes])

  if (sesion) {
    return <Navigate to="/panel" replace />
  }

  const desde = planes.length ? `$${precio(planes[0])}` : null

  return (
    <div className="gl">
      <a href="#contenido" className="gl-saltar">
        Saltar al contenido
      </a>

      <header className="gl-nav">
        <div className="gl-ancho gl-nav-fila">
          <Link to="/" aria-label="GR Clinic, inicio">
            <Marca />
          </Link>
          <nav aria-label="Secciones" className="gl-nav-enlaces">
            <a href="#funciones">Funciones</a>
            <a href="#planes">Planes</a>
            <a href="#seguridad">Seguridad</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
          <div className="gl-nav-acciones">
            <Link to="/login" className="gl-enlace">
              Ingresar
            </Link>
            <Link to="/registro" className="gl-boton gl-boton-chico">
              Crear cuenta
            </Link>
          </div>
        </div>
      </header>

      <main id="contenido">
        {/* ---------- portada ---------- */}
        <section className="gl-hero">
          <div className="gl-ancho gl-hero-grid">
            <div className="gl-hero-texto">
              <p className="gl-antetitulo">Hecho en El Salvador</p>
              <h1>
                Su consultorio en orden, <em>de la agenda a la receta.</em>
              </h1>
              <p className="gl-bajada">
                GR Clinic reúne citas, expedientes, recetas y cobros en un solo sistema, y le recuerda la cita a cada paciente por usted. En su computadora, su tablet y su teléfono.
              </p>
              <div className="gl-hero-acciones">
                <Link to="/registro" className="gl-boton">
                  Crear cuenta
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <a href="#planes" className="gl-boton-linea">
                  Ver planes{desde && <span className="gl-desde">desde {desde} al mes</span>}
                </a>
              </div>
              <ul className="gl-hero-puntos">
                <li>
                  <Check aria-hidden="true" />
                  Recetas con su J.V.P.M. y código QR
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Avisos de citas en su teléfono
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Le ayudamos a configurarlo por WhatsApp
                </li>
              </ul>
            </div>

            <div className="gl-hero-visual">
              <div className="gl-hero-foto">
                <img
                  src="/landing/doctora-1000.webp"
                  srcSet="/landing/doctora-640.webp 640w, /landing/doctora-1000.webp 1000w"
                  sizes="(min-width: 900px) 520px, 90vw"
                  alt="Doctora sonriente con bata blanca y una laptop en su consultorio"
                  width={1000}
                  height={1250}
                  fetchPriority="high"
                />
              </div>
              <div className="gl-aviso" aria-hidden="true">
                <span className="gl-aviso-icono">
                  <Bell />
                </span>
                <span className="gl-aviso-texto">
                  <b>Recordatorio enviado</b>
                  <span>María López · mañana, 10:00 a. m.</span>
                </span>
              </div>
              <figure className="gl-hero-telefono gl-dispositivo">
                <img src="/landing/dispositivo-telefono.webp" alt="" width={760} height={1505} fetchPriority="high" />
                <div className="gl-dispositivo-pantalla">
                  <img
                    src="/landing/panel-telefono-real.png"
                    alt="Captura real de la hoja del día de GR Clinic en un teléfono"
                    width={430}
                    height={932}
                    fetchPriority="high"
                  />
                </div>
              </figure>
            </div>
          </div>
        </section>

        {/* ---------- el dinero de las citas perdidas ---------- */}
        <section className="gl-dinero" aria-labelledby="dinero-titulo">
          <div className="gl-ancho gl-dinero-grid" data-aparece>
            <div>
              <p className="gl-antetitulo gl-antetitulo-claro">Haga la cuenta</p>
              <h2 id="dinero-titulo">Cada paciente que no llega es dinero que se pierde.</h2>
              <p className="gl-parrafo">Mueva las barras con los números de una semana normal en su consultorio.</p>
            </div>
            <CalculadoraCitas desde={planes.length ? Number(precio(planes[0])) : 30} />
          </div>
        </section>

        {/* ---------- demostracion que se toca ---------- */}
        <section className="gl-seccion gl-demo" aria-labelledby="demo-titulo">
          <div className="gl-ancho">
            <div className="gl-cabecera" data-aparece>
              <p className="gl-antetitulo">Pruébelo aquí mismo</p>
              <h2 id="demo-titulo">Agende una cita y vea qué pasa después.</h2>
              <p className="gl-parrafo">Tres toques: usted agenda, GR Clinic le recuerda al paciente y él confirma. Sin registrarse.</p>
            </div>
            <div className="gl-demo-caja" data-aparece>
              <DemoAgenda destino="/registro" textoBoton="Crear cuenta" />
            </div>
          </div>
        </section>

        {/* ---------- el recorrido de una consulta ---------- */}
        <section id="funciones" className="gl-seccion gl-recorrido" aria-labelledby="recorrido-titulo">
          <div className="gl-ancho">
            <div className="gl-cabecera" data-aparece>
              <Pulso />
              <p className="gl-antetitulo">El recorrido de una consulta</p>
              <h2 id="recorrido-titulo">De la cita a la receta, todo en un solo lugar.</h2>
            </div>

            <ol className="gl-capitulos">
              <li className="gl-capitulo gl-capitulo-lado" data-aparece>
                <span className="gl-capitulo-num" aria-hidden="true">01</span>
                <div className="gl-capitulo-texto">
                  <p className="gl-capitulo-momento">Antes de la consulta</p>
                  <h3>Toda su semana, a un vistazo.</h3>
                  <p>Agendar toma segundos: toque una hora libre, escriba el nombre del paciente y listo. Si es nuevo, lo registra ahí mismo.</p>
                  <ul className="gl-mini">
                    {AGENDA.map(({ icon: Icono, titulo, texto }) => (
                      <li key={titulo}>
                        <Icono aria-hidden="true" />
                        <span>
                          <b>{titulo}.</b> {texto}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <figure className="gl-marco">
                  <span className="gl-marco-barra" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <span>Agenda</span>
                  </span>
                  <img src="/landing/agenda-tablet-real.png" alt="Captura real de la agenda semanal de GR Clinic" width={1180} height={820} loading="lazy" decoding="async" />
                </figure>
              </li>

              <li className="gl-capitulo gl-capitulo-ancho" data-aparece>
                <span className="gl-capitulo-num" aria-hidden="true">02</span>
                <div className="gl-capitulo-texto gl-capitulo-texto-ancho">
                  <div>
                    <p className="gl-capitulo-momento">Durante la consulta</p>
                    <h3>El expediente, al lado de la nota.</h3>
                  </div>
                  <p>Alergias en rojo, antecedentes, medicamentos actuales y consultas anteriores, sin cambiar de pantalla.</p>
                </div>
                <figure className="gl-marco">
                  <span className="gl-marco-barra" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <span>Consulta</span>
                  </span>
                  <img src="/landing/consulta-escritorio-real.png" alt="Captura real de una consulta con expediente lateral, signos vitales y diagnóstico" width={1440} height={940} loading="lazy" decoding="async" />
                </figure>
                <ul className="gl-mini gl-mini-fila">
                  {CONSULTA.map(({ icon: Icono, texto }) => (
                    <li key={texto}>
                      <Icono aria-hidden="true" />
                      <span>{texto}</span>
                    </li>
                  ))}
                </ul>
              </li>

              <li className="gl-capitulo gl-capitulo-lado gl-capitulo-invertido" data-aparece>
                <span className="gl-capitulo-num" aria-hidden="true">03</span>
                <div className="gl-capitulo-texto">
                  <p className="gl-capitulo-momento">Al terminar</p>
                  <h3>Una receta que habla bien de usted.</h3>
                  <p>Con un clic sale en carta o media carta, con su logo, su especialidad, su J.V.P.M. y su firma. El código QR permite a cualquier farmacia confirmar que es auténtica.</p>
                  <ul className="gl-checks">
                    <li>
                      <Check aria-hidden="true" />
                      Medicamentos que usted ya recetó, sugeridos al escribir
                    </li>
                    <li>
                      <Check aria-hidden="true" />
                      Constancias e incapacidades con las fechas calculadas
                    </li>
                    <li>
                      <Check aria-hidden="true" />
                      Su paciente se lleva sus indicaciones en el teléfono
                    </li>
                  </ul>
                </div>
                <div className="gl-receta-papel">
                  <img src="/landing/receta.png" alt="Receta impresa con el logo del consultorio, la J.V.P.M., la firma del médico y un código QR" width={1224} height={1584} loading="lazy" decoding="async" />
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* ---------- planes ---------- */}
        <section id="planes" className="gl-seccion gl-planes" aria-labelledby="planes-titulo">
          <div className="gl-ancho">
            <div className="gl-cabecera gl-cabecera-centro" data-aparece>
              <h2 id="planes-titulo">Un plan para cada práctica.</h2>
              <p className="gl-parrafo">Precio mensual, sin contratos. Pacientes sin límite en todos los planes.</p>
            </div>
            {cargandoPlanes ? (
              <p className="gl-cargando">Cargando planes…</p>
            ) : planes.length === 0 ? (
              <p className="gl-cargando">
                No pudimos cargar los planes en este momento. Escríbanos a <a href={`mailto:${CORREO}`}>{CORREO}</a> y le enviamos los precios.
              </p>
            ) : (
              <div className="gl-grupos">
                {GRUPOS.map(({ clave, titulo, texto, icon: IconoGrupo, filtro }) => {
                  const lista = planes.filter((p) => filtro(p.codigo))
                  if (lista.length === 0) return null
                  return (
                    <div key={clave} className="gl-grupo" data-aparece>
                      <header className="gl-grupo-cabeza">
                        <span className="gl-icono">
                          <IconoGrupo aria-hidden="true" />
                        </span>
                        <div>
                          <h3>{titulo}</h3>
                          <p>{texto}</p>
                        </div>
                      </header>
                      <div className="gl-grupo-planes" role="list">
                        {lista.map((p) => {
                          const destacado = p.codigo === 'CONSULTORIO_PRO' || p.codigo === 'CLINICA'
                          return (
                            <article key={p.id} role="listitem" className={cn('gl-plan', destacado && 'gl-plan-destacado')}>
                              <header>
                                <h4>{p.nombre}</h4>
                                {destacado && <span className="gl-plan-marca">Recomendado</span>}
                              </header>
                              <p className="gl-plan-precio">
                                <span className="gl-plan-moneda">$</span>
                                {precio(p)}
                                <span className="gl-plan-periodo">al mes</span>
                              </p>
                              <ul>
                                <li>
                                  <Check aria-hidden="true" />
                                  {p.limiteDoctores === null ? 'Médicos sin límite' : p.limiteDoctores === 1 ? '1 médico' : `Hasta ${p.limiteDoctores} médicos`}
                                </li>
                                <li>
                                  <Check aria-hidden="true" />
                                  {p.limiteUsuarios === null ? 'Usuarios sin límite' : `${p.limiteUsuarios} usuarios en total`}
                                </li>
                                <li>
                                  <Check aria-hidden="true" />
                                  Agenda, expedientes, recetas y avisos
                                </li>
                                {p.incluyeAgendaEnLinea && (
                                  <li>
                                    <Check aria-hidden="true" />
                                    Agenda en línea para sus pacientes
                                  </li>
                                )}
                              </ul>
                              <Link to={`/registro?plan=${p.codigo}`} className={destacado ? 'gl-boton' : 'gl-boton-linea'}>
                                Elegir {p.nombre}
                              </Link>
                            </article>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* ---------- seguridad ---------- */}
        <section id="seguridad" className="gl-seguridad" aria-labelledby="seg-titulo">
          <div className="gl-ancho gl-seguridad-grid" data-aparece>
            <div>
              <ShieldCheck className="gl-seguridad-sello" aria-hidden="true" />
              <h2 id="seg-titulo">Datos de salud, tratados como lo que son.</h2>
              <p className="gl-parrafo">La información de sus pacientes es confidencial. El sistema está construido para que siga siéndolo.</p>
            </div>
            <dl className="gl-seguridad-lista">
              {SEGURIDAD.map(({ icon: Icono, titulo, texto }) => (
                <div key={titulo}>
                  <dt>
                    <Icono aria-hidden="true" />
                    {titulo}
                  </dt>
                  <dd>{texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ---------- preguntas ---------- */}
        <section id="preguntas" className="gl-seccion" aria-labelledby="preguntas-titulo">
          <div className="gl-ancho gl-preguntas-grid" data-aparece>
            <div>
              <h2 id="preguntas-titulo">Preguntas frecuentes</h2>
              <p className="gl-parrafo">¿Tiene otra duda? Escríbanos y le responde una persona, no un robot.</p>
              <a className="gl-wa-enlace" href={enlaceWhatsapp('Hola, tengo una pregunta sobre GR Clinic.')} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" />
                WhatsApp {WHATSAPP_VISIBLE}
              </a>
            </div>
            <div className="gl-preguntas">
              {PREGUNTAS.map(([p, r]) => (
                <details key={p}>
                  <summary>
                    {p}
                    <Plus aria-hidden="true" />
                  </summary>
                  <p>{r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- cierre ---------- */}
        <section className="gl-cierre" aria-labelledby="cierre-titulo">
          <div className="gl-ancho gl-cierre-interior" data-aparece>
            <Pulso claro />
            <h2 id="cierre-titulo">Dedique su tiempo a sus pacientes, no al papeleo.</h2>
            <p>Cree la cuenta de su consultorio en unos minutos y empiece a agendar hoy.</p>
            <div className="gl-cierre-acciones">
              <Link to="/registro" className="gl-boton-blanco">
                Crear cuenta
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href={enlaceWhatsapp('Hola, quiero conocer GR Clinic.')} target="_blank" rel="noopener noreferrer" className="gl-enlace-blanco">
                <MessageCircle className="size-4" aria-hidden="true" />
                Escríbanos por WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="gl-pie">
        <div className="gl-ancho gl-pie-grid">
          <div className="gl-pie-marca">
            <Marca />
            <p>Sistema para consultorios y clínicas de El Salvador. GR Clinic es un producto de GoRam.</p>
          </div>
          <nav aria-label="Producto">
            <h3>Producto</h3>
            <a href="#funciones">Funciones</a>
            <a href="#planes">Planes</a>
            <a href="#seguridad">Seguridad</a>
            <Link to="/verificar">Verificar una receta</Link>
          </nav>
          <nav aria-label="Cuenta">
            <h3>Cuenta</h3>
            <Link to="/login">Ingresar</Link>
            <Link to="/registro">Crear cuenta</Link>
            <Link to="/olvide-password">Recuperar contraseña</Link>
          </nav>
          <div>
            <h3>Contacto</h3>
            <a href={enlaceWhatsapp('Hola, quiero conocer GR Clinic.')} target="_blank" rel="noopener noreferrer">
              WhatsApp {WHATSAPP_VISIBLE}
            </a>
            <a href={`mailto:${CORREO}`}>{CORREO}</a>
          </div>
        </div>
        <div className="gl-ancho gl-pie-legal">
          © {new Date().getFullYear()} GoRam. Todos los derechos reservados. · <Link to="/terminos">Términos de uso</Link> ·{' '}
          <Link to="/privacidad">Aviso de privacidad</Link>
        </div>
      </footer>

      <a className={cn('gl-wa', verWhatsapp && 'gl-wa-visible')} tabIndex={verWhatsapp ? 0 : -1} href={enlaceWhatsapp('Hola, quiero conocer GR Clinic.')} target="_blank" rel="noopener noreferrer" aria-label="Escríbanos por WhatsApp">
        <MessageCircle aria-hidden="true" />
      </a>
    </div>
  )
}
