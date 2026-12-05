// Colores Glomex agotados (catálogo de colores de la landing, TAREA-022).
// Se guardan en `configuracion` con clave `colores_agotados`; el admin los edita
// en Tienda. Si la fila no existe o la RLS no deja leerla, no hay agotados.

const CLAVE = 'colores_agotados';

/**
 * Convierte el `valor` guardado en un Set de códigos en mayúsculas.
 * Acepta un arreglo JSON, un string JSON de un arreglo o un string separado
 * por comas. Cualquier otra cosa da un Set vacío.
 * @param {unknown} valor
 * @returns {Set<string>}
 */
export function parsearColoresAgotados(valor) {
  let lista = valor;
  if (typeof lista === 'string') {
    const texto = lista.trim();
    if (texto.startsWith('[')) {
      try {
        lista = JSON.parse(texto);
      } catch {
        return new Set();
      }
    } else {
      lista = texto.split(',');
    }
  }
  if (!Array.isArray(lista)) return new Set();
  return new Set(
    lista
      .filter((codigo) => typeof codigo === 'string')
      .map((codigo) => codigo.replace(/\s+/g, '').toUpperCase())
      .filter(Boolean),
  );
}

/**
 * Lee los códigos agotados. Nunca lanza ni escribe en consola: ante cualquier
 * error (red, RLS, sin fila, sin variables de Supabase) devuelve un Set vacío.
 * El cliente de Supabase se importa aquí para no cargarlo con la landing.
 * @returns {Promise<Set<string>>}
 */
export async function fetchColoresAgotados() {
  try {
    const { supabase } = await import('./supabase.js');
    const { data, error } = await supabase
      .from('configuracion')
      .select('valor')
      .eq('clave', CLAVE)
      .maybeSingle();
    if (error || !data) return new Set();
    return parsearColoresAgotados(data.valor);
  } catch {
    return new Set();
  }
}
