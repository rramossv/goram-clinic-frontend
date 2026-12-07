import { useEffect, useRef, useState, type FormEvent } from 'react'
import { apiFetch, ApiRequestError } from '@/lib/api'
import type { PerfilProfesional } from '@/types'
import { registroMedico, usePais } from '@/lib/pais'
import { prepararFirmaDesdeArchivo, prepararSelloDesdeArchivo } from '@/lib/imagen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { FirmaPad } from '@/components/perfil/firma-pad'
import { toast } from 'sonner'
import { PenLine, Stamp, Trash2, Upload } from 'lucide-react'

export function MembreteProfesional() {
  const [perfil, setPerfil] = useState<PerfilProfesional | null>(null)
  const pais = usePais()
  const [especialidad, setEspecialidad] = useState('')
  const [jvpm, setJvpm] = useState('')
  const [institucion, setInstitucion] = useState('')
  const [cedulaEsp, setCedulaEsp] = useState('')
  const [firma, setFirma] = useState<string | null>(null)
  const [sello, setSello] = useState<string | null>(null)
  const [dibujando, setDibujando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const archivoRef = useRef<HTMLInputElement>(null)
  const selloRef = useRef<HTMLInputElement>(null)

  async function subirSello(archivo: File | undefined) {
    if (!archivo) return
    try {
      const url = await prepararSelloDesdeArchivo(archivo)
      if (!url) {
        toast.error('No encontramos el sello en esa imagen: use una foto del sello estampado en papel blanco')
        return
      }
      setSello(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer la imagen')
    } finally {
      if (selloRef.current) selloRef.current.value = ''
    }
  }

  useEffect(() => {
    apiFetch<PerfilProfesional>('/api/v1/usuarios/me/perfil-profesional')
      .then((p) => {
        setPerfil(p)
        setEspecialidad(p.especialidad ?? '')
        setJvpm(p.jvpm ?? '')
        setInstitucion(p.institucionTitulo ?? '')
        setCedulaEsp(p.cedulaEspecialidad ?? '')
        setFirma(p.firmaImagen)
        setSello(p.selloImagen)
      })
      .catch(() => toast.error('No se pudo cargar su membrete'))
  }, [])

  async function subirFirma(archivo: File | undefined) {
    if (!archivo) return
    try {
      const url = await prepararFirmaDesdeArchivo(archivo)
      if (!url) {
        toast.error('No encontramos una firma en esa imagen: use una foto con fondo blanco y tinta oscura')
        return
      }
      setFirma(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer la imagen')
    } finally {
      if (archivoRef.current) archivoRef.current.value = ''
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    try {
      const p = await apiFetch<PerfilProfesional>('/api/v1/usuarios/me/perfil-profesional', {
        method: 'PUT',
        body: { especialidad: especialidad.trim() || null, jvpm: jvpm.trim() || null, firmaImagen: firma, selloImagen: sello, institucionTitulo: institucion.trim() || null, cedulaEspecialidad: cedulaEsp.trim() || null },
      })
      setPerfil(p)
      toast.success('Membrete guardado; ya sale en sus recetas y constancias')
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? (err.body?.message ?? 'No se pudo guardar el membrete') : 'No se pudo conectar con el servidor')
    } finally {
      setGuardando(false)
    }
  }

  if (!perfil) return <Skeleton className="h-72 w-full" />

  const cambios =
    especialidad.trim() !== (perfil.especialidad ?? '') || jvpm.trim() !== (perfil.jvpm ?? '') || firma !== perfil.firmaImagen || sello !== perfil.selloImagen ||
    institucion.trim() !== (perfil.institucionTitulo ?? '') || cedulaEsp.trim() !== (perfil.cedulaEspecialidad ?? '')

  return (
    <form onSubmit={guardar} className="grid gap-6 rounded-lg border bg-card p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="especialidad">Especialidad</Label>
          <Input id="especialidad" maxLength={120} value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} placeholder="Ej. Medicina general, Pediatría, Ginecología" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="jvpm">{pais.registroCampo}</Label>
          {/* los especialistas llevan letras y guiones (PEDIAT-671-1): teclado completo */}
          <Input
            id="jvpm"
            maxLength={20}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            value={jvpm}
            onChange={(e) => setJvpm(e.target.value.toUpperCase())}
            placeholder="Ej. 12345 o PEDIAT-671-1"
            className="max-w-64 uppercase"
          />
          <p className="text-xs text-muted-foreground">
            {pais.nom004 ? 'Número de cédula profesional expedida por la SEP (DGP).' : 'Tal como aparece en su carné: solo números o con letras de especialidad.'}
          </p>
        </div>
        {pais.nom004 && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="institucion">Institución que expidió el título</Label>
              <Input id="institucion" maxLength={200} value={institucion} onChange={(e) => setInstitucion(e.target.value)} placeholder="Ej. Universidad Nacional Autónoma de México" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cedulaEsp">Cédula de especialidad (si aplica)</Label>
              <Input id="cedulaEsp" maxLength={30} value={cedulaEsp} onChange={(e) => setCedulaEsp(e.target.value)} className="max-w-64" />
            </div>
          </>
        )}

        <div className="flex flex-col gap-2">
          <Label>Firma</Label>
          {dibujando ? (
            <FirmaPad
              onCancelar={() => setDibujando(false)}
              onListo={(url) => {
                setFirma(url)
                setDibujando(false)
              }}
            />
          ) : (
            <>
              <div className="flex h-28 items-center justify-center rounded-lg border border-dashed bg-white px-4">
                {firma ? <img src={firma} alt="Su firma" className="max-h-24 max-w-full object-contain" /> : <p className="text-sm text-slate-400">Sin firma cargada</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setDibujando(true)}>
                  <PenLine />
                  Dibujar firma
                </Button>
                <Button type="button" variant="outline" onClick={() => archivoRef.current?.click()}>
                  <Upload />
                  Subir foto de la firma
                </Button>
                {firma && (
                  <Button type="button" variant="ghost" onClick={() => setFirma(null)}>
                    <Trash2 />
                    Quitar
                  </Button>
                )}
                <input ref={archivoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => subirFirma(e.target.files?.[0])} />
              </div>
              <p className="text-xs text-muted-foreground">Si sube una foto, firme en papel blanco con tinta oscura: el fondo se quita solo. Es una imagen de su firma, no una firma electrónica con validez legal.</p>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Sello</Label>
          <div className="flex items-center gap-4">
            <div className="grid size-28 shrink-0 place-items-center rounded-lg border border-dashed bg-white p-2">
              {sello ? <img src={sello} alt="Su sello" className="max-h-full max-w-full object-contain" /> : <p className="text-center text-xs text-slate-400">Sin sello</p>}
            </div>
            <div className="flex flex-col items-start gap-2">
              <Button type="button" variant="outline" onClick={() => selloRef.current?.click()}>
                <Stamp />
                {sello ? 'Cambiar sello' : 'Subir foto del sello'}
              </Button>
              {sello && (
                <Button type="button" variant="ghost" onClick={() => setSello(null)}>
                  <Trash2 />
                  Quitar
                </Button>
              )}
              <input ref={selloRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => subirSello(e.target.files?.[0])} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Estampe su sello en una hoja blanca y tómele una foto de cerca, o suba un PNG sin fondo. El papel blanco se quita solo y el sello sale junto a su firma en recetas, constancias e incapacidades.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">Así se ve en sus documentos</p>
        <div className="flex flex-1 flex-col justify-between rounded-md bg-white p-5 text-[12px] text-[#16263d] shadow-[0_4px_18px_-8px_rgb(16_38_59/0.35)] ring-1 ring-slate-200">
          <div className="flex justify-between gap-4 border-b-2 border-[#1f3a5f] pb-2">
            <p className="font-serif text-xl font-bold text-[#1f3a5f] italic">Rx</p>
            <div className="text-right">
              <p className="text-[13px] font-semibold">{perfil.nombre}</p>
              {especialidad.trim() && <p className="text-slate-600">{especialidad}</p>}
              {jvpm.trim() && <p className="text-slate-600">{registroMedico(pais, jvpm)}</p>}
              {pais.nom004 && cedulaEsp.trim() && <p className="text-slate-600">Céd. esp. {cedulaEsp}</p>}
              {pais.nom004 && institucion.trim() && <p className="text-slate-600">{institucion}</p>}
            </div>
          </div>
          <div className="my-6 flex flex-col gap-1.5">
            <div className="h-2 w-3/4 rounded bg-slate-100" />
            <div className="h-2 w-1/2 rounded bg-slate-100" />
            <div className="h-2 w-2/3 rounded bg-slate-100" />
          </div>
          <div className="relative ml-auto w-48 text-center">
            {sello && <img src={sello} alt="" className="pointer-events-none absolute -top-9 -left-20 size-28 object-contain mix-blend-multiply" />}
            <div className="flex h-14 items-end justify-center">{firma && <img src={firma} alt="" className="max-h-full max-w-full object-contain" />}</div>
            <div className="border-t border-slate-400 pt-1">
              <p className="font-semibold">{perfil.nombre}</p>
              <p className="text-[10px] text-slate-500">{jvpm.trim() ? registroMedico(pais, jvpm) : 'Firma y sello'}</p>
            </div>
          </div>
        </div>
        <Button type="submit" disabled={guardando || !cambios} className="self-end">
          {guardando ? 'Guardando…' : 'Guardar membrete'}
        </Button>
      </div>
    </form>
  )
}
