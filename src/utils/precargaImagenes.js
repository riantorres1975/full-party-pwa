// Precarga de fotos en segundo plano, en lotes pequeños y en momentos libres
// (TAREA-035). Lo usa el Catálogo de colores (#colores) para la siguiente gama,
// la gama de un chip que el cliente toca o enfoca y las fotos grandes del diálogo.

/** Clave de una imagen: el srcset si tiene (el navegador elige el tamaño), si no el src. */
export const claveImagen = ({ src, srcSet }) => srcSet || src;

/**
 * Crea un precargador. Las dependencias se inyectan para poder probarlo sin navegador.
 * @param {object} opciones
 * @param {(fn: () => void) => void} opciones.programar corre fn en un momento libre
 * @param {(item: { src: string, srcSet?: string, sizes?: string },
 *   listo: () => void) => void} opciones.cargar descarga una imagen y llama a listo al terminar (o fallar)
 * @param {number} [opciones.lote] imágenes en vuelo a la vez
 */
export function crearPrecargador({ programar, cargar, lote = 4 }) {
  const vistas = new Set();
  const cola = [];
  let enVuelo = 0;
  let programado = false;

  const siguiente = () => {
    if (programado || enVuelo > 0 || cola.length === 0) return;
    programado = true;
    programar(() => {
      programado = false;
      cola.splice(0, lote).forEach((item) => {
        enVuelo += 1;
        let terminado = false;
        cargar(item, () => {
          if (terminado) return;
          terminado = true;
          enVuelo -= 1;
          siguiente();
        });
      });
    });
  };

  return {
    /**
     * Agrega imágenes a la cola; las que ya se pidieron se ignoran. Con
     * `primero` van al frente (el cliente las va a ver pronto).
     */
    precargar(items, { primero = false } = {}) {
      const nuevas = [];
      (items ?? []).forEach((item) => {
        const clave = item && claveImagen(item);
        if (!clave || vistas.has(clave)) return;
        vistas.add(clave);
        nuevas.push(item);
      });
      if (primero) cola.unshift(...nuevas);
      else cola.push(...nuevas);
      siguiente();
      return nuevas.length;
    },
    /** Imágenes que esperan turno (para pruebas). */
    get pendientes() {
      return cola.length;
    },
  };
}

function programarEnIdle(fn) {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 });
  else window.setTimeout(fn, 250);
}

function cargarConImage(item, listo) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = listo;
  img.onerror = listo;
  // sizes y srcset antes de src: el navegador elige el mismo tamaño que la tarjeta.
  if (item.sizes) img.sizes = item.sizes;
  if (item.srcSet) img.srcset = item.srcSet;
  img.src = item.src;
}

let precargadorNavegador = null;

/** Precargador compartido del navegador (requestIdleCallback, o setTimeout en Safari). */
export function precargarImagenes(items, opciones) {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return 0;
  precargadorNavegador ??= crearPrecargador({ programar: programarEnIdle, cargar: cargarConImage });
  return precargadorNavegador.precargar(items, opciones);
}
