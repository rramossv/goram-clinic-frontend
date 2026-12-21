export interface PacienteResponse {
  id: string
  nombre: string
  documentoIdentidad: string | null
  fechaNacimiento: string | null
  sexo: 'F' | 'M' | null
  telefono: string | null
  email: string | null
  direccion: string | null
  alergias: string | null
  antecedentes: string | null
  tipoSangre: string | null
  medicamentosActuales: string | null
  activo: boolean
  creadoEn: string
  /** Mexico (NOM-004): padre, madre o tutor del menor */
  tutorNombre?: string | null
}

export interface UsuarioResumen {
  id: string
  nombre: string
  email: string
  rol: string
  activo: boolean
  atiendePacientes: boolean
}

/** Quien puede tener citas a su nombre: todo DOCTOR y el admin que tambien es medico. */
export function atiendePacientes(usuario: UsuarioResumen) {
  return usuario.rol === 'DOCTOR' || usuario.atiendePacientes
}

export interface CitaResponse {
  id: string
  pacienteId: string
  pacienteNombre: string
  doctorId: string
  doctorNombre: string
  fechaHora: string
  duracionMinutos: number
  estado: string
  motivo: string | null
  recordatorioEnviado: boolean
  /** hora en que el paciente llego a la sala de espera */
  llegadaEn: string | null
  atencionInicioEn: string | null
  creadoEn: string
  /** CLINICA (la agendo el personal) o EN_LINEA (el paciente, desde el enlace publico) */
  origen: 'CLINICA' | 'EN_LINEA' | 'SIN_CITA'
  pacienteTelefono: string | null
  pacienteEmail: string | null
  /** arma el enlace /cita/{token} donde el paciente confirma o cancela */
  tokenPaciente: string
  confirmacionEnviadaEn: string | null
  confirmadaPorPacienteEn: string | null
  canceladaPorPacienteEn: string | null
}

/** Estados en que la cita todavia espera ser atendida. */
export const ESTADOS_POR_ATENDER = ['PROGRAMADA', 'CONFIRMADA', 'EN_ESPERA', 'EN_CONSULTA']

export interface HorarioFranja {
  doctorId: string
  /** 1 = lunes ... 7 = domingo */
  diaSemana: number
  /** "08:00:00" */
  horaInicio: string
  horaFin: string
}

export interface BloqueoAgenda {
  id: string
  doctorId: string
  doctorNombre: string
  desde: string
  hasta: string
  motivo: string | null
}

export interface DiagnosticoItem {
  codigo: string | null
  descripcion: string
}

export interface RecetaItem {
  medicamento: string
  dosis: string | null
  frecuencia: string | null
  duracion: string | null
  indicaciones: string | null
}

export interface SignosVitales {
  presionSistolica: number | null
  presionDiastolica: number | null
  frecuenciaCardiaca: number | null
  frecuenciaRespiratoria: number | null
  temperatura: number | null
  saturacionO2: number | null
  pesoKg: number | null
  tallaCm: number | null
  glucosaMgDl: number | null
}

export interface ConsultaResponse extends SignosVitales {
  id: string
  citaId: string
  citaFechaHora: string
  pacienteId: string
  pacienteNombre: string
  doctorId: string
  doctorNombre: string
  motivoConsulta: string | null
  notas: string | null
  examenFisico: string | null
  diagnosticos: DiagnosticoItem[]
  diagnostico: string | null
  recetaItems: RecetaItem[]
  /** recetas anteriores a la receta por lineas, en texto libre */
  receta: string | null
  indicaciones: string | null
  proximoControl: string | null
  codigoVerificacion: string
  creadoEn: string
  actualizadoEn: string | null
  pronostico?: string | null
  /** nota firmada: ya no se edita, solo se agregan notas aclaratorias */
  firmadaEn?: string | null
  aclaraciones?: NotaAclaratoria[]
}

export interface NotaAclaratoria {
  id: string
  texto: string
  autorNombre: string | null
  creadaEn: string
}

export interface PlantillaConsultaDatos {
  motivoConsulta: string | null
  notas: string | null
  examenFisico: string | null
  diagnosticos: DiagnosticoItem[]
  diagnostico: string | null
  recetaItems: RecetaItem[]
  indicaciones: string | null
}

export interface PlantillaConsulta {
  id: string
  nombre: string
  datos: PlantillaConsultaDatos
}

export interface PerfilProfesional {
  usuarioId: string
  nombre: string
  especialidad: string | null
  jvpm: string | null
  firmaImagen: string | null
  /** foto del sello del medico (PNG sin fondo) */
  selloImagen: string | null
  /** Mexico: institucion que expidio el titulo */
  institucionTitulo?: string | null
  cedulaEspecialidad?: string | null
}

export interface VerificacionReceta {
  codigo: string
  emitidaEn: string
  clinicaNombre: string
  doctorNombre: string
  doctorEspecialidad: string | null
  doctorJvpm: string | null
  pais?: string | null
  pacienteIniciales: string
  medicamentos: RecetaItem[]
}

export interface FacturaItemResponse {
  descripcion: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export interface FacturaResponse {
  id: string
  pacienteId: string
  pacienteNombre: string
  tipoDte: 'SIMPLE' | 'FE'
  subtotal: number
  iva: number
  total: number
  estado: string
  items: FacturaItemResponse[]
  creadoEn: string
  modoIva: 'INCLUIDO' | 'AGREGADO' | 'NO_APLICA'
  pais?: string | null
}

export interface DocumentoDteResponse {
  id: string
  facturaId: string
  codigoGeneracion: string
  numeroControl: string
  selloRecepcion: string | null
  estado: string
  ambiente: string
  creadoEn: string
}

export interface NotaCreditoResponse {
  id: string
  facturaId: string
  motivo: string
  monto: number
  creadoEn: string
}

export interface SuscripcionResponse {
  id: string
  planCodigo: string
  planNombre: string
  precioMensual: number
  estado: string
  fechaInicio: string
  proximaFechaCobro: string
  /** el sistema esta bloqueado hasta pagar */
  requierePago: boolean
  /** renovacion pendiente: hasta cuando se puede seguir trabajando */
  finGracia: string | null
  /** precioMensual es un precio pactado con GoRam, no el de lista */
  precioEspecial: boolean
  precioPlan: number
  /** prueba gratis de 7 dias todavia sin pagar (vigente o vencida); null si entro pagando */
  pruebaHasta: string | null
}

/** GET /api/v1/suscripciones/prueba */
export interface PruebaResumen {
  pruebaHasta: string
  /** dia de prueba, 1 a 7 */
  dia: number
  diasRestantes: number
  vencida: boolean
  citas: number
  pacientes: number
  recetas: number
  nombreAdmin: string | null
  precioMensual: number
}

/** Cobro automatico mensual con el enlace recurrente de Wompi */
export interface CobroAutomaticoEstado {
  /** Wompi esta conectado en el servidor */
  disponible: boolean
  /** hay enlace creado para esta clinica */
  activo: boolean
  /** ya hay una tarjeta afiliada en Wompi */
  afiliado: boolean
  url: string | null
  monto: number | null
  /** dia del mes en que Wompi cobra (o en que cobraria al activarlo) */
  dia: number
  mensualidad: number
  /** pago su mes pero falta guardar la tarjeta: no entra hasta guardarla */
  requerido: boolean
}

export interface PagoResponse {
  id: string
  /** lo cobrado a la tarjeta */
  monto: number
  /** lo que salio del saldo de referidos */
  cubiertoBilletera: number
  metodo: string
  estado: string
  referenciaPasarela: string | null
  creadoEn: string
  mensaje?: string | null
  /** pago PENDIENTE de Wompi: enlace donde la clinica paga */
  enlacePago?: string | null
}

export interface ConfirmacionWompi {
  estado: 'CONFIRMADO' | 'PENDIENTE' | 'RECHAZADO'
  mensaje: string | null
}

export interface BilleteraResponse {
  codigo: string
  premioPorInvitada: number
  saldo: number
  precioPlan: number
  /** lo que ira a la tarjeta en la proxima mensualidad, ya descontado el saldo */
  proximoCobroTarjeta: number
  invitadas: { nombreClinica: string; registradaEn: string; premiadaEn: string | null; monto: number | null }[]
  movimientos: { monto: number; tipo: 'PREMIO_REFERIDO' | 'PAGO_MENSUALIDAD'; descripcion: string; creadoEn: string }[]
}

export interface PlanResponse {
  id: string
  codigo: string
  nombre: string
  precioMensual: number
  incluyeFacturacionElectronica: boolean
  limiteUsuarios: number | null
  limitePacientes: number | null
  limiteDoctores: number | null
  incluyeAgendaEnLinea: boolean
}

export interface ServicioResponse {
  id: string
  nombre: string
  precio: number
  activo: boolean
}

export interface ClinicaResponse {
  id: string
  nombre: string
  nit: string | null
  nrc: string | null
  giro: string | null
  telefono: string | null
  direccion: string | null
  tipoPractica: string
  logoImagen: string | null
  modoIva: 'INCLUIDO' | 'AGREGADO' | 'NO_APLICA'
  pais?: string | null
  zonaHoraria?: string | null
}

export interface FarmaciaResponse {
  id: string
  nombre: string
  url: string
  urlBusqueda: string | null
}

/** Agenda en linea (planes Clinica y Clinica Plus). */
export interface MedicoAgenda {
  id: string
  nombre: string
  especialidad: string | null
  /** franjas de horario configuradas; 0 = no aparece en la agenda publica */
  franjas: number
}

export interface AgendaEnLineaConfig {
  planIncluye: boolean
  activa: boolean
  slug: string | null
  slugSugerido: string
  duracionMinutos: number
  enlace: string | null
  medicos: MedicoAgenda[]
}

export interface AgendaPublica {
  clinica: string
  logo: string | null
  telefono: string | null
  direccion: string | null
  duracionMinutos: number
  medicos: MedicoAgenda[]
  pais?: string | null
  zonaHoraria?: string | null
}

export interface DiaDisponible {
  /** "2026-12-08" */
  fecha: string
  horas: string[]
}

export interface ReservaHecha {
  token: string
  fechaHora: string
  duracionMinutos: number
  doctor: string
  clinica: string
  direccion: string | null
  telefonoClinica: string | null
  email: string
}

export interface CitaDelPaciente {
  paciente: string
  clinica: string
  logo: string | null
  direccion: string | null
  telefonoClinica: string | null
  doctor: string
  fechaHora: string
  duracionMinutos: number
  estado: string
  puedeResponder: boolean
  confirmadaEn: string | null
  zonaHoraria?: string | null
}
