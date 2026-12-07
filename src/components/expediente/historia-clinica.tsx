// Mexico (NOM-004-SSA3-2012, 6.1): historia clinica del paciente. Un solo
// documento por paciente, que se completa en la primera consulta y se
// actualiza cuando hace falta; queda registrado quien y cuando lo cambio.
import { useEffect, useState } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { fechaLarga } from '@/lib/clinica'
import { Seccion } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { TextareaDictable } from '@/components/consultas/dictado'
import { toast } from 'sonner'
import { ClipboardList, Pencil, Save } from 'lucide-react'

export interface HistoriaClinicaDatos {
  heredofamiliares: string | null
  personalesPatologicos: string | null
  personalesNoPatologicos: string | null
  ginecoObstetricos: string | null
  padecimientoActual: string | null
  interrogatorioSistemas: string | null
  exploracionFisica: string | null
  estudiosPrevios: string | null
  diagnosticos: string | null
  planTratamiento: string | null
  pronostico: string | null
  actualizadaEn?: string | null
  actualizadaPorNombre?: string | null
}

type Campo = Exclude<keyof HistoriaClinicaDatos, 'actualizadaEn' | 'actualizadaPorNombre'>

const APARTADOS: { campo: Campo; titulo: string; ayuda: string; soloMujeres?: boolean }[] = [
  { campo: 'heredofamiliares', titulo: 'Antecedentes heredofamiliares', ayuda: 'Diabetes, hipertensión, cáncer, cardiopatías en padres, hermanos, abuelos…' },
  { campo: 'personalesPatologicos', titulo: 'Antecedentes personales patológicos', ayuda: 'Enfermedades previas, cirugías, hospitalizaciones, traumatismos, transfusiones, alergias' },
  { campo: 'personalesNoPatologicos', titulo: 'Antecedentes personales no patológicos', ayuda: 'Tabaco, alcohol, otras sustancias, actividad física, alimentación, vivienda, vacunas' },
  { campo: 'ginecoObstetricos', titulo: 'Antecedentes gineco-obstétricos', ayuda: 'Menarca, ritmo, FUM, gestas, partos, cesáreas, abortos, método de planificación', soloMujeres: true },
  { campo: 'padecimientoActual', titulo: 'Padecimiento actual', ayuda: 'Inicio, evolución y estado actual' },
  { campo: 'interrogatorioSistemas', titulo: 'Interrogatorio por aparatos y sistemas', ayuda: 'Cardiovascular, respiratorio, digestivo, genitourinario, nervioso…' },
  { campo: 'exploracionFisica', titulo: 'Exploración física', ayuda: 'Habitus exterior, signos vitales, cabeza, cuello, tórax, abdomen, extremidades, genitales' },
  { campo: 'estudiosPrevios', titulo: 'Resultados de estudios', ayuda: 'Laboratorio, gabinete y otros' },
  { campo: 'diagnosticos', titulo: 'Diagnósticos o problemas clínicos', ayuda: '' },
  { campo: 'planTratamiento', titulo: 'Terapéutica empleada y plan', ayuda: '' },
  { campo: 'pronostico', titulo: 'Pronóstico', ayuda: '' },
]

const VACIA: HistoriaClinicaDatos = {
  heredofamiliares: null,
  personalesPatologicos: null,
  personalesNoPatologicos: null,
  ginecoObstetricos: null,
  padecimientoActual: null,
  interrogatorioSistemas: null,
  exploracionFisica: null,
  estudiosPrevios: null,
  diagnosticos: null,
  planTratamiento: null,
  pronostico: null,
}

export function HistoriaClinica({ pacienteId, sexo }: { pacienteId: string; sexo: 'F' | 'M' | null }) {
  const [historia, setHistoria] = useState<HistoriaClinicaDatos | null | undefined>(undefined)
  const [form, setForm] = useState<HistoriaClinicaDatos>(VACIA)
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    apiFetch<HistoriaClinicaDatos | null>(`/api/v1/pacientes/${pacienteId}/historia-clinica`)
      .then((h) => {
        setHistoria(h ?? null)
        setForm(h ?? VACIA)
      })
      .catch(() => setHistoria(null))
  }, [pacienteId])

  const apartados = APARTADOS.filter((a) => !a.soloMujeres || sexo !== 'M')

  async function guardar() {
    setGuardando(true)
    try {
      const body = Object.fromEntries(APARTADOS.map((a) => [a.campo, form[a.campo]?.trim() || null]))
      const h = await apiFetch<HistoriaClinicaDatos>(`/api/v1/pacientes/${pacienteId}/historia-clinica`, { method: 'PUT', body })
      setHistoria(h)
      setForm(h)
      setEditando(false)
      toast.success('Historia clínica guardada')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar') : 'No se pudo conectar con el servidor')
    } finally {
      setGuardando(false)
    }
  }

  if (historia === undefined) return <Skeleton className="h-32 w-full" />

  const accion = editando ? null : (
    <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
      {historia ? <Pencil /> : <ClipboardList />}
      {historia ? 'Actualizar' : 'Elaborar historia clínica'}
    </Button>
  )

  return (
    <Seccion titulo="Historia clínica" accion={accion}>
      <div className="rounded-lg border bg-card p-4 sm:p-5">
        {editando ? (
          <div className="flex flex-col gap-4">
            {apartados.map((a) => (
              <div key={a.campo} className="flex flex-col gap-1.5">
                <Label className="text-sm">{a.titulo}</Label>
                {a.ayuda && <p className="text-xs text-muted-foreground">{a.ayuda}</p>}
                <TextareaDictable rows={2} value={form[a.campo] ?? ''} onValueChange={(v) => setForm((f) => ({ ...f, [a.campo]: v }))} />
              </div>
            ))}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                variant="ghost"
                onClick={() => {
                  setForm(historia ?? VACIA)
                  setEditando(false)
                }}
              >
                Cancelar
              </Button>
              <Button onClick={guardar} disabled={guardando}>
                <Save />
                {guardando ? 'Guardando…' : 'Guardar historia clínica'}
              </Button>
            </div>
          </div>
        ) : historia ? (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {apartados
                .filter((a) => historia[a.campo])
                .map((a) => (
                  <div key={a.campo}>
                    <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{a.titulo}</dt>
                    <dd className="mt-1 text-sm whitespace-pre-wrap">{historia[a.campo]}</dd>
                  </div>
                ))}
            </dl>
            {historia.actualizadaEn && (
              <p className="border-t pt-3 text-xs text-muted-foreground">
                Actualizada el {fechaLarga(historia.actualizadaEn)}
                {historia.actualizadaPorNombre && ` por ${historia.actualizadaPorNombre}`}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Aún no tiene historia clínica. La NOM-004 la pide en todo expediente: antecedentes, padecimiento actual, exploración, diagnósticos, plan y pronóstico.
          </p>
        )}
      </div>
    </Seccion>
  )
}
