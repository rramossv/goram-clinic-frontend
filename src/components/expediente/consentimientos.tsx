// Mexico (NOM-004-SSA3-2012, 10.1): cartas de consentimiento informado.
// Se firman en pantalla (paciente o representante y dos testigos), quedan
// inmutables en el expediente y se pueden imprimir.
import { useEffect, useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { fechaLarga } from '@/lib/clinica'
import type { PacienteResponse } from '@/types'
import { Seccion } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FirmaPad } from '@/components/perfil/firma-pad'
import { toast } from 'sonner'
import { Check, FilePlus2, PenLine, Printer } from 'lucide-react'

export interface Consentimiento {
  id: string
  pacienteId: string
  pacienteNombre: string
  medicoId: string | null
  medicoNombre: string | null
  titulo: string
  contenido: string
  firmanteNombre: string
  firmanteParentesco: string | null
  firmaFirmante: string
  testigo1Nombre: string | null
  testigo1Firma: string | null
  testigo2Nombre: string | null
  testigo2Firma: string | null
  creadoEn: string
}

function plantillas(paciente: string, clinica: string, tutor?: string | null) {
  const quien = tutor ? `Yo, ${tutor}, en mi calidad de padre, madre o tutor de ${paciente},` : `Yo, ${paciente},`
  const general = (acto: string, riesgos: string) =>
    `${quien} declaro que el personal médico de ${clinica} me explicó en forma clara y comprensible ${acto}, sus beneficios, ` +
    `los riesgos más frecuentes (${riesgos}) y las alternativas disponibles. Tuve oportunidad de hacer preguntas y fueron respondidas.\n\n` +
    `Autorizo al personal de salud para atender contingencias y urgencias derivadas del acto autorizado, atendiendo al principio de libertad prescriptiva.\n\n` +
    `Sé que puedo revocar este consentimiento en cualquier momento antes del procedimiento.`
  return [
    { titulo: 'Consentimiento para atención médica', contenido: general('la atención médica que recibiré (consulta, exploración física y tratamiento)', 'reacciones a medicamentos, molestias durante la exploración') },
    { titulo: 'Consentimiento para procedimiento', contenido: general('el procedimiento de: ________________________', 'dolor, sangrado, infección, reacción a la anestesia local') },
    { titulo: 'Consentimiento para procedimiento con anestesia', contenido: general('el procedimiento de ________________________ y la anestesia ________________________ que requiere', 'reacción alérgica, náusea, alteraciones de la presión arterial') },
    { titulo: 'Otro (texto libre)', contenido: '' },
  ]
}

function Firmar({ etiqueta, firma, onFirma }: { etiqueta: string; firma: string | null; onFirma: (f: string | null) => void }) {
  const [abierto, setAbierto] = useState(false)
  if (abierto) {
    return (
      <FirmaPad
        onCancelar={() => setAbierto(false)}
        onListo={(url) => {
          onFirma(url)
          setAbierto(false)
        }}
      />
    )
  }
  return firma ? (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <img src={firma} alt={`Firma de ${etiqueta}`} className="h-14 max-w-full rounded border bg-white px-2" />
      <Button type="button" size="sm" variant="ghost" onClick={() => onFirma(null)}>Volver a firmar</Button>
    </div>
  ) : (
    <Button type="button" size="sm" variant="outline" onClick={() => setAbierto(true)} className="self-start">
      <PenLine />
      Firmar aquí
    </Button>
  )
}

function NuevoConsentimiento({ paciente, clinica, abierto, onCerrar, onCreado }: {
  paciente: PacienteResponse
  clinica: string
  abierto: boolean
  onCerrar: () => void
  onCreado: (c: Consentimiento) => void
}) {
  const opciones = plantillas(paciente.nombre, clinica, paciente.tutorNombre)
  const [titulo, setTitulo] = useState(opciones[0].titulo)
  const [contenido, setContenido] = useState(opciones[0].contenido)
  const [firmante, setFirmante] = useState(paciente.nombre)
  const [parentesco, setParentesco] = useState('')
  const [firma, setFirma] = useState<string | null>(null)
  const [t1, setT1] = useState('')
  const [f1, setF1] = useState<string | null>(null)
  const [t2, setT2] = useState('')
  const [f2, setF2] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!abierto) return
    setTitulo(opciones[0].titulo)
    setContenido(opciones[0].contenido)
    setFirmante(paciente.tutorNombre || paciente.nombre)
    setParentesco(paciente.tutorNombre ? 'Padre, madre o tutor' : '')
    setFirma(null)
    setT1('')
    setF1(null)
    setT2('')
    setF2(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto])

  const completo = titulo.trim() && contenido.trim() && firmante.trim() && firma && t1.trim() && f1 && t2.trim() && f2

  async function guardar() {
    if (!completo) return
    setEnviando(true)
    try {
      const c = await apiFetch<Consentimiento>(`/api/v1/pacientes/${paciente.id}/consentimientos`, {
        method: 'POST',
        body: {
          titulo: titulo.trim(),
          contenido: contenido.trim(),
          firmanteNombre: firmante.trim(),
          firmanteParentesco: parentesco.trim() || null,
          firmaFirmante: firma,
          testigo1Nombre: t1.trim(),
          testigo1Firma: f1,
          testigo2Nombre: t2.trim(),
          testigo2Firma: f2,
        },
      })
      toast.success('Consentimiento firmado y guardado en el expediente')
      onCreado(c)
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Consentimiento informado</DialogTitle>
          <DialogDescription>Lea el texto con el paciente. Al guardar queda firmado y ya no se puede modificar.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {opciones.map((o) => (
              <Button
                key={o.titulo}
                type="button"
                size="sm"
                variant={titulo === o.titulo ? 'default' : 'outline'}
                onClick={() => {
                  setTitulo(o.titulo === 'Otro (texto libre)' ? '' : o.titulo)
                  setContenido(o.contenido)
                }}
              >
                {o.titulo}
              </Button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cons-titulo">Título</Label>
            <Input id="cons-titulo" maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cons-texto">Texto</Label>
            <Textarea id="cons-texto" rows={8} value={contenido} onChange={(e) => setContenido(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cons-firmante">Firma (paciente o representante)</Label>
              <Input id="cons-firmante" value={firmante} onChange={(e) => setFirmante(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cons-parentesco">Parentesco (si firma otra persona)</Label>
              <Input id="cons-parentesco" value={parentesco} onChange={(e) => setParentesco(e.target.value)} />
            </div>
          </div>
          <Firmar etiqueta={firmante || 'el paciente'} firma={firma} onFirma={setFirma} />
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cons-t1">Testigo 1</Label>
              <Input id="cons-t1" value={t1} onChange={(e) => setT1(e.target.value)} placeholder="Nombre completo" />
              <Firmar etiqueta="testigo 1" firma={f1} onFirma={setF1} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cons-t2">Testigo 2</Label>
              <Input id="cons-t2" value={t2} onChange={(e) => setT2(e.target.value)} placeholder="Nombre completo" />
              <Firmar etiqueta="testigo 2" firma={f2} onFirma={setF2} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>Cancelar</Button>
          <Button onClick={guardar} disabled={!completo || enviando}>
            <Check />
            {enviando ? 'Guardando…' : 'Guardar consentimiento firmado'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function Consentimientos({ paciente, clinica }: { paciente: PacienteResponse; clinica: string }) {
  const [lista, setLista] = useState<Consentimiento[] | null>(null)
  const [nuevo, setNuevo] = useState(false)

  useEffect(() => {
    apiFetch<Consentimiento[]>(`/api/v1/pacientes/${paciente.id}/consentimientos`)
      .then(setLista)
      .catch(() => setLista([]))
  }, [paciente.id])

  return (
    <Seccion
      titulo="Consentimientos informados"
      accion={
        <Button size="sm" variant="outline" onClick={() => setNuevo(true)}>
          <FilePlus2 />
          Nuevo consentimiento
        </Button>
      }
    >
      <div className="rounded-lg border bg-card">
        {lista === null ? (
          <Skeleton className="m-4 h-10" />
        ) : lista.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Sin consentimientos firmados. Se requieren antes de procedimientos, anestesia o cualquier acto de riesgo.</p>
        ) : (
          <ul className="divide-y">
            {lista.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {fechaLarga(c.creadoEn)} · firmó {c.firmanteNombre}
                    {c.firmanteParentesco && ` (${c.firmanteParentesco})`}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => window.open(`/imprimir/consentimiento/${paciente.id}/${c.id}`, '_blank')}>
                  <Printer />
                  Imprimir
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <NuevoConsentimiento
        paciente={paciente}
        clinica={clinica}
        abierto={nuevo}
        onCerrar={() => setNuevo(false)}
        onCreado={(c) => {
          setLista((l) => [c, ...(l ?? [])])
          setNuevo(false)
        }}
      />
    </Seccion>
  )
}
