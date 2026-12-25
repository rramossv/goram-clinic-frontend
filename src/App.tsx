import { lazy, Suspense, type ComponentType } from 'react'
import { Routes, Route } from 'react-router-dom'
import { ProtectedRoute, RequierePermiso } from '@/lib/protected-route'
import { AppLayout } from '@/components/app-layout'
import { MarcaGoRam } from '@/components/marca'
import { useMetaPageView } from '@/hooks/use-meta-page-view'

// Cada pantalla se descarga solo cuando se abre: la primera visita (portada o
// ingreso) baja una fraccion del sistema, importante en datos moviles.
function perezosa<K extends string>(cargar: () => Promise<Record<K, ComponentType>>, nombre: K) {
  return lazy(() => cargar().then((m) => ({ default: m[nombre] })))
}

const LandingPage = perezosa(() => import('@/pages/LandingPage'), 'LandingPage')
const LoginPage = perezosa(() => import('@/pages/LoginPage'), 'LoginPage')
const PruebaPage = perezosa(() => import('@/pages/PruebaPage'), 'PruebaPage')
const RegistroPage = perezosa(() => import('@/pages/RegistroPage'), 'RegistroPage')
const BienvenidaPage = perezosa(() => import('@/pages/BienvenidaPage'), 'BienvenidaPage')
const OlvidePasswordPage = perezosa(() => import('@/pages/OlvidePasswordPage'), 'OlvidePasswordPage')
const RestablecerPasswordPage = perezosa(() => import('@/pages/RestablecerPasswordPage'), 'RestablecerPasswordPage')
const ActivarPage = perezosa(() => import('@/pages/ActivarPage'), 'ActivarPage')
const PagoWompiPage = perezosa(() => import('@/pages/PagoWompiPage'), 'PagoWompiPage')
const TarjetaPage = perezosa(() => import('@/pages/TarjetaPage'), 'TarjetaPage')
const AdminPage = perezosa(() => import('@/pages/AdminPage'), 'AdminPage')
const TerminosPage = perezosa(() => import('@/pages/LegalPages'), 'TerminosPage')
const PrivacidadPage = perezosa(() => import('@/pages/LegalPages'), 'PrivacidadPage')
const NotFoundPage = perezosa(() => import('@/pages/NotFoundPage'), 'NotFoundPage')
const DashboardPage = perezosa(() => import('@/pages/DashboardPage'), 'DashboardPage')
const PacientesPage = perezosa(() => import('@/pages/PacientesPage'), 'PacientesPage')
const PacienteDetailPage = perezosa(() => import('@/pages/PacienteDetailPage'), 'PacienteDetailPage')
const AgendaPage = perezosa(() => import('@/pages/AgendaPage'), 'AgendaPage')
const ConsultasPage = perezosa(() => import('@/pages/ConsultasPage'), 'ConsultasPage')
const FacturasPage = perezosa(() => import('@/pages/FacturasPage'), 'FacturasPage')
const ReportesPage = perezosa(() => import('@/pages/ReportesPage'), 'ReportesPage')
const PersonalPage = perezosa(() => import('@/pages/PersonalPage'), 'PersonalPage')
const SuscripcionPage = perezosa(() => import('@/pages/SuscripcionPage'), 'SuscripcionPage')
const PerfilPage = perezosa(() => import('@/pages/PerfilPage'), 'PerfilPage')
const ConfiguracionPage = perezosa(() => import('@/pages/ConfiguracionPage'), 'ConfiguracionPage')
const ActividadPage = perezosa(() => import('@/pages/ActividadPage'), 'ActividadPage')
const FarmaciasPage = perezosa(() => import('@/pages/FarmaciasPage'), 'FarmaciasPage')
const AtencionPage = perezosa(() => import('@/pages/AtencionPage'), 'AtencionPage')
const VerificarRecetaPage = perezosa(() => import('@/pages/VerificarRecetaPage'), 'VerificarRecetaPage')
const AgendarPage = perezosa(() => import('@/pages/AgendarPage'), 'AgendarPage')
const MiCitaPage = perezosa(() => import('@/pages/MiCitaPage'), 'MiCitaPage')
const ImprimirRecetaPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirRecetaPage')
const ImprimirReferenciaMedicaPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirReferenciaMedicaPage')
const ImprimirConstanciaPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirConstanciaPage')
const ImprimirIncapacidadPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirIncapacidadPage')
const ImprimirFacturaPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirFacturaPage')
const ImprimirConsentimientoPage = perezosa(() => import('@/pages/ImpresionPages'), 'ImprimirConsentimientoPage')

/** Mientras baja una pantalla: la marca respirando, sin saltos de diseño. */
function Cargando() {
  // /prueba: la misma silueta que ya pinto index.html, para que no parpadee
  const pre = typeof document !== 'undefined' && location.pathname === '/prueba' ? document.getElementById('pre-prueba') : null
  if (pre instanceof HTMLTemplateElement) return <div dangerouslySetInnerHTML={{ __html: pre.innerHTML }} />
  return (
    <div className="flex min-h-[60svh] items-center justify-center" role="status" aria-label="Cargando">
      <MarcaGoRam className="size-10 animate-pulse opacity-80" />
    </div>
  )
}

function App() {
  useMetaPageView()
  return (
    <Suspense fallback={<Cargando />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        {/* landing de los anuncios: 7 dias gratis sin tarjeta */}
        <Route path="/prueba" element={<PruebaPage />} />
        <Route path="/registro" element={<RegistroPage />} />
        <Route path="/olvide-password" element={<OlvidePasswordPage />} />
        <Route path="/restablecer-password" element={<RestablecerPasswordPage />} />
        <Route path="/verificar" element={<VerificarRecetaPage />} />
        <Route path="/terminos" element={<TerminosPage />} />
        <Route path="/privacidad" element={<PrivacidadPage />} />
        <Route path="/verificar/:codigo" element={<VerificarRecetaPage />} />
        <Route path="/agendar/:slug" element={<AgendarPage />} />
        <Route path="/cita/:token" element={<MiCitaPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/activar" element={<ActivarPage />} />
          <Route path="/bienvenida" element={<BienvenidaPage />} />
          <Route path="/pago-wompi" element={<PagoWompiPage />} />
          <Route path="/tarjeta" element={<TarjetaPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/imprimir/receta/:citaId" element={<ImprimirRecetaPage />} />
          <Route path="/imprimir/referencia/:citaId" element={<ImprimirReferenciaMedicaPage />} />
          <Route path="/imprimir/referencia-odontologica/:citaId" element={<ImprimirReferenciaMedicaPage />} />
          <Route path="/imprimir/constancia/:citaId" element={<ImprimirConstanciaPage />} />
          <Route path="/imprimir/incapacidad/:citaId" element={<ImprimirIncapacidadPage />} />
          <Route path="/imprimir/factura/:facturaId" element={<ImprimirFacturaPage />} />
          <Route path="/imprimir/consentimiento/:pacienteId/:id" element={<ImprimirConsentimientoPage />} />
          <Route element={<AppLayout />}>
            <Route path="/panel" element={<DashboardPage />} />
            <Route path="/pacientes" element={<PacientesPage />} />
            <Route path="/pacientes/:id" element={<PacienteDetailPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
            <Route path="/farmacias" element={<FarmaciasPage />} />
            <Route element={<RequierePermiso permiso="clinico" />}>
              <Route path="/consultas" element={<ConsultasPage />} />
              <Route path="/atencion/:citaId" element={<AtencionPage />} />
            </Route>
            <Route path="/facturas" element={<FacturasPage />} />
            <Route element={<RequierePermiso permiso="administrar" />}>
              <Route path="/reportes" element={<ReportesPage />} />
              <Route path="/personal" element={<PersonalPage />} />
              <Route path="/suscripcion" element={<SuscripcionPage />} />
              <Route path="/configuracion" element={<ConfiguracionPage />} />
              <Route path="/actividad" element={<ActividadPage />} />
            </Route>
            <Route path="/perfil" element={<PerfilPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}

export default App
