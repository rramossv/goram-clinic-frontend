import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import type { PlanResponse } from '@/types'
import { MarcaGoRam } from '@/components/marca'
import { rastrear } from '@/lib/metaPixel'
import { conCampana } from '@/lib/campana'
import { ArrowRight, BellRing, Check, FolderOpen, QrCode } from 'lucide-react'
import '@fontsource-variable/instrument-sans'
import './PruebaPage.css'

/*
 * /prueba: pagina solo para el trafico de los anuncios. Sin menu ni enlaces de
 * salida: cada boton lleva al registro con la prueba de 7 dias y el
 * consultorio individual ya elegido, conservando los utm_* del anuncio.
 * noindex (meta aqui y X-Robots-Tag en nginx). Mobile-first y liviana: una
 * sola foto, sin librerias de animacion.
 */

// Cambiar por la foto de la doctora de la campana (mismo tamano 3:2, .webp)
const FOTO = { src: '/landing/medico.webp', ancho: 1800, alto: 1200, alt: 'Médico sonriente con su bata y estetoscopio' }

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
    p: '¿Qué pasa al día 7?',
    r: 'Usted decide si continúa. Si activa su plan, sigue trabajando sin interrupciones. Si no, su cuenta queda en pausa y sus pacientes, citas y recetas se guardan: cuando active, todo sigue ahí.',
  },
  {
    p: '¿Mis datos están seguros?',
    r: 'Cada consultorio tiene su propio espacio, separado de los demás, y la conexión va cifrada. Solo usted y el personal que usted autorice entran, y la información de sus pacientes no se comparte con nadie.',
  },
] as const

const DESTINO = '/registro?tipo=consultorio&trial=7'

function BotonPrueba({ claro = false }: { claro?: boolean }) {
  return (
    <Link to={conCampana(DESTINO)} className={claro ? 'gp-boton gp-boton-claro' : 'gp-boton'}>
      Empezar mis 7 días gratis
      <ArrowRight className="size-5" aria-hidden="true" />
    </Link>
  )
}

/** Aparece suave al entrar en pantalla (sin movimiento si el sistema pide reducirlo). */
function Aparece({ children, className = '', retraso = 0 }: { children: ReactNode; className?: string; retraso?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true)
          obs.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return (
    <div ref={ref} className={`gp-aparece ${visible ? 'gp-visible' : ''} ${className}`} style={{ transitionDelay: `${retraso}ms` }}>
      {children}
    </div>
  )
}

export function PruebaPage() {
  const [desde, setDesde] = useState<number | null>(null)

  useEffect(() => {
    document.title = 'Pruebe GoRam Clinic gratis 7 días'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    rastrear('ViewContent', { content_name: 'Landing prueba 7 dias' })
    // precio en vivo del plan de consultorio mas barato
    apiFetch<PlanResponse[]>('/api/v1/planes', { auth: false })
      .then((planes) => {
        const precios = planes.filter((p) => p.codigo.startsWith('CONSULTORIO')).map((p) => Number(p.precioMensual))
        if (precios.length) setDesde(Math.min(...precios))
      })
      .catch(() => {})
    return () => robots.remove()
  }, [])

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
        <section className="gp-hero">
          <div className="gp-ancho gp-hero-grid">
            <div className="gp-hero-texto">
              <p className="gp-etiqueta">Para médicos con consultorio propio</p>
              <h1>
                Su consultorio ordenado en 7 días. <span>Pruébelo gratis.</span>
              </h1>
              <p className="gp-bajada">Agenda, expedientes y recetas con QR desde su celular. Sin tarjeta, sin compromiso.</p>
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
                  Sus datos se guardan siempre
                </li>
              </ul>
            </div>
            <figure className="gp-hero-foto">
              <img src={FOTO.src} alt={FOTO.alt} width={FOTO.ancho} height={FOTO.alto} fetchPriority="high" decoding="async" />
              <figcaption className="gp-ficha" aria-hidden="true">
                <span className="gp-ficha-dia">Día 1</span>
                <span className="gp-ficha-texto">Primer paciente registrado</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="gp-seccion" aria-labelledby="gp-beneficios">
          <div className="gp-ancho">
            <Aparece>
              <h2 id="gp-beneficios">Lo que cambia en su consultorio desde la primera semana</h2>
            </Aparece>
            <div className="gp-beneficios">
              {BENEFICIOS.map(({ icono: Icono, titulo, texto }, i) => (
                <Aparece key={titulo} retraso={i * 90} className="gp-beneficio">
                  <span className="gp-icono">
                    <Icono aria-hidden="true" />
                  </span>
                  <h3>{titulo}</h3>
                  <p>{texto}</p>
                </Aparece>
              ))}
            </div>
          </div>
        </section>

        <section className="gp-seccion gp-confianza" aria-labelledby="gp-confianza">
          <div className="gp-ancho">
            <Aparece className="gp-confianza-fila">
              <p className="gp-bandera" aria-hidden="true">
                🇸🇻
              </p>
              <div>
                <h2 id="gp-confianza">Hecho en El Salvador</h2>
                <p>Pensado para la forma de trabajar de los consultorios de aquí, con soporte en español cuando lo necesite.</p>
              </div>
            </Aparece>
            {TESTIMONIOS.length > 0 && (
              <div className="gp-testimonios">
                {TESTIMONIOS.map((t, i) => (
                  <Aparece key={t.nombre} retraso={i * 90} className="gp-testimonio">
                    <blockquote>“{t.texto}”</blockquote>
                    <p>
                      <b>{t.nombre}</b> · {t.detalle}
                    </p>
                  </Aparece>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="gp-seccion" aria-labelledby="gp-precio">
          <div className="gp-ancho">
            <Aparece className="gp-precio">
              <p className="gp-etiqueta" id="gp-precio">
                Después de la prueba
              </p>
              <p className="gp-precio-cifra">
                desde <b>${desde ?? 30}</b>
                <span>/mes</span>
              </p>
              <p className="gp-precio-condiciones">Sin contratos · Cancele cuando quiera</p>
            </Aparece>
          </div>
        </section>

        <section className="gp-seccion" aria-labelledby="gp-preguntas">
          <div className="gp-ancho gp-angosto">
            <Aparece>
              <h2 id="gp-preguntas">Preguntas frecuentes</h2>
            </Aparece>
            <div className="gp-preguntas">
              {PREGUNTAS.map(({ p, r }, i) => (
                <Aparece key={p} retraso={i * 70}>
                  <details>
                    <summary>{p}</summary>
                    <p>{r}</p>
                  </details>
                </Aparece>
              ))}
            </div>
          </div>
        </section>

        <section className="gp-cierre">
          <div className="gp-ancho">
            <Aparece className="gp-cierre-caja">
              <h2>Empiece hoy y decida en 7 días.</h2>
              <p>Registre a su próximo paciente en minutos. Sin tarjeta.</p>
              <BotonPrueba claro />
            </Aparece>
          </div>
        </section>
      </main>

      <footer className="gp-pie">
        <div className="gp-ancho">© {new Date().getFullYear()} GoRam Clinic · El Salvador</div>
      </footer>
    </div>
  )
}
