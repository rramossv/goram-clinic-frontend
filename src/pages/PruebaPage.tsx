import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import type { PlanResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { rastrear } from '@/lib/metaPixel'
import { conCampana } from '@/lib/campana'
import { CalculadoraCitas } from '@/components/landing/calculadora-citas'
import { DemoAgenda } from '@/components/landing/demo-agenda'
import { FormularioPrueba, type FormularioPruebaRef } from '@/components/registro/registro-prueba'
import { ArrowRight, CalendarCheck, CalendarDays, Check, LockKeyhole, MessageCircle, Smartphone, Wrench } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './PruebaPage.css'

/*
 * /prueba: pagina solo para el trafico de los anuncios (GR Clinic). Sin menu
 * ni enlaces de salida. El registro de 4 datos esta en la primera pantalla,
 * junto al titular: ningun boton cambia de pagina, todos suben al formulario.
 * Un solo precio a la vista ("desde $30"); la comparacion de planes va al final.
 * El titular repite el gancho del anuncio ("cada paciente que no llega es
 * dinero que se pierde") para que el doctor sepa que llego al lugar correcto.
 * noindex (meta aqui y X-Robots-Tag en nginx).
 */

// WhatsApp de ventas/soporte de GR Clinic, solo digitos con codigo de pais
// (ej. '50370000000'). Vacio: el boton de WhatsApp no se muestra.
const WHATSAPP_VENTAS = '50375524384'

const GARANTIAS = [
  { icono: Wrench, texto: 'Le ayudamos a configurarlo' },
  { icono: Smartphone, texto: 'Celular, tablet y computadora' },
  { icono: LockKeyhole, texto: 'Datos cifrados y solo suyos' },
] as const

// Testimonios REALES de medicos, con su permiso. Nunca inventar. Un testimonio
// solo se muestra cuando tiene nombre y frase; mientras los dos esten vacios,
// la seccion entera queda oculta.
const TESTIMONIOS: { nombre: string; especialidad: string; ciudad: string; frase: string }[] = [
  { nombre: '', especialidad: '', ciudad: '', frase: '' },
  { nombre: '', especialidad: '', ciudad: '', frase: '' },
]
const TESTIMONIOS_LISTOS = TESTIMONIOS.filter((t) => t.nombre.trim() && t.frase.trim())

const frasePrecio = (desde: number) => `7 días gratis, sin tarjeta. Después, desde $${desde}/mes.`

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

/** No cambia de pagina: sube al formulario de la primera pantalla. */
function BotonPrueba({
  claro = false,
  texto = 'Empezar mis 7 días gratis',
  alTocar,
  tabIndex,
}: {
  claro?: boolean
  texto?: string
  alTocar: () => void
  tabIndex?: number
}) {
  return (
    <button type="button" onClick={alTocar} tabIndex={tabIndex} className={claro ? 'gp-boton gp-boton-claro' : 'gp-boton'}>
      {texto}
      <ArrowRight className="size-5" aria-hidden="true" />
    </button>
  )
}

export function PruebaPage() {
  const [planes, setPlanes] = useState<PlanVista[]>(PLANES_RESPALDO)
  const [barraVisible, setBarraVisible] = useState(false)
  const [plan, setPlan] = useState('CONSULTORIO')
  const heroRef = useRef<HTMLElement>(null)
  const formulario = useRef<FormularioPruebaRef>(null)
  const irAlFormulario = () => formulario.current?.enfocar()
  const elegirPlan = (codigo: string) => {
    setPlan(codigo)
    irAlFormulario()
  }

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

  // En el celular, una barra fija con el boton aparece cuando el formulario sale de pantalla.
  useEffect(() => {
    const el = document.getElementById('registro') ?? heroRef.current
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
              <p className="gp-precio-linea">{frasePrecio(desde)}</p>
              <p className="gp-bajada">
                GR Clinic le recuerda la cita a cada paciente, le tiene listo su expediente y le hace la receta con QR.
              </p>
              <ul className="gp-garantias" aria-label="Lo que incluye">
                {GARANTIAS.map(({ icono: Icono, texto }) => (
                  <li key={texto}>
                    <Icono aria-hidden="true" />
                    {texto}
                  </li>
                ))}
              </ul>
            </div>

            <div className="gp-registro">
              <div className="gp-registro-caja">
                <FormularioPrueba
                  ref={formulario}
                  plan={plan}
                  variante="landing"
                  encabezado={
                    <p className="gp-registro-titulo">
                      <CalendarDays aria-hidden="true" />
                      Así se verá su agenda en 2 minutos
                    </p>
                  }
                />
              </div>
              <p className="gp-ya">
                <span className="gp-bandera" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                Médicos en El Salvador ya atienden con GR Clinic.
              </p>
              <p className="gp-cuenta">
                ¿Ya tiene cuenta? <Link to="/login">Inicie sesión</Link>
              </p>
            </div>
          </div>
        </section>

        {TESTIMONIOS_LISTOS.length > 0 && (
          <section className="gp-seccion gp-voces" aria-labelledby="gp-voces">
            <div className="gp-ancho">
              <h2 id="gp-voces" data-aparece>
                Lo que dicen los médicos que ya lo usan.
              </h2>
              <div className="gp-testimonios">
                {TESTIMONIOS_LISTOS.map((t) => (
                  <figure key={t.nombre} className="gp-testimonio" data-aparece>
                    <blockquote>“{t.frase}”</blockquote>
                    <figcaption>
                      <span>
                        <b>{t.nombre}</b>
                        {[t.especialidad, t.ciudad].filter(Boolean).join(' · ')}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="gp-seccion gp-dinero" aria-labelledby="gp-dinero">
          <div className="gp-ancho gp-dinero-grid" data-aparece>
            <div>
              <p className="gp-antetitulo gp-antetitulo-claro">Haga la cuenta</p>
              <h2 id="gp-dinero">¿Cuánto le cuestan las citas a las que no llegan?</h2>
              <p className="gp-parrafo">Mueva las barras con sus números de una semana normal.</p>
            </div>
            <CalculadoraCitas desde={desde} />
          </div>
        </section>

        <section className="gp-seccion gp-demo" aria-labelledby="gp-demo">
          <div className="gp-ancho">
            <div className="gp-encabezado" data-aparece>
              <p className="gp-antetitulo">Pruébelo aquí mismo</p>
              <h2 id="gp-demo">Agende una cita y vea qué pasa después.</h2>
              <p className="gp-parrafo">Tres toques: usted agenda, GR Clinic le recuerda al paciente y él confirma.</p>
            </div>
            <div className="gp-demo-caja" data-aparece>
              <DemoAgenda destino={destino()} textoBoton="Empezar mis 7 días gratis" alElegir={irAlFormulario} />
            </div>
          </div>
        </section>

        <section className="gp-seccion gp-planes" aria-labelledby="gp-planes">
          <div className="gp-ancho">
            <div className="gp-encabezado" data-aparece>
              <p className="gp-antetitulo">Para quien quiera comparar</p>
              <h2 id="gp-planes">Los planes, en detalle.</h2>
              <p className="gp-parrafo">{frasePrecio(desde)} Pacientes sin límite y sin contratos.</p>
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
                    <BotonPrueba claro={!principal} texto="Probar 7 días gratis" alTocar={() => elegirPlan(p.codigo)} />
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
              <p>{frasePrecio(desde)}</p>
              <BotonPrueba claro alTocar={irAlFormulario} />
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
        <BotonPrueba alTocar={irAlFormulario} tabIndex={barraVisible ? 0 : -1} />
      </div>
    </div>
  )
}
