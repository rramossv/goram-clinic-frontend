// Panel del dueno: en que paso del registro se va la gente, que errores
// aparecen y quien se registro (con WhatsApp y de que anuncio vino).
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { enlaceWhatsApp, telefonoWhatsApp } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

interface Embudo {
  dias: number
  pasos: { paso: string; personas: number }[]
  errores: { paso: string; tipoError: string; campo: string; veces: number }[]
  registros: {
    fecha: string
    clinica: string
    nombre: string | null
    email: string | null
    telefono: string | null
    origen: string | null
    prueba: boolean
    plan: string | null
  }[]
  salidas?: { dispositivo: string; personas: number; medianaSegundos: number | null; vieronFormulario: number }[]
}

const PASOS = [
  { paso: 'ABRIO', etiqueta: 'Abrieron la página del registro' },
  { paso: 'VIO', etiqueta: 'Vieron el formulario en pantalla' },
  { paso: 'EMPEZO', etiqueta: 'Empezaron a escribir' },
  { paso: 'ENVIO', etiqueta: 'Tocaron "Empezar"' },
  { paso: 'COMPLETO', etiqueta: 'Se registraron' },
]

const ERRORES: Record<string, string> = {
  VALIDACION: 'Dato inválido',
  CORREO_EXISTE: 'Correo ya registrado',
  TELEFONO_INVALIDO: 'WhatsApp inválido',
  SIN_CONEXION: 'Sin conexión',
  DATOS: 'Dato rechazado',
}
const CAMPOS: Record<string, string> = {
  nombre: 'nombre', nombreAdmin: 'nombre', email: 'correo', emailAdmin: 'correo', telefono: 'WhatsApp', password: 'contraseña',
}

function campana(origen: string | null) {
  if (!origen) return 'Directo'
  const q = new URLSearchParams(origen)
  return [q.get('utm_source'), q.get('utm_campaign'), q.get('utm_content')].filter(Boolean).join(' · ') || origen
}

const DISPOSITIVOS: Record<string, string> = {
  facebook: 'Navegador de Facebook',
  instagram: 'Navegador de Instagram',
  android: 'Android',
  iphone: 'iPhone',
  escritorio: 'Computadora',
}

function duracion(seg: number | null) {
  if (seg == null) return '—'
  return seg < 60 ? `${seg} s` : `${Math.floor(seg / 60)} min ${seg % 60} s`
}

function fechaHora(iso: string) {
  return new Date(iso).toLocaleString('es-SV', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function EmbudoRegistro() {
  const [dias, setDias] = useState(7)
  const [datos, setDatos] = useState<Embudo | null>(null)

  useEffect(() => {
    apiFetch<Embudo>(`/api/v1/admin/embudo-registro?dias=${dias}`).then(setDatos).catch(() => setDatos(null))
  }, [dias])

  const conteo = (p: string) => datos?.pasos.find((x) => x.paso === p)?.personas ?? 0
  const base = Math.max(conteo('ABRIO'), 1)

  return (
    <section className="rounded-lg border bg-card" aria-labelledby="embudo-titulo">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <h2 id="embudo-titulo" className="font-semibold text-tinta">
          Registro: dónde se va la gente
        </h2>
        <div className="flex gap-1 text-xs" role="group" aria-label="Periodo">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDias(d)}
              className={cn('rounded-md px-2 py-1', d === dias ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-muted')}
            >
              {d === 1 ? 'Hoy' : `${d} días`}
            </button>
          ))}
        </div>
      </div>

      {!datos ? (
        <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">Cargando…</p>
      ) : (
        <div className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            {PASOS.map(({ paso, etiqueta }) => {
              const n = conteo(paso)
              return (
                <div key={paso}>
                  <div className="flex justify-between text-sm">
                    <span className="text-tinta">{etiqueta}</span>
                    <span className="font-medium tabular-nums">
                      {n}
                      {paso !== 'ABRIO' && conteo('ABRIO') > 0 && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">{Math.round((n / base) * 100)}%</span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-carton">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(n / base) * 100}%` }} />
                  </div>
                </div>
              )
            })}
            <p className="text-xs text-muted-foreground">Personas distintas en el formulario de la prueba de 7 días.</p>

            {datos.salidas && datos.salidas.length > 0 && (
              <div className="mt-2">
                <h3 className="text-sm font-medium text-tinta">Se fueron sin escribir nada</h3>
                <ul className="mt-1 divide-y text-sm">
                  {datos.salidas.map((s) => (
                    <li key={s.dispositivo} className="flex justify-between gap-3 py-1.5">
                      <span>
                        {DISPOSITIVOS[s.dispositivo] ?? s.dispositivo}
                        <span className="text-xs text-muted-foreground"> · {s.vieronFormulario} vieron el formulario</span>
                      </span>
                      <span className="tabular-nums">
                        {s.personas} <span className="text-xs text-muted-foreground">· estuvieron {duracion(s.medianaSegundos)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted-foreground">Tiempo típico (mediana) antes de irse.</p>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-medium text-tinta">Errores</h3>
            {datos.errores.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">Ninguno en este periodo.</p>
            ) : (
              <ul className="mt-1 divide-y text-sm">
                {datos.errores.map((e, i) => (
                  <li key={i} className="flex justify-between gap-3 py-1.5">
                    <span>
                      {ERRORES[e.tipoError] ?? e.tipoError}
                      {e.campo && (
                        <span className="text-muted-foreground">
                          {' '}
                          · {e.campo.split(',').map((c) => CAMPOS[c] ?? c).join(', ')}
                        </span>
                      )}
                      {e.paso === 'ERROR_CLIENTE' && <span className="text-xs text-muted-foreground"> (antes de enviar)</span>}
                    </span>
                    <span className="tabular-nums">{e.veces}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {datos && datos.registros.length > 0 && (
        <div className="overflow-x-auto border-t">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium sm:px-5">Registro</th>
                <th className="px-3 py-2 font-medium">WhatsApp</th>
                <th className="px-3 py-2 font-medium">Vino de</th>
                <th className="px-4 py-2 font-medium sm:px-5">Cuándo</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {datos.registros.map((r, i) => {
                const wa = telefonoWhatsApp(r.telefono)
                return (
                  <tr key={i}>
                    <td className="px-4 py-2.5 sm:px-5">
                      <p className="font-medium text-tinta">{r.nombre ?? r.clinica}</p>
                      <p className="text-xs text-muted-foreground">
                        {[r.email, r.plan, r.prueba ? 'prueba 7 días' : null].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {wa ? (
                        <a
                          href={enlaceWhatsApp(wa, `Hola ${r.nombre ?? ''}, le saluda el equipo de GR Clinic. Vimos que empezó su prueba gratis; ¿le ayudamos a dejar listo su consultorio?`)}
                          target="_blank"
                          rel="noopener"
                          className="text-primary hover:underline"
                        >
                          {r.telefono}
                        </a>
                      ) : (
                        (r.telefono ?? '—')
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">{campana(r.origen)}</td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted-foreground sm:px-5">{fechaHora(r.fecha)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
