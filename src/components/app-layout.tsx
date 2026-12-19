import { Suspense, useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import type { CobroAutomaticoEstado, SuscripcionResponse } from '@/types'
import { AppSidebar, NAV_ADMINISTRACION, NAV_ATENCION } from '@/components/app-sidebar'
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { esConsultorio, puede, useAuth } from '@/lib/auth-context'
import { BuscadorGlobal } from '@/components/buscador-global'
import { AvisoNotificaciones } from '@/components/notificaciones/aviso-notificaciones'
import { AsistenteAyuda } from '@/components/ayuda/asistente-ayuda'
import { MarcaGoRam } from '@/components/marca'
import { cn } from '@/lib/utils'
import { diasRestantes } from '@/lib/prueba'
import { CalendarDays, LayoutDashboard, Menu, MessageCircleQuestion, Receipt, Search, Stethoscope, Users } from 'lucide-react'

function tituloDe(pathname: string, consultorio: boolean) {
  if (pathname === '/perfil') return 'Mi perfil'
  if (pathname === '/configuracion') return 'Configuración'
  if (pathname.startsWith('/atencion')) return 'Consulta'
  const item = [...NAV_ATENCION, ...NAV_ADMINISTRACION].find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)))
  if (item?.to === '/personal' && consultorio) return 'Mi asistente'
  return item?.label ?? ''
}

/** En el telefono la navegacion vive abajo, al alcance del pulgar, como en una app. */
function BarraInferior() {
  const { sesion } = useAuth()
  const { setOpenMobile } = useSidebar()
  const items = [
    { to: '/panel', label: 'Hoy', icon: LayoutDashboard, end: true },
    { to: '/agenda', label: 'Agenda', icon: CalendarDays, end: false },
    { to: '/pacientes', label: 'Pacientes', icon: Users, end: false },
    puede(sesion, 'clinico')
      ? { to: '/consultas', label: 'Consultas', icon: Stethoscope, end: false }
      : { to: '/facturas', label: 'Facturas', icon: Receipt, end: false },
  ]
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 shadow-[0_-8px_32px_-24px_#081f2a] pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn('flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors', isActive ? 'text-primary' : 'text-muted-foreground')
          }
        >
          {({ isActive }) => (
            <>
              <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-accent')}>
                <item.icon className="size-5" />
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" onClick={() => setOpenMobile(true)} className="flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium text-muted-foreground">
        <span className="flex h-7 w-12 items-center justify-center">
          <Menu className="size-5" />
        </span>
        Más
      </button>
    </nav>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const { sesion } = useAuth()
  const [buscando, setBuscando] = useState(false)
  const [ayuda, setAyuda] = useState(false)
  const [finGracia, setFinGracia] = useState<string | null>(null)
  const [pruebaHasta, setPruebaHasta] = useState<string | null>(null)
  const navigate = useNavigate()

  // sin suscripcion al dia el servidor responde 402: se va a activar/pagar
  useEffect(() => {
    const irAActivar = () => navigate('/activar', { replace: true })
    window.addEventListener('goram:pago-requerido', irAActivar)
    apiFetch<SuscripcionResponse>('/api/v1/suscripciones/actual')
      .then((s) => {
        if (s.requierePago) return irAActivar()
        setFinGracia(s.finGracia)
        setPruebaHasta(s.pruebaHasta)
        // pagado el mes, el administrador guarda su tarjeta antes de entrar
        if (sesion?.rol === 'ADMIN_CLINICA') {
          apiFetch<CobroAutomaticoEstado>('/api/v1/suscripciones/cobro-automatico')
            .then((e) => e.requerido && navigate('/tarjeta', { replace: true }))
            .catch(() => {})
        }
      })
      .catch(() => {})
    return () => window.removeEventListener('goram:pago-requerido', irAActivar)
  }, [navigate, sesion?.rol])
  const hoy = new Date().toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long' })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBuscando(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // el dueño de GoRam no tiene clinica: su lugar es el panel de administracion
  if (sesion?.rol === 'SUPER_ADMIN') return <Navigate to="/admin" replace />

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:px-8 print:hidden">
          <SidebarTrigger className="-ml-1.5 hidden text-muted-foreground hover:text-foreground md:inline-flex" />
          <MarcaGoRam className="size-7 md:hidden" />
          <span className="truncate text-base font-semibold text-tinta md:hidden">{tituloDe(pathname, esConsultorio(sesion))}</span>
          <button
            type="button"
            onClick={() => setBuscando(true)}
            className="hidden h-9 w-72 items-center gap-2 rounded-full border bg-background px-4 text-sm text-muted-foreground transition-colors hover:border-ring/50 hover:text-foreground md:flex"
          >
            <Search className="size-4" />
            Buscar paciente…
            <kbd className="ml-auto rounded border bg-muted px-1.5 py-0.5 text-[11px]">Ctrl K</kbd>
          </button>
          <time className="ml-auto hidden shrink-0 text-sm text-muted-foreground first-letter:uppercase md:block">{hoy}</time>
          <button type="button" aria-label="Buscar" onClick={() => setBuscando(true)} className="ml-auto rounded-md p-2 text-muted-foreground hover:bg-muted md:hidden">
            <Search className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setAyuda(true)}
            aria-label="Ayuda"
            className="-mr-1.5 flex shrink-0 items-center gap-1.5 rounded-md p-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:mr-0 md:h-9 md:border md:bg-card md:px-3"
          >
            <MessageCircleQuestion className="size-5 md:size-4" />
            <span className="hidden md:inline">Ayuda</span>
          </button>
        </header>
        {finGracia && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-b border-aviso/30 bg-aviso-suave px-4 py-2.5 text-sm text-tinta md:px-8 print:hidden">
            <span>
              No pudimos cobrar su mensualidad. Actualice su pago antes del{' '}
              <b>{new Date(finGracia).toLocaleDateString('es-SV', { day: 'numeric', month: 'long' })}</b> para no interrumpir su trabajo.
            </span>
            {puede(sesion, 'administrar') && (
              <NavLink to="/suscripcion" className="font-semibold text-primary hover:underline">
                Pagar ahora
              </NavLink>
            )}
          </div>
        )}
        {pruebaHasta && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-primary/20 bg-primary/[0.07] px-4 py-2.5 text-sm text-tinta md:px-8 print:hidden">
            <span>
              <b className="font-semibold">Prueba gratis:</b>{' '}
              {diasRestantes(pruebaHasta) <= 1 ? 'hoy es su último día' : `le quedan ${diasRestantes(pruebaHasta)} días`}
              <span className="text-muted-foreground"> · sus datos se guardan siempre</span>
            </span>
            {puede(sesion, 'administrar') && (
              <NavLink to="/activar" className="font-semibold text-primary hover:underline">
                Activar plan
              </NavLink>
            )}
          </div>
        )}
        <AvisoNotificaciones />
        {/* la clave reinicia la animacion: cada modulo entra como una hoja nueva */}
        <main key={pathname} className="hoja-entra mx-auto w-full max-w-[1320px] flex-1 px-4 pt-5 pb-28 md:px-8 md:py-8">
          <Suspense fallback={<div className="min-h-[50svh]" aria-busy="true" />}>
            <Outlet />
          </Suspense>
        </main>
      </SidebarInset>
      <BarraInferior />
      <BuscadorGlobal abierto={buscando} onAbiertoChange={setBuscando} />
      <AsistenteAyuda abierto={ayuda} onAbiertoChange={setAyuda} />
    </SidebarProvider>
  )
}
