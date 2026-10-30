import { cn } from '@/lib/utils'

/** Marca de GoRam Clinic: una G abierta cuya barra celeste cierra el trazo. Funciona sobre blanco y sobre azul marino. */
export function MarcaGoRam({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8.5" fill="#0B5E99" />
      <path d="M22.4 10.1A8.6 8.6 0 1 0 24.6 16.4" fill="none" stroke="#fff" strokeWidth="3.3" strokeLinecap="round" />
      <path d="M16.6 16.4H24.6" stroke="#7DD3F5" strokeWidth="3.3" strokeLinecap="round" />
    </svg>
  )
}
