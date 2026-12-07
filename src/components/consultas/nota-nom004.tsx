// Mexico (NOM-004-SSA3-2012): la nota medica lleva pronostico y la firma de
// quien la elabora. Una vez firmada no se edita: los cambios van como notas
// aclaratorias, con fecha y autor, sin tocar el original.
import { useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { ConsultaResponse } from '@/types'
import { fechaLarga } from '@/lib/clinica'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { FileSignature, MessageSquarePlus, ShieldCheck } from 'lucide-react'

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })

export function NotaNom004({
  consulta,
  puedeFirmar,
  onCambio,
}: {
  consulta: ConsultaResponse
  puedeFirmar: boolean
  onCambio: (c: ConsultaResponse) => void
}) {
  const [firmando, setFirmando] = useState(false)
  const [escribiendo, setEscribiendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const aclaraciones = consulta.aclaraciones ?? []

  async function firmar() {
    if (!window.confirm('Al firmar, la nota queda cerrada: ya no podrá editarla, solo agregar notas aclaratorias. ¿Firmar ahora?')) return
    setFirmando(true)
    try {
      onCambio(await apiFetch<ConsultaResponse>(`/api/v1/consultas/${consulta.id}/firmar`, { method: 'POST' }))
      toast.success('Nota firmada')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo firmar la nota') : 'No se pudo conectar con el servidor')
    } finally {
      setFirmando(false)
    }
  }

  async function aclarar() {
    if (!texto.trim()) return
    setEnviando(true)
    try {
      onCambio(await apiFetch<ConsultaResponse>(`/api/v1/consultas/${consulta.id}/aclaraciones`, { method: 'POST', body: { texto: texto.trim() } }))
      setTexto('')
      setEscribiendo(false)
      toast.success('Nota aclaratoria agregada')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar la nota') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="mt-8 flex flex-col gap-5 border-t pt-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">Pronóstico</p>
        <p className="mt-1 text-sm whitespace-pre-wrap">{consulta.pronostico || <span className="text-muted-foreground">Sin registrar</span>}</p>
      </div>

      {consulta.firmadaEn ? (
        <p className="flex items-center gap-2 text-sm text-exito">
          <ShieldCheck className="size-4" />
          Firmada por {consulta.doctorNombre} el {fechaLarga(consulta.firmadaEn)} a las {hora(consulta.firmadaEn)}
        </p>
      ) : (
        <div className="flex flex-col gap-2 rounded-md bg-muted/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Nota sin firmar. La NOM-004 pide que la nota lleve nombre y firma de quien la elabora; para firmar se requieren diagnóstico y pronóstico.
          </p>
          {puedeFirmar && (
            <Button size="sm" onClick={firmar} disabled={firmando} className="shrink-0">
              <FileSignature />
              {firmando ? 'Firmando…' : 'Firmar nota'}
            </Button>
          )}
        </div>
      )}

      {consulta.firmadaEn && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">Notas aclaratorias</p>
            {!escribiendo && (
              <Button size="sm" variant="outline" onClick={() => setEscribiendo(true)}>
                <MessageSquarePlus />
                Nota aclaratoria
              </Button>
            )}
          </div>
          {aclaraciones.length === 0 && !escribiendo && <p className="text-sm text-muted-foreground">Ninguna. La nota original no se modifica; las correcciones se agregan aquí.</p>}
          {aclaraciones.map((a) => (
            <div key={a.id} className="rounded-md border-l-2 border-primary/50 bg-muted/30 px-3 py-2">
              <p className="text-sm whitespace-pre-wrap">{a.texto}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {a.autorNombre ?? 'Usuario'} · {fechaLarga(a.creadaEn)} {hora(a.creadaEn)}
              </p>
            </div>
          ))}
          {escribiendo && (
            <div className="flex flex-col gap-2">
              <Textarea rows={3} autoFocus maxLength={5000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Qué se aclara o corrige, y por qué" />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => { setEscribiendo(false); setTexto('') }}>Cancelar</Button>
                <Button size="sm" onClick={aclarar} disabled={enviando || !texto.trim()}>{enviando ? 'Guardando…' : 'Agregar'}</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
