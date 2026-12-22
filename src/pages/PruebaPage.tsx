import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import type { PlanResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { rastrear } from '@/lib/metaPixel'
import { conCampana } from '@/lib/campana'
import { ArrowRight, BellRing, CalendarCheck, Check, FileSignature, FolderOpen, LockKeyhole, MessageCircle, Smartphone, Wrench } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './PruebaPage.css'

/*
 * /prueba: pagina solo para el trafico de los anuncios (GR Clinic). Sin menu
 * ni enlaces de salida: cada boton lleva al registro con la prueba de 7 dias y
 * el consultorio individual ya elegido, conservando los utm_* del anuncio.
 * El titular repite el gancho del anuncio ("cada paciente que no llega es
 * dinero que se pierde") para que el doctor sepa que llego al lugar correcto.
 * noindex (meta aqui y X-Robots-Tag en nginx).
 */

// WhatsApp de ventas/soporte de GR Clinic, solo digitos con codigo de pais
// (ej. '50370000000'). Vacio: el boton de WhatsApp no se muestra.
const WHATSAPP_VENTAS = ''

const PASOS = [
  {
    icono: BellRing,
    cuando: 'Un día antes',
    titulo: 'Su paciente recibe su recordatorio',
    texto: 'Automático, sin que usted ni su recepcionista hagan nada. Y si quiere, se la confirma por WhatsApp con un toque.',
  },
  {
    icono: FolderOpen,
    cuando: 'Llega el paciente',
    titulo: 'Su expediente ya está abierto',
    texto: 'Alergias, signos vitales, consultas anteriores y fotos, en la computadora o en su celular.',
  },
  {
    icono: FileSignature,
    cuando: 'Termina la consulta',
    titulo: 'La receta sale lista',
    texto: 'Con su nombre, sello y número de junta, y un código QR que cualquier farmacia verifica.',
  },
] as const

const GARANTIAS = [
  { icono: Wrench, texto: 'Le ayudamos a configurarlo' },
  { icono: Smartphone, texto: 'Celular, tablet y computadora' },
  { icono: LockKeyhole, texto: 'Datos cifrados y solo suyos' },
] as const

// Testimonios reales de medicos (con su permiso). Vacio: la seccion no se muestra.
// foto opcional: ruta en /public/landing (cuadrada, ~160px, webp)
const TESTIMONIOS: { texto: string; nombre: string; detalle: string; foto?: string }[] = []

const PREGUNTAS = [
  {
    p: '¿Necesito tarjeta para la prueba?',
    r: 'No. Se registra con su correo y su teléfono, y entra directo. No le pedimos ningún dato de pago durante los 7 días.',
  },
  {
    p: '¿Es difícil de usar? ¿Me ayudan a empezar?',
    r: 'Está hecho para usarse sin capacitación: registra a su primer paciente en minutos. Y si lo necesita, con el teléfono que nos deja al registrarse le ayudamos a configurar su consultorio.',
  },
  {
    p: '¿Los dos planes tienen los 7 días gratis?',
    r: 'Sí. Elija Consultorio o Consultorio Pro: cualquiera de los dos lo prueba 7 días sin pagar. Al terminar, paga el precio del plan que eligió.',
  },
  {
    p: '¿Qué pasa al día 7?',
    r: 'Usted decide si continúa. Si activa su plan, sigue trabajando sin interrupciones. Si no, su cuenta queda en pausa y sus pacientes, citas y recetas se guardan: cuando active, todo sigue ahí.',
  },
  {
    p: '¿Puedo cambiar de plan después?',
    r: 'Sí. Puede pasar de Consultorio a Consultorio Pro, o al revés, desde su panel cuando quiera.',
  },
  {
    p: '¿Mis datos están seguros?',
    r: 'Cada consultorio tiene su propio espacio, separado de los demás, y la conexión va cifrada. Solo usted y el personal que usted autorice entran, y la información de sus pacientes no se comparte con nadie.',
  },
] as const

// Respaldo si la API de planes no responde: los precios vigentes al publicar.
const PLANES_RESPALDO = [
  { codigo: 'CONSULTORIO', nombre: 'Consultorio', precio: 30, agendaEnLinea: false },
  { codigo: 'CONSULTORIO_PRO', nombre: 'Consultorio Pro', precio: 50, agendaEnLinea: true },
]

type PlanVista = (typeof PLANES_RESPALDO)[number]

function destino(plan?: string) {
  return conCampana(`/registro?tipo=consultorio&trial=7${plan ? `&plan=${plan}` : ''}`)
}

function BotonPrueba({ claro = false, plan, texto = 'Empezar mis 7 días gratis' }: { claro?: boolean; plan?: string; texto?: string }) {
  return (
    <Link to={destino(plan)} className={claro ? 'gp-boton gp-boton-claro' : 'gp-boton'}>
      {texto}
      <ArrowRight className="size-5" aria-hidden="true" />
    </Link>
  )
}

const dinero = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

/** Cuanto se pierde al mes por las citas a las que el paciente no llega. */
function Calculadora({ desde }: { desde: number }) {
  const [faltas, setFaltas] = useState(3)
  const [precio, setPrecio] = useState(25)
  const perdida = faltas * precio * 4
  const recuperar = Math.max(1, Math.ceil(desde / precio))
  return (
    <div className="gp-calc">
      <div className="gp-calc-controles">
        <label className="gp-calc-campo">
          <span className="gp-calc-etiqueta">
            Pacientes que no llegan por semana
            <output className="gp-calc-valor">{faltas}</output>
          </span>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={faltas}
            onChange={(e) => setFaltas(Number(e.target.value))}
            style={{ '--gp-lleno': `${((faltas - 1) / 9) * 100}%` } as React.CSSProperties}
          />
        </label>
        <label className="gp-calc-campo">
          <span className="gp-calc-etiqueta">
            Lo que cobra por consulta
            <output className="gp-calc-valor">${precio}</output>
          </span>
          <input
            type="range"
            min={10}
            max={80}
            step={5}
            value={precio}
            onChange={(e) => setPrecio(Number(e.target.value))}
            style={{ '--gp-lleno': `${((precio - 10) / 70) * 100}%` } as React.CSSProperties}
          />
        </label>
      </div>
      <div className="gp-calc-resultado" aria-live="polite">
        <span className="gp-calc-resultado-etiqueta">Se le van al mes</span>
        <strong className="gp-calc-cifra">{dinero(perdida)}</strong>
        <p>
          Con recuperar <b>{recuperar === 1 ? 'un solo paciente' : `${recuperar} pacientes`}</b> al mes, GR Clinic ya se pagó.
        </p>
      </div>
    </div>
  )
}

export function PruebaPage() {
  const [planes, setPlanes] = useState<PlanVista[]>(PLANES_RESPALDO)
  const [barraVisible, setBarraVisible] = useState(false)
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.title = 'GR Clinic · Pruébelo 7 días gratis'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    rastrear('ViewContent', { content_name: 'Landing prueba 7 dias' })
    // precios en vivo de los planes de consultorio individual
    apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })
      .then((lista) => {
        const vivos = lista
          .filter((p) => p.codigo.startsWith('CONSULTORIO'))
          .map((p) => ({ codigo: p.codigo, nombre: p.nombre, precio: Number(p.precioMensual), agendaEnLinea: !!p.incluyeAgendaEnLinea }))
          .sort((a, b) => a.precio - b.precio)
        if (vivos.length) setPlanes(vivos)
      })
      .catch(() => {})
    return () => robots.remove()
  }, [])

  // En el celular, una barra fija con el boton aparece cuando el hero sale de pantalla.
  useEffect(() => {
    const el = heroRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver(([e]) => setBarraVisible(!e.isIntersecting), { threshold: 0 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Aparicion suave de cada bloque al entrar en pantalla (sin JS, todo visible).
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const bloques = document.querySelectorAll<HTMLElement>('.gp [data-aparece]')
    const obs = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('gp-visto')
            obs.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -10% 0px' },
    )
    bloques.forEach((b) => {
      b.classList.add('gp-oculto')
      obs.observe(b)
    })
    return () => obs.disconnect()
  }, [])

  const desde = Math.min(...planes.map((p) => p.precio))
  const enlaceWhatsapp = WHATSAPP_VENTAS
    ? `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent('Hola, vi el anuncio de GR Clinic y tengo una pregunta.')}`
    : null

  return (
    <div className="gp">
      <header className="gp-barra">
        <div className="gp-ancho gp-barra-fila">
          <span className="gp-marca">
            <MarcaGoRam className="size-8" />
            <span>
              GR <b>Clinic</b>
            </span>
          </span>
          <span className="gp-barra-sello">7 días gratis · sin tarjeta</span>
        </div>
      </header>

      <main>
        <section className="gp-hero" ref={heroRef} aria-labelledby="gp-titulo">
          <div className="gp-ancho gp-hero-grid">
            <div className="gp-hero-texto">
              <p className="gp-antetitulo">Para médicos con consultorio propio</p>
              <h1 id="gp-titulo">
                Cada paciente que no llega es <em>dinero que se pierde.</em>
              </h1>
              <p className="gp-bajada">
                GR Clinic le recuerda la cita a cada paciente, le tiene listo su expediente y le hace la receta con QR.{' '}
                <strong>Pruébelo 7 días gratis, sin tarjeta.</strong>
              </p>
              <BotonPrueba />
              <ul className="gp-checks" aria-label="Condiciones de la prueba">
                <li>
                  <Check aria-hidden="true" />
                  Sin tarjeta
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Sin contratos
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Desde ${desde}/mes después
                </li>
              </ul>
            </div>

            <div className="gp-escena">
              <img
                className="gp-escena-foto"
                src="/landing/doctora-1000.webp"
                srcSet="/landing/doctora-640.webp 640w, /landing/doctora-1000.webp 1000w"
                sizes="(min-width: 900px) 480px, 92vw"
                alt="Doctora sonriente con bata blanca y una laptop en su consultorio"
                width={1000}
                height={1250}
                fetchPriority="high"
              />
              <div className="gp-aviso" aria-hidden="true">
                <span className="gp-aviso-icono">
                  <BellRing />
                </span>
                <span className="gp-aviso-texto">
                  <b>Recordatorio enviado</b>
                  <span>María López · mañana, 10:00 a. m.</span>
                </span>
              </div>
              <figure className="gp-telefono">
                <img src="/landing/hoja-del-dia.webp" alt="Pantalla Hoja del día de GR Clinic en un celular, con las citas de hoy" width={430} height={700} />
              </figure>
            </div>
          </div>

          <ul className="gp-ancho gp-garantias" aria-label="Lo que incluye">
            {GARANTIAS.map(({ icono: Icono, texto }) => (
              <li key={texto}>
                <Icono aria-hidden="true" />
                {texto}
              </li>
            ))}
          </ul>
        </section>

        <section className="gp-seccion gp-dinero" aria-labelledby="gp-dinero">
          <div className="gp-ancho gp-dinero-grid" data-aparece>
            <div>
              <p className="gp-antetitulo gp-antetitulo-claro">Haga la cuenta</p>
              <h2 id="gp-dinero">¿Cuánto le cuestan las citas a las que no llegan?</h2>
              <p className="gp-parrafo">Mueva las barras con sus números de una semana normal.</p>
            </div>
            <Calculadora desde={desde} />
          </div>
        </section>

        <section className="gp-seccion gp-producto" aria-labelledby="gp-dia">
          <div className="gp-ancho">
            <div className="gp-encabezado" data-aparece>
              <p className="gp-antetitulo">Así trabaja con GR Clinic</p>
              <h2 id="gp-dia">Usted atiende. Lo demás ya está hecho.</h2>
            </div>
            <div className="gp-producto-grid">
              <ol className="gp-pasos">
                {PASOS.map(({ icono: Icono, cuando, titulo, texto }) => (
                  <li key={titulo} className="gp-paso" data-aparece>
                    <span className="gp-paso-icono">
                      <Icono aria-hidden="true" />
                    </span>
                    <div>
                      <span className="gp-paso-cuando">{cuando}</span>
                      <h3>{titulo}</h3>
                      <p>{texto}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <figure className="gp-pantalla" data-aparece>
                <div className="gp-ventana">
                  <span className="gp-ventana-barra" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <span>clinic.goramsv.com</span>
                  </span>
                  <img
                    src="/landing/agenda-semana.webp"
                    alt="Agenda semanal de GR Clinic con las citas de cada paciente"
                    width={1180}
                    height={820}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption>La agenda de la semana, tal como la verá en su computadora.</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {TESTIMONIOS.length > 0 && (
          <section className="gp-seccion gp-voces" aria-labelledby="gp-voces">
            <div className="gp-ancho">
              <h2 id="gp-voces" data-aparece>Lo que dicen los médicos que ya lo usan.</h2>
              <div className="gp-testimonios">
                {TESTIMONIOS.map((t) => (
                  <figure key={t.nombre} className="gp-testimonio" data-aparece>
                    <blockquote>“{t.texto}”</blockquote>
                    <figcaption>
                      {t.foto && <img src={t.foto} alt="" width={48} height={48} loading="lazy" />}
                      <span>
                        <b>{t.nombre}</b>
                        {t.detalle}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="gp-seccion gp-planes" aria-labelledby="gp-planes">
          <div className="gp-ancho">
            <div className="gp-encabezado" data-aparece>
              <p className="gp-antetitulo">Precios claros</p>
              <h2 id="gp-planes">Elija su plan. Los dos empiezan con 7 días gratis.</h2>
              <p className="gp-parrafo">Pacientes sin límite. Sin contratos: cancele cuando quiera.</p>
            </div>
            <div className="gp-tarifas">
              {planes.map((p, i) => {
                const principal = i === 0
                return (
                  <article key={p.codigo} className={principal ? 'gp-plan' : 'gp-plan gp-plan-pro'} data-aparece>
                    <div className="gp-plan-cabeza">
                      <h3>{p.nombre}</h3>
                      {p.agendaEnLinea && <span className="gp-plan-chip">Con agenda en línea</span>}
                    </div>
                    <p className="gp-plan-precio">
                      <span className="gp-plan-moneda">$</span>
                      {p.precio}
                      <span className="gp-plan-periodo">al mes, después de los 7 días</span>
                    </p>
                    <ul>
                      <li>
                        <Check aria-hidden="true" />
                        Agenda, expedientes y recetas con QR
                      </li>
                      <li>
                        <Check aria-hidden="true" />
                        Recordatorios a sus pacientes
                      </li>
                      <li>
                        <Check aria-hidden="true" />
                        Acceso para su recepcionista
                      </li>
                      {p.agendaEnLinea && (
                        <li className="gp-plan-extra">
                          <CalendarCheck aria-hidden="true" />
                          <span>
                            <b>Agenda en línea:</b> sus pacientes reservan su cita desde un enlace, sin llamarle.
                          </span>
                        </li>
                      )}
                    </ul>
                    <BotonPrueba plan={p.codigo} claro={!principal} texto="Probar 7 días gratis" />
                  </article>
                )
              })}
            </div>
            <p className="gp-hecho" data-aparece>
              <span className="gp-bandera" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Hecho en El Salvador, para los consultorios de aquí.
            </p>
          </div>
        </section>

        <section className="gp-seccion" aria-labelledby="gp-preguntas">
          <div className="gp-ancho gp-angosto">
            <h2 id="gp-preguntas" data-aparece>Preguntas frecuentes</h2>
            <div className="gp-preguntas">
              {PREGUNTAS.map(({ p, r }) => (
                <details key={p}>
                  <summary>{p}</summary>
                  <p>{r}</p>
                </details>
              ))}
            </div>
            {enlaceWhatsapp && (
              <a className="gp-duda" href={enlaceWhatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" />
                ¿Otra pregunta? Escríbanos por WhatsApp
              </a>
            )}
          </div>
        </section>

        <section className="gp-cierre" aria-labelledby="gp-cierre">
          <div className="gp-ancho gp-cierre-grid" data-aparece>
            <div>
              <h2 id="gp-cierre">Su próximo paciente puede ser el primero en GR Clinic.</h2>
              <p>Regístrese en dos minutos y decida en 7 días. Sin tarjeta.</p>
              <BotonPrueba claro />
            </div>
            <img className="gp-cierre-foto" src="/landing/doctora-640.webp" alt="" width={640} height={800} loading="lazy" decoding="async" />
          </div>
        </section>
      </main>

      <footer className="gp-pie">
        <div className="gp-ancho">
          © {new Date().getFullYear()} GR Clinic, de GoRam · El Salvador ·{' '}
          <Link to="/privacidad">Privacidad</Link>
        </div>
      </footer>

      {enlaceWhatsapp && (
        <a
          className={barraVisible ? 'gp-wa gp-wa-alto' : 'gp-wa'}
          href={enlaceWhatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Escríbanos por WhatsApp"
        >
          <MessageCircle aria-hidden="true" />
        </a>
      )}

      <div className={barraVisible ? 'gp-flotante gp-flotante-visible' : 'gp-flotante'} aria-hidden={!barraVisible}>
        <Link to={destino()} className="gp-boton" tabIndex={barraVisible ? 0 : -1}>
          Empezar mis 7 días gratis
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
