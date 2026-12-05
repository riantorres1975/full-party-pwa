/**
 * Temporadas del sitio público (TAREA-031).
 * Navidad: del 15 de noviembre al 6 de enero, inclusive (hora local).
 * Para probar: `?temporada=navidad` la fuerza y `?temporada=off` la apaga;
 * el valor se recuerda en sessionStorage para que siga al navegar dentro del sitio.
 */
export const TEMPORADAS = ['navidad'];
const PARAM = 'temporada';
const STORAGE_KEY = 'fp-temporada';

/** Normaliza un valor forzado: 'navidad', 'off' o null si no es válido. */
export function normalizarForzado(valor) {
  const limpio = String(valor ?? '').trim().toLowerCase();
  if (limpio === 'off') return 'off';
  return TEMPORADAS.includes(limpio) ? limpio : null;
}

/**
 * Pura: devuelve la temporada activa para `fecha` ('navidad' o null).
 * `forzado` ('navidad' | 'off' | null) gana sobre la fecha.
 */
export function temporadaActiva(fecha = new Date(), forzado = leerTemporadaForzada()) {
  const valor = normalizarForzado(forzado);
  if (valor === 'off') return null;
  if (valor) return valor;

  const fechaValida = fecha instanceof Date && !Number.isNaN(fecha.getTime()) ? fecha : new Date();
  const mes = fechaValida.getMonth() + 1;
  const dia = fechaValida.getDate();
  if ((mes === 11 && dia >= 15) || mes === 12 || (mes === 1 && dia <= 6)) return 'navidad';
  return null;
}

/** Lee el forzado de la URL (y lo guarda) o, si no hay, de sessionStorage. Sin window → null. */
export function leerTemporadaForzada(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return null;
  try {
    const desdeUrl = normalizarForzado(new URLSearchParams(win.location?.search ?? '').get(PARAM));
    if (desdeUrl) {
      win.sessionStorage?.setItem(STORAGE_KEY, desdeUrl);
      return desdeUrl;
    }
    return normalizarForzado(win.sessionStorage?.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
