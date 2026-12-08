// "Continuar con Google / Apple". Los botones salen solo si el servidor tiene
// el client id de ese proveedor (GET /api/v1/publico/acceso-social). El
// navegador obtiene un ID token firmado y el backend lo verifica.
import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

export type ProveedorSocial = 'GOOGLE' | 'APPLE'

export interface CredencialSocial {
  proveedor: ProveedorSocial
  idToken: string
  /** Apple solo manda el nombre la primera vez, fuera del token */
  nombre?: string | null
}

interface Config {
  google: string | null
  apple: string | null
}

let configPromesa: Promise<Config> | null = null
function config() {
  configPromesa ??= apiFetch<Config>('/api/v1/publico/acceso-social', { auth: false }).catch(() => ({ google: null, apple: null }))
  return configPromesa
}

const scripts = new Map<string, Promise<void>>()
function cargarScript(src: string) {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = src
        s.async = true
        s.onload = () => resolve()
        s.onerror = () => {
          scripts.delete(src)
          reject(new Error('no cargo ' + src))
        }
        document.head.appendChild(s)
      }),
    )
  }
  return scripts.get(src)!
}

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any
    AppleID?: any
  }
}

function LogoApple() {
  return (
    <svg viewBox="0 0 17 20" aria-hidden="true" className="size-[18px] fill-current">
      <path d="M14.06 10.62c-.02-2.33 1.9-3.45 1.99-3.5-1.08-1.59-2.77-1.8-3.37-1.83-1.43-.15-2.8.85-3.53.85-.73 0-1.85-.83-3.04-.81-1.56.02-3 .91-3.8 2.31-1.62 2.81-.41 6.97 1.17 9.25.77 1.12 1.69 2.37 2.9 2.33 1.16-.05 1.6-.75 3.01-.75 1.4 0 1.8.75 3.03.73 1.25-.02 2.04-1.14 2.81-2.26.88-1.3 1.25-2.55 1.27-2.62-.03-.01-2.43-.93-2.44-3.7ZM11.76 3.78c.64-.78 1.07-1.85.95-2.93-.92.04-2.04.61-2.7 1.39-.59.69-1.11 1.79-.97 2.84 1.03.08 2.07-.52 2.72-1.3Z" />
    </svg>
  )
}

export function BotonesSociales({
  onCredencial,
  ocupado,
  separador = 'o con su correo',
  className,
}: {
  onCredencial: (c: CredencialSocial) => void
  ocupado?: boolean
  separador?: string
  className?: string
}) {
  const [cfg, setCfg] = useState<Config | null>(null)
  const googleRef = useRef<HTMLDivElement>(null)
  const callback = useRef(onCredencial)
  callback.current = onCredencial

  useEffect(() => {
    let vivo = true
    config().then((c) => vivo && setCfg(c))
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    if (!cfg?.google || !googleRef.current) return
    const contenedor = googleRef.current
    cargarScript('https://accounts.google.com/gsi/client')
      .then(() => {
        const g = window.google?.accounts?.id
        if (!g) return
        g.initialize({
          client_id: cfg.google,
          callback: (r: { credential?: string }) => r.credential && callback.current({ proveedor: 'GOOGLE', idToken: r.credential }),
          ux_mode: 'popup',
          use_fedcm_for_button: true,
        })
        g.renderButton(contenedor, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          locale: 'es',
          width: Math.min(400, contenedor.clientWidth || 320),
        })
      })
      .catch(() => {})
  }, [cfg?.google])

  async function apple() {
    if (!cfg?.apple) return
    try {
      await cargarScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/es_ES/appleid.auth.js')
      window.AppleID.auth.init({ clientId: cfg.apple, scope: 'name email', redirectURI: `${window.location.origin}/login`, usePopup: true })
      const r = await window.AppleID.auth.signIn()
      const n = r?.user?.name
      const nombre = n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : null
      if (r?.authorization?.id_token) callback.current({ proveedor: 'APPLE', idToken: r.authorization.id_token, nombre })
    } catch {
      // ventana cerrada por el usuario: no es un error
    }
  }

  if (!cfg || (!cfg.google && !cfg.apple)) return null

  return (
    <div className={cn('flex flex-col gap-3', ocupado && 'pointer-events-none opacity-60', className)} aria-busy={ocupado}>
      {cfg.google && <div ref={googleRef} className="flex min-h-11 w-full justify-center" />}
      {cfg.apple && (
        <button
          type="button"
          onClick={apple}
          className="mx-auto flex h-11 w-full max-w-[400px] items-center justify-center gap-2 rounded-full bg-black text-[15px] font-medium text-white transition-opacity hover:opacity-90"
        >
          <LogoApple />
          Continuar con Apple
        </button>
      )}
      {separador && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          {separador}
          <span className="h-px flex-1 bg-border" />
        </div>
      )}
    </div>
  )
}
