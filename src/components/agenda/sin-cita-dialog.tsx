import { useEffect, useState, type FormEvent } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import { atiendePacientes, type UsuarioResumen } from '@/types'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PacienteSelector } from '@/components/pacientes/paciente-selector'
import { toast } from 'sonner'

interface SinCitaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardado: () => void
}

// Paciente que llega sin cita: queda en sala de espera, en la fila por orden de llegada.
export function SinCitaDialog({ open, onOpenChange, onGuardado }: SinCitaDialogProps) {
  const [doctores, setDoctores] = useState<UsuarioResumen[] | null>(null)
  const [pacienteId, setPacienteId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!open) return
    setPacienteId('')
    setDoctorId('')
    setMotivo('')
    setDoctores(null)
    apiFetch<UsuarioResumen[]>('/api/v1/usuarios')
      .then((usuarios) => {
        const lista = usuarios.filter((u) => u.activo && atiendePacientes(u))
        setDoctores(lista)
        if (lista.length === 1) setDoctorId(lista[0].id)
      })
      .catch(() => {})
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setEnviando(true)
    try {
      await apiFetch('/api/v1/citas/sin-cita', {
        method: 'POST',
        body: { pacienteId, doctorId, motivo: motivo.trim() || null },
      })
      toast.success('Paciente en sala de espera')
      onGuardado()
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo registrar al paciente') : 'No se pudo conectar con el servidor')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Paciente sin cita</DialogTitle>
            <DialogDescription>
              Pasa directo a la sala de espera y se atiende por orden de llegada, junto con los que tienen cita.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="paciente-sin-cita">Paciente</Label>
              <PacienteSelector id="paciente-sin-cita" value={pacienteId} onChange={setPacienteId} />
            </div>
            {doctores && doctores.length !== 1 && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="doctor-sin-cita">Lo atiende</Label>
                <Select value={doctorId} onValueChange={setDoctorId}>
                  <SelectTrigger id="doctor-sin-cita" className="w-full">
                    <SelectValue placeholder="Selecciona un doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctores.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="motivo-sin-cita">Motivo (opcional)</Label>
              <Textarea
                id="motivo-sin-cita"
                rows={2}
                placeholder="Ej. dolor de garganta, toma de presión..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={enviando || !pacienteId || !doctorId}>
              {enviando ? 'Registrando...' : 'Pasar a sala de espera'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
