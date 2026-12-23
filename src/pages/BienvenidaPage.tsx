// Primera pantalla despues de registrarse en la prueba: ya con sesion, tres
// pasos para empezar. "Complete su perfil" se llena aqui mismo y se puede saltar.
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, Check, ClipboardList, UserPlus } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { MarcaGoRam } from '@/components/marca'
import type { ClinicaResponse, PerfilProfesional, SuscripcionResponse } from '@/types'
import { cn } from '@/lib/utils'

function fechaLarga(iso: string) {
  return new Date(iso).toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long' })
}

function PerfilRapido({ onListo }: { onListo: () => void }) {
  const [clinica, setClinica] = useState<ClinicaResponse | null>(null)
  const [perfil, setPerfil] = useState<PerfilProfesional | null>(null)
  const [nombre, setNombre] = useState('')
  const [especialidad, setEspecialidad] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiFetch<ClinicaResponse>('/api/v1/clinica')
      .then((c) => {
        setClinica(c)
        setNombre(c.nombre)
      })
      .catch(() => {})
    apiFetch<PerfilProfesional>('/api/v1/usuarios/me/perfil-profesional')
      .then((p) => {
        setPerfil(p)
        setEspecialidad(p.especialidad ?? '')
      })
      .catch(() => {})
  }, [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!clinica) return
    setGuardando(true)
    setError(null)
    try {
      if (nombre.trim() && nombre.trim() !== clinica.nombre) {
        await apiFetch('/api/v1/clinica', {
          method: 'PUT',
          body: {
            nombre: nombre.trim(),
            nit: clinica.nit ?? '',
            nrc: clinica.nrc ?? '',
            giro: clinica.giro ?? '',
            telefono: clinica.telefono ?? '',
            direccion: clinica.direccion ?? '',
            modoIva: clinica.modoIva,
            zonaHoraria: clinica.zonaHoraria ?? null,
          },
        })
      }
      if (perfil && especialidad.trim() !== (perfil.especialidad ?? '')) {
        await apiFetch('/api/v1/usuarios/me/perfil-profesional', {
          method: 'PUT',
          body: { ...perfil, especialidad: especialidad.trim() || null },
        })
      }
      onListo()
    } catch {
      setError('No se pudo guardar. Intente de nuevo o hágalo después en Configuración.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="mt-3 flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="b-nombre" className="text-[13px] font-medium text-tinta">
          Nombre del consultorio
        </label>
        <input
          id="b-nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="h-11 rounded-lg border border-input bg-white px-3 text-base outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
        />
        <p className="text-xs text-muted-foreground">Sale en el membrete de sus recetas.</p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="b-especialidad" className="text-[13px] font-medium text-tinta">
          Especialidad <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <input
          id="b-especialidad"
          placeholder="Ej. Medicina general, Pediatría"
          value={especialidad}
          onChange={(e) => setEspecialidad(e.target.value)}
          className="h-11 rounded-lg border border-input bg-white px-3 text-base outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
        />
      </div>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={guardando || !clinica}
          className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onListo} className="h-10 px-2 text-sm text-muted-foreground hover:text-tinta">
          Lo hago después
        </button>
      </div>
    </form>
  )
}

export function BienvenidaPage() {
  const { sesion } = useAuth()
  const [pruebaHasta, setPruebaHasta] = useState<string | null>(null)
  const [perfilAbierto, setPerfilAbierto] = useState(true)
  const [perfilListo, setPerfilListo] = useState(false)

  useEffect(() => {
    apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual')
      .then((s) => setPruebaHasta(s.pruebaHasta))
      .catch(() => {})
  }, [])

  const pasos = [
    {
      icono: UserPlus,
      titulo: 'Agregue su primer paciente',
      detalle: 'Nombre, teléfono y alergias. Toma un minuto.',
      ruta: '/pacientes?nuevo=1',
    },
    {
      icono: CalendarClock,
      titulo: 'Configure su horario',
      detalle: 'Los días y horas en que atiende; la agenda lo respeta.',
      ruta: '/configuracion#horario',
    },
  ]

  return (
    <div className="min-h-[100svh] bg-carton px-4 py-6 sm:py-12">
      <div className="mx-auto w-full max-w-[520px]">
        <div className="mb-5 flex items-center gap-2 font-semibold text-tinta">
          <MarcaGoRam className="size-7" />
          <span>
            GR <span className="text-primary">Clinic</span>
          </span>
        </div>

        <h1 className="text-[26px] leading-tight font-semibold text-balance text-tinta">
          Bienvenido(a){sesion?.nombre ? `, ${sesion.nombre}` : ''}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Su prueba gratis ya empezó{pruebaHasta ? <> y dura hasta el <strong className="font-semibold text-tinta">{fechaLarga(pruebaHasta)}</strong></> : null}.
          Tres pasos y queda listo para atender.
        </p>

        <ol className="mt-6 flex flex-col gap-3">
          <li className="rounded-xl border bg-card p-4">
            <button
              type="button"
              onClick={() => setPerfilAbierto((a) => !a)}
              className="flex w-full items-center gap-3 text-left"
              aria-expanded={perfilAbierto}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full',
                  perfilListo ? 'bg-exito/15 text-exito' : 'bg-primary/10 text-primary',
                )}
              >
                {perfilListo ? <Check className="size-5" /> : <ClipboardList className="size-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-tinta">Complete su perfil</span>
                <span className="block text-[13px] text-muted-foreground">
                  {perfilListo ? 'Listo. Lo puede cambiar cuando quiera en Configuración.' : 'Nombre del consultorio y especialidad.'}
                </span>
              </span>
            </button>
            {perfilAbierto && !perfilListo && (
              <PerfilRapido
                onListo={() => {
                  setPerfilListo(true)
                  setPerfilAbierto(false)
                }}
              />
            )}
          </li>
          {pasos.map(({ icono: Icono, titulo, detalle, ruta }) => (
            <li key={ruta}>
              <Link to={ruta} className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icono className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-tinta">{titulo}</span>
                  <span className="block text-[13px] text-muted-foreground">{detalle}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ol>

        <Link
          to="/panel"
          className="mt-6 flex h-12 w-full items-center justify-center rounded-xl border border-tinta/15 bg-white text-[15px] font-semibold text-tinta hover:bg-white/70"
        >
          Ir a mi panel
        </Link>
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          ¿Prefiere que le ayudemos?{' '}
          <a
            href="https://wa.me/50375524384?text=Hola%2C%20acabo%20de%20empezar%20mi%20prueba%20de%20GR%20Clinic%20y%20quisiera%20ayuda%20para%20configurarlo."
            target="_blank"
            rel="noopener"
            className="font-medium text-primary underline underline-offset-2"
          >
            Escríbanos por WhatsApp
          </a>
        </p>
      </div>
    </div>
  )
}
