import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiFetch, SESION_STORAGE_KEY } from '@/lib/api'
import { toast } from 'sonner'

export type TipoPractica = 'INDIVIDUAL' | 'CLINICA'

export interface SesionUsuario {
  token: string
  usuarioId: string
  tenantId: string | null
  rol: string
  email: string
  nombre: string
  // opcionales: sesiones guardadas antes de este cambio no los traen y se
  // tratan como CLINICA (la interfaz de siempre)
  atiendePacientes?: boolean
  tipoPractica?: TipoPractica | null
  clinicaNombre?: string | null
  /** pais de la clinica (SV, GT, HN); sin el, El Salvador */
  pais?: string | null
  /** zona horaria IANA de la clinica; sin ella, la de su pais */
  zonaHoraria?: string | null
}

const ETIQUETA_ROL: Record<string, string> = {
  ADMIN_CLINICA: 'Administrador',
  DOCTOR: 'Doctor',
  RECEPCIONISTA: 'Recepcionista',
  SUPER_ADMIN: 'Super admin',
}

/** Consultorio de un solo medico: interfaz simplificada, sin selector de doctor. */
export function esConsultorio(sesion: SesionUsuario | null) {
  return sesion?.tipoPractica === 'INDIVIDUAL'
}

export type Permiso = 'clinico' | 'administrar'

/**
 * Que puede ver y hacer cada rol. clinico = notas, diagnosticos y recetas
 * (datos de salud: medicos y administracion, nunca recepcion). administrar =
 * personal, plan, configuracion y reportes financieros.
 */
export function puede(sesion: SesionUsuario | null, permiso: Permiso) {
  const rol = sesion?.rol
  if (rol === 'ADMIN_CLINICA') return true
  if (permiso === 'clinico') return rol === 'DOCTOR'
  return false
}

export function etiquetaRol(sesion: SesionUsuario | null) {
  if (!sesion) return ''
  if (esConsultorio(sesion) && sesion.rol === 'ADMIN_CLINICA') return 'Médico titular'
  return ETIQUETA_ROL[sesion.rol] ?? sesion.rol
}

export interface LoginResponse extends SesionUsuario {
  tokenType: string
  expiraEnMinutos: number
}

interface AuthContextValue {
  sesion: SesionUsuario | null
  cargando: boolean
  login: (email: string, password: string) => Promise<SesionUsuario>
  /** sesion ya emitida por el servidor (entrar con Google / Apple) */
  iniciarConRespuesta: (response: LoginResponse) => SesionUsuario
  logout: () => void
  actualizarNombre: (nombre: string) => void
  actualizarZona: (zonaHoraria: string | null) => void
}

/** cada cuanto se renueva la sesion abierta (el token dura bastante mas) */
const MINUTOS_RENOVAR = 15

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function leerSesionGuardada(): SesionUsuario | null {
  const raw = localStorage.getItem(SESION_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as SesionUsuario
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<SesionUsuario | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    setSesion(leerSesionGuardada())
    setCargando(false)
  }, [])

  useEffect(() => {
    function alRecibirNoAutorizado() {
      // solo si habia sesion: un 401 al iniciar sesion es contrasena incorrecta
      if (localStorage.getItem(SESION_STORAGE_KEY)) {
        toast.warning('Su sesión expiró. Ingrese de nuevo para continuar.', { id: 'sesion-expirada' })
      }
      logout()
    }
    window.addEventListener('goram:unauthorized', alRecibirNoAutorizado)
    return () => window.removeEventListener('goram:unauthorized', alRecibirNoAutorizado)
  }, [])

  // Sesion deslizante: mientras el sistema este abierto (aunque el medico no
  // toque nada durante la consulta) se pide un token nuevo antes de que venza.
  // Al volver a la pestana o despertar el equipo se renueva de inmediato.
  const conSesion = sesion !== null
  useEffect(() => {
    if (!conSesion) return
    let ultima = Date.now()
    async function renovar() {
      ultima = Date.now()
      try {
        const r = await apiFetch<LoginResponse>('/api/v1/auth/renovar', { method: 'POST' })
        const guardada = leerSesionGuardada()
        if (!guardada) return
        const nueva = { ...guardada, token: r.token, nombre: r.nombre, clinicaNombre: r.clinicaNombre, pais: r.pais, zonaHoraria: r.zonaHoraria }
        localStorage.setItem(SESION_STORAGE_KEY, JSON.stringify(nueva))
        setSesion(nueva)
      } catch {
        // sin internet: se reintenta en el siguiente turno; un 401 ya cierra la sesion
      }
    }
    const turno = window.setInterval(renovar, MINUTOS_RENOVAR * 60_000)
    function alVolver() {
      if (document.visibilityState === 'visible' && Date.now() - ultima > 5 * 60_000) renovar()
    }
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('focus', alVolver)
    return () => {
      window.clearInterval(turno)
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('focus', alVolver)
    }
  }, [conSesion])

  async function login(email: string, password: string) {
    const response = await apiFetch<LoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    })
    return iniciarConRespuesta(response)
  }

  function iniciarConRespuesta(response: LoginResponse) {

    const nuevaSesion: SesionUsuario = {
      token: response.token,
      usuarioId: response.usuarioId,
      tenantId: response.tenantId,
      rol: response.rol,
      email: response.email,
      nombre: response.nombre,
      atiendePacientes: response.atiendePacientes,
      tipoPractica: response.tipoPractica,
      clinicaNombre: response.clinicaNombre,
      pais: response.pais,
      zonaHoraria: response.zonaHoraria,
    }

    localStorage.setItem(SESION_STORAGE_KEY, JSON.stringify(nuevaSesion))
    setSesion(nuevaSesion)
    return nuevaSesion
  }

  function actualizarNombre(nombre: string) {
    setSesion((actual) => {
      if (!actual) return actual
      const nueva = { ...actual, nombre }
      localStorage.setItem(SESION_STORAGE_KEY, JSON.stringify(nueva))
      return nueva
    })
  }

  function actualizarZona(zonaHoraria: string | null) {
    setSesion((actual) => {
      if (!actual) return actual
      const nueva = { ...actual, zonaHoraria }
      localStorage.setItem(SESION_STORAGE_KEY, JSON.stringify(nueva))
      return nueva
    })
  }

  function logout() {
    localStorage.removeItem(SESION_STORAGE_KEY)
    setSesion(null)
  }

  return (
    <AuthContext.Provider value={{ sesion, cargando, login, iniciarConRespuesta, logout, actualizarNombre, actualizarZona }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
