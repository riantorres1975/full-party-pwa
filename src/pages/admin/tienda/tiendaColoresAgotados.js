// Lógica pura del editor de colores agotados (admin → Tienda).
// Se guarda en `configuracion`, clave `colores_agotados`. La columna `valor` es JSONB,
// así que se escribe un arreglo de códigos ordenado, p. ej. ["CH-33", "ES-01"].
// La lectura acepta también el formato texto separado por comas.

export const COLORES_AGOTADOS_KEY = 'colores_agotados';

const normalizarCodigo = (codigo) => String(codigo ?? '').trim().toUpperCase();

/** Lista única y ordenada de códigos válidos (no vacíos). */
export function normalizarCodigos(codigos) {
  return [...new Set((codigos ?? []).map(normalizarCodigo).filter(Boolean))].sort();
}

/** Lee el valor guardado: arreglo JSON, texto "A,B" o texto con un arreglo JSON. */
export function parseColoresAgotados(valor) {
  if (Array.isArray(valor)) return normalizarCodigos(valor);
  if (typeof valor !== 'string') return [];
  const texto = valor.trim();
  if (!texto) return [];
  if (texto.startsWith('[')) {
    try {
      const parsed = JSON.parse(texto);
      if (Array.isArray(parsed)) return normalizarCodigos(parsed);
    } catch {
      // Se trata como texto separado por comas.
    }
  }
  return normalizarCodigos(texto.replace(/[[\]"]/g, '').split(','));
}

/** Valor a escribir en `configuracion.valor` (JSONB). */
export function serializeColoresAgotados(codigos) {
  return normalizarCodigos(codigos);
}

/** Agrega o quita un código de la lista. */
export function toggleCodigo(codigos, codigo) {
  const objetivo = normalizarCodigo(codigo);
  if (!objetivo) return normalizarCodigos(codigos);
  const actuales = normalizarCodigos(codigos);
  return actuales.includes(objetivo)
    ? actuales.filter((c) => c !== objetivo)
    : normalizarCodigos([...actuales, objetivo]);
}

export function mismaLista(a, b) {
  const x = normalizarCodigos(a);
  const y = normalizarCodigos(b);
  return x.length === y.length && x.every((c, i) => c === y[i]);
}

const sinAcentos = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Filtra las gamas por nombre o código del color; omite gamas sin coincidencias. */
export function filtrarGamas(gamas, busqueda) {
  const q = sinAcentos(busqueda);
  if (!q) return gamas;
  return gamas
    .map((gama) => ({
      ...gama,
      colores: gama.colores.filter(
        (color) => sinAcentos(color.nombre).includes(q) || sinAcentos(color.codigo).includes(q)
      ),
    }))
    .filter((gama) => gama.colores.length > 0);
}

export function textoContador(total) {
  if (total === 0) return 'Ningún color agotado';
  return total === 1 ? '1 color agotado' : `${total} colores agotados`;
}
