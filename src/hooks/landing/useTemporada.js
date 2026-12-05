import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { temporadaActiva } from '../../data/temporada';

/**
 * Temporada activa ('navidad' o null). Se recalcula si cambia la query (?temporada=…).
 *
 * Devuelve null en el primer render y la temporada después del commit: así el primer
 * render de la página es idéntico al de fuera de temporada y los chunks navideños se
 * piden después. Si se montaran en el mismo render, el árbol suspendido tarda en
 * insertarse en el DOM y Chrome descarga de inmediato las <img loading="lazy">
 * creadas fuera del documento (p. ej. la galería de la landing).
 */
export function useTemporada() {
  const { search } = useLocation();
  const [temporada, setTemporada] = useState(null);
  useEffect(() => {
    setTemporada(temporadaActiva());
  }, [search]);
  return temporada;
}

/** true si el usuario pidió reducir movimiento. Se lee una vez al montar. */
export function prefiereMenosMovimiento() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
