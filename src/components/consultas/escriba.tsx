import { useEffect, useRef, useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { crearReconocimiento, dictadoDisponible, puntuar, type Reconocimiento } from '@/components/consultas/dictado'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { AlertTriangle, Check, ChevronDown, ListChecks, Loader2, Mic, RotateCcw, Square } from 'lucide-react'

export interface NotaClinicaIa {
  motivoConsulta: string
  historiaEnfermedad: string
  examenFisico: string
  signos: Record<
    'presionSistolica' | 'presionDiastolica' | 'frecuenciaCardiaca' | 'frecuenciaRespiratoria' | 'temperatura' | 'saturacionO2' | 'pesoKg' | 'tallaCm' | 'glucosaMgDl',
    string
  >
  diagnosticos: { codigo: string; descripcion: string }[]
  medicamentos: { medicamento: string; dosis: string; frecuencia: string; duracion: string; indicaciones: string }[]
  indicaciones: string
  proximoControlDias: string
  advertencias: string[]
}

export type Seccion = 'motivo' | 'historia' | 'examen' | 'signos' | 'diagnosticos' | 'medicamentos' | 'indicaciones' | 'control'

const ETIQUETAS_SIGNOS: Record<keyof NotaClinicaIa['signos'], string> = {
  presionSistolica: 'PA sistólica',
  presionDiastolica: 'PA diastólica',
  frecuenciaCardiaca: 'FC',
  frecuenciaRespiratoria: 'FR',
  temperatura: 'Temp.',
  saturacionO2: 'SatO₂',
  pesoKg: 'Peso',
  tallaCm: 'Talla',
  glucosaMgDl: 'Glucosa',
}

const claveTexto = (citaId: string) => `goram_escriba_${citaId}`

function duracion(seg: number) {
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`
}

interface Props {
  citaId: string
  onAplicar: (nota: NotaClinicaIa, secciones: Set<Seccion>) => void
}

/**
 * Escucha la consulta (o recibe el texto dictado/pegado) y la IA lo ordena en
 * la nota. El medico revisa la propuesta y elige que aplicar.
 */
export function EscribaConsulta({ citaId, onAplicar }: Props) {
  const [abierto, setAbierto] = useState(() => {
    try {
      return !!localStorage.getItem(claveTexto(citaId))
    } catch {
      return false
    }
  })
  const [texto, setTexto] = useState(() => {
    try {
      return localStorage.getItem(claveTexto(citaId)) ?? ''
    } catch {
      return ''
    }
  })
  const [parcial, setParcial] = useState('')
  const [escuchando, setEscuchando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const [iaDisponible, setIaDisponible] = useState<boolean | null>(null)
  const [ordenando, setOrdenando] = useState(false)
  const [nota, setNota] = useState<NotaClinicaIa | null>(null)
  const [elegidas, setElegidas] = useState<Set<Seccion>>(new Set())
  const rec = useRef<Reconocimiento | null>(null)
  const seguir = useRef(false)
  const textoRef = useRef(texto)
  textoRef.current = texto
  const vozDisponible = dictadoDisponible()

  useEffect(() => {
    apiFetch<{ disponible: boolean }>('/api/v1/consultas/escriba/estado')
      .then((r) => setIaDisponible(r.disponible))
      .catch(() => setIaDisponible(false))
    return () => {
      seguir.current = false
      rec.current?.stop()
    }
  }, [])

  // el texto de la consulta tambien se guarda como borrador en este equipo
  useEffect(() => {
    try {
      if (texto.trim()) localStorage.setItem(claveTexto(citaId), texto)
      else localStorage.removeItem(claveTexto(citaId))
    } catch {
      // sin almacenamiento: solo no hay borrador
    }
  }, [texto, citaId])

  useEffect(() => {
    if (!escuchando) return
    const t = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [escuchando])

  function arrancar() {
    const r = crearReconocimiento()
    if (!r) return
    r.lang = 'es-SV'
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let finales = ''
      let provisional = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) finales += t
        else provisional += t
      }
      if (finales.trim()) {
        const actual = textoRef.current.replace(/\s+$/, '')
        setTexto(actual ? `${actual} ${puntuar(finales)}` : puntuar(finales))
      }
      setParcial(provisional)
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        seguir.current = false
        toast.error('Permita el uso del micrófono para escuchar la consulta')
      }
    }
    // el navegador corta la escucha tras un silencio: se reanuda sola hasta que el medico la detenga
    r.onend = () => {
      setParcial('')
      if (seguir.current) {
        try {
          r.start()
          return
        } catch {
          // se reintenta con una instancia nueva
        }
        setTimeout(() => seguir.current && arrancar(), 300)
        return
      }
      setEscuchando(false)
    }
    rec.current = r
    r.start()
  }

  function alternarEscucha() {
    if (escuchando) {
      seguir.current = false
      rec.current?.stop()
      setEscuchando(false)
      return
    }
    seguir.current = true
    setSegundos(0)
    setEscuchando(true)
    arrancar()
  }

  async function ordenar() {
    if (escuchando) alternarEscucha()
    setOrdenando(true)
    try {
      const r = await apiFetch<NotaClinicaIa>('/api/v1/consultas/escriba', { method: 'POST', body: { citaId, transcripcion: texto } })
      setNota(r)
      const s = new Set<Seccion>()
      if (r.motivoConsulta) s.add('motivo')
      if (r.historiaEnfermedad) s.add('historia')
      if (r.examenFisico) s.add('examen')
      if (Object.values(r.signos).some(Boolean)) s.add('signos')
      if (r.diagnosticos.length) s.add('diagnosticos')
      if (r.medicamentos.length) s.add('medicamentos')
      if (r.indicaciones) s.add('indicaciones')
      if (Number(r.proximoControlDias) > 0) s.add('control')
      setElegidas(s)
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo ordenar la consulta') : 'No se pudo conectar con el servidor')
    } finally {
      setOrdenando(false)
    }
  }

  function aplicar() {
    if (!nota) return
    onAplicar(nota, elegidas)
    setNota(null)
    setTexto('')
    setAbierto(false)
    toast.success('Listo: revise la nota y guarde la consulta')
  }

  function alternarSeccion(s: Seccion) {
    setElegidas((actual) => {
      const n = new Set(actual)
      if (n.has(s)) n.delete(s)
      else n.add(s)
      return n
    })
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="group flex w-full items-center gap-4 border-b bg-gradient-to-r from-info-suave/70 to-transparent px-4 py-4 text-left transition-colors hover:from-info-suave sm:px-6"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
          <Mic className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-tinta">Dictar la consulta</span>
          <span className="block text-sm text-muted-foreground">Converse con su paciente o dicte; el sistema ordena el motivo, la historia, el examen, el diagnóstico y la receta.</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
      </button>
    )
  }

  const filas: { id: Seccion; titulo: string; contenido: React.ReactNode }[] = nota
    ? (
        [
          { id: 'motivo', titulo: 'Motivo de consulta', contenido: nota.motivoConsulta },
          { id: 'historia', titulo: 'Historia de la enfermedad actual', contenido: nota.historiaEnfermedad },
          { id: 'examen', titulo: 'Examen físico', contenido: nota.examenFisico },
          {
            id: 'signos',
            titulo: 'Signos vitales',
            contenido: Object.values(nota.signos).some(Boolean)
              ? (Object.keys(ETIQUETAS_SIGNOS) as (keyof NotaClinicaIa['signos'])[])
                  .filter((k) => nota.signos[k])
                  .map((k) => `${ETIQUETAS_SIGNOS[k]} ${nota.signos[k]}`)
                  .join(' · ')
              : '',
          },
          {
            id: 'diagnosticos',
            titulo: 'Diagnóstico',
            contenido: nota.diagnosticos.length ? nota.diagnosticos.map((d) => (d.codigo ? `${d.descripcion} (${d.codigo})` : d.descripcion)).join('; ') : '',
          },
          {
            id: 'medicamentos',
            titulo: 'Receta',
            contenido: nota.medicamentos.length ? (
              <ul className="list-inside list-decimal">
                {nota.medicamentos.map((m, i) => (
                  <li key={i}>
                    <span className="font-medium">{m.medicamento}</span>
                    {[m.dosis, m.frecuencia, m.duracion].filter(Boolean).length > 0 && ` — ${[m.dosis, m.frecuencia, m.duracion].filter(Boolean).join(' · ')}`}
                    {m.indicaciones && <span className="text-muted-foreground"> ({m.indicaciones})</span>}
                  </li>
                ))}
              </ul>
            ) : (
              ''
            ),
          },
          { id: 'indicaciones', titulo: 'Indicaciones', contenido: nota.indicaciones },
          { id: 'control', titulo: 'Próximo control', contenido: Number(nota.proximoControlDias) > 0 ? `En ${nota.proximoControlDias} días` : '' },
        ] as { id: Seccion; titulo: string; contenido: React.ReactNode }[]
      ).filter((f) => f.contenido)
    : []

  return (
    <section className="flex flex-col gap-3 border-b bg-info-suave/40 px-4 py-5 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[0.9375rem] font-semibold text-tinta">Dictar la consulta</h2>
          <p className="text-xs text-muted-foreground">
            Toque el micrófono y converse con naturalidad, o pegue su texto. Al terminar, el sistema le propone la nota ordenada y usted decide qué aplicar.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(false)}>
          Cerrar
        </Button>
      </div>

      {!nota && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {vozDisponible ? (
              <Button type="button" onClick={alternarEscucha} variant={escuchando ? 'destructive' : 'default'} className="h-11 rounded-full px-5">
                {escuchando ? <Square className="size-4 fill-current" /> : <Mic className="size-4" />}
                {escuchando ? 'Detener' : texto ? 'Seguir escuchando' : 'Escuchar consulta'}
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">Este navegador no permite dictar. Use Chrome o Edge, o pegue el texto abajo.</p>
            )}
            {escuchando && (
              <span className="flex items-center gap-2 text-sm font-medium text-destructive" aria-live="polite">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
                </span>
                Escuchando · {duracion(segundos)}
              </span>
            )}
            {texto && !escuchando && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setTexto('')}>
                <RotateCcw />
                Empezar de nuevo
              </Button>
            )}
          </div>

          <div className="relative">
            <Textarea
              rows={6}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={30000}
              placeholder="Aquí aparece lo que se va diciendo. También puede escribir o pegar sus notas."
              className={cn('bg-card text-[15px] leading-relaxed', escuchando && 'ring-2 ring-destructive/30')}
            />
            {escuchando && parcial && <p className="pointer-events-none absolute inset-x-3 bottom-2 truncate text-sm text-muted-foreground italic">{parcial}…</p>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-xs text-muted-foreground">
              Avise a su paciente que está dictando la consulta. El texto se ordena con inteligencia artificial y solo se guarda lo que usted aplique.
            </p>
            <Button type="button" onClick={ordenar} disabled={!texto.trim() || ordenando || iaDisponible === false}>
              {ordenando ? <Loader2 className="animate-spin" /> : <ListChecks />}
              {ordenando ? 'Ordenando la consulta…' : 'Ordenar en la nota'}
            </Button>
          </div>
          {iaDisponible === false && (
            <p className="rounded-md bg-aviso-suave px-3 py-2 text-[13px] text-tinta">
              El ordenado automático todavía no está activado en su sistema. Mientras tanto puede dictar en cada campo de la consulta con el micrófono.
            </p>
          )}
        </>
      )}

      {nota && (
        <div className="flex flex-col gap-3">
          {nota.advertencias.length > 0 && (
            <div className="flex gap-3 rounded-lg bg-aviso-suave px-4 py-3 ring-1 ring-aviso/30 ring-inset">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-aviso" />
              <div>
                <p className="text-sm font-semibold text-tinta">Revise antes de guardar</p>
                <ul className="mt-1 list-inside list-disc text-sm text-tinta">
                  {nota.advertencias.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {filas.length === 0 ? (
            <p className="rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground">No encontré datos clínicos en el texto. Revíselo y vuelva a intentar.</p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-lg border bg-card">
              {filas.map((f) => {
                const activa = elegidas.has(f.id)
                return (
                  <li key={f.id}>
                    <label className={cn('flex cursor-pointer gap-3 px-4 py-3 transition-colors', !activa && 'opacity-55')}>
                      <input type="checkbox" checked={activa} onChange={() => alternarSeccion(f.id)} className="mt-1 size-4 shrink-0 accent-[var(--primary)]" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">{f.titulo}</span>
                        <span className="mt-0.5 block text-sm whitespace-pre-wrap text-foreground">{f.contenido}</span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setNota(null)}>
              Volver al texto
            </Button>
            <Button type="button" onClick={aplicar} disabled={elegidas.size === 0}>
              <Check />
              Aplicar a la consulta
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
