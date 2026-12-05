import { useEffect, useState } from 'react';
import { prefiereMenosMovimiento } from '../../hooks/landing/useTemporada';
import './navidad.css';

const COPOS = ['❄', '❅', '❆', '•'];
const TOTAL_COPOS = 36; // en celular, el CSS deja solo los primeros 15

// Valores fijos (no aleatorios) para que la nieve sea igual en cada visita y no cambie entre renders.
const copos = Array.from({ length: TOTAL_COPOS }, (_, i) => {
  const n = (i * 37) % 100;
  return {
    id: i,
    simbolo: COPOS[i % COPOS.length],
    style: {
      '--x': `${(i * 61 + 7) % 100}vw`,
      '--size': `${0.55 + ((i * 13) % 10) / 10}rem`,
      '--dur': `${9 + (n % 9)}s`,
      '--delay': `-${(i * 7) % 17}s`,
      '--drift': `${(i % 2 ? 1 : -1) * (12 + (i * 5) % 30)}px`,
      '--o': `${0.4 + ((i * 3) % 4) / 10}`,
    },
  };
});

/**
 * Ambiente navideño global: marca el documento (los toques de CSS dependen de
 * html[data-temporada="navidad"]) y pinta la nieve. Con movimiento reducido no hay nieve.
 */
export default function NavidadAmbiente() {
  const [conNieve] = useState(() => !prefiereMenosMovimiento());

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.temporada = 'navidad';
    return () => { delete root.dataset.temporada; };
  }, []);

  if (!conNieve) return null;
  return (
    <div className="fp-nieve" aria-hidden="true" data-testid="nieve">
      {copos.map(({ id, simbolo, style }) => (
        <span key={id} className="fp-copo" style={style}><span>{simbolo}</span></span>
      ))}
    </div>
  );
}
