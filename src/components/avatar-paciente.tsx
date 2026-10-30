import { cn } from '@/lib/utils'

// Tonos suaves y sobrios: el color solo ayuda a distinguir pacientes en una
// lista; lo que identifica son las iniciales y el nombre al lado.
const TONOS: [fondo: string, texto: string][] = [
  ['#E3EEFB', '#1F4E8C'],
  ['#DDF2EF', '#1D6B63'],
  ['#E4F2E1', '#2F6B2A'],
  ['#FBEFD9', '#8A5A12'],
  ['#FBE4E6', '#9B2C3B'],
  ['#ECE6F8', '#5A3E9A'],
  ['#E8ECF1', '#3F4C5C'],
  ['#DDF1F8', '#1C6A85'],
]

function tonoDe(id: string) {
  const hex = id.replace(/-/g, '')
  return TONOS[parseInt(hex.slice(-4), 16) % TONOS.length]
}

export function inicialesDe(nombre: string) {
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(de|del|la|las|los|y)$/i.test(p))
  if (partes.length === 0) return '?'
  const primera = partes[0][0]
  const segunda = partes.length > 1 ? partes[1][0] : ''
  return (primera + segunda).toUpperCase()
}

interface AvatarPacienteProps {
  id: string
  nombre: string
  tamano?: 'xs' | 'sm' | 'lg'
  className?: string
}

/** Iniciales del paciente en un circulo de tono suave, estable por paciente. */
export function AvatarPaciente({ id, nombre, tamano = 'sm', className }: AvatarPacienteProps) {
  const [fondo, texto] = tonoDe(id)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight select-none',
        tamano === 'xs' && 'size-5 text-[9px]',
        tamano === 'sm' && 'size-8 text-[12px]',
        tamano === 'lg' && 'size-12 text-base',
        className,
      )}
      style={{ backgroundColor: fondo, color: texto }}
    >
      {inicialesDe(nombre)}
    </span>
  )
}
