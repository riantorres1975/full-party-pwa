import { useRef } from 'react';
import { ImagePlus, Lock } from 'lucide-react';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import './ComparaFoto.css';

// Tutorial de "Compara con tu foto" (TAREA-019). Se carga con React.lazy al
// tocar el botón. La animación es CSS + SVG (sin GIF ni video); con
// prefers-reduced-motion se oculta y quedan los 3 pasos estáticos.

// Racimo de globos de la "foto" de ejemplo. La miniatura recortada reutiliza
// el mismo dibujo con un viewBox que encuadra solo los globos.
function Globos() {
  return (
    <g>
      <path d="M110 102 L132 168 M140 94 L132 168 M165 112 L132 168 M125 131 L132 168 M150 134 L132 168 M95 123 L132 168" stroke="#b9a7c9" strokeWidth="1.2" />
      <circle cx="95" cy="105" r="18" fill="#b48be0" />
      <circle cx="110" cy="80" r="22" fill="#e84a8a" />
      <circle cx="140" cy="70" r="24" fill="#f2b632" />
      <circle cx="165" cy="92" r="20" fill="#b48be0" />
      <circle cx="125" cy="110" r="21" fill="#f2b632" />
      <circle cx="150" cy="115" r="19" fill="#e84a8a" />
      <g fill="#fff" opacity="0.45">
        <ellipse cx="89" cy="98" rx="4" ry="6" />
        <ellipse cx="102" cy="71" rx="5" ry="7" />
        <ellipse cx="131" cy="60" rx="5" ry="8" />
        <ellipse cx="158" cy="84" rx="4" ry="6" />
        <ellipse cx="118" cy="102" rx="4" ry="6" />
        <ellipse cx="144" cy="107" rx="4" ry="6" />
      </g>
    </g>
  );
}

const MUESTRAS = ['#e84a8a', '#2f7de1', '#f2b632', '#3fae6a', '#b48be0', '#e2483d'];

function Animacion() {
  return (
    <div className="cf-anim" aria-hidden="true">
      <div className="cf-anim__foto">
        <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice">
          <rect width="300" height="200" fill="#f4e9dc" />
          <rect y="150" width="300" height="50" fill="#d9c3a7" />
          <rect x="210" y="60" width="54" height="70" rx="4" fill="#e7d6c2" />
          <rect x="190" y="138" width="90" height="14" rx="3" fill="#c7a988" />
          <Globos />
        </svg>
        <div className="cf-anim__crop">
          <i /><i /><i /><i />
        </div>
      </div>
      <div className="cf-anim__catalogo">
        {MUESTRAS.map((color, indice) => (
          <span key={color} className="cf-anim__muestra">
            <span className="cf-anim__globo" style={{ background: color }} />
            <span className={`cf-anim__mas${indice === 0 ? ' is-elegido' : ''}`}>+</span>
          </span>
        ))}
      </div>
      <div className="cf-anim__mini">
        <svg viewBox="70 42 122 98" preserveAspectRatio="xMidYMid slice">
          <rect x="0" y="0" width="300" height="200" fill="#f4e9dc" />
          <Globos />
        </svg>
      </div>
    </div>
  );
}

const PASOS_TUTORIAL = [
  'Sube la foto de tu decoración.',
  'Recorta solo los globos que quieres, sin paredes ni fondo.',
  'Compara con el catálogo y toca + en los colores que se parecen.',
];

export default function ComparaFotoTutorial({ onSubir, onCerrar }) {
  const containerRef = useRef(null);
  const subirRef = useRef(null);
  useDialogFocus({ open: true, containerRef, initialFocusRef: subirRef, onClose: onCerrar });

  return (
    <div className="cf-backdrop" onClick={onCerrar}>
      <div
        ref={containerRef}
        className="cf-tuto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cf-tuto-title"
        aria-describedby="cf-tuto-pasos"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cf-tuto-title" className="font-display">Compara tu foto con el catálogo</h2>
        <Animacion />
        <ol id="cf-tuto-pasos" className="cf-pasos">
          {PASOS_TUTORIAL.map((paso, indice) => (
            <li key={paso}>
              <span className="cf-pasos__num" aria-hidden="true">{indice + 1}</span>
              <span>{paso}</span>
            </li>
          ))}
        </ol>
        <p className="cf-nota">
          El color puede verse distinto por la luz o la pantalla. Si tienes dudas, mándanos la foto por WhatsApp.
        </p>
        <p className="cf-privado">
          <Lock size={15} aria-hidden="true" /> Tu foto no se sube a internet.
        </p>
        <div className="cf-acciones">
          <button type="button" className="cf-btn cf-btn--sec" onClick={onCerrar}>Cerrar</button>
          <button ref={subirRef} type="button" className="cf-btn cf-btn--pri" onClick={onSubir}>
            <ImagePlus size={18} aria-hidden="true" /> Entendido, subir foto
          </button>
        </div>
      </div>
    </div>
  );
}
