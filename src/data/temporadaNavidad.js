/**
 * Globos de temporada navideña (TAREA-031). Solo presentación: sin precios ni carrito.
 * Imágenes generadas con scripts/convert-temporada.py en public/temporada/navidad/:
 * `<slug>.webp` (lado largo de 900 px) y `<slug>-480.webp`.
 * Las medidas completas vienen dibujadas en cada imagen; el nombre solo lleva la principal.
 */
export const BASE_TEMPORADA_NAVIDAD = '/temporada/navidad';

const p = (slug, nombre, alt) => ({ slug, nombre, alt });

export const PRODUCTOS_NAVIDAD = [
  p('santa-con-base-48', 'Santa con base 48"', 'Globo foil de Santa Claus saludando, con base para pararse, 48 pulgadas'),
  p('reno-dorado-70', 'Reno dorado 70"', 'Globo foil de reno dorado de pie, 70 pulgadas'),
  p('baston-caramelo-34', 'Bastón de caramelo 34"', 'Globo foil de bastón de caramelo rojo con franjas blancas, 34 pulgadas'),
  p('cascanueces-60', 'Cascanueces 60"', 'Globo foil de cascanueces con chaqueta roja y base verde, 60 pulgadas'),
  p('arbol-navideno-60', 'Árbol navideño 60"', 'Globo foil de árbol de Navidad verde con estrella dorada y adornos, 60 pulgadas'),
  p('gorro-navideno-25', 'Gorro navideño 25"', 'Globo foil de gorro de Santa rojo con la frase Merry Christmas, 25 pulgadas'),
  p('torre-navidena-60', 'Torre navideña 60"', 'Globo foil en torre con Santa, reno y muñeco de nieve apilados, 60 pulgadas'),
  p('esfera-navidena-28', 'Esfera navideña 28"', 'Globo foil de esfera navideña roja y verde con estrellas doradas, 28 pulgadas'),
  p('reno-rojo-60', 'Reno rojo 60"', 'Globo foil de reno con suéter rojo y bufanda, sobre cojín, 60 pulgadas'),
  p('copos-nieve-29', 'Copos de nieve 29"', 'Dos globos foil de copo de nieve, uno azul y uno rojo, 29 pulgadas'),
  p('santa-60', 'Santa 60"', 'Globo foil de Santa Claus de cuerpo completo, 60 pulgadas'),
  p('duendes-rojo-verde-29', 'Duendes rojo y verde 29"', 'Dos globos foil de duende navideño con astas, uno verde y uno rojo, 29 pulgadas'),
  p('baston-rojo-dorado-60', 'Bastón rojo y dorado 60"', 'Globo foil de bastón de caramelo rojo con franjas doradas, 60 pulgadas'),
  p('reno-blanco-90cm', 'Reno blanco 90 cm', 'Globo foil de reno blanco de pie con astas cafés, 90 centímetros de alto'),
  p('mini-navidenos-16', 'Mini globos navideños 16"', 'Nueve mini globos foil navideños: Santa, árbol, regalo, galleta de jengibre, pingüino, bota y campanas, 16 pulgadas'),
  p('soldado-cascanueces-100cm', 'Soldado cascanueces 100 cm', 'Globo foil de soldado cascanueces con chaqueta verde y corona roja, 100 centímetros de alto'),
  p('caramelos-colores-25', 'Caramelos de colores 25"', 'Dos globos foil de caramelo envuelto, uno rojo con rosa y uno verde, 25 pulgadas'),
  p('reno-dorado-49', 'Reno dorado 49"', 'Globo foil de reno dorado de pie, 49 pulgadas'),
  p('baston-turquesa-60', 'Bastón turquesa 60"', 'Globo foil de bastón de caramelo turquesa con franjas doradas, 60 pulgadas'),
  p('cabeza-santa-35', 'Cabeza de Santa 35"', 'Globo foil de la cara de Santa Claus con gorro rojo, 35 pulgadas'),
  p('esferas-con-mono', 'Esferas con moño', 'Cuatro globos foil de esfera navideña con moño dorado, en rojo, verde, blanco y dorado'),
  p('arbol-navideno-48', 'Árbol navideño 48"', 'Globo foil de árbol de Navidad verde con adornos y base café, 48 pulgadas'),
  p('baston-verde-dorado-60', 'Bastón verde y dorado 60"', 'Globo foil de bastón de caramelo verde oscuro con franjas doradas, 60 pulgadas'),
  p('trio-renos-dorados', 'Trío de renos dorados', 'Paquete de tres globos foil de reno dorado de 70, 49 y 32 pulgadas'),
  p('baston-rosa-17', 'Bastón rosa pastel 17"', 'Globo foil de bastón de caramelo rosa pastel con franjas blancas, 17 pulgadas'),
  p('reno-dorado-32', 'Reno dorado 32"', 'Globo foil de reno dorado de pie, 32 pulgadas'),
  p('baston-verde-dorado-76cm', 'Bastón verde y dorado 76 cm', 'Globo foil de bastón de caramelo verde con franjas doradas, 76 centímetros de alto'),
  p('baston-caramelo-17', 'Bastón de caramelo 17"', 'Globo foil de bastón de caramelo rojo con franjas blancas, 17 pulgadas'),
];

/** Ruta de la imagen: ancho 480 → variante chica; cualquier otro valor → la de 900. */
export function imagenNavidad(slug, ancho) {
  return `${BASE_TEMPORADA_NAVIDAD}/${slug}${ancho === 480 ? '-480' : ''}.webp`;
}

export function srcSetNavidad(slug) {
  return `${imagenNavidad(slug, 480)} 480w, ${imagenNavidad(slug)} 900w`;
}
