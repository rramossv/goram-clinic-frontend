/** Como cobra IVA la clinica; mismo calculo que FacturaService.calcular en el servidor. */
export type ModoIva = 'INCLUIDO' | 'AGREGADO' | 'NO_APLICA'

export const MODOS_IVA: { valor: ModoIva; titulo: string; detalle: string }[] = [
  { valor: 'INCLUIDO', titulo: 'Mis precios incluyen IVA', detalle: 'El paciente paga exactamente el precio. Una consulta de $40 se factura como $35.40 + $4.60 de IVA.' },
  { valor: 'AGREGADO', titulo: 'El IVA se suma a mis precios', detalle: 'Al precio se le agrega el 13 %. Una consulta de $40 se cobra $45.20.' },
  { valor: 'NO_APLICA', titulo: 'No estoy inscrito en IVA', detalle: 'No se cobra IVA. La factura electrónica requiere estar inscrito.' },
]

const centavos = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export function calcularTotales(suma: number, modo: ModoIva) {
  const s = centavos(suma)
  if (modo === 'AGREGADO') {
    const iva = centavos(s * 0.13)
    return { subtotal: s, iva, total: centavos(s + iva) }
  }
  if (modo === 'INCLUIDO') {
    const base = centavos(s / 1.13)
    return { subtotal: base, iva: centavos(s - base), total: s }
  }
  return { subtotal: s, iva: 0, total: s }
}

export function etiquetaPrecio(modo: ModoIva) {
  return modo === 'INCLUIDO' ? 'Precio (IVA incluido)' : modo === 'AGREGADO' ? 'Precio sin IVA' : 'Precio'
}

/** Avisa a otras pantallas abiertas que la clinica cambio su forma de cobrar IVA. */
export const EVENTO_MODO_IVA = 'goram:modo-iva'
