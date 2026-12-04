// Lógica pura del catálogo de colores Glomex de la landing (#colores).

export const ENCABEZADO_MENSAJE_COLORES = 'Hola, me interesan estos colores de globos Glomex:';

/** Minúsculas, sin acentos ni espacios repetidos. */
export function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Filtra colores por nombre o código, ignorando acentos y mayúsculas. */
export function filtrarColores(colores, busqueda) {
  const consulta = normalizarTexto(busqueda);
  if (!consulta) return colores;
  return colores.filter(({ nombre, codigo }) => (
    normalizarTexto(nombre).includes(consulta) || normalizarTexto(codigo).includes(consulta)
  ));
}

/**
 * Arma el mensaje de WhatsApp con los colores elegidos.
 * @param {{ gama: string, nombre: string, codigo: string }[]} seleccion nombre de la gama ya legible
 */
export function construirMensajeColores(seleccion) {
  const lineas = (seleccion ?? []).map(({ gama, nombre, codigo }) => `• ${gama} · ${nombre} (${codigo})`);
  return [ENCABEZADO_MENSAJE_COLORES, ...lineas].join('\n');
}

/** Clave única de un color elegido: "<gama>/<color>". */
export const claveColor = (gamaSlug, colorSlug) => `${gamaSlug}/${colorSlug}`;

/**
 * Agrupa los colores elegidos por gama, en el orden del catálogo; dentro de
 * cada gama conserva el orden de elección. Ignora claves que no existen.
 * @param {{ slug: string, colores: { slug: string }[] }[]} gamas
 * @param {string[]} claves claves "<gama>/<color>" en orden de elección
 * @returns {{ gama: object, colores: object[] }[]} solo gamas con al menos un color
 */
export function agruparPorGama(gamas, claves) {
  const elegidas = claves ?? [];
  return (gamas ?? [])
    .map((gama) => ({
      gama,
      colores: elegidas
        .map((clave) => gama.colores.find((color) => claveColor(gama.slug, color.slug) === clave))
        .filter(Boolean),
    }))
    .filter(({ colores }) => colores.length > 0);
}

/** Devuelve el slug de gama válido o el de la primera gama. */
export function resolverGama(gamas, slug) {
  return gamas.find((gama) => gama.slug === slug)?.slug ?? gamas[0]?.slug;
}

/**
 * Gamas (distintas de la activa) con colores que coinciden con la búsqueda,
 * en el orden del catálogo. Sin búsqueda devuelve [].
 * @returns {{ slug: string, nombre: string, total: number }[]}
 */
export function coincidenciasEnOtrasGamas(gamas, busqueda, slugActiva) {
  if (!normalizarTexto(busqueda)) return [];
  return (gamas ?? [])
    .filter((gama) => gama.slug !== slugActiva)
    .map((gama) => ({ slug: gama.slug, nombre: gama.nombre, total: filtrarColores(gama.colores, busqueda).length }))
    .filter(({ total }) => total > 0);
}
