import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CORREO_SOPORTE, useAsistente } from '@/lib/asistente'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { ArrowUp, Mail, MessageCircleQuestion, RotateCcw } from 'lucide-react'

/** Parrafos y listas de guiones o numeros, sin interpretar HTML. */
function Texto({ texto }: { texto: string }) {
  const bloques: ReactNode[] = []
  let lista: string[] = []
  const cerrarLista = () => {
    if (lista.length) {
      bloques.push(
        <ul key={`l${bloques.length}`} className="flex flex-col gap-1">
          {lista.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-current opacity-50" />
              <span>{item}</span>
            </li>
          ))}
        </ul>,
      )
      lista = []
    }
  }
  texto.split('\n').forEach((linea) => {
    const l = linea.trim()
    if (!l) return
    if (/^[-•*]\s+/.test(l)) {
      lista.push(l.replace(/^[-•*]\s+/, '').replace(/\*\*/g, ''))
    } else {
      cerrarLista()
      bloques.push(<p key={`p${bloques.length}`}>{l.replace(/\*\*/g, '')}</p>)
    }
  })
  cerrarLista()
  return <div className="flex flex-col gap-2">{bloques}</div>
}

interface Props {
  abierto: boolean
  onAbiertoChange: (abierto: boolean) => void
}

/** Ayuda dentro del sistema: un panel lateral que responde "¿cómo hago…?" sin salir de la pantalla. */
export function AsistenteAyuda({ abierto, onAbiertoChange }: Props) {
  const { mensajes, sugerencias, pensando, error, preguntar, reiniciar } = useAsistente()
  const [texto, setTexto] = useState('')
  const registro = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = registro.current
    if (!el) return
    // una respuesta nueva se lee desde su primera linea, no desde el final
    const ultima = el.querySelector<HTMLElement>('[data-mensaje]:last-of-type')
    const top = !pensando && ultima?.dataset.mensaje === 'asistente' ? ultima.offsetTop - 12 : el.scrollHeight
    el.scrollTo({ top, behavior: 'smooth' })
  }, [mensajes, pensando, abierto])

  function enviar(e: FormEvent) {
    e.preventDefault()
    preguntar(texto)
    setTexto('')
  }

  return (
    <Sheet open={abierto} onOpenChange={onAbiertoChange}>
      <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[26rem]">
        <header className="flex items-center gap-3 border-b px-5 py-4 pr-14">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <MessageCircleQuestion className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-[15px] font-semibold text-tinta">Ayuda</SheetTitle>
            <SheetDescription className="text-[13px]">Pregunte cómo hacer cualquier cosa en el sistema.</SheetDescription>
          </div>
          {mensajes.length > 1 && (
            <button
              type="button"
              onClick={reiniciar}
              className="absolute top-3 right-12 rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Empezar de nuevo"
              title="Empezar de nuevo"
            >
              <RotateCcw className="size-4" />
            </button>
          )}
        </header>

        <div ref={registro} className="relative flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-5" role="log" aria-live="polite" aria-busy={pensando}>
          {mensajes.map((m, i) => (
            <div
              key={i}
              data-mensaje={m.rol}
              className={cn(
                'max-w-[88%] text-[14px] leading-relaxed',
                m.rol === 'usuario'
                  ? 'self-end rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-primary-foreground'
                  : 'self-start rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-foreground',
              )}
            >
              {m.rol === 'usuario' ? m.texto : <Texto texto={m.texto} />}
            </div>
          ))}
          {pensando && (
            <div className="flex gap-1 self-start rounded-2xl rounded-bl-md bg-muted px-4 py-3.5" aria-label="El asistente está escribiendo">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 animate-pulse rounded-full bg-muted-foreground/60" style={{ animationDelay: `${i * 160}ms` }} />
              ))}
            </div>
          )}
          {error && <p className="text-[13px] text-destructive">{error}</p>}
        </div>

        {sugerencias.length > 0 && !pensando && (
          <div className="flex flex-wrap gap-1.5 px-5 pb-3" aria-label="Preguntas sugeridas">
            {sugerencias.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => preguntar(s)}
                className="rounded-full border bg-card px-3 py-1.5 text-[13px] text-tinta transition-colors hover:border-primary/40 hover:bg-info-suave"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={enviar} className="flex items-center gap-2 border-t px-4 py-3">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={500}
            placeholder="Escriba su pregunta…"
            aria-label="Su pregunta"
            enterKeyHint="send"
            className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3 text-[14px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
          />
          <button
            type="submit"
            disabled={!texto.trim() || pensando}
            aria-label="Enviar pregunta"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
        <a
          href={`mailto:${CORREO_SOPORTE}?subject=${encodeURIComponent('Ayuda con GoRam Clinic')}`}
          className="flex items-center justify-center gap-1.5 border-t bg-muted/40 px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <Mail className="size-3.5" />
          ¿Prefiere a una persona? Escríbanos a {CORREO_SOPORTE}
        </a>
      </SheetContent>
    </Sheet>
  )
}
