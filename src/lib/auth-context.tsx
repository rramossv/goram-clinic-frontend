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

interface LoginResponse extends SesionUsuario {
  tokenType: string
  expiraEnMinutos: number
}

interface AuthContextValue {
  sesion: SesionUsuario | null
  cargando: boolean
  login: (email: string, password: string) => Promise<SesionUsuario>
  logout: () => void
  actualizarNombre: (nombre: string) => void
}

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
        toast.warning('Tu sesión expiró. Ingresá de nuevo para continuar.', { id: 'sesion-expirada' })
      }
      logout()
    }
    window.addEventListener('goram:unauthorized', alRecibirNoAutorizado)
    return () => window.removeEventListener('goram:unauthorized', alRecibirNoAutorizado)
  }, [])

  async function login(email: string, password: string) {
    const response = await apiFetch<LoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    })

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

  function logout() {
    localStorage.removeItem(SESION_STORAGE_KEY)
    setSesion(null)
  }

  return (
    <AuthContext.Provider value={{ sesion, cargando, login, logout, actualizarNombre }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
