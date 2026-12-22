import { useState, type CSSProperties } from 'react'
import './calculadora-citas.css'

/*
 * Calculadora de citas perdidas, para las paginas publicas (/ y /prueba).
 * Lleva sus propios estilos (.cc-*), pensada sobre fondo marino.
 */

const dinero = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

export function CalculadoraCitas({ desde }: { desde: number }) {
  const [faltas, setFaltas] = useState(3)
  const [precio, setPrecio] = useState(25)
  const perdida = faltas * precio * 4
  const recuperar = Math.max(1, Math.ceil(desde / precio))
  return (
    <div className="cc">
      <div className="cc-controles">
        <label className="cc-campo">
          <span className="cc-etiqueta">
            Pacientes que no llegan por semana
            <output className="cc-valor">{faltas}</output>
          </span>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={faltas}
            onChange={(e) => setFaltas(Number(e.target.value))}
            style={{ '--cc-lleno': `${((faltas - 1) / 9) * 100}%` } as CSSProperties}
          />
        </label>
        <label className="cc-campo">
          <span className="cc-etiqueta">
            Lo que cobra por consulta
            <output className="cc-valor">${precio}</output>
          </span>
          <input
            type="range"
            min={10}
            max={80}
            step={5}
            value={precio}
            onChange={(e) => setPrecio(Number(e.target.value))}
            style={{ '--cc-lleno': `${((precio - 10) / 70) * 100}%` } as CSSProperties}
          />
        </label>
      </div>
      <div className="cc-resultado" aria-live="polite">
        <span className="cc-resultado-etiqueta">Se le van al mes</span>
        <strong className="cc-cifra">{dinero(perdida)}</strong>
        <p>
          Con recuperar <b>{recuperar === 1 ? 'un solo paciente' : `${recuperar} pacientes`}</b> al mes, GR Clinic ya se pagó.
        </p>
      </div>
    </div>
  )
}
