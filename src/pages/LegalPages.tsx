import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MarcaGoRam } from '@/components/marca'
import '@fontsource-variable/instrument-sans'

const CORREO = 'soporte@goramsv.com'
const VIGENCIA = '30 de octubre de 2026'

function Documento({ titulo, intro, children }: { titulo: string; intro: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${titulo} · GoRam Clinic`
    window.scrollTo(0, 0)
  }, [titulo])
  return (
    <div className="min-h-svh bg-white text-[#33465c]">
      <header className="sticky top-0 z-10 border-b border-[#dde5ee] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-[min(56rem,100%-2rem)] items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-['Instrument_Sans_Variable'] text-[1.1rem] font-bold text-[#0d1f33]">
            <MarcaGoRam className="size-8" />
            <span>
              GoRam <span className="font-normal">Clinic</span>
            </span>
          </Link>
          <nav className="flex gap-5 text-sm font-medium">
            <Link to="/terminos" className="hover:text-[#0b5e99]">Términos</Link>
            <Link to="/privacidad" className="hover:text-[#0b5e99]">Privacidad</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-[min(46rem,100%-2rem)] py-14">
        <h1 className="font-['Instrument_Sans_Variable'] text-[clamp(2rem,1.5rem+2vw,2.75rem)] leading-tight font-semibold tracking-[-0.03em] text-[#0d1f33]">{titulo}</h1>
        <p className="mt-2 text-sm text-[#5a6b7f]">Vigente desde el {VIGENCIA}</p>
        <p className="mt-6 text-[1.05rem] leading-relaxed">{intro}</p>
        <div className="legal mt-10 flex flex-col gap-9 text-[0.98rem] leading-[1.75] [&_h2]:mb-3 [&_h2]:font-['Instrument_Sans_Variable'] [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-[#0d1f33] [&_li]:mt-1.5 [&_p+p]:mt-3 [&_strong]:text-[#0d1f33] [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
        <p className="mt-14 border-t border-[#dde5ee] pt-6 text-sm text-[#5a6b7f]">
          ¿Preguntas sobre este documento? Escríbanos a{' '}
          <a href={`mailto:${CORREO}`} className="font-semibold text-[#0b5e99] underline underline-offset-2">
            {CORREO}
          </a>
          .
        </p>
      </main>
    </div>
  )
}

export function TerminosPage() {
  return (
    <Documento
      titulo="Términos de uso"
      intro="Estos términos regulan el uso de GoRam Clinic, el sistema en línea de GoRam para consultorios y clínicas de El Salvador. Al crear una cuenta, la clínica o el profesional que la crea acepta estos términos en su nombre y en el de las personas a quienes dé acceso."
    >
      <section>
        <h2>1. El servicio</h2>
        <p>
          GoRam Clinic permite gestionar agenda, expedientes de pacientes, consultas, recetas, documentos médicos, facturación interna y avisos. Se
          ofrece por suscripción mensual según el plan elegido. Las funciones pueden mejorar con el tiempo; si retiramos una función importante lo
          avisaremos con anticipación.
        </p>
        <p>
          GoRam Clinic no emite facturación electrónica DTE ante el Ministerio de Hacienda. Las facturas del sistema son internas, de control, y no
          sustituyen los documentos tributarios electrónicos.
        </p>
      </section>
      <section>
        <h2>2. Cuenta y acceso</h2>
        <ul>
          <li>La clínica es responsable de que los datos de registro sean verdaderos y de mantener seguras las contraseñas de su personal.</li>
          <li>Cada persona debe usar su propio usuario. La clínica decide quién tiene acceso y con qué rol, y debe desactivar a quien ya no trabaje con ella.</li>
          <li>Si detecta un acceso no autorizado, avísenos de inmediato a {CORREO}.</li>
        </ul>
      </section>
      <section>
        <h2>3. Suscripción y pagos</h2>
        <ul>
          <li>No hay periodo de prueba. La suscripción se activa con el primer pago y se renueva automáticamente cada 30 días con cargo al mismo medio de pago.</li>
          <li>Si un cobro mensual no se puede realizar, la clínica tiene 3 días para actualizar su pago. Después, el acceso queda bloqueado hasta que se pague; la información no se borra.</li>
          <li>La clínica puede cambiar de plan desde la sección Suscripción. El nuevo precio se aplica en la siguiente renovación.</li>
          <li>Los precios vigentes se muestran en el sitio. Si cambian, avisaremos con al menos 30 días de anticipación.</li>
          <li>Para dejar de usar el servicio, escríbanos antes de la fecha de renovación y no se realizarán más cobros.</li>
        </ul>
      </section>
      <section>
        <h2>4. Responsabilidad clínica</h2>
        <p>
          GoRam Clinic es una herramienta de registro y organización. No da diagnósticos ni sustituye el criterio médico. Las decisiones clínicas,
          las recetas, los documentos emitidos y su contenido son responsabilidad exclusiva del profesional que los firma.
        </p>
      </section>
      <section>
        <h2>5. Información de los pacientes</h2>
        <p>
          La clínica es la responsable de la información de sus pacientes y de contar con su consentimiento para registrarla, conforme a la Ley de
          Protección de Datos Personales y demás normativa aplicable. GoRam la trata únicamente para prestar el servicio, como se describe en el{' '}
          <Link to="/privacidad" className="font-semibold text-[#0b5e99] underline underline-offset-2">
            Aviso de privacidad
          </Link>
          .
        </p>
      </section>
      <section>
        <h2>6. Uso aceptable</h2>
        <p>No está permitido usar el sistema para fines ilícitos, intentar acceder a información de otras clínicas, interferir con su funcionamiento ni revender el acceso.</p>
      </section>
      <section>
        <h2>7. Disponibilidad y respaldos</h2>
        <p>
          Trabajamos para que el sistema esté disponible todo el tiempo, pero puede haber interrupciones por mantenimiento o fallas de terceros.
          Realizamos copias de seguridad periódicas de la información.
        </p>
      </section>
      <section>
        <h2>8. Fin del servicio</h2>
        <p>
          Al terminar la suscripción, la clínica puede solicitar una copia de su información durante los 60 días siguientes. Pasado ese plazo podremos
          eliminarla, salvo lo que la ley obligue a conservar.
        </p>
      </section>
      <section>
        <h2>9. Límite de responsabilidad</h2>
        <p>
          En la medida que lo permita la ley, la responsabilidad de GoRam por cualquier reclamo relacionado con el servicio se limita al monto pagado
          por la clínica en los tres meses anteriores al hecho que lo origina.
        </p>
      </section>
      <section>
        <h2>10. Cambios y ley aplicable</h2>
        <p>
          Podemos actualizar estos términos; los cambios importantes se avisarán dentro del sistema o por correo antes de entrar en vigor. Estos
          términos se rigen por las leyes de la República de El Salvador.
        </p>
      </section>
      <section>
        <h2>11. Clínicas fuera de El Salvador</h2>
        <p>
          GoRam Clinic también se ofrece a consultorios de Guatemala, Honduras, Nicaragua, Costa Rica, Panamá y México. Cada clínica es responsable
          de cumplir la normativa sanitaria, fiscal y de protección de datos de su país, incluida la conservación de expedientes por el plazo que
          esta exija.
        </p>
        <p>
          <strong>México:</strong> el expediente incluye las secciones que pide la NOM-004-SSA3-2012 (historia clínica, notas médicas firmadas con
          notas aclaratorias, y cartas de consentimiento informado con testigos). Estas herramientas ayudan a la clínica a integrar su expediente,
          pero GoRam Clinic no está certificado bajo la NOM-024-SSA3-2012 ni registrado ante autoridades sanitarias, y no emite comprobantes CFDI
          del SAT: los recibos del sistema son internos. Los medicamentos controlados deben prescribirse en el recetario especial autorizado por
          COFEPRIS.
        </p>
      </section>
    </Documento>
  )
}

export function PrivacidadPage() {
  return (
    <Documento
      titulo="Aviso de privacidad"
      intro="En GoRam Clinic se guarda información de salud, que es información sensible. Este aviso explica qué datos tratamos, para qué, con quién se comparten y cómo puede ejercer sus derechos."
    >
      <section>
        <h2>1. Quién es responsable</h2>
        <p>
          <strong>Datos de los pacientes:</strong> la clínica o el profesional que usa GoRam Clinic es el responsable de la información de sus pacientes.
          GoRam actúa como encargado: la guarda y la procesa por cuenta de la clínica, solo para prestar el servicio.
        </p>
        <p>
          <strong>Datos de los usuarios y de la clínica:</strong> GoRam es responsable de los datos de registro, de cuenta y de pago de las clínicas y su
          personal.
        </p>
      </section>
      <section>
        <h2>2. Qué datos tratamos</h2>
        <ul>
          <li>De la clínica y su personal: nombre, NIT, NRC, dirección, teléfono, correo, contraseñas (guardadas cifradas), firma, número de J.V.P.M. y logo.</li>
          <li>De los pacientes, según lo que registre la clínica: identificación, contacto, fecha de nacimiento, antecedentes, alergias, consultas, signos vitales, diagnósticos, recetas, citas y facturas.</li>
          <li>Datos técnicos necesarios para operar: registros de acceso y la suscripción del teléfono para enviar avisos.</li>
        </ul>
      </section>
      <section>
        <h2>3. Para qué los usamos</h2>
        <ul>
          <li>Prestar el servicio: agenda, expediente, documentos, facturación, recordatorios y avisos.</li>
          <li>Cobrar la suscripción y emitir los comprobantes correspondientes.</li>
          <li>Dar soporte y mantener la seguridad del sistema.</li>
        </ul>
        <p>No vendemos ni usamos la información de los pacientes para publicidad, ni para fines distintos a los indicados.</p>
      </section>
      <section>
        <h2>4. Con quién se comparte</h2>
        <p>Usamos proveedores que procesan datos por nuestra cuenta, con las medidas de seguridad adecuadas:</p>
        <ul>
          <li><strong>Alojamiento:</strong> los servidores y la base de datos están en centros de datos de proveedores en la nube ubicados en Estados Unidos.</li>
          <li><strong>Correo:</strong> recordatorios de citas y recuperación de contraseñas se envían por correo electrónico.</li>
          <li>
            <strong>Dictado por voz:</strong> cuando el médico dicta en un campo, el reconocimiento de voz lo hace su propio navegador (por ejemplo,
            Google Chrome), que puede procesar el audio en los servidores de su fabricante.
          </li>
          <li><strong>Pagos:</strong> los datos de la tarjeta los procesa directamente la pasarela de pago; GoRam no los guarda.</li>
          <li>
            <strong>Publicidad:</strong> cuando una clínica se registra desde un anuncio, enviamos a Meta datos del registro (correo y teléfono
            codificados de forma irreversible, y el plan elegido) para medir la efectividad de nuestros anuncios. Nunca se envía información de pacientes.
          </li>
        </ul>
        <p>Solo entregaremos información a autoridades cuando una ley o una orden judicial lo exija.</p>
      </section>
      <section>
        <h2>5. Cómo la protegemos</h2>
        <ul>
          <li>Conexión cifrada entre su equipo y nuestros servidores.</li>
          <li>Separación de la información de cada clínica en la base de datos: ninguna clínica puede ver los datos de otra.</li>
          <li>Permisos por rol: la recepción no ve notas clínicas ni diagnósticos.</li>
          <li>La verificación pública de una receta solo muestra las iniciales del paciente.</li>
          <li>Copias de seguridad periódicas.</li>
        </ul>
      </section>
      <section>
        <h2>6. Cuánto tiempo se guarda</h2>
        <p>
          Mientras la clínica tenga su suscripción. Al terminarla, la información se conserva 60 días para que la clínica pueda pedir una copia y
          después se elimina, salvo lo que la ley obligue a conservar. La clínica es responsable de conservar los expedientes por el tiempo que exija
          la normativa de salud.
        </p>
      </section>
      <section>
        <h2>7. Sus derechos</h2>
        <p>
          Usted puede pedir acceso, rectificación, cancelación u oposición al tratamiento de sus datos, y una copia de ellos. Si es paciente de una
          clínica, diríjase primero a ella, que es la responsable de su expediente; nosotros la apoyaremos para atender su solicitud. Si es usuario
          del sistema, escríbanos a {CORREO}. Respondemos en un plazo máximo de 10 días hábiles.
        </p>
      </section>
      <section>
        <h2>8. Almacenamiento en su equipo</h2>
        <p>
          El sistema guarda en su navegador lo necesario para funcionar: la sesión, sus preferencias y borradores de consultas para que no se pierdan
          si se va la luz. Nuestras páginas públicas usan cookies de Meta para medir la efectividad de nuestros anuncios. Dentro del sistema
          (expedientes, agenda y consultas) no se usan cookies de publicidad ni de rastreo, y nunca se envía a Meta información de pacientes.
        </p>
      </section>
      <section>
        <h2>9. Cambios a este aviso</h2>
        <p>Si cambiamos este aviso de forma importante, lo informaremos dentro del sistema o por correo antes de que entre en vigor.</p>
      </section>
      <section>
        <h2>10. Clínicas y pacientes de México</h2>
        <p>
          Para clínicas en México, este aviso se complementa con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares. La
          clínica es la responsable de los datos de sus pacientes y debe darles a conocer su propio aviso de privacidad; GoRam actúa como encargado.
          Los datos de salud son datos sensibles y se tratan solo para prestar el servicio a la clínica. Los servidores se ubican fuera de México;
          al contratar el servicio, la clínica acepta esa transferencia, necesaria para que el sistema funcione. Los derechos de acceso,
          rectificación, cancelación y oposición (ARCO) se ejercen ante la clínica, y GoRam la apoya para atenderlos.
        </p>
      </section>
    </Documento>
  )
}
