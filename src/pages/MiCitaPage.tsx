import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { CitaDelPaciente } from '@/types'
import { diaLargoSV, horaSV } from '@/lib/agenda-en-linea'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CalendarX2, Check, Clock, MapPin, Phone, Stethoscope, X } from 'lucide-react'

// Publica: la abre el paciente desde el correo (o el WhatsApp del doctor)
// para confirmar o cancelar su cita sin crear cuenta.
export function MiCitaPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [cita, setCita] = useState<CitaDelPaciente | null>(null)
  const [estado, setEstado] = useState<'cargando' | 'lista' | 'no-existe' | 'error'>('cargando')
  const [preguntaCancelar, setPreguntaCancelar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recienConfirmada, setRecienConfirmada] = useState(false)

  useEffect(() => {
    document.title = 'Mi cita'
    apiFetch<CitaDelPaciente>(`/api/v1/publico/citas/${encodeURIComponent(token)}`, { auth: false })
      .then((c) => {
        setCita(c)
        setEstado('lista')
        document.title = `Mi cita · ${c.clinica}`
      })
      .catch((err) => setEstado(err instanceof ApiRequestError && err.status === 404 ? 'no-existe' : 'error'))
  }, [token])

  async function responder(accion: 'confirmar' | 'cancelar') {
    setEnviando(true)
    setError(null)
    try {
      const c = await apiFetch<CitaDelPaciente>(`/api/v1/publico/citas/${encodeURIComponent(token)}/${accion}`, { method: 'POST', auth: false })
      setCita(c)
      setPreguntaCancelar(false)
      setRecienConfirmada(accion === 'confirmar')
    } catch (err) {
      setError(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar su respuesta.') : 'No se pudo conectar. Revise su internet.')
    } finally {
      setEnviando(false)
    }
  }

  const confirmada = cita?.estado === 'CONFIRMADA'
  const cancelada = cita?.estado === 'CANCELADA'

  return (
    <div className="min-h-svh bg-carton">
      <header className="bg-sidebar pb-16 pt-6">
        <div className="mx-auto flex max-w-md items-center gap-3.5 px-4">
          {cita?.logo ? (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white p-1.5">
              <img src={cita.logo} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <Stethoscope className="size-6 text-white/80" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">Su cita</p>
            {cita ? <p className="text-lg font-semibold leading-tight text-white">{cita.clinica}</p> : <Skeleton className="mt-1 h-5 w-40 bg-white/15" />}
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-md px-4 pb-12">
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          {estado === 'cargando' && (
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-7 w-52" />
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-12 w-full" />
            </div>
          )}

          {(estado === 'no-existe' || estado === 'error') && (
            <div className="px-6 py-10 text-center">
              <CalendarX2 className="mx-auto size-10 text-muted-foreground" />
              <p className="mt-3 font-semibold text-tinta">{estado === 'no-existe' ? 'No encontramos esta cita' : 'No pudimos cargar su cita'}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {estado === 'no-existe' ? 'Revise el enlace o comuníquese con la clínica.' : 'Revise su conexión a internet y vuelva a intentarlo.'}
              </p>
            </div>
          )}

          {cita && (
            <>
              {confirmada && (
                <div className="flex items-center gap-3 bg-exito-suave px-5 py-3.5 text-exito">
                  <Check className="size-5 shrink-0" strokeWidth={2.5} />
                  <p className="text-sm font-semibold">{recienConfirmada ? `¡Gracias, ${cita.paciente}! Su asistencia quedó confirmada.` : 'Su asistencia está confirmada.'}</p>
                </div>
              )}
              {cancelada && (
                <div className="flex items-center gap-3 bg-peligro-suave px-5 py-3.5 text-destructive">
                  <X className="size-5 shrink-0" strokeWidth={2.5} />
                  <p className="text-sm font-semibold">Esta cita está cancelada.</p>
                </div>
              )}

              <div className="px-5 pb-5 pt-5">
                {!confirmada && !cancelada && <p className="text-sm text-muted-foreground">Hola, {cita.paciente}. Estos son los datos de su cita:</p>}
                <p className={`mt-1 text-xl font-semibold text-tinta ${cancelada ? 'line-through decoration-1 opacity-60' : ''}`}>{diaLargoSV(cita.fechaHora, cita.zonaHoraria)}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[15px] text-tinta">
                  <Clock className="size-4 text-muted-foreground" />
                  {horaSV(cita.fechaHora, cita.zonaHoraria)} · {cita.doctor}
                </p>
                {cita.direccion && (
                  <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    {cita.direccion}
                  </p>
                )}
              </div>

              {cita.puedeResponder && (
                <div className="border-t px-5 py-5">
                  {!preguntaCancelar ? (
                    <div className="grid gap-2.5">
                      {!confirmada && (
                        <Button size="lg" className="h-12 text-[15px]" disabled={enviando} onClick={() => responder('confirmar')}>
                          <Check />
                          Sí, ahí estaré
                        </Button>
                      )}
                      <Button size="lg" variant="outline" className="h-12 text-[15px]" disabled={enviando} onClick={() => setPreguntaCancelar(true)}>
                        No podré asistir
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-destructive/30 bg-peligro-suave/50 p-4">
                      <p className="font-semibold text-tinta">¿Cancelar su cita?</p>
                      <p className="mt-1 text-sm text-muted-foreground">El espacio quedará libre para otro paciente.</p>
                      <div className="mt-3.5 grid grid-cols-2 gap-2">
                        <Button variant="outline" disabled={enviando} onClick={() => setPreguntaCancelar(false)}>
                          Volver
                        </Button>
                        <Button variant="destructive" disabled={enviando} onClick={() => responder('cancelar')}>
                          Sí, cancelar
                        </Button>
                      </div>
                    </div>
                  )}
                  {error && <p className="mt-3 rounded-md bg-peligro-suave px-3 py-2 text-sm text-destructive">{error}</p>}
                </div>
              )}

              {cita.telefonoClinica && (
                <div className="border-t bg-carton/40 px-5 py-3.5 text-sm text-muted-foreground">
                  {cancelada ? '¿Desea otra fecha? ' : '¿Necesita cambiar la hora? '}
                  <a href={`tel:${cita.telefonoClinica}`} className="inline-flex items-center gap-1 font-medium text-primary">
                    <Phone className="size-3.5" />
                    {cita.telefonoClinica}
                  </a>
                </div>
              )}
            </>
          )}
        </div>
        <p className="mt-5 text-center text-xs text-muted-foreground/80">GoRam Clinic</p>
      </main>
    </div>
  )
}
