import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bell, CalendarPlus, Check, CheckCircle2, Mail, RotateCcw } from 'lucide-react'
import './demo-agenda.css'

/*
 * Demostracion que se toca, para las paginas publicas: el visitante agenda una
 * cita, el sistema le manda el recordatorio al paciente (correo con enlace,
 * como el real) y el paciente confirma; la agenda del medico se actualiza.
 * Todo es local: no llama al servidor ni guarda nada.
 */

type Paso = 'agendar' | 'eligiendo' | 'agendada' | 'recordatorio' | 'confirmada'

const PACIENTES = ['María López', 'José Hernández', 'Sofía Castro'] as const

const ETAPAS = [
  { clave: 1, texto: 'Usted agenda' },
  { clave: 2, texto: 'GR Clinic le recuerda' },
  { clave: 3, texto: 'Su paciente confirma' },
] as const

function etapaDe(paso: Paso) {
  if (paso === 'agendar' || paso === 'eligiendo') return 1
  if (paso === 'agendada' || paso === 'recordatorio') return 2
  return 3
}

// alElegir: en /prueba el boton final no cambia de pagina, sube al formulario.
export function DemoAgenda({ destino, textoBoton, alElegir }: { destino: string; textoBoton: string; alElegir?: () => void }) {
  const [paso, setPaso] = useState<Paso>('agendar')
  const [paciente, setPaciente] = useState<string>(PACIENTES[0])
  const temporizador = useRef<number | null>(null)
  const agendaRef = useRef<HTMLElement>(null)
  const telefonoRef = useRef<HTMLElement>(null)

  // En el celular la agenda y el telefono quedan uno bajo el otro: la pantalla
  // acompana al visitante hacia donde pasa la accion.
  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 820) return
    const suave = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (paso === 'recordatorio') telefonoRef.current?.scrollIntoView({ behavior: suave, block: 'center' })
    if (paso === 'confirmada') {
      const t = window.setTimeout(() => agendaRef.current?.scrollIntoView({ behavior: suave, block: 'center' }), 1100)
      return () => window.clearTimeout(t)
    }
  }, [paso])

  // al agendar, el "dia anterior" llega solo: aparece el recordatorio en el telefono
  useEffect(() => {
    if (paso !== 'agendada') return
    temporizador.current = window.setTimeout(() => setPaso('recordatorio'), 1400)
    return () => {
      if (temporizador.current) window.clearTimeout(temporizador.current)
    }
  }, [paso])

  const etapa = etapaDe(paso)
  const primerNombre = paciente.split(' ')[0]
  const citaCreada = paso === 'agendada' || paso === 'recordatorio' || paso === 'confirmada'

  const estado =
    paso === 'agendar'
      ? 'Toque la hora libre de las 9:00 para agendar una cita.'
      : paso === 'eligiendo'
        ? 'Elija al paciente.'
        : paso === 'agendada'
          ? `Cita de ${paciente} agendada. Pasemos al día anterior…`
          : paso === 'recordatorio'
            ? `${primerNombre} recibió su recordatorio. Toque "Confirmar mi asistencia" en su teléfono.`
            : `${primerNombre} confirmó. Su agenda ya lo muestra.`

  return (
    <div className="dm">
      <ol className="dm-etapas" aria-label="Pasos de la demostración">
        {ETAPAS.map((e) => (
          <li key={e.clave} className={e.clave < etapa ? 'dm-etapa dm-etapa-hecha' : e.clave === etapa ? 'dm-etapa dm-etapa-actual' : 'dm-etapa'}>
            <span className="dm-etapa-num">{e.clave < etapa ? <Check aria-hidden="true" /> : e.clave}</span>
            {e.texto}
          </li>
        ))}
      </ol>

      <p className="dm-estado" aria-live="polite">
        {estado}
      </p>

      <div className="dm-escenario">
        {/* ---------- la agenda del medico ---------- */}
        <section ref={agendaRef} className="dm-agenda" aria-label="Agenda del consultorio (demostración)">
          <header className="dm-agenda-cabeza">
            <span>
              <b>Agenda</b> · Consultorio Dra. Ramírez
            </span>
            <span className="dm-agenda-dia">Mañana, martes</span>
          </header>
          <ul className="dm-filas">
            <li className="dm-fila">
              <span className="dm-hora">8:00</span>
              <span className="dm-cita">
                <b>Ana Martínez</b>
                <span>Control</span>
              </span>
              <span className="dm-sello dm-sello-ok">Confirmada</span>
            </li>
            <li className="dm-fila">
              <span className="dm-hora">9:00</span>
              {!citaCreada ? (
                paso === 'eligiendo' ? (
                  <div className="dm-elegir">
                    <span className="dm-elegir-titulo">¿Para quién es la cita?</span>
                    <div className="dm-elegir-opciones">
                      {PACIENTES.map((p) => (
                        <button
                          key={p}
                          type="button"
                          className="dm-chip"
                          onClick={() => {
                            setPaciente(p)
                            setPaso('agendada')
                          }}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button type="button" className="dm-libre" onClick={() => setPaso('eligiendo')}>
                    <CalendarPlus aria-hidden="true" />
                    Hora libre · toque para agendar
                  </button>
                )
              ) : (
                <>
                  <span className="dm-cita dm-cita-nueva">
                    <b>{paciente}</b>
                    <span>Consulta general</span>
                  </span>
                  <span className={paso === 'confirmada' ? 'dm-sello dm-sello-ok dm-sello-cambia' : 'dm-sello dm-sello-pendiente'}>
                    {paso === 'confirmada' ? 'Confirmada' : 'Pendiente'}
                  </span>
                </>
              )}
            </li>
            <li className="dm-fila">
              <span className="dm-hora">10:00</span>
              <span className="dm-cita">
                <b>Carlos Rivas</b>
                <span>Resultados de laboratorio</span>
              </span>
              <span className="dm-sello dm-sello-ok">Confirmada</span>
            </li>
            <li className="dm-fila dm-fila-vacia">
              <span className="dm-hora">11:00</span>
              <span className="dm-cita">
                <span>Libre</span>
              </span>
            </li>
          </ul>
          {paso === 'confirmada' && (
            <div className="dm-aviso" role="status">
              <CheckCircle2 aria-hidden="true" />
              <span>
                <b>{paciente}</b> confirmó su cita de las 9:00
              </span>
            </div>
          )}
        </section>

        {/* ---------- el telefono del paciente ---------- */}
        <section ref={telefonoRef} className="dm-telefono" aria-label={`Teléfono de ${paciente} (demostración)`}>
          <div className="dm-telefono-pantalla">
            <span className="dm-isla" aria-hidden="true" />
            {paso === 'recordatorio' || paso === 'confirmada' ? (
              <div className="dm-correo">
                <div className="dm-notif">
                  <span className="dm-notif-icono">
                    <Mail aria-hidden="true" />
                  </span>
                  <span>
                    <b>Recordatorio de su cita</b>
                    Consultorio Dra. Ramírez
                  </span>
                </div>
                {paso === 'recordatorio' ? (
                  <div className="dm-mensaje">
                    <p>Hola, {primerNombre}. Le recordamos su cita:</p>
                    <dl>
                      <div>
                        <dt>Cuándo</dt>
                        <dd>Mañana, 9:00 a. m.</dd>
                      </div>
                      <div>
                        <dt>Con</dt>
                        <dd>Dra. Ramírez</dd>
                      </div>
                    </dl>
                    <button type="button" className="dm-confirmar" onClick={() => setPaso('confirmada')}>
                      Confirmar mi asistencia
                    </button>
                    <span className="dm-cancelar">No podré asistir</span>
                  </div>
                ) : (
                  <div className="dm-mensaje dm-gracias">
                    <CheckCircle2 aria-hidden="true" />
                    <p>
                      ¡Gracias, {primerNombre}! Su asistencia quedó confirmada.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="dm-bloqueo">
                <span className="dm-reloj">{paso === 'agendada' ? '8:59' : '7:42'}</span>
                <span className="dm-fecha">lunes</span>
                <span className="dm-espera">
                  <Bell aria-hidden="true" />
                  {paso === 'agendada' ? 'Llegando el recordatorio…' : 'Aquí llegará el recordatorio de su paciente'}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {paso === 'confirmada' && (
        <div className="dm-final">
          <p>
            <b>Eso es GR Clinic.</b> Usted agenda, el sistema recuerda y su paciente confirma, todos los días, sin llamadas.
          </p>
          <div className="dm-final-acciones">
            <Link
              to={destino}
              className="dm-boton"
              onClick={
                alElegir &&
                ((e) => {
                  e.preventDefault()
                  alElegir()
                })
              }
            >
              {textoBoton}
              <ArrowRight aria-hidden="true" />
            </Link>
            <button type="button" className="dm-repetir" onClick={() => setPaso('agendar')}>
              <RotateCcw aria-hidden="true" />
              Repetir
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
