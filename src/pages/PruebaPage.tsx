import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import type { PlanResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { rastrear } from '@/lib/metaPixel'
import { conCampana } from '@/lib/campana'
import { ArrowRight, BellRing, CalendarCheck, Check, FolderOpen, QrCode } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './PruebaPage.css'

/*
 * /prueba: pagina solo para el trafico de los anuncios. Sin menu ni enlaces de
 * salida: cada boton lleva al registro con la prueba de 7 dias y el
 * consultorio individual ya elegido, conservando los utm_* del anuncio.
 * noindex (meta aqui y X-Robots-Tag en nginx). Mobile-first y liviana: la
 * foto de la doctora de la campana y capturas reales del sistema.
 */

const BENEFICIOS = [
  {
    icono: BellRing,
    titulo: 'Menos pacientes que faltan',
    texto: 'Un correo automático le recuerda la cita a su paciente un día antes, y con un toque se la confirma por WhatsApp.',
  },
  {
    icono: FolderOpen,
    titulo: 'Expedientes siempre a mano',
    texto: 'Historial, alergias, signos vitales y fotos de cada paciente, en su celular o en la computadora del consultorio.',
  },
  {
    icono: QrCode,
    titulo: 'Recetas profesionales con QR',
    texto: 'Con su nombre, sello y número de junta. Cualquier farmacia la verifica escaneando el código.',
  },
] as const

// Testimonios reales de medicos (con su permiso). Vacio: la seccion no se muestra.
const TESTIMONIOS: { texto: string; nombre: string; detalle: string }[] = []

const PREGUNTAS = [
  {
    p: '¿Necesito tarjeta para la prueba?',
    r: 'No. Se registra con su correo y su teléfono, y entra directo. No le pedimos ningún dato de pago durante los 7 días.',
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

export function PruebaPage() {
  const [planes, setPlanes] = useState<PlanVista[]>(PLANES_RESPALDO)
  const [barraVisible, setBarraVisible] = useState(false)
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.title = 'Pruebe GoRam Clinic gratis 7 días'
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

  const desde = Math.min(...planes.map((p) => p.precio))

  return (
    <div className="gp">
      <header className="gp-barra">
        <div className="gp-ancho gp-barra-fila">
          <span className="gp-marca">
            <MarcaGoRam className="size-8" />
            <span>
              GoRam <b>Clinic</b>
            </span>
          </span>
          <span className="gp-barra-sello">7 días gratis · sin tarjeta</span>
        </div>
      </header>

      <main>
        <section className="gp-hero" ref={heroRef} aria-labelledby="gp-titulo">
          <div className="gp-ancho gp-hero-grid">
            <div className="gp-hero-texto">
              <h1 id="gp-titulo">
                Su consultorio en orden, desde el primer paciente.
              </h1>
              <p className="gp-bajada">
                Agenda, expedientes y recetas con QR en su celular y en la computadora. <strong>Pruébelo 7 días gratis, sin tarjeta.</strong>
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
              <figure className="gp-telefono">
                <img src="/landing/hoja-del-dia.webp" alt="Pantalla Hoja del día de GoRam Clinic en un celular, con las citas de hoy" width={430} height={700} />
              </figure>
            </div>
          </div>
        </section>

        <section className="gp-seccion gp-producto" aria-labelledby="gp-beneficios">
          <div className="gp-ancho gp-producto-grid">
            <div>
              <h2 id="gp-beneficios">Lo que cambia en su consultorio desde la primera semana.</h2>
              <dl className="gp-beneficios">
                {BENEFICIOS.map(({ icono: Icono, titulo, texto }) => (
                  <div key={titulo} className="gp-beneficio">
                    <dt>
                      <Icono aria-hidden="true" />
                      {titulo}
                    </dt>
                    <dd>{texto}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <figure className="gp-pantalla">
              <img
                src="/landing/agenda-semana.webp"
                alt="Agenda semanal de GoRam Clinic con las citas de cada paciente"
                width={1180}
                height={820}
                loading="lazy"
                decoding="async"
              />
              <figcaption>La agenda de la semana, tal como la verá en su computadora.</figcaption>
            </figure>
          </div>
        </section>

        <section className="gp-seccion gp-planes" aria-labelledby="gp-planes">
          <div className="gp-ancho">
            <h2 id="gp-planes">Elija su plan. Los dos empiezan con 7 días gratis.</h2>
            <p className="gp-parrafo">Pacientes sin límite. Sin contratos: cancele cuando quiera.</p>
            <div className="gp-tarifas">
              {planes.map((p, i) => {
                const principal = i === 0
                return (
                  <article key={p.codigo} className={principal ? 'gp-plan' : 'gp-plan gp-plan-pro'}>
                    <h3>{p.nombre}</h3>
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
          </div>
        </section>

        <section className="gp-seccion gp-pais" aria-labelledby="gp-pais">
          <div className="gp-ancho gp-pais-fila">
            <span className="gp-bandera" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <div>
              <h2 id="gp-pais">Hecho en El Salvador.</h2>
              <p className="gp-parrafo">Pensado para la forma de trabajar de los consultorios de aquí, con soporte en español cuando lo necesite.</p>
            </div>
          </div>
          {TESTIMONIOS.length > 0 && (
            <div className="gp-ancho gp-testimonios">
              {TESTIMONIOS.map((t) => (
                <figure key={t.nombre} className="gp-testimonio">
                  <blockquote>“{t.texto}”</blockquote>
                  <figcaption>
                    <b>{t.nombre}</b> · {t.detalle}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>

        <section className="gp-seccion" aria-labelledby="gp-preguntas">
          <div className="gp-ancho gp-angosto">
            <h2 id="gp-preguntas">Preguntas frecuentes</h2>
            <div className="gp-preguntas">
              {PREGUNTAS.map(({ p, r }) => (
                <details key={p}>
                  <summary>{p}</summary>
                  <p>{r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="gp-cierre" aria-labelledby="gp-cierre">
          <div className="gp-ancho gp-cierre-grid">
            <div>
              <h2 id="gp-cierre">Empiece hoy y decida en 7 días.</h2>
              <p>Registre a su próximo paciente en minutos. Sin tarjeta.</p>
              <BotonPrueba claro />
            </div>
            <img className="gp-cierre-foto" src="/landing/doctora-640.webp" alt="" width={640} height={800} loading="lazy" decoding="async" />
          </div>
        </section>
      </main>

      <footer className="gp-pie">
        <div className="gp-ancho">© {new Date().getFullYear()} GoRam Clinic · El Salvador</div>
      </footer>

      <div className={barraVisible ? 'gp-flotante gp-flotante-visible' : 'gp-flotante'} aria-hidden={!barraVisible}>
        <Link to={destino()} className="gp-boton" tabIndex={barraVisible ? 0 : -1}>
          Empezar mis 7 días gratis
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
