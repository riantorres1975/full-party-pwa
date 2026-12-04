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

/** Código de color normalizado para comparar: sin espacios y en mayúsculas. */
const normalizarCodigo = (codigo) => String(codigo ?? '').replace(/\s+/g, '').toUpperCase();

/**
 * Lee la lista de códigos de un link de propuesta (?colores=CH-33,RE-21).
 * Acepta mayúsculas o minúsculas y espacios; ignora vacíos y repetidos.
 * Conserva el orden del texto.
 * @param {{ slug: string, colores: { slug: string, codigo: string }[] }[]} gamas
 * @param {string | null | undefined} texto códigos separados por comas
 * @returns {{ claves: string[], desconocidos: string[] }} claves "<gama>/<color>" y
 *   códigos que no existen en el catálogo (normalizados, sin repetir)
 */
export function parsearCodigosColores(gamas, texto) {
  const porCodigo = new Map();
  (gamas ?? []).forEach((gama) => gama.colores.forEach((color) => {
    porCodigo.set(normalizarCodigo(color.codigo), claveColor(gama.slug, color.slug));
  }));
  const claves = [];
  const desconocidos = [];
  String(texto ?? '').split(',').map(normalizarCodigo).filter(Boolean).forEach((codigo) => {
    const clave = porCodigo.get(codigo);
    const destino = clave ? claves : desconocidos;
    const valor = clave ?? codigo;
    if (!destino.includes(valor)) destino.push(valor);
  });
  return { claves, desconocidos };
}

/** Códigos de las claves dadas, en el mismo orden; ignora claves que no existen. */
export function codigosDeClaves(gamas, claves) {
  const porClave = new Map();
  (gamas ?? []).forEach((gama) => gama.colores.forEach((color) => {
    porClave.set(claveColor(gama.slug, color.slug), color.codigo);
  }));
  return (claves ?? []).map((clave) => porClave.get(clave)).filter(Boolean);
}

/** Link de propuesta: `${origin}/?colores=CH-33,RE-21#colores`. */
export function construirLinkColores(origin, codigos) {
  return `${origin}/?colores=${(codigos ?? []).map(encodeURIComponent).join(',')}#colores`;
}

const MAX_DESCONOCIDOS_VISIBLES = 5;

/** Aviso de códigos que no existen: "1 código no se encontró: XX-99". */
export function textoCodigosDesconocidos(desconocidos) {
  const lista = desconocidos ?? [];
  if (lista.length === 0) return '';
  const encabezado = lista.length === 1 ? '1 código no se encontró' : `${lista.length} códigos no se encontraron`;
  const visibles = lista.slice(0, MAX_DESCONOCIDOS_VISIBLES).join(', ');
  const resto = lista.length - MAX_DESCONOCIDOS_VISIBLES;
  return `${encabezado}: ${visibles}${resto > 0 ? ` y ${resto} más` : ''}`;
}
