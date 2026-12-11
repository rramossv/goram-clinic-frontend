// Fotos y archivos del expediente: resultados de laboratorio, imagenes y
// documentos. Las fotos se optimizan en el telefono antes de subir.
import { useEffect, useRef, useState } from 'react'
import { apiBlob, apiFetch, apiUpload, ApiRequestError } from '@/lib/api'
import { comprimirFoto, esFoto, pesoLegible } from '@/lib/comprimir-imagen'
import { fechaCorta, fechaLarga } from '@/lib/clinica'
import { Seccion } from '@/components/page-header'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Camera, Download, FileText, ImagePlus, Loader2, Trash2 } from 'lucide-react'

interface Archivo {
  id: string
  descripcion: string | null
  nombreArchivo: string
  tipoContenido: string
  tamanoBytes: number
  creadoEn: string
  subidoPor: string | null
}

const VISIBLES = 12
const MAX_PDF = 5 * 1024 * 1024

function mensaje(err: unknown, porDefecto: string) {
  return err instanceof ApiRequestError ? (err.body?.message ?? porDefecto) : porDefecto
}

/** Miniatura: descarga el archivo con el token y lo muestra desde memoria. */
function Miniatura({ ruta, archivo, onAbrir }: { ruta: string; archivo: Archivo; onAbrir: (url: string | null) => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const pdf = archivo.tipoContenido === 'application/pdf'

  useEffect(() => {
    if (pdf) return
    let u: string | null = null
    let vivo = true
    apiBlob(`${ruta}/${archivo.id}`)
      .then((b) => {
        u = URL.createObjectURL(b)
        if (vivo) setUrl(u)
      })
      .catch(() => {})
    return () => {
      vivo = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [ruta, archivo.id, pdf])

  return (
    <button
      type="button"
      onClick={() => onAbrir(url)}
      className="group flex flex-col overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span className="relative grid aspect-square place-items-center overflow-hidden bg-muted">
        {pdf ? (
          <FileText className="size-10 text-muted-foreground" aria-hidden="true" />
        ) : url ? (
          <img src={url} alt={archivo.descripcion ?? archivo.nombreArchivo} className="size-full object-cover transition-transform group-hover:scale-[1.03]" />
        ) : (
          <Skeleton className="size-full rounded-none" />
        )}
      </span>
      <span className="flex flex-col gap-0.5 px-2.5 py-2">
        <span className="line-clamp-2 text-xs leading-snug font-medium break-words text-foreground">
          {archivo.descripcion ?? (pdf ? archivo.nombreArchivo : 'Foto')}
        </span>
        <span className="text-[11px] whitespace-nowrap text-muted-foreground">{fechaCorta(archivo.creadoEn)}</span>
      </span>
    </button>
  )
}

/**
 * soloSubir: recepcion sube fotos (el resultado que trae el paciente) pero no
 * ve las que ya estan en el expediente.
 */
export function ArchivosPaciente({ pacienteId, soloSubir = false, titulo = 'Fotos y archivos', compacto = false }: {
  pacienteId: string
  soloSubir?: boolean
  titulo?: string
  /** en la hoja de consulta: sin el recuadro grande cuando no hay nada y miniaturas mas pequenas */
  compacto?: boolean
}) {
  const ruta = `/api/v1/pacientes/${pacienteId}/archivos`
  const [lista, setLista] = useState<Archivo[] | null>(null)
  const [todos, setTodos] = useState(false)
  const [elegidos, setElegidos] = useState<File[]>([])
  const [previas, setPrevias] = useState<string[]>([])
  const [descripcion, setDescripcion] = useState('')
  const [progreso, setProgreso] = useState<string | null>(null)
  const [abierto, setAbierto] = useState<{ archivo: Archivo; url: string | null } | null>(null)
  const [borrar, setBorrar] = useState<Archivo | null>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const camara = useRef<HTMLInputElement>(null)

  const [subidosAqui, setSubidosAqui] = useState(0)

  useEffect(() => {
    if (soloSubir) return
    apiFetch<Archivo[]>(ruta)
      .then(setLista)
      .catch(() => setLista([]))
  }, [ruta, soloSubir])

  // vistas previas de lo elegido, liberadas al cerrar
  useEffect(() => {
    const urls = elegidos.map((f) => (esFoto(f) ? URL.createObjectURL(f) : ''))
    setPrevias(urls)
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u))
  }, [elegidos])

  function elegir(files: FileList | null) {
    if (!files?.length) return
    const validos = Array.from(files).filter((f) => esFoto(f) || f.type === 'application/pdf')
    if (validos.length < files.length) toast.error('Solo se aceptan fotos y documentos PDF')
    const grandes = validos.filter((f) => f.type === 'application/pdf' && f.size > MAX_PDF)
    if (grandes.length) toast.error('Un PDF pesa más de 5 MB y no se puede subir')
    setElegidos(validos.filter((f) => !grandes.includes(f)).slice(0, 10))
    setDescripcion('')
  }

  async function subir() {
    const total = elegidos.length
    let antes = 0
    let despues = 0
    let ok = 0
    const nuevos: Archivo[] = []
    for (let i = 0; i < total; i++) {
      const f = elegidos[i]
      try {
        setProgreso(`${esFoto(f) ? 'Optimizando' : 'Subiendo'} ${total > 1 ? `${i + 1} de ${total}` : 'archivo'}…`)
        const listo = esFoto(f) ? await comprimirFoto(f) : f
        antes += f.size
        despues += listo.size
        const campos: Record<string, string> = descripcion.trim() ? { descripcion: descripcion.trim() } : {}
        nuevos.push(await apiUpload<Archivo>(ruta, listo, campos))
        ok++
      } catch (err) {
        toast.error(mensaje(err, `No se pudo subir ${f.name}`))
      }
    }
    setProgreso(null)
    setElegidos([])
    if (ok) {
      if (soloSubir) setSubidosAqui((n) => n + ok)
      else setLista((l) => [...nuevos.reverse(), ...(l ?? [])])
      toast.success(ok === 1 ? 'Archivo guardado en el expediente' : `${ok} archivos guardados en el expediente`, {
        description: antes > despues ? `Optimizado: ${pesoLegible(antes)} → ${pesoLegible(despues)}` : undefined,
      })
    }
  }

  async function abrir(a: Archivo, url: string | null) {
    if (a.tipoContenido === 'application/pdf') {
      // el PDF se abre en otra pestana con el visor del navegador
      const ventana = window.open('', '_blank')
      try {
        const u = URL.createObjectURL(await apiBlob(`${ruta}/${a.id}`))
        if (ventana) ventana.location.href = u
        else window.location.assign(u)
      } catch (err) {
        ventana?.close()
        toast.error(mensaje(err, 'No se pudo abrir el archivo'))
      }
      return
    }
    setAbierto({ archivo: a, url })
  }

  async function descargar(a: Archivo, url: string | null) {
    try {
      const u = url ?? URL.createObjectURL(await apiBlob(`${ruta}/${a.id}`))
      const enlace = document.createElement('a')
      enlace.href = u
      enlace.download = a.nombreArchivo
      enlace.click()
    } catch (err) {
      toast.error(mensaje(err, 'No se pudo descargar'))
    }
  }

  async function eliminar(a: Archivo) {
    try {
      await apiFetch(`${ruta}/${a.id}`, { method: 'DELETE' })
      setLista((l) => (l ?? []).filter((x) => x.id !== a.id))
      setAbierto(null)
      toast.success('Archivo eliminado')
    } catch (err) {
      toast.error(mensaje(err, 'No se pudo eliminar'))
    }
  }

  const mostrados = lista && !todos ? lista.slice(0, VISIBLES) : (lista ?? [])

  return (
    <Seccion
      titulo={titulo}
      accion={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="sm:hidden" onClick={() => camara.current?.click()}>
            <Camera />
            Tomar foto
          </Button>
          <Button size="sm" variant="outline" onClick={() => galeria.current?.click()}>
            <ImagePlus />
            Subir
          </Button>
        </div>
      }
    >
      <input
        ref={galeria}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          elegir(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          elegir(e.target.files)
          e.target.value = ''
        }}
      />

      {soloSubir ? (
        <button
          type="button"
          onClick={() => galeria.current?.click()}
          className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-card px-4 py-8 text-center transition-colors hover:border-ring/60"
        >
          <ImagePlus className="size-7 text-muted-foreground" aria-hidden="true" />
          <span className="text-sm font-medium">Suba fotos de resultados o documentos que trae el paciente</span>
          <span className="text-xs text-muted-foreground">
            Quedan guardados en su expediente y solo el médico puede verlos.
            {subidosAqui > 0 && ` Subidos ahora: ${subidosAqui}.`}
          </span>
        </button>
      ) : lista === null ? (
        <Skeleton className="h-32 rounded-lg" />
      ) : lista.length === 0 && compacto ? (
        <p className="text-sm text-muted-foreground">Este paciente aún no tiene exámenes ni fotos. Toque «Subir» para agregar uno.</p>
      ) : lista.length === 0 ? (
        <button
          type="button"
          onClick={() => galeria.current?.click()}
          className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-card px-4 py-8 text-center transition-colors hover:border-ring/60"
        >
          <ImagePlus className="size-7 text-muted-foreground" aria-hidden="true" />
          <span className="text-sm font-medium">Agregue fotos de resultados, imágenes o documentos</span>
          <span className="text-xs text-muted-foreground">Las fotos se optimizan solas para ocupar poco espacio. También acepta PDF.</span>
        </button>
      ) : (
        <>
          <div className={cn('grid gap-2', compacto ? 'grid-cols-3 sm:grid-cols-6 xl:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6')}>
            {mostrados.map((a) => (
              <Miniatura key={a.id} ruta={ruta} archivo={a} onAbrir={(url) => abrir(a, url)} />
            ))}
          </div>
          {lista.length > VISIBLES && (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => setTodos((t) => !t)}>
              {todos ? 'Ver menos' : `Ver los ${lista.length} archivos`}
            </Button>
          )}
        </>
      )}

      {/* lo elegido, antes de subir */}
      <Dialog open={elegidos.length > 0} onOpenChange={(o) => !o && !progreso && setElegidos([])}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{elegidos.length === 1 ? 'Agregar al expediente' : `Agregar ${elegidos.length} archivos al expediente`}</DialogTitle>
            <DialogDescription>Las fotos se optimizan antes de subir para ocupar el menor espacio posible.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2">
            {elegidos.map((_, i) => (
              <div key={i} className="grid aspect-square place-items-center overflow-hidden rounded-md border bg-muted">
                {previas[i] ? <img src={previas[i]} alt="" className="size-full object-cover" /> : <FileText className="size-7 text-muted-foreground" />}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="archivo-desc">Descripción (opcional)</Label>
            <Input
              id="archivo-desc"
              maxLength={200}
              placeholder="Ej. Hemograma completo, examen general de orina"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setElegidos([])} disabled={!!progreso}>
              Cancelar
            </Button>
            <Button onClick={subir} disabled={!!progreso}>
              {progreso ? <Loader2 className="animate-spin" /> : <ImagePlus />}
              {progreso ?? 'Guardar en el expediente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* visor */}
      <Dialog open={!!abierto} onOpenChange={(o) => !o && setAbierto(null)}>
        <DialogContent className="sm:max-w-3xl">
          {abierto && (
            <>
              <DialogHeader>
                <DialogTitle>{abierto.archivo.descripcion ?? 'Foto del expediente'}</DialogTitle>
                <DialogDescription>
                  {fechaLarga(abierto.archivo.creadoEn)}
                  {abierto.archivo.subidoPor ? ` · subió ${abierto.archivo.subidoPor}` : ''} · {pesoLegible(abierto.archivo.tamanoBytes)}
                </DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[65vh] place-items-center overflow-auto rounded-md bg-muted">
                {abierto.url ? (
                  <img src={abierto.url} alt={abierto.archivo.descripcion ?? 'Foto'} className="max-h-[65vh] w-auto object-contain" />
                ) : (
                  <Loader2 className="m-10 size-6 animate-spin text-muted-foreground" />
                )}
              </div>
              <DialogFooter>
                <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setBorrar(abierto.archivo)}>
                  <Trash2 />
                  Eliminar
                </Button>
                <Button variant="outline" onClick={() => descargar(abierto.archivo, abierto.url)}>
                  <Download />
                  Descargar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!borrar} onOpenChange={(o) => !o && setBorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este archivo?</AlertDialogTitle>
            <AlertDialogDescription>Se quitará del expediente del paciente y no se puede recuperar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (borrar) eliminar(borrar)
                setBorrar(null)
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Seccion>
  )
}
