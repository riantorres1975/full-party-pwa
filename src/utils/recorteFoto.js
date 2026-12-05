// Lógica pura del recuadro de recorte de "Compara con tu foto" (TAREA-019).
// Todas las medidas del recuadro están en píxeles de la imagen (ya reducida);
// la pantalla solo aporta la escala para convertir movimientos del puntero.
// Un recuadro es { x, y, w, h } y los límites son { ancho, alto } de la imagen.

export const LADO_MAXIMO_FOTO = 1600;

const limitar = (valor, minimo, maximo) => Math.min(Math.max(valor, minimo), maximo);

// Tamaño al que se reduce la foto para no saturar la memoria del celular:
// el lado mayor queda en `maximo` como mucho y nunca se agranda.
export function dimensionesReducidas(ancho, alto, maximo = LADO_MAXIMO_FOTO) {
  if (!(ancho > 0) || !(alto > 0)) return { ancho: 0, alto: 0 };
  const factor = Math.min(1, maximo / Math.max(ancho, alto));
  return {
    ancho: Math.max(1, Math.round(ancho * factor)),
    alto: Math.max(1, Math.round(alto * factor)),
  };
}

// Píxeles de imagen por cada píxel de pantalla (imagen mostrada más chica → escala > 1).
export function escalaPantallaImagen(anchoMostrado, anchoImagen) {
  if (!(anchoMostrado > 0) || !(anchoImagen > 0)) return 1;
  return anchoImagen / anchoMostrado;
}

// Convierte un recuadro en píxeles de imagen a píxeles de pantalla.
export function recuadroEnPantalla(recuadro, escala) {
  return {
    x: recuadro.x / escala,
    y: recuadro.y / escala,
    w: recuadro.w / escala,
    h: recuadro.h / escala,
  };
}

// Tamaño mínimo del recuadro en píxeles de imagen: `minimoPantalla` px en
// pantalla, sin pasar del tamaño de la imagen.
export function minimoEnImagen(minimoPantalla, escala, limites) {
  const minimo = minimoPantalla * escala;
  return {
    w: Math.min(minimo, limites.ancho),
    h: Math.min(minimo, limites.alto),
  };
}

// Recuadro inicial: centrado y con `proporcion` del ancho y alto de la imagen.
export function recuadroInicial(limites, proporcion = 0.8) {
  const w = limites.ancho * proporcion;
  const h = limites.alto * proporcion;
  return { x: (limites.ancho - w) / 2, y: (limites.alto - h) / 2, w, h };
}

// Ajusta un recuadro para que quede dentro de la imagen y respete el mínimo.
export function limitarRecuadro(recuadro, limites, minimo = { w: 1, h: 1 }) {
  const w = limitar(recuadro.w, minimo.w, limites.ancho);
  const h = limitar(recuadro.h, minimo.h, limites.alto);
  return {
    x: limitar(recuadro.x, 0, limites.ancho - w),
    y: limitar(recuadro.y, 0, limites.alto - h),
    w,
    h,
  };
}

// Mueve el recuadro sin cambiar su tamaño; se detiene en los bordes.
export function moverRecuadro(recuadro, dx, dy, limites) {
  return limitarRecuadro({ ...recuadro, x: recuadro.x + dx, y: recuadro.y + dy }, limites, { w: recuadro.w, h: recuadro.h });
}

// Redimensiona desde una esquina ('nw', 'ne', 'sw', 'se'); la esquina opuesta
// queda fija. El recuadro no sale de la imagen ni baja del mínimo.
export function redimensionarRecuadro(recuadro, esquina, dx, dy, limites, minimo = { w: 1, h: 1 }) {
  let izquierda = recuadro.x;
  let arriba = recuadro.y;
  let derecha = recuadro.x + recuadro.w;
  let abajo = recuadro.y + recuadro.h;

  if (esquina.includes('w')) izquierda = limitar(izquierda + dx, 0, derecha - minimo.w);
  if (esquina.includes('e')) derecha = limitar(derecha + dx, izquierda + minimo.w, limites.ancho);
  if (esquina.includes('n')) arriba = limitar(arriba + dy, 0, abajo - minimo.h);
  if (esquina.includes('s')) abajo = limitar(abajo + dy, arriba + minimo.h, limites.alto);

  return limitarRecuadro({ x: izquierda, y: arriba, w: derecha - izquierda, h: abajo - arriba }, limites, minimo);
}

// Recuadro final en píxeles enteros de imagen, listo para drawImage.
export function recuadroEntero(recuadro, limites) {
  const x = limitar(Math.round(recuadro.x), 0, Math.max(0, limites.ancho - 1));
  const y = limitar(Math.round(recuadro.y), 0, Math.max(0, limites.alto - 1));
  return {
    x,
    y,
    w: limitar(Math.round(recuadro.w), 1, limites.ancho - x),
    h: limitar(Math.round(recuadro.h), 1, limites.alto - y),
  };
}

// Teclado: flechas mueven el recuadro; Shift+flechas lo redimensionan desde la
// esquina inferior derecha (→/↓ crecen, ←/↑ encogen). `paso` va en px de imagen.
// Devuelve null si la tecla no aplica.
const DIRECCIONES = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function recuadroConTecla(recuadro, tecla, { shift = false, paso, limites, minimo }) {
  const direccion = DIRECCIONES[tecla];
  if (!direccion) return null;
  const [dx, dy] = direccion.map((d) => d * paso);
  return shift
    ? redimensionarRecuadro(recuadro, 'se', dx, dy, limites, minimo)
    : moverRecuadro(recuadro, dx, dy, limites);
}
