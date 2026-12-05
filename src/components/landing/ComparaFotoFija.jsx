import { useEffect, useState } from 'react';
import { ArrowLeftRight, ImagePlus, X } from 'lucide-react';
import './ComparaFoto.css';

// Foto fija de "Compara con tu foto" (TAREA-019). Vive solo en memoria (object
// URL) y sigue visible al cambiar de gama o buscar.
// - Celular: miniatura flotante en una esquina, encima de la barra de "Mi
//   lista" (usa --cg-bar-h) y de la nieve (z 35), debajo de header y modales.
//   Se toca para ampliarla y se puede pasar a la otra esquina.
// - Escritorio (900px+): panel sticky a la derecha de la cuadrícula.
const ESCRITORIO = '(min-width: 900px)';

function useEsEscritorio() {
  const [escritorio, setEscritorio] = useState(() => window.matchMedia?.(ESCRITORIO).matches ?? false);
  useEffect(() => {
    const consulta = window.matchMedia?.(ESCRITORIO);
    if (!consulta) return undefined;
    const cambiar = () => setEscritorio(consulta.matches);
    consulta.addEventListener('change', cambiar);
    return () => consulta.removeEventListener('change', cambiar);
  }, []);
  return escritorio;
}

// En celular la miniatura solo se muestra mientras la sección está a la vista.
function useSeccionVisible(sectionRef) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const seccion = sectionRef.current;
    if (!seccion || !('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver(([entrada]) => setVisible(entrada.isIntersecting));
    observer.observe(seccion);
    return () => observer.disconnect();
  }, [sectionRef]);
  return visible;
}

export default function ComparaFotoFija({ url, sectionRef, onQuitar, onCambiar }) {
  const escritorio = useEsEscritorio();
  const visible = useSeccionVisible(sectionRef);
  const [ampliada, setAmpliada] = useState(false);
  const [izquierda, setIzquierda] = useState(false);

  if (escritorio) {
    return (
      <aside className="cf-panel" aria-label="Tu foto para comparar">
        <div className="cf-panel__head">
          <p>Tu foto</p>
          <button type="button" className="cf-icono" onClick={onQuitar} aria-label="Quitar tu foto">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <img className="cf-panel__img" src={url} alt="Tu foto para comparar" />
        <p className="cf-panel__tip">Toca + en los colores que se parecen.</p>
        <button type="button" className="cf-btn cf-btn--sec cf-btn--chico" onClick={onCambiar}>
          <ImagePlus size={16} aria-hidden="true" /> Cambiar foto
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`cf-fija${izquierda ? ' cf-fija--izq' : ''}${ampliada ? ' is-ampliada' : ''}${visible ? '' : ' is-fuera'}`}
      aria-label="Tu foto para comparar"
    >
      <button
        type="button"
        className="cf-fija__foto"
        aria-expanded={ampliada}
        aria-label={ampliada ? 'Reducir tu foto' : 'Ampliar tu foto'}
        onClick={() => setAmpliada((valor) => !valor)}
      >
        <img src={url} alt="" />
      </button>
      <button type="button" className="cf-fija__quitar" onClick={onQuitar} aria-label="Quitar tu foto">
        <X size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="cf-fija__mover"
        onClick={() => setIzquierda((valor) => !valor)}
        aria-label={izquierda ? 'Mover tu foto a la derecha' : 'Mover tu foto a la izquierda'}
      >
        <ArrowLeftRight size={15} aria-hidden="true" />
      </button>
      {ampliada && (
        <button type="button" className="cf-btn cf-btn--sec cf-btn--chico cf-fija__cambiar" onClick={onCambiar}>
          <ImagePlus size={16} aria-hidden="true" /> Cambiar foto
        </button>
      )}
    </aside>
  );
}
