// Quita tildes y mayúsculas para buscar sin importar cómo se escriba.
export function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}
