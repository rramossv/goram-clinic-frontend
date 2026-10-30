import { Routes, Route } from 'react-router-dom'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegistroPage } from '@/pages/RegistroPage'
import { OlvidePasswordPage } from '@/pages/OlvidePasswordPage'
import { ActivarPage } from '@/pages/ActivarPage'
import { AdminPage } from '@/pages/AdminPage'
import { PrivacidadPage, TerminosPage } from '@/pages/LegalPages'
import { RestablecerPasswordPage } from '@/pages/RestablecerPasswordPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { PacientesPage } from '@/pages/PacientesPage'
import { PacienteDetailPage } from '@/pages/PacienteDetailPage'
import { AgendaPage } from '@/pages/AgendaPage'
import { ConsultasPage } from '@/pages/ConsultasPage'
import { FacturasPage } from '@/pages/FacturasPage'
import { ReportesPage } from '@/pages/ReportesPage'
import { PersonalPage } from '@/pages/PersonalPage'
import { SuscripcionPage } from '@/pages/SuscripcionPage'
import { PerfilPage } from '@/pages/PerfilPage'
import { ConfiguracionPage } from '@/pages/ConfiguracionPage'
import { FarmaciasPage } from '@/pages/FarmaciasPage'
import { ImprimirConstanciaPage, ImprimirFacturaPage, ImprimirIncapacidadPage, ImprimirRecetaPage } from '@/pages/ImpresionPages'
import { AtencionPage } from '@/pages/AtencionPage'
import { VerificarRecetaPage } from '@/pages/VerificarRecetaPage'
import { ProtectedRoute, RequierePermiso } from '@/lib/protected-route'
import { AppLayout } from '@/components/app-layout'

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegistroPage />} />
      <Route path="/olvide-password" element={<OlvidePasswordPage />} />
      <Route path="/restablecer-password" element={<RestablecerPasswordPage />} />
      <Route path="/verificar" element={<VerificarRecetaPage />} />
      <Route path="/terminos" element={<TerminosPage />} />
      <Route path="/privacidad" element={<PrivacidadPage />} />
      <Route path="/verificar/:codigo" element={<VerificarRecetaPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/activar" element={<ActivarPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/imprimir/receta/:citaId" element={<ImprimirRecetaPage />} />
        <Route path="/imprimir/constancia/:citaId" element={<ImprimirConstanciaPage />} />
        <Route path="/imprimir/incapacidad/:citaId" element={<ImprimirIncapacidadPage />} />
        <Route path="/imprimir/factura/:facturaId" element={<ImprimirFacturaPage />} />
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
          </Route>
          <Route path="/perfil" element={<PerfilPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default App
