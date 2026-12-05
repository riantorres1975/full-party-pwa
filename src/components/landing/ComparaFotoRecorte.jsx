import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import {
  dimensionesReducidas,
  escalaPantallaImagen,
  limitarRecuadro,
  minimoEnImagen,
  moverRecuadro,
  recuadroConTecla,
  recuadroEnPantalla,
  recuadroEntero,
  recuadroInicial,
  redimensionarRecuadro,
} from '../../utils/recorteFoto';
import './ComparaFoto.css';

// Recorte de "Compara con tu foto" (TAREA-019). Implementación propia, sin
// librerías. La foto nunca sale del dispositivo: se decodifica y reduce en un
// canvas y se muestra con object URLs (blob:), sin subirla a ningún lado.

// Lado mínimo del recuadro en pantalla: deja separadas las esquinas de 44px.
const MINIMO_PANTALLA = 88;
// Paso del teclado en píxeles de pantalla.
const PASO_TECLADO = 10;
const ESQUINAS = [
  ['nw', 'superior izquierda'],
  ['ne', 'superior derecha'],
  ['sw', 'inferior izquierda'],
  ['se', 'inferior derecha'],
];

const aBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.9);
});

// Abre la foto respetando la orientación EXIF y la reduce a 1600px como máximo.
async function prepararFoto(archivo) {
  let fuente = null;
  let liberar = () => {};
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
      fuente = bitmap;
      liberar = () => bitmap.close?.();
    } catch {
      // Navegador sin soporte para el formato o la opción: se intenta con <img>.
    }
  }
  if (!fuente) {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    fuente = img;
    liberar = () => URL.revokeObjectURL(url);
  }

  const anchoOriginal = fuente.naturalWidth || fuente.width;
  const altoOriginal = fuente.naturalHeight || fuente.height;
  const { ancho, alto } = dimensionesReducidas(anchoOriginal, altoOriginal);
  if (!ancho || !alto) {
    liberar();
    throw new Error('Imagen vacía');
  }
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const contexto = canvas.getContext('2d');
  // Fondo blanco para PNG con transparencia (el JPEG no la conserva).
  contexto.fillStyle = '#fff';
  contexto.fillRect(0, 0, ancho, alto);
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(fuente, 0, 0, ancho, alto);
  liberar();
  const url = URL.createObjectURL(await aBlob(canvas));
  return { canvas, url, ancho, alto };
}

export default function ComparaFotoRecorte({ archivo, onListo, onCancelar }) {
  const containerRef = useRef(null);
  const escenarioRef = useRef(null);
  const arrastreRef = useRef(null);
  // URL de la foto reducida; se revoca al cerrar salvo que se entregue.
  const fotoRef = useRef(null);
  const [foto, setFoto] = useState(null);
  const [error, setError] = useState(false);
  const [vista, setVista] = useState({ ancho: 0, alto: 0 });
  const [recuadro, setRecuadro] = useState(null);
  const [procesando, setProcesando] = useState(false);
  useDialogFocus({ open: true, containerRef, initialFocusRef: containerRef, onClose: onCancelar });

  useEffect(() => {
    let vigente = true;
    prepararFoto(archivo).then((lista) => {
      if (!vigente) {
        URL.revokeObjectURL(lista.url);
        return;
      }
      fotoRef.current = lista.url;
      setFoto(lista);
      setRecuadro(recuadroInicial({ ancho: lista.ancho, alto: lista.alto }));
    }).catch(() => {
      if (vigente) setError(true);
    });
    return () => {
      vigente = false;
      if (fotoRef.current) URL.revokeObjectURL(fotoRef.current);
      fotoRef.current = null;
    };
  }, [archivo]);

  // Tamaño en pantalla: la foto completa cabe en el escenario.
  useLayoutEffect(() => {
    const escenario = escenarioRef.current;
    if (!foto || !escenario) return undefined;
    const medir = () => {
      const factor = Math.min(escenario.clientWidth / foto.ancho, escenario.clientHeight / foto.alto);
      setVista({ ancho: Math.floor(foto.ancho * factor), alto: Math.floor(foto.alto * factor) });
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(medir);
    observer.observe(escenario);
    return () => observer.disconnect();
  }, [foto]);

  const limites = foto ? { ancho: foto.ancho, alto: foto.alto } : null;
  const escala = foto ? escalaPantallaImagen(vista.ancho, foto.ancho) : 1;
  const minimo = limites ? minimoEnImagen(MINIMO_PANTALLA, escala, limites) : null;
  // Si la pantalla cambió de tamaño, el recuadro vuelve a respetar el mínimo.
  const caja = recuadro && limites ? limitarRecuadro(recuadro, limites, minimo) : null;
  const enPantalla = caja ? recuadroEnPantalla(caja, escala) : null;

  const iniciarArrastre = (modo) => (event) => {
    if (!caja || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    arrastreRef.current = { modo, id: event.pointerId, x: event.clientX, y: event.clientY, inicial: caja };
  };

  // Los eventos de las esquinas suben hasta el recuadro: un solo manejador.
  const moverArrastre = (event) => {
    const arrastre = arrastreRef.current;
    if (!arrastre || arrastre.id !== event.pointerId) return;
    const dx = (event.clientX - arrastre.x) * escala;
    const dy = (event.clientY - arrastre.y) * escala;
    setRecuadro(arrastre.modo === 'mover'
      ? moverRecuadro(arrastre.inicial, dx, dy, limites)
      : redimensionarRecuadro(arrastre.inicial, arrastre.modo, dx, dy, limites, minimo));
  };

  const terminarArrastre = (event) => {
    if (arrastreRef.current?.id === event.pointerId) arrastreRef.current = null;
  };

  const handleKeyDown = (event) => {
    if (!caja || event.altKey || event.ctrlKey || event.metaKey) return;
    const siguiente = recuadroConTecla(caja, event.key, {
      shift: event.shiftKey,
      paso: PASO_TECLADO * escala,
      limites,
      minimo,
    });
    if (!siguiente) return;
    event.preventDefault();
    setRecuadro(siguiente);
  };

  const entregar = (url, recortada) => {
    if (url === fotoRef.current) fotoRef.current = null;
    onListo({ url, recortada });
  };

  const usarToda = () => {
    if (foto) entregar(foto.url, false);
  };

  const recortar = async () => {
    if (!foto || !caja || procesando) return;
    setProcesando(true);
    try {
      const { x, y, w, h } = recuadroEntero(caja, limites);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(foto.canvas, x, y, w, h, 0, 0, w, h);
      entregar(URL.createObjectURL(await aBlob(canvas)), true);
    } catch {
      setProcesando(false);
      setError(true);
    }
  };

  return (
    <div
      ref={containerRef}
      className="cf-recorte"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cf-recorte-title"
      aria-describedby="cf-recorte-ayuda"
      tabIndex={-1}
    >
      <div className="cf-recorte__head">
        <h2 id="cf-recorte-title" className="font-display">Recorta tus globos</h2>
        <p id="cf-recorte-ayuda">
          Deja solo los globos, sin paredes ni fondo. Arrastra el recuadro o sus esquinas.
          <span className="sr-only"> Con teclado: flechas para moverlo y Shift con flechas para cambiar su tamaño.</span>
        </p>
        <p className="cf-privado cf-privado--oscuro">
          <Lock size={14} aria-hidden="true" /> Tu foto no se sube a internet.
        </p>
      </div>

      <div ref={escenarioRef} className="cf-recorte__escenario">
        {error && (
          <p className="cf-recorte__estado" role="alert">
            No pudimos abrir esa imagen. Prueba con otra foto o mándanosla por WhatsApp.
          </p>
        )}
        {!error && !foto && <p className="cf-recorte__estado" role="status">Preparando tu foto…</p>}
        {!error && foto && vista.ancho > 0 && enPantalla && (
          <div className="cf-recorte__lienzo" style={{ width: vista.ancho, height: vista.alto }}>
            <img src={foto.url} width={vista.ancho} height={vista.alto} alt="Tu foto" draggable={false} />
            <div
              className="cf-recorte__caja"
              role="group"
              aria-roledescription="recuadro de recorte"
              aria-label="Recuadro de recorte"
              tabIndex={0}
              style={{
                transform: `translate(${enPantalla.x}px, ${enPantalla.y}px)`,
                width: enPantalla.w,
                height: enPantalla.h,
              }}
              onPointerDown={iniciarArrastre('mover')}
              onPointerMove={moverArrastre}
              onPointerUp={terminarArrastre}
              onPointerCancel={terminarArrastre}
              onKeyDown={handleKeyDown}
            >
              {ESQUINAS.map(([esquina, nombre]) => (
                <span
                  key={esquina}
                  className={`cf-recorte__esquina cf-recorte__esquina--${esquina}`}
                  data-esquina={esquina}
                  title={`Esquina ${nombre}`}
                  onPointerDown={iniciarArrastre(esquina)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="cf-recorte__acciones">
        <button type="button" className="cf-btn cf-btn--fantasma" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="cf-btn cf-btn--sec" onClick={usarToda} disabled={!foto || error}>
          Usar toda la foto
        </button>
        <button type="button" className="cf-btn cf-btn--pri" onClick={recortar} disabled={!foto || error || procesando}>
          Recortar
        </button>
      </div>
    </div>
  );
}
