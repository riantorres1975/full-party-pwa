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

/** Texto de la cantidad en el mensaje: "50 pzas", "1 pza" o "cantidad por definir". */
function textoCantidad(cantidad) {
  if (!esCantidadValida(cantidad)) return 'cantidad por definir';
  return cantidad === 1 ? '1 pza' : `${cantidad} pzas`;
}

/**
 * Arma el mensaje de WhatsApp con los colores elegidos.
 * Con medida, cada línea es `• Chrome · Dorado mate (CH-33) — 12" × 50 pzas`
 * (o `× cantidad por definir`); un color agotado termina en " (agotado)".
 * @param {{ gama: string, nombre: string, codigo: string, medida?: string,
 *   cantidad?: number | null, agotado?: boolean }[]} seleccion nombre de la gama ya legible
 */
export function construirMensajeColores(seleccion) {
  const lineas = (seleccion ?? []).map(({ gama, nombre, codigo, medida, cantidad, agotado }) => {
    const detalle = medida ? ` — ${medida} × ${textoCantidad(cantidad)}` : '';
    return `• ${gama} · ${nombre} (${codigo})${detalle}${agotado ? ' (agotado)' : ''}`;
  });
  return [ENCABEZADO_MENSAJE_COLORES, ...lineas].join('\n');
}

/** Clave única de un color elegido: "<gama>/<color>". */
export const claveColor = (gamaSlug, colorSlug) => `${gamaSlug}/${colorSlug}`;

const MEDIDA_PREFERIDA = '12"';
const MAX_CANTIDAD = 99999;

/** Cantidad de piezas válida: entero de 1 a 99999. */
export function esCantidadValida(cantidad) {
  return Number.isInteger(cantidad) && cantidad >= 1 && cantidad <= MAX_CANTIDAD;
}

/** Lee una cantidad escrita por el cliente o en un link; null si no es válida. */
export function parsearCantidad(texto) {
  const limpio = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpio)) return null;
  const cantidad = Number(limpio);
  return esCantidadValida(cantidad) ? cantidad : null;
}

/** Medida por defecto de una gama: 12" si la tiene; si no, la primera. */
export function medidaPorDefecto(gama) {
  const medidas = gama?.medidas ?? [];
  return medidas.includes(MEDIDA_PREFERIDA) ? MEDIDA_PREFERIDA : (medidas[0] ?? MEDIDA_PREFERIDA);
}

/** Medida de la gama que corresponde al texto ("18", '18"', " 18 "); null si no existe. */
export function parsearMedida(gama, texto) {
  const numero = String(texto ?? '').replace(/["\s]/g, '');
  if (!numero) return null;
  const medida = `${numero}"`;
  return (gama?.medidas ?? []).includes(medida) ? medida : null;
}

/**
 * Medida y cantidad efectivas de un color elegido: una medida inválida se
 * cambia por la de por defecto y una cantidad inválida queda "por definir" (null).
 * @param {{ medidas: string[] }} gama
 * @param {{ medida?: string, cantidad?: number | null } | undefined} detalle
 */
export function resolverDetalle(gama, detalle) {
  const medida = (gama?.medidas ?? []).includes(detalle?.medida) ? detalle.medida : medidaPorDefecto(gama);
  const cantidad = esCantidadValida(detalle?.cantidad) ? detalle.cantidad : null;
  return { medida, cantidad };
}

/**
 * Líneas (medida y cantidad) válidas de un color: quita medidas que no son de
 * la gama y medidas repetidas (gana la primera) y limpia cantidades inválidas.
 * Sin líneas válidas devuelve una sola con la medida por defecto. Conserva el orden.
 * @param {{ medidas: string[] }} gama
 * @param {{ medida?: string, cantidad?: number | null }[] | undefined} lineas
 * @returns {{ medida: string, cantidad: number | null }[]}
 */
export function resolverLineas(gama, lineas) {
  const medidas = gama?.medidas ?? [];
  const resultado = [];
  (lineas ?? []).forEach((linea) => {
    if (!medidas.includes(linea?.medida) || resultado.some(({ medida }) => medida === linea.medida)) return;
    resultado.push({ medida: linea.medida, cantidad: esCantidadValida(linea.cantidad) ? linea.cantidad : null });
  });
  return resultado.length > 0 ? resultado : [{ medida: medidaPorDefecto(gama), cantidad: null }];
}

/** Líneas en el orden de las medidas de la gama (para el mensaje y el link). */
export function ordenarLineas(gama, lineas) {
  const medidas = gama?.medidas ?? [];
  return [...resolverLineas(gama, lineas)].sort((a, b) => medidas.indexOf(a.medida) - medidas.indexOf(b.medida));
}

/** Siguiente medida de la gama que el color todavía no usa; null si ya están todas. */
export function siguienteMedida(gama, lineas) {
  const usadas = new Set(resolverLineas(gama, lineas).map(({ medida }) => medida));
  return (gama?.medidas ?? []).find((medida) => !usadas.has(medida)) ?? null;
}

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
 * Busca colores en todas las gamas, en el orden del catálogo. Ignora acentos
 * y mayúsculas. Cada palabra del texto debe aparecer en el nombre del color,
 * en el nombre de la gama o en el código (con o sin guion: "ch-33", "ch33").
 * Así "rojo pastel" o "dorado chrome" acotan por gama. Sin texto devuelve [].
 * @param {{ slug: string, nombre: string, colores: { nombre: string, codigo: string }[] }[]} gamas
 * @param {string | null | undefined} texto
 * @returns {{ gama: object, color: object }[]}
 */
export function buscarColores(gamas, texto) {
  const palabras = normalizarTexto(texto).split(' ').filter(Boolean);
  if (palabras.length === 0) return [];
  return (gamas ?? []).flatMap((gama) => {
    const nombreGama = normalizarTexto(gama.nombre);
    return gama.colores
      .filter((color) => {
        const nombre = normalizarTexto(color.nombre);
        const codigo = normalizarTexto(color.codigo);
        const codigoCompacto = codigo.replace(/[^a-z0-9]/g, '');
        return palabras.every((palabra) => (
          nombre.includes(palabra)
          || nombreGama.includes(palabra)
          || codigo.includes(palabra)
          || codigoCompacto.includes(palabra.replace(/[^a-z0-9]/g, '') || palabra)
        ));
      })
      .map((color) => ({ gama, color }));
  });
}

/** Código de color normalizado para comparar: sin espacios y en mayúsculas. */
const normalizarCodigo = (codigo) => String(codigo ?? '').replace(/\s+/g, '').toUpperCase();

/**
 * Lee la lista de códigos de un link de propuesta
 * (?colores=ES-02:5:100,ES-02:10:50,RE-21:18,ES-05). Cada entrada es
 * `CÓDIGO[:medida][:cantidad]`; medida (sin comillas) y cantidad son opcionales.
 * Un mismo código puede repetirse con otras medidas (varias líneas del color).
 * Sin medida, o con una medida que no es de la gama, se usa la de por defecto;
 * una cantidad inválida se ignora; el mismo código con la misma medida se
 * ignora (gana el primero). Acepta mayúsculas o minúsculas y espacios.
 * Las claves conservan el orden del texto; las líneas salen en el orden de las
 * medidas de la gama.
 * @param {{ slug: string, medidas: string[], colores: { slug: string, codigo: string }[] }[]} gamas
 * @param {string | null | undefined} texto entradas separadas por comas
 * @returns {{ claves: string[], desconocidos: string[],
 *   lineas: Record<string, { medida: string, cantidad: number | null }[]> }} claves "<gama>/<color>",
 *   códigos que no existen en el catálogo (normalizados, sin repetir) y las líneas de cada clave
 */
export function parsearCodigosColores(gamas, texto) {
  const porCodigo = new Map();
  (gamas ?? []).forEach((gama) => gama.colores.forEach((color) => {
    porCodigo.set(normalizarCodigo(color.codigo), { clave: claveColor(gama.slug, color.slug), gama });
  }));
  const claves = [];
  const desconocidos = [];
  const crudas = {};
  const gamaDe = {};
  String(texto ?? '').split(',').map(normalizarCodigo).forEach((parte) => {
    const [codigo, textoMedida, textoCantidad] = parte.split(':');
    if (!codigo) return;
    const encontrado = porCodigo.get(codigo);
    if (!encontrado) {
      if (!desconocidos.includes(codigo)) desconocidos.push(codigo);
      return;
    }
    const { clave, gama } = encontrado;
    if (!claves.includes(clave)) {
      claves.push(clave);
      crudas[clave] = [];
      gamaDe[clave] = gama;
    }
    const medida = parsearMedida(gama, textoMedida) ?? medidaPorDefecto(gama);
    if (crudas[clave].some((linea) => linea.medida === medida)) return;
    crudas[clave].push({ medida, cantidad: parsearCantidad(textoCantidad) });
  });
  const lineas = Object.fromEntries(claves.map((clave) => [clave, ordenarLineas(gamaDe[clave], crudas[clave])]));
  return { claves, desconocidos, lineas };
}

/** Códigos de las claves dadas, en el mismo orden; ignora claves que no existen. */
export function codigosDeClaves(gamas, claves) {
  const porClave = new Map();
  (gamas ?? []).forEach((gama) => gama.colores.forEach((color) => {
    porClave.set(claveColor(gama.slug, color.slug), color.codigo);
  }));
  return (claves ?? []).map((clave) => porClave.get(clave)).filter(Boolean);
}

/**
 * Entradas del link de propuesta: una por línea (color y medida), con las
 * claves en su orden y las líneas en el orden de las medidas de la gama. Un
 * color con una sola línea en la medida por defecto y sin cantidad se escribe
 * solo con su código. Leer el link con `parsearCodigosColores` da las mismas líneas.
 * @param {Record<string, { medida: string, cantidad: number | null }[]>} lineas por clave
 * @returns {{ codigo: string, medida?: string, cantidad?: number }[]}
 */
export function entradasLinkColores(gamas, claves, lineas) {
  const porClave = new Map();
  (gamas ?? []).forEach((gama) => gama.colores.forEach((color) => {
    porClave.set(claveColor(gama.slug, color.slug), { gama, color });
  }));
  return (claves ?? []).flatMap((clave) => {
    const encontrado = porClave.get(clave);
    if (!encontrado) return [];
    const { gama, color } = encontrado;
    return ordenarLineas(gama, lineas?.[clave]).map(({ medida, cantidad }) => {
      if (cantidad) return { codigo: color.codigo, medida, cantidad };
      if (medida !== medidaPorDefecto(gama)) return { codigo: color.codigo, medida };
      return { codigo: color.codigo };
    });
  });
}

/** Resumen del pie del panel: "3 colores · 5 medidas". */
export function textoResumenLineas(colores, lineas) {
  const textoColores = colores === 1 ? '1 color' : `${colores} colores`;
  const textoLineas = lineas === 1 ? '1 medida' : `${lineas} medidas`;
  return `${textoColores} · ${textoLineas}`;
}

/**
 * Link de propuesta: `${origin}/?colores=CH-33:12:50,RE-21:18,ES-05#colores`.
 * Acepta códigos sueltos o entradas `{ codigo, medida, cantidad }`; la medida
 * va sin comillas y la cantidad solo se escribe junto con su medida.
 */
export function construirLinkColores(origin, codigos) {
  const partes = (codigos ?? []).map((entrada) => {
    if (typeof entrada === 'string') return encodeURIComponent(entrada);
    const { codigo, medida, cantidad } = entrada;
    const numero = String(medida ?? '').replace(/["\s]/g, '');
    if (!numero) return encodeURIComponent(codigo);
    const conCantidad = esCantidadValida(cantidad) ? `:${cantidad}` : '';
    return `${encodeURIComponent(codigo)}:${encodeURIComponent(numero)}${conCantidad}`;
  });
  return `${origin}/?colores=${partes.join(',')}#colores`;
}

/**
 * Parámetros del evento de GA `colores_color_enviado` (uno por línea enviada: color y medida).
 * La cantidad se omite si está por definir.
 * @param {{ codigo: string, gama: string, medida: string, cantidad?: number | null }} linea gama = slug
 */
export function parametrosColorEnviado({ codigo, gama, medida, cantidad }) {
  return {
    codigo,
    gama,
    medida,
    ...(esCantidadValida(cantidad) ? { cantidad } : {}),
  };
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

/** Posición de una gama; un slug que no existe cuenta como la primera (igual que `resolverGama`). */
function indiceGama(gamas, slug) {
  return Math.max(0, (gamas ?? []).findIndex((gama) => gama.slug === slug));
}

/**
 * Gama que sigue a la del slug en el orden del catálogo; null si es la última
 * (el botón del final ofrece entonces volver a la primera).
 */
export function siguienteGama(gamas, slug) {
  const lista = gamas ?? [];
  return lista[indiceGama(lista, slug) + 1] ?? null;
}

/** Gama anterior a la del slug; null si es la primera. */
export function gamaAnterior(gamas, slug) {
  const lista = gamas ?? [];
  const indice = indiceGama(lista, slug);
  return indice > 0 ? lista[indice - 1] : null;
}

/**
 * Desplazamiento horizontal que centra una pestaña en su fila con scroll,
 * sin pasarse de los límites. Todo en px.
 * @param {{ inicio: number, ancho: number, anchoVisible: number, anchoTotal: number }} medidas
 *   inicio = offsetLeft de la pestaña; anchoTotal = scrollWidth de la fila
 */
export function desplazamientoCentrado({ inicio, ancho, anchoVisible, anchoTotal }) {
  const maximo = Math.max(0, anchoTotal - anchoVisible);
  const centrado = inicio - (anchoVisible - ancho) / 2;
  return Math.round(Math.min(maximo, Math.max(0, centrado)));
}
