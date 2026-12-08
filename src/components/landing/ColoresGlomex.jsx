import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, ImagePlus, Link2, Minus, Plus, Search, Share2, X, ChevronUp, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import SectionTitle from './SectionTitle';
import Reveal from './Reveal';
import { WaIcon } from '../icons/SocialIcons';
import { GAMAS_GLOMEX, imagenColor, srcSetColor } from '../../data/coloresGlomex';
import { buildContactWhatsAppUrl } from '../../data/siteContact';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { trackEvent } from '../../utils/analytics';
import { precargarImagenes } from '../../utils/precargaImagenes';
import { fetchColoresAgotados } from '../../lib/coloresAgotados';
import {
  agruparPorGama,
  buscarColores,
  claveColor,
  construirLinkColores,
  construirMensajeColores,
  desplazamientoCentrado,
  entradasLinkColores,
  esCantidadValida,
  gamaAnterior,
  ordenarLineas,
  parametrosColorEnviado,
  parsearCantidad,
  parsearCodigosColores,
  resolverGama,
  resolverLineas,
  siguienteGama,
  siguienteMedida,
  textoCodigosDesconocidos,
  textoResumenLineas,
} from '../../utils/coloresMensaje';
import './ColoresGlomex.css';

const SECTION_ID = 'colores';
const BUSCADOR_ID = 'colores-buscador';
const PANEL_ID = 'colores-panel';
const LISTA_ID = 'colores-lista';
// Miniaturas visibles en el botón de la barra antes del "+N".
const MAX_MINIATURAS = 3;
// Ancho real de la tarjeta según las columnas de .cg-grid (ColoresGlomex.css):
// 6 desde 900px, 4 desde 540px, 3 desde 360px y 2 debajo (TAREA-034). Con 3
// columnas en celular basta la foto de 320 px.
const SIZES_TARJETA = '(min-width: 900px) 190px, (min-width: 540px) calc(25vw - 22px), (min-width: 360px) calc(33vw - 23px), calc(50vw - 29px)';
// Celular: barra de gamas y buscador fija (sticky) debajo del header (TAREA-034).
const MOVIL = '(max-width: 767px)';

const prefiereMenosMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
// Con prefers-reduced-motion el scroll es inmediato ('auto' respeta el
// scroll-behavior de index.css, que en ese caso es auto).
const comportamientoScroll = () => (prefiereMenosMovimiento() ? 'auto' : 'smooth');

// Fotos de tarjeta de una gama para precargarlas con el mismo srcset y sizes
// que la cuadrícula: el navegador elige el mismo tamaño (TAREA-035).
const fotosDeGama = (gama) => gama.colores.map((color) => ({
  src: imagenColor(gama.slug, color),
  srcSet: srcSetColor(gama.slug, color),
  sizes: SIZES_TARJETA,
}));

// Índice clave → { gama, color } para las miniaturas de la barra.
const INDICE_COLORES = new Map(
  GAMAS_GLOMEX.flatMap((gama) => gama.colores.map((color) => [claveColor(gama.slug, color.slug), { gama, color }])),
);

// "Compara con tu foto" (TAREA-019): se descargan al tocar el botón.
const ComparaFotoTutorial = lazy(() => import('./ComparaFotoTutorial'));
const ComparaFotoRecorte = lazy(() => import('./ComparaFotoRecorte'));
const ComparaFotoFija = lazy(() => import('./ComparaFotoFija'));
// Única marca que se guarda: que el cliente ya vio el tutorial. La foto no se guarda.
const TUTORIAL_FOTO_KEY = 'cg-foto-tutorial-visto';

function tutorialFotoVisto() {
  try {
    return window.localStorage.getItem(TUTORIAL_FOTO_KEY) === '1';
  } catch {
    return false;
  }
}

function marcarTutorialFotoVisto() {
  try {
    window.localStorage.setItem(TUTORIAL_FOTO_KEY, '1');
  } catch {
    // Sin localStorage (modo privado): el tutorial vuelve a salir la próxima vez.
  }
}

const PROPUESTA_VACIA = { claves: [], desconocidos: [], lineas: {}, presente: false };
const SIN_AGOTADOS = new Set();

// Link de propuesta (?colores=ES-02:5:100,ES-02:10:50,RE-21): el equipo arma la
// lista (con una o varias medidas por color y cantidades opcionales) y el
// cliente la confirma viendo las fotos.
function leerPropuesta() {
  if (typeof window === 'undefined') return PROPUESTA_VACIA;
  const texto = new URLSearchParams(window.location.search).get('colores');
  if (texto === null) return PROPUESTA_VACIA;
  return { ...parsearCodigosColores(GAMAS_GLOMEX, texto), presente: true };
}

// ?gama= válido manda; si no, la gama del primer color de la propuesta.
function gamaInicial(propuesta) {
  if (typeof window === 'undefined') return GAMAS_GLOMEX[0].slug;
  const slug = new URLSearchParams(window.location.search).get('gama');
  if (GAMAS_GLOMEX.some((gama) => gama.slug === slug)) return slug;
  return resolverGama(GAMAS_GLOMEX, propuesta.claves[0]?.split('/')[0]);
}

function linkDeGama(slug) {
  return `${window.location.origin}/?gama=${slug}#${SECTION_ID}`;
}

const textoConteo = (n) => (n === 1 ? '1 color elegido' : `${n} colores elegidos`);

function ColorDialog({ detalle, lista, elegido, agotado, foto, onToggle, onNavigate, onClose }) {
  const containerRef = useRef(null);
  const closeRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  // Con foto para comparar, tocar la foto grande la pone junto a tu recorte.
  const [junto, setJunto] = useState(false);
  useDialogFocus({ open: true, containerRef, initialFocusRef: closeRef, onClose });
  const { gama, color } = detalle;
  const index = lista.findIndex(({ slug }) => slug === color.slug);
  const anterior = index > 0 ? lista[index - 1] : null;
  const siguiente = index >= 0 && index < lista.length - 1 ? lista[index + 1] : null;

  // Fotos grandes (480) del color anterior y el siguiente, para navegar sin esperas.
  useEffect(() => {
    precargarImagenes([siguiente, anterior].filter(Boolean).map((c) => ({ src: imagenColor(gama.slug, c) })), { primero: true });
  }, [gama.slug, anterior, siguiente]);

  // Si el botón con foco quedó desactivado (primero o último), el foco pasa al
  // otro botón de navegación para que no se salga del diálogo.
  useEffect(() => {
    const activo = document.activeElement;
    if (activo === prevRef.current && !anterior) nextRef.current?.focus();
    else if (activo === nextRef.current && !siguiente) prevRef.current?.focus();
  }, [anterior, siguiente]);

  const handleKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const destino = { ArrowLeft: anterior, ArrowRight: siguiente }[event.key];
    if (destino === undefined) return;
    event.preventDefault();
    if (destino) onNavigate(destino);
  };

  return (
    <div className="cg-dialog-backdrop" onClick={onClose}>
      <div
        ref={containerRef}
        className="cg-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cg-dialog-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <button ref={closeRef} type="button" className="cg-dialog__close" onClick={onClose} aria-label="Cerrar">
          <X size={22} aria-hidden="true" />
        </button>
        {foto ? (
          <div className={`cg-dialog__media${junto ? ' is-junto' : ''}`}>
            <button
              type="button"
              className="cg-dialog__comparar-foto"
              aria-pressed={junto}
              onClick={() => setJunto((valor) => !valor)}
            >
              <img
                key={color.slug}
                className="cg-dialog__img"
                src={imagenColor(gama.slug, color)}
                width="480"
                height="480"
                decoding="async"
                alt={`Globo Glomex ${color.nombre}, gama ${gama.nombre}`}
              />
              <span className="cg-dialog__junto-label">
                <ImagePlus size={15} aria-hidden="true" /> {junto ? 'Ocultar mi foto' : 'Ver junto a mi foto'}
              </span>
            </button>
            {junto && <img className="cg-dialog__mi-foto" src={foto} alt="Tu foto para comparar" />}
          </div>
        ) : (
          <img
            key={color.slug}
            className="cg-dialog__img"
            src={imagenColor(gama.slug, color)}
            width="480"
            height="480"
            decoding="async"
            alt={`Globo Glomex ${color.nombre}, gama ${gama.nombre}`}
          />
        )}
        {index >= 0 && lista.length > 1 && (
          <div className="cg-dialog__nav">
            <button
              ref={prevRef}
              type="button"
              className="cg-dialog__step"
              disabled={!anterior}
              aria-label={anterior ? `Anterior: ${anterior.nombre}` : 'Anterior'}
              onClick={() => anterior && onNavigate(anterior)}
            >
              <ChevronLeft size={20} aria-hidden="true" /> Anterior
            </button>
            <p className="cg-dialog__pos" aria-live="polite">
              <span className="sr-only">{color.nombre}, </span>{index + 1} de {lista.length}
            </p>
            <button
              ref={nextRef}
              type="button"
              className="cg-dialog__step"
              disabled={!siguiente}
              aria-label={siguiente ? `Siguiente: ${siguiente.nombre}` : 'Siguiente'}
              onClick={() => siguiente && onNavigate(siguiente)}
            >
              Siguiente <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="cg-dialog__body">
          <h3 id="cg-dialog-title" className="font-display">{color.nombre}</h3>
          <p className="cg-dialog__meta">
            <span className="cg-code">{color.codigo}</span> · Gama {gama.nombre}
          </p>
          {agotado && !elegido ? (
            <button type="button" className="cg-dialog__toggle" disabled>
              Agotado
            </button>
          ) : (
            <button
              type="button"
              className={`cg-dialog__toggle${elegido ? ' is-selected' : ''}`}
              aria-pressed={elegido}
              onClick={onToggle}
            >
              {elegido
                ? <><X size={18} aria-hidden="true" /> Quitar de mi lista</>
                : <><Plus size={18} aria-hidden="true" /> Agregar a mi lista</>}
            </button>
          )}
          <p className={`cg-dialog__state${agotado ? ' is-agotado' : ''}`}>
            {agotado
              ? 'Agotado — pregúntanos por una alternativa'
              : elegido && <><Check size={16} aria-hidden="true" /> Está en tu lista</>}
          </p>
        </div>
      </div>
    </div>
  );
}

// Id de DOM de un control de una línea ("estandar/rojo" → "estandar-rojo").
const idLinea = (prefijo, clave, indice) => `${prefijo}-${clave.replace('/', '-')}-${indice}`;

// Una línea de un color: medida, cantidad (vacía = "por definir") y, si el
// color tiene más de una línea, botón para quitarla.
function LineaColor({ gama, color, clave, indice, linea, otrasMedidas, varias, onCambiar, onQuitar }) {
  const { medida, cantidad } = linea;
  const etiqueta = `${color.nombre} (${color.codigo})`;
  // Con una sola línea se conservan los nombres de TAREA-021; con varias, cada
  // control dice a qué línea o medida pertenece.
  const deLinea = varias ? `, ${medida}` : '';
  const idMedida = idLinea('cg-medida', clave, indice);
  const idCantidad = idLinea('cg-cantidad', clave, indice);
  const cambiarCantidad = (valor) => onCambiar(indice, { cantidad: esCantidadValida(valor) ? valor : null });

  return (
    <div className="cg-row__opts">
      <div className="cg-opt">
        {gama.medidas.length > 1 ? (
          <>
            <label className="cg-opt__label" htmlFor={idMedida}>Medida</label>
            <select
              id={idMedida}
              className="cg-opt__select"
              value={medida}
              aria-label={`Medida de ${etiqueta}${varias ? `, línea ${indice + 1}` : ''}`}
              onChange={(event) => onCambiar(indice, { medida: event.target.value })}
            >
              {/* Las medidas que ya usan otras líneas del color no se pueden repetir. */}
              {gama.medidas.map((m) => (
                <option key={m} value={m} disabled={otrasMedidas.includes(m)}>{m}</option>
              ))}
            </select>
          </>
        ) : (
          <p className="cg-opt__fixed">
            <span className="cg-opt__label">Medida</span> <strong>{medida}</strong>
          </p>
        )}
      </div>
      <div className="cg-opt">
        <label className="cg-opt__label" htmlFor={idCantidad}>Piezas</label>
        {/* "−" usa aria-disabled en 1 para no perder el foco al llegar al mínimo. */}
        <div className="cg-stepper">
          <button
            type="button"
            className="cg-stepper__btn"
            aria-label={`Una pieza menos de ${etiqueta}${deLinea}`}
            aria-disabled={!cantidad || cantidad <= 1}
            onClick={() => cantidad > 1 && cambiarCantidad(cantidad - 1)}
          >
            <Minus size={18} aria-hidden="true" />
          </button>
          <input
            id={idCantidad}
            className="cg-stepper__input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={5}
            placeholder="Por definir"
            aria-label={`Piezas de ${etiqueta}${deLinea}`}
            value={cantidad ?? ''}
            onChange={(event) => cambiarCantidad(parsearCantidad(event.target.value.replace(/\D/g, '')))}
          />
          <button
            type="button"
            className="cg-stepper__btn"
            aria-label={`Una pieza más de ${etiqueta}${deLinea}`}
            onClick={() => esCantidadValida((cantidad ?? 0) + 1) && cambiarCantidad((cantidad ?? 0) + 1)}
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {varias && (
        <button
          type="button"
          className="cg-row__quitar-linea"
          aria-label={`Quitar ${medida} de ${etiqueta}`}
          onClick={() => onQuitar(indice)}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// Medidas de un color de la lista: una o más líneas y "Agregar otra medida".
function LineasColor({ gama, color, clave, lineas, onCambiarLinea, onAgregarMedida, onQuitarLinea }) {
  const varias = lineas.length > 1;
  const hayOtra = siguienteMedida(gama, lineas) !== null;
  return (
    <div className="cg-row__lineas">
      {lineas.map((linea, indice) => (
        <LineaColor
          // Índice como key: los controles son controlados y quitar una línea
          // solo recorre las siguientes.
          key={indice}
          gama={gama}
          color={color}
          clave={clave}
          indice={indice}
          linea={linea}
          varias={varias}
          otrasMedidas={lineas.filter((_, i) => i !== indice).map(({ medida }) => medida)}
          onCambiar={(i, cambios) => onCambiarLinea(gama, clave, i, cambios)}
          onQuitar={(i) => onQuitarLinea(gama, clave, i)}
        />
      ))}
      {hayOtra && (
        <button
          type="button"
          className="cg-row__agregar"
          aria-label={`Agregar otra medida de ${color.nombre} (${color.codigo})`}
          onClick={() => onAgregarMedida(gama, clave)}
        >
          <Plus size={16} aria-hidden="true" /> Agregar otra medida
        </button>
      )}
    </div>
  );
}

// Panel "Mi lista de colores": bottom sheet en móvil y panel lateral desde 768px.
function ListaDialog({
  grupos, total, whatsappHref, onSend, onVer, onQuitar, onQuitarTodos, onCompartir, onClose, bloqueado, propuesta,
  lineasDe, onCambiarLinea, onAgregarMedida, onQuitarLinea, resumen, agotados,
}) {
  const containerRef = useRef(null);
  const closeRef = useRef(null);
  // Con el diálogo de foto abierto encima, Escape solo debe cerrar ese diálogo.
  const handleClose = () => {
    if (!bloqueado) onClose();
  };
  useDialogFocus({ open: true, containerRef, initialFocusRef: closeRef, onClose: handleClose });

  return (
    <div className="cg-sheet-backdrop" onClick={onClose}>
      <div
        ref={containerRef}
        id={LISTA_ID}
        className="cg-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cg-sheet-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cg-sheet__grip" aria-hidden="true" />
        <div className="cg-sheet__head">
          <h2 id="cg-sheet-title" className="font-display">Mi lista de colores ({total})</h2>
          <button ref={closeRef} type="button" className="cg-sheet__close" onClick={onClose} aria-label="Cerrar mi lista">
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="cg-sheet__body">
          {propuesta && (
            <div className="cg-sheet__propuesta">
              <p>
                <strong>Propuesta de Full Party:</strong> revisa las fotos y, si estás de acuerdo, envíanosla por
                WhatsApp. Puedes quitar o agregar colores.
              </p>
              {propuesta.desconocidos && <p className="cg-sheet__desconocidos">{propuesta.desconocidos}</p>}
            </div>
          )}
          {grupos.map(({ gama, colores }) => (
            <section key={gama.slug} className="cg-sheet__group" aria-labelledby={`cg-sheet-gama-${gama.slug}`}>
              <h3 id={`cg-sheet-gama-${gama.slug}`} className="cg-sheet__gama">
                {gama.nombre} <span>· {colores.length}</span>
              </h3>
              <ul className="cg-sheet__list">
                {colores.map((color) => {
                  const clave = claveColor(gama.slug, color.slug);
                  const agotado = agotados.has(color.codigo);
                  return (
                    <li key={clave} className={`cg-row${agotado ? ' is-agotado' : ''}`}>
                      <button
                        type="button"
                        className="cg-row__open"
                        data-lista-key={clave}
                        onClick={() => onVer(gama, color)}
                      >
                        <span className="sr-only">Ver en grande: </span>
                        <img
                          className="cg-row__img"
                          src={imagenColor(gama.slug, color, 320)}
                          width="64"
                          height="64"
                          decoding="async"
                          alt=""
                        />
                        <span className="cg-row__text">
                          <span className="cg-row__name">{color.nombre}</span>
                          <span className="cg-row__meta">Gama {gama.nombre} · {color.codigo}</span>
                          {agotado && <span className="cg-row__agotado">Agotado — pregúntanos por una alternativa</span>}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="cg-row__remove"
                        aria-label={`Quitar ${gama.nombre} ${color.nombre} (${color.codigo})`}
                        onClick={() => onQuitar(clave)}
                      >
                        <Trash2 size={19} aria-hidden="true" />
                      </button>
                      <LineasColor
                        gama={gama}
                        color={color}
                        clave={clave}
                        lineas={lineasDe(gama, clave)}
                        onCambiarLinea={onCambiarLinea}
                        onAgregarMedida={onAgregarMedida}
                        onQuitarLinea={onQuitarLinea}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="cg-sheet__foot">
          <button type="button" className="cg-sheet__clear" onClick={onQuitarTodos}>Quitar todos</button>
          <button type="button" className="cg-sheet__link" onClick={onCompartir}>
            <Link2 size={18} aria-hidden="true" /> Copiar link de esta lista
          </button>
          <a className="cg-bar__send" href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={onSend}>
            <WaIcon size={18} /> Enviar mis colores por WhatsApp
          </a>
          {/* El pie va en column-reverse: el resumen queda arriba del botón de WhatsApp. */}
          {resumen && <p className="cg-sheet__resumen">{resumen}</p>}
        </div>
      </div>
    </div>
  );
}

export default function ColoresGlomex() {
  const location = useLocation();
  const sectionRef = useRef(null);
  const tabRefs = useRef({});
  const barRef = useRef(null);
  const cartRef = useRef(null);
  const stackRef = useRef(null);
  const conteoPrevioRef = useRef(0);
  // Barra de herramientas fija en celular (TAREA-034).
  const toolbarRef = useRef(null);
  const tabsRef = useRef(null);
  const centinelaRef = useRef(null);
  const gridRef = useRef(null);
  const [pegada, setPegada] = useState(false);
  // Fotos (TAREA-035): claves cuya foto de tarjeta ya cargó y gamas ya visitadas.
  const fotosListasRef = useRef(new Set());
  const [altoHeader, setAltoHeader] = useState(0);
  // Color que abrió el diálogo: al cerrar después de navegar, el foco va a la
  // foto del último color visto en lugar de la que lo abrió.
  const abiertoDesdeRef = useRef(null);
  const [propuesta] = useState(leerPropuesta);
  const [gamaActiva, setGamaActiva] = useState(() => gamaInicial(propuesta));
  const [gamasVisitadas, setGamasVisitadas] = useState(() => new Set([gamaActiva]));
  const [busqueda, setBusqueda] = useState('');
  // Es el mismo arreglo de la propuesta hasta que el cliente modifica la lista.
  const [seleccion, setSeleccion] = useState(propuesta.claves);
  // Líneas (medida y cantidad) por clave; sin entrada, una línea de 12". Es el
  // mismo objeto de la propuesta hasta que el cliente cambia alguna. Solo en
  // memoria, como la lista.
  const [lineas, setLineas] = useState(propuesta.lineas);
  const [agotados, setAgotados] = useState(SIN_AGOTADOS);
  const [detalle, setDetalle] = useState(null);
  const [listaAbierta, setListaAbierta] = useState(propuesta.claves.length > 0);
  const propuestaVigente = seleccion === propuesta.claves
    && lineas === propuesta.lineas
    && propuesta.claves.length > 0;
  const [aviso, setAviso] = useState('');
  // Las fotos se montan solo cuando la sección se acerca al viewport: el
  // umbral nativo de loading="lazy" en Chromium es de ~2000px y la sección
  // está más abajo del pliegue.
  const [cerca, setCerca] = useState(false);
  // Compara con tu foto (TAREA-019). La foto vive solo en memoria como object
  // URL: no se sube, no se guarda y se pierde al recargar.
  const fotoInputRef = useRef(null);
  const fotoBotonRef = useRef(null);
  const [fotoPaso, setFotoPaso] = useState(null); // 'tutorial' | 'recorte' | null
  const [fotoArchivo, setFotoArchivo] = useState(null);
  const [foto, setFoto] = useState(null);
  const fotoUrlRef = useRef(null);

  const gama = GAMAS_GLOMEX.find(({ slug }) => slug === gamaActiva) ?? GAMAS_GLOMEX[0];
  // Con texto en el buscador se busca en todas las gamas (TAREA-030); sin
  // texto se ve la gama activa. Cada elemento es { gama, color }.
  const buscando = busqueda.trim() !== '';
  const resultados = useMemo(
    () => (buscando ? buscarColores(GAMAS_GLOMEX, busqueda) : gama.colores.map((color) => ({ gama, color }))),
    [buscando, busqueda, gama],
  );
  // Aviso para lectores de pantalla al agregar con Enter.
  const [anuncioBusqueda, setAnuncioBusqueda] = useState('');
  const elegidos = useMemo(() => new Set(seleccion), [seleccion]);
  const grupos = useMemo(() => agruparPorGama(GAMAS_GLOMEX, seleccion), [seleccion]);
  // Miniaturas de la barra: los últimos colores elegidos, el más reciente encima.
  const miniaturas = useMemo(
    () => seleccion.slice(-MAX_MINIATURAS).reverse().map((clave) => INDICE_COLORES.get(clave)).filter(Boolean),
    [seleccion],
  );

  // La sección se monta después de la navegación (landing lazy), así que el
  // scroll nativo al hash no la encuentra: lo hacemos aquí, con reintentos
  // por si el contenido de arriba cambia de alto al terminar de montar.
  useEffect(() => {
    if (location.hash !== `#${SECTION_ID}`) return undefined;
    const scroll = () => sectionRef.current?.scrollIntoView({ block: 'start' });
    scroll();
    const frame = requestAnimationFrame(scroll);
    const timeout = setTimeout(scroll, 200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    };
  }, [location.hash, location.key]);

  useEffect(() => {
    if (cerca) return undefined;
    if (!sectionRef.current || !('IntersectionObserver' in window)) {
      setCerca(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setCerca(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [cerca]);

  // Colores agotados: se piden cuando la sección se acerca al viewport, sin
  // bloquear el render. Si no se pueden leer, no hay agotados.
  useEffect(() => {
    if (!cerca) return undefined;
    let vigente = true;
    fetchColoresAgotados().then((codigos) => {
      if (vigente && codigos.size > 0) setAgotados(codigos);
    });
    return () => { vigente = false; };
  }, [cerca]);

  // Deja espacio al final de la página para que la barra fija no tape el pie.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('has-colores-bar', seleccion.length > 0);
    return () => root.classList.remove('has-colores-bar');
  }, [seleccion.length]);

  // Sin colores no hay lista: el panel se cierra solo y, como la barra también
  // desaparece, el foco pasa a la pestaña activa (si no hay diálogo de foto).
  // Con el diálogo de foto abierto encima se espera a que se cierre, para que
  // ambos se desmonten juntos y el bloqueo de scroll se restaure en orden.
  useEffect(() => {
    if (seleccion.length > 0 || !listaAbierta || detalle) return;
    setListaAbierta(false);
    requestAnimationFrame(() => tabRefs.current[gamaActiva]?.focus());
  }, [seleccion.length, listaAbierta, detalle, gamaActiva]);

  // Rebote breve de las miniaturas al agregar un color (el CSS lo anula con
  // prefers-reduced-motion).
  useEffect(() => {
    const previo = conteoPrevioRef.current;
    conteoPrevioRef.current = seleccion.length;
    const stack = stackRef.current;
    if (!stack || seleccion.length <= previo) return;
    stack.classList.remove('is-bumping');
    void stack.offsetWidth;
    stack.classList.add('is-bumping');
  }, [seleccion.length]);

  // Alto real de la barra fija, para que el aviso quede siempre encima de ella.
  const hayBarra = seleccion.length > 0;
  useEffect(() => {
    const section = sectionRef.current;
    const bar = barRef.current;
    if (!section) return undefined;
    if (!bar || typeof ResizeObserver === 'undefined') {
      section.style.setProperty('--cg-bar-h', bar ? `${bar.offsetHeight}px` : '0px');
      return undefined;
    }
    const observer = new ResizeObserver(() => section.style.setProperty('--cg-bar-h', `${bar.offsetHeight}px`));
    observer.observe(bar);
    return () => {
      observer.disconnect();
      section.style.setProperty('--cg-bar-h', '0px');
    };
  }, [hayBarra]);

  // Alto real del header público: la barra de gamas se pega justo debajo. La
  // guirnalda de Navidad cuelga por debajo sin cambiar ese alto; se mide aparte
  // para que sus focos queden sobre el fondo opaco de la barra.
  useEffect(() => {
    const section = sectionRef.current;
    const nav = document.querySelector('.lp-main-nav');
    if (!section || !nav) return undefined;
    const medir = () => {
      // Con el menú móvil abierto el header crece; se ignora hasta que se cierre.
      const menu = document.getElementById('public-site-mobile-menu');
      if (menu && !menu.hidden) return;
      const caja = nav.getBoundingClientRect();
      const guirnalda = nav.querySelector('.fp-guirnalda');
      const extra = guirnalda ? Math.max(0, guirnalda.getBoundingClientRect().bottom - caja.bottom) : 0;
      section.style.setProperty('--cg-header-h', `${Math.round(caja.height)}px`);
      section.style.setProperty('--cg-header-extra', `${Math.round(extra)}px`);
      setAltoHeader(Math.round(caja.height));
    };
    medir();
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    resize?.observe(nav);
    // La guirnalda se monta después (lazy) y el menú cambia el atributo hidden.
    const mutation = typeof MutationObserver === 'undefined' ? null : new MutationObserver(medir);
    mutation?.observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    return () => {
      resize?.disconnect();
      mutation?.disconnect();
    };
  }, []);

  // Alto de la barra de gamas, para el scroll-margin del inicio de la cuadrícula.
  useEffect(() => {
    const section = sectionRef.current;
    const toolbar = toolbarRef.current;
    if (!section || !toolbar) return undefined;
    const medir = () => section.style.setProperty('--cg-toolbar-h', `${toolbar.offsetHeight}px`);
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(medir);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  // "Pegada": el centinela (justo arriba de la barra) ya pasó por debajo del
  // header. Solo cambia la sombra de la barra. Se mide en scroll (con rAF) y no
  // con IntersectionObserver: un salto largo (link a #colores, "Siguiente gama")
  // lleva el centinela de abajo a arriba del viewport sin que el observer avise.
  useEffect(() => {
    const centinela = centinelaRef.current;
    if (!centinela) return undefined;
    let frame = 0;
    const medir = () => {
      frame = 0;
      setPegada(centinela.getBoundingClientRect().top < altoHeader);
    };
    const programar = () => {
      if (!frame) frame = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', programar);
      window.removeEventListener('resize', programar);
    };
  }, [altoHeader]);

  // Precarga en momentos libres las fotos de la gama siguiente a la activa
  // (TAREA-035), cuando la sección ya está cerca y sin búsqueda.
  useEffect(() => {
    if (!cerca) return;
    const proxima = siguienteGama(GAMAS_GLOMEX, gamaActiva);
    if (proxima && !gamasVisitadas.has(proxima.slug)) precargarImagenes(fotosDeGama(proxima));
  }, [cerca, gamaActiva, gamasVisitadas]);

  // La pestaña activa siempre a la vista dentro de su fila con scroll
  // horizontal (celular). Se calcula a mano para no mover la página en vertical.
  useEffect(() => {
    const fila = tabsRef.current;
    const tab = tabRefs.current[gamaActiva];
    if (!fila || !tab || fila.scrollWidth <= fila.clientWidth) return;
    const left = desplazamientoCentrado({
      inicio: tab.offsetLeft - fila.offsetLeft,
      ancho: tab.offsetWidth,
      anchoVisible: fila.clientWidth,
      anchoTotal: fila.scrollWidth,
    });
    if (Math.abs(fila.scrollLeft - left) < 1) return;
    if (typeof fila.scrollTo === 'function') fila.scrollTo({ left, behavior: comportamientoScroll() });
    else fila.scrollLeft = left;
  }, [gamaActiva]);

  useEffect(() => {
    if (detalle) return;
    const ultimo = abiertoDesdeRef.current;
    abiertoDesdeRef.current = null;
    if (!ultimo) return;
    if (ultimo.navegado) {
      const atributo = ultimo.desdeLista ? 'data-lista-key' : 'data-color-key';
      // Puede haber una copia oculta en la cuadrícula de otra gama visitada.
      [...(sectionRef.current?.querySelectorAll(`[${atributo}="${ultimo.clave}"]`) ?? [])]
        .find((el) => el.getClientRects().length > 0)?.focus();
    }
    // Si el elemento que abrió el diálogo ya no existe (se quitó ese color de
    // la lista), el foco no se pierde en <body>: va al panel si sigue abierto
    // o a la pestaña activa.
    if (document.activeElement === document.body || !document.activeElement) {
      (document.getElementById(LISTA_ID) ?? tabRefs.current[gamaActiva])?.focus();
    }
  }, [detalle]);

  useEffect(() => {
    if (!aviso) return undefined;
    const timeout = setTimeout(() => setAviso(''), 4000);
    return () => clearTimeout(timeout);
  }, [aviso]);

  // Al abrir un link de propuesta: analytics y aviso de códigos que no existen.
  // Si la lista se abrió sola, el aviso va dentro del panel.
  useEffect(() => {
    if (!propuesta.presente) return;
    trackEvent('colores_propuesta_abierta', {
      color_count: propuesta.claves.length,
      desconocidos: propuesta.desconocidos.length,
    });
    if (propuesta.claves.length === 0 && propuesta.desconocidos.length > 0) {
      setAviso(textoCodigosDesconocidos(propuesta.desconocidos));
    }
  }, [propuesta]);

  // Cuando el cliente modifica la lista, ?colores= sale de la URL para que
  // recargar no restaure la propuesta original encima de sus cambios.
  useEffect(() => {
    if (seleccion === propuesta.claves && lineas === propuesta.lineas) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('colores')) return;
    url.searchParams.delete('colores');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [seleccion, lineas, propuesta]);

  // La URL de la foto se libera al cambiarla, quitarla o salir de la landing.
  useEffect(() => () => {
    if (fotoUrlRef.current) URL.revokeObjectURL(fotoUrlRef.current);
  }, []);

  const elegirFoto = () => fotoInputRef.current?.click();

  const abrirComparaFoto = () => {
    if (tutorialFotoVisto()) {
      elegirFoto();
      return;
    }
    marcarTutorialFotoVisto();
    setFotoPaso('tutorial');
    trackEvent('colores_foto_tutorial', { origen: 'primera_vez' });
  };

  const verTutorialFoto = () => {
    marcarTutorialFotoVisto();
    setFotoPaso('tutorial');
    trackEvent('colores_foto_tutorial', { origen: 'ayuda' });
  };

  const enfocarBotonFoto = () => requestAnimationFrame(() => {
    if (document.activeElement === document.body || !document.activeElement) fotoBotonRef.current?.focus();
  });

  const handleFotoElegida = (event) => {
    const archivo = event.target.files?.[0];
    // Se limpia para poder volver a elegir el mismo archivo.
    event.target.value = '';
    if (!archivo) return;
    setFotoArchivo(archivo);
    setFotoPaso('recorte');
  };

  const fotoLista = ({ url, recortada }) => {
    if (fotoUrlRef.current) URL.revokeObjectURL(fotoUrlRef.current);
    fotoUrlRef.current = url;
    setFoto(url);
    setFotoPaso(null);
    setFotoArchivo(null);
    // Sin datos de la imagen: solo si se recortó.
    trackEvent('colores_foto_subida', { recortada });
    enfocarBotonFoto();
  };

  const quitarFoto = () => {
    if (fotoUrlRef.current) URL.revokeObjectURL(fotoUrlRef.current);
    fotoUrlRef.current = null;
    setFoto(null);
    trackEvent('colores_foto_quitada');
    requestAnimationFrame(() => fotoBotonRef.current?.focus());
  };

  const cambiarGama = useCallback((slug, { focus = false } = {}) => {
    setGamaActiva(slug);
    setGamasVisitadas((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
    // La fila de pestañas se recorre sola (efecto de gamaActiva): sin scroll al enfocar.
    if (focus) tabRefs.current[slug]?.focus({ preventScroll: true });
    const url = new URL(window.location.href);
    url.searchParams.set('gama', slug);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  // Una foto de tarjeta que ya cargó: sin fade y, si se vuelve a montar, sin lazy.
  const marcarFotoLista = (clave, img) => {
    fotosListasRef.current.add(clave);
    img.classList.add('is-cargada');
  };

  // Tocar o enfocar un chip adelanta las fotos de esa gama (si ya se visitó,
  // su cuadrícula sigue montada y no hace falta).
  const precargarGama = (slug) => {
    const destino = GAMAS_GLOMEX.find((g) => g.slug === slug);
    if (destino && !gamasVisitadas.has(slug)) precargarImagenes(fotosDeGama(destino), { primero: true });
  };

  // Al cambiar de gama o de búsqueda, si el inicio de la cuadrícula quedó
  // arriba (o debajo de la barra fija), se sube hasta él. En celular queda justo
  // debajo de la barra (scroll-margin-top en CSS); en escritorio, donde la barra
  // no es fija, se sube hasta las pestañas. Se espera al siguiente frame para
  // medir con la cuadrícula ya pintada.
  const subirAlInicio = useCallback(() => requestAnimationFrame(() => {
    const grid = gridRef.current;
    const toolbar = toolbarRef.current;
    if (!grid || !toolbar) return;
    const movil = window.matchMedia?.(MOVIL).matches ?? false;
    // En celular, el borde inferior de la barra fija; en escritorio, el del header.
    const limite = movil ? toolbar.getBoundingClientRect().bottom : altoHeader;
    if (grid.getBoundingClientRect().top >= limite) return;
    (movil ? grid : toolbar).scrollIntoView({ block: 'start', behavior: comportamientoScroll() });
  }), [altoHeader]);

  // Tocar una pestaña durante una búsqueda la borra y muestra esa gama.
  const elegirPestana = (slug, opciones) => {
    setBusqueda('');
    cambiarGama(slug, opciones);
    subirAlInicio();
  };

  // "Siguiente gama" / "Gama anterior" al final de la cuadrícula. El foco pasa
  // a la pestaña (sin mover la página) porque la vista sube hasta allá.
  const irAGama = (slug) => {
    cambiarGama(slug);
    tabRefs.current[slug]?.focus({ preventScroll: true });
    subirAlInicio();
  };

  const limpiarBusqueda = () => {
    setBusqueda('');
    setAnuncioBusqueda('');
    document.getElementById(BUSCADOR_ID)?.focus({ preventScroll: true });
    subirAlInicio();
  };

  // Enter agrega el color si hay exactamente un resultado y no está agotado.
  const handleBuscadorKeyDown = (event) => {
    if (event.key === 'Escape' && busqueda) {
      event.preventDefault();
      limpiarBusqueda();
      return;
    }
    if (event.key !== 'Enter' || !buscando) return;
    event.preventDefault();
    if (resultados.length !== 1) return;
    const { gama: g, color } = resultados[0];
    const clave = claveColor(g.slug, color.slug);
    if (elegidos.has(clave)) {
      setAnuncioBusqueda(`${color.nombre} ya está en tu lista`);
    } else if (agotados.has(color.codigo)) {
      setAnuncioBusqueda(`${color.nombre} está agotado`);
    } else {
      toggleColor(clave);
      setAnuncioBusqueda(`${color.nombre} agregado`);
    }
  };

  const handleTabKeyDown = (event) => {
    const index = GAMAS_GLOMEX.findIndex(({ slug }) => slug === gamaActiva);
    const last = GAMAS_GLOMEX.length - 1;
    const destino = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (destino === undefined) return;
    event.preventDefault();
    elegirPestana(GAMAS_GLOMEX[destino].slug, { focus: true });
  };

  const toggleColor = useCallback((clave) => {
    setSeleccion((prev) => (prev.includes(clave) ? prev.filter((c) => c !== clave) : [...prev, clave]));
    // Al quitar un color se olvidan sus medidas y cantidades.
    setLineas((prev) => {
      if (!(clave in prev)) return prev;
      const { [clave]: _quitado, ...resto } = prev;
      return resto;
    });
  }, []);

  const lineasDe = useCallback((g, clave) => resolverLineas(g, lineas[clave]), [lineas]);

  // Lleva el foco a un control de una línea después de que React la pinte.
  const enfocarLinea = (clave, indice) => requestAnimationFrame(() => {
    const destino = document.getElementById(idLinea('cg-medida', clave, indice))
      ?? document.getElementById(idLinea('cg-cantidad', clave, indice));
    destino?.focus();
  });

  const cambiarLinea = useCallback((g, clave, indice, cambios) => {
    setLineas((prev) => ({
      ...prev,
      [clave]: resolverLineas(g, prev[clave]).map((linea, i) => (i === indice ? { ...linea, ...cambios } : linea)),
    }));
  }, []);

  // "+ Agregar otra medida": la siguiente medida de la gama que el color no usa.
  const agregarMedida = (g, clave) => {
    const actuales = resolverLineas(g, lineas[clave]);
    const medida = siguienteMedida(g, actuales);
    if (!medida) return;
    setLineas((prev) => ({ ...prev, [clave]: [...actuales, { medida, cantidad: null }] }));
    enfocarLinea(clave, actuales.length);
  };

  // Quitar la última línea quita el color (igual que el botón de basura).
  const quitarLinea = (g, clave, indice) => {
    const actuales = resolverLineas(g, lineas[clave]);
    if (actuales.length <= 1) {
      toggleColor(clave);
      return;
    }
    setLineas((prev) => ({ ...prev, [clave]: actuales.filter((_, i) => i !== indice) }));
    enfocarLinea(clave, Math.max(0, indice - 1));
  };

  const compartir = async () => {
    const url = linkDeGama(gama.slug);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Catálogo de colores Glomex', text: `Colores ${gama.nombre} de globos Glomex`, url });
        trackEvent('colores_share', { method: 'share', gama: gama.slug });
      } catch {
        // El cliente canceló el diálogo de compartir.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setAviso(`Link de la gama ${gama.nombre} copiado.`);
      trackEvent('colores_share', { method: 'clipboard', gama: gama.slug });
    } catch {
      setAviso(`No se pudo copiar. Link: ${url}`);
    }
  };

  const compartirLista = async () => {
    const url = construirLinkColores(
      window.location.origin,
      entradasLinkColores(GAMAS_GLOMEX, grupos.flatMap(({ gama: g, colores: delaGama }) => (
        delaGama.map((color) => claveColor(g.slug, color.slug))
      )), lineas),
    );
    const conteo = seleccion.length;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Mi lista de colores Glomex', url });
        trackEvent('colores_lista_compartida', { method: 'share', color_count: conteo });
      } catch {
        // El cliente canceló el diálogo de compartir.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Link copiado');
      trackEvent('colores_lista_compartida', { method: 'clipboard', color_count: conteo });
    } catch {
      setAviso(`No se pudo copiar. Link: ${url}`);
    }
  };

  // El mensaje sale agrupado por gama en el orden del catálogo, igual que el
  // panel: una línea por color y medida, en el orden de las medidas de la gama.
  const lineasMensaje = grupos.flatMap(({ gama: g, colores: delaGama }) => delaGama.flatMap(({ slug, nombre, codigo }) => (
    ordenarLineas(g, lineas[claveColor(g.slug, slug)]).map((linea) => ({
      gama: g.nombre,
      gamaSlug: g.slug,
      nombre,
      codigo,
      ...linea,
      agotado: agotados.has(codigo),
    }))
  )));
  const mensaje = construirMensajeColores(lineasMensaje);
  // Resumen del pie solo cuando algún color tiene más de una medida.
  const resumenLineas = lineasMensaje.length > seleccion.length
    ? textoResumenLineas(seleccion.length, lineasMensaje.length)
    : '';
  const whatsappHref = buildContactWhatsAppUrl(mensaje);
  const totalGamas = grupos.length;
  // Además del evento general, uno por línea (color y medida) para el reporte de colores más pedidos.
  const trackEnvio = () => {
    trackEvent('colores_whatsapp_click', { color_count: seleccion.length, gama_count: totalGamas });
    lineasMensaje.forEach(({ codigo, gamaSlug, medida, cantidad }) => {
      trackEvent('colores_color_enviado', parametrosColorEnviado({ codigo, gama: gamaSlug, medida, cantidad }));
    });
  };
  const extra = seleccion.length - miniaturas.length;
  const proximaGama = siguienteGama(GAMAS_GLOMEX, gama.slug);
  const anteriorGama = gamaAnterior(GAMAS_GLOMEX, gama.slug);

  // Tarjeta de un color. Con `conGama` (búsqueda) dice su gama ("Chrome · CH-33").
  const renderTarjeta = (g, color, conGama) => {
    const clave = claveColor(g.slug, color.slug);
    const elegido = elegidos.has(clave);
    const agotado = agotados.has(color.codigo);
    const lista = fotosListasRef.current.has(clave);
    return (
      <li key={clave} className={`cg-card${elegido ? ' is-selected' : ''}${agotado ? ' is-agotado' : ''}`}>
        <button
          type="button"
          className="cg-card__photo"
          data-color-key={clave}
          // Al tocar o pulsar, la foto grande (480) empieza a bajar antes del clic.
          onPointerDown={() => precargarImagenes([{ src: imagenColor(g.slug, color) }], { primero: true })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') precargarImagenes([{ src: imagenColor(g.slug, color) }], { primero: true });
          }}
          onClick={() => {
            abiertoDesdeRef.current = { clave, navegado: false };
            setDetalle({ gama: g, color });
          }}
        >
          <span className="sr-only">Ver en grande: </span>
          {cerca ? (
            <img
              // Fondo neutro mientras carga y fade-in al cargar (sin fade con
              // reduced-motion). Una foto que ya cargó se monta sin fade ni lazy.
              ref={(img) => { if (img?.complete && img.naturalWidth > 0) marcarFotoLista(clave, img); }}
              className={lista ? 'is-cargada' : undefined}
              src={imagenColor(g.slug, color)}
              srcSet={srcSetColor(g.slug, color)}
              sizes={SIZES_TARJETA}
              width="480"
              height="480"
              loading={lista ? 'eager' : 'lazy'}
              decoding="async"
              onLoad={(event) => marcarFotoLista(clave, event.currentTarget)}
              onError={(event) => marcarFotoLista(clave, event.currentTarget)}
              alt={`Globo Glomex ${color.nombre}, gama ${g.nombre}`}
            />
          ) : (
            <span className="cg-card__placeholder">
              <span className="sr-only">{`Globo Glomex ${color.nombre}, gama ${g.nombre}`}</span>
            </span>
          )}
        </button>
        {agotado && !elegido ? (
          // Agotado: no se puede agregar. Si ya estaba en la lista
          // (link de propuesta) se deja el botón para poder quitarlo.
          <button
            type="button"
            className="cg-card__pick"
            disabled
            aria-label={`${color.nombre} (${color.codigo}), agotado`}
          >
            <Plus size={20} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="cg-card__pick"
            aria-pressed={elegido}
            aria-label={`Elegir ${color.nombre} (${color.codigo})`}
            onClick={() => toggleColor(clave)}
          >
            {elegido ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
          </button>
        )}
        <div className="cg-card__info">
          <span className="cg-card__name">{color.nombre}</span>
          {/* En celular, si no cabe se recorta el nombre de la gama, nunca el código. */}
          <span className="cg-code">
            {conGama && <span className="cg-code__gama">{`${g.nombre} · `}</span>}
            <span className="cg-code__codigo">{color.codigo}</span>
          </span>
          {agotado && <span className="cg-card__agotado">Agotado</span>}
          {elegido && <span className="cg-card__badge" aria-hidden="true"><Check size={12} strokeWidth={3} /> Elegido</span>}
        </div>
      </li>
    );
  };

  return (
    <section id={SECTION_ID} ref={sectionRef} className="cg-section px-5 py-14" aria-labelledby="colores-title">
      <div className="max-w-5xl mx-auto">
        <Reveal>
          <SectionTitle
            eyebrow="Globos Glomex"
            title={<span id="colores-title">Catálogo de colores</span>}
            subtitle="Toca el + de cada color que necesites y mándanos tu lista por WhatsApp."
          />
        </Reveal>

        <div ref={centinelaRef} className="cg-toolbar__centinela" aria-hidden="true" />
        <div ref={toolbarRef} className={`cg-toolbar${pegada ? ' is-pegada' : ''}`}>
          <div ref={tabsRef} className={`cg-tabs${buscando ? ' is-buscando' : ''}`} role="tablist" aria-label="Gamas de color">
            {GAMAS_GLOMEX.map(({ slug, nombre, colores: delaGama }) => {
              const activa = slug === gamaActiva;
              return (
                <button
                  key={slug}
                  ref={(el) => { tabRefs.current[slug] = el; }}
                  type="button"
                  role="tab"
                  id={`colores-tab-${slug}`}
                  aria-selected={activa}
                  aria-controls={PANEL_ID}
                  tabIndex={activa ? 0 : -1}
                  className="cg-tab"
                  onClick={() => elegirPestana(slug)}
                  onKeyDown={handleTabKeyDown}
                  onPointerDown={() => precargarGama(slug)}
                  onFocus={() => precargarGama(slug)}
                >
                  {nombre}<span className="cg-tab__count"> · {delaGama.length}</span>
                </button>
              );
            })}
          </div>
          <div className="cg-search">
            <Search size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor={BUSCADOR_ID}>Buscar cualquier color en todas las gamas</label>
            <input
              id={BUSCADOR_ID}
              type="search"
              value={busqueda}
              onChange={(event) => {
                setBusqueda(event.target.value);
                setAnuncioBusqueda('');
                subirAlInicio();
              }}
              onKeyDown={handleBuscadorKeyDown}
              placeholder="Busca un color (rojo, CH-33)"
              autoComplete="off"
              enterKeyHint="search"
            />
            {busqueda && (
              <button type="button" className="cg-search__clear" onClick={limpiarBusqueda} aria-label="Borrar búsqueda">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div id={PANEL_ID} role="tabpanel" aria-labelledby={`colores-tab-${gama.slug}`} className={`cg-panel${foto ? ' has-foto' : ''}`}>
          <div className="cg-panel__head">
            {buscando ? (
              <p className="cg-medidas">
                <strong>Resultados en todas las gamas ({resultados.length})</strong>
              </p>
            ) : (
              <p className="cg-medidas">
                <strong>Medidas:</strong> {gama.medidas.join(' ')}
              </p>
            )}
            {/* Durante una búsqueda no hay una gama a la vista que compartir. */}
            {!buscando && (
              // En celular solo se ve el ícono; el nombre accesible es el mismo.
              <button type="button" className="cg-share" onClick={compartir} aria-label="Compartir esta gama">
                <Share2 size={17} aria-hidden="true" /> <span className="cg-share__texto">Compartir esta gama</span>
              </button>
            )}
          </div>

          <div className="cg-foto-acciones">
            <button ref={fotoBotonRef} type="button" className="cg-foto-btn" onClick={abrirComparaFoto}>
              <ImagePlus size={18} aria-hidden="true" /> Compara con tu foto
            </button>
            <button type="button" className="cg-foto-ayuda" onClick={verTutorialFoto}>¿Cómo funciona?</button>
            <input
              ref={fotoInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleFotoElegida}
            />
          </div>

          {foto && (
            <Suspense fallback={null}>
              <ComparaFotoFija url={foto} sectionRef={sectionRef} onQuitar={quitarFoto} onCambiar={elegirFoto} />
            </Suspense>
          )}

          <p className="sr-only" role="status" aria-live="polite">
            {buscando ? `${resultados.length} colores encontrados en todas las gamas` : ''}
          </p>
          <p className="sr-only" role="status" aria-live="assertive">{anuncioBusqueda}</p>

          {/* Búsqueda: resultados de todas las gamas. */}
          {buscando && (resultados.length > 0 ? (
            <ul ref={gridRef} className="cg-grid">
              {resultados.map(({ gama: g, color }) => renderTarjeta(g, color, true))}
            </ul>
          ) : (
            <div ref={gridRef} className="cg-empty">
              <p>No encontramos “{busqueda.trim()}” en ninguna gama. Revisa el nombre o pregúntanos por WhatsApp.</p>
            </div>
          ))}
          {/* Una cuadrícula por gama visitada: al volver a una gama sus fotos ya
              están montadas y no se piden de nuevo (TAREA-035). Las demás se ocultan. */}
          {GAMAS_GLOMEX.filter(({ slug }) => gamasVisitadas.has(slug)).map((g) => {
            const visible = !buscando && g.slug === gama.slug;
            return (
              <ul
                key={g.slug}
                ref={visible ? gridRef : undefined}
                className="cg-grid"
                data-gama={g.slug}
                hidden={!visible}
              >
                {g.colores.map((color) => renderTarjeta(g, color, false))}
              </ul>
            );
          })}

          {!buscando && (
            <nav className="cg-gama-nav" aria-label="Otras gamas">
              {anteriorGama && (
                <button
                  type="button"
                  className="cg-gama-nav__btn cg-gama-nav__btn--prev"
                  aria-label={`Gama anterior: ${anteriorGama.nombre}`}
                  onClick={() => irAGama(anteriorGama.slug)}
                >
                  <ChevronLeft size={20} aria-hidden="true" /> <span className="cg-gama-nav__prev-texto">Gama anterior</span>
                </button>
              )}
              <button
                type="button"
                className="cg-gama-nav__btn cg-gama-nav__btn--next"
                onClick={() => irAGama((proximaGama ?? GAMAS_GLOMEX[0]).slug)}
              >
                {proximaGama ? (
                  <span>Siguiente gama: <strong>{proximaGama.nombre}</strong> · {proximaGama.colores.length}</span>
                ) : (
                  <span>Volver a <strong>{GAMAS_GLOMEX[0].nombre}</strong></span>
                )}
                {proximaGama ? <ChevronRight size={20} aria-hidden="true" /> : <ChevronUp size={20} aria-hidden="true" />}
              </button>
            </nav>
          )}

          <p className="cg-note">
            El tono puede variar ligeramente según tu pantalla. Si tienes duda, pregúntanos por WhatsApp.
          </p>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {seleccion.length > 0 ? `${textoConteo(seleccion.length)} en tu lista` : ''}
      </p>
      {/* Con el panel abierto el aviso va arriba, para no tapar sus botones. */}
      <p className={`cg-toast${listaAbierta ? ' cg-toast--top' : ''}`} role="status" aria-live="polite">{aviso}</p>

      {seleccion.length > 0 && (
        <div ref={barRef} className="cg-bar" role="region" aria-label="Tu lista de colores">
          <div className="cg-bar__main">
            <button
              ref={cartRef}
              type="button"
              className="cg-cart"
              aria-haspopup="dialog"
              aria-expanded={listaAbierta}
              aria-controls={listaAbierta ? LISTA_ID : undefined}
              onClick={() => setListaAbierta(true)}
            >
              <span ref={stackRef} className="cg-cart__stack" aria-hidden="true">
                {miniaturas.map(({ gama: g, color }) => (
                  <img
                    key={claveColor(g.slug, color.slug)}
                    className="cg-cart__thumb"
                    src={imagenColor(g.slug, color, 320)}
                    width="36"
                    height="36"
                    decoding="async"
                    alt=""
                  />
                ))}
                {extra > 0 && <span className="cg-cart__more">+{extra}</span>}
              </span>
              <span className="cg-cart__text">
                <span className="cg-cart__count">{textoConteo(seleccion.length)}</span>
                <span className="cg-cart__cta">
                  Ver mi lista <ChevronUp size={16} aria-hidden="true" />
                </span>
              </span>
            </button>
            <a className="cg-bar__send" href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={trackEnvio}>
              <WaIcon size={18} /> Enviar mis colores por WhatsApp
            </a>
          </div>
        </div>
      )}

      {detalle && (
        <ColorDialog
          detalle={detalle}
          lista={detalle.desdeLista
            ? (grupos.find(({ gama: g }) => g.slug === detalle.gama.slug)?.colores ?? [])
            // Desde la cuadrícula: los colores visibles de la misma gama.
            : resultados.filter(({ gama: g }) => g.slug === detalle.gama.slug).map(({ color }) => color)}
          onNavigate={(color) => {
            const clave = claveColor(detalle.gama.slug, color.slug);
            if (abiertoDesdeRef.current) abiertoDesdeRef.current = { ...abiertoDesdeRef.current, clave, navegado: true };
            setDetalle({ ...detalle, color });
          }}
          elegido={elegidos.has(claveColor(detalle.gama.slug, detalle.color.slug))}
          agotado={agotados.has(detalle.color.codigo)}
          foto={foto}
          onToggle={() => toggleColor(claveColor(detalle.gama.slug, detalle.color.slug))}
          onClose={() => setDetalle(null)}
        />
      )}

      {fotoPaso && (
        <Suspense fallback={null}>
          {fotoPaso === 'tutorial' && (
            <ComparaFotoTutorial
              onSubir={() => {
                setFotoPaso(null);
                elegirFoto();
              }}
              onCerrar={() => setFotoPaso(null)}
            />
          )}
          {fotoPaso === 'recorte' && fotoArchivo && (
            <ComparaFotoRecorte
              archivo={fotoArchivo}
              onListo={fotoLista}
              onCancelar={() => {
                setFotoPaso(null);
                setFotoArchivo(null);
                enfocarBotonFoto();
              }}
            />
          )}
        </Suspense>
      )}

      {/* Va después del diálogo de foto: al desmontarse juntos, el panel restaura
          el scroll al final (useDialogFocus guarda el overflow previo). */}
      {listaAbierta && (seleccion.length > 0 || detalle) && (
        <ListaDialog
          grupos={grupos}
          total={seleccion.length}
          whatsappHref={whatsappHref}
          onSend={trackEnvio}
          bloqueado={Boolean(detalle)}
          onVer={(g, color) => {
            abiertoDesdeRef.current = { clave: claveColor(g.slug, color.slug), navegado: false, desdeLista: true };
            setDetalle({ gama: g, color, desdeLista: true });
          }}
          onQuitar={toggleColor}
          onQuitarTodos={() => {
            setSeleccion([]);
            setLineas({});
          }}
          lineasDe={lineasDe}
          onCambiarLinea={cambiarLinea}
          onAgregarMedida={agregarMedida}
          onQuitarLinea={quitarLinea}
          resumen={resumenLineas}
          agotados={agotados}
          onCompartir={compartirLista}
          propuesta={propuestaVigente
            ? { desconocidos: textoCodigosDesconocidos(propuesta.desconocidos) }
            : null}
          onClose={() => {
            setListaAbierta(false);
            // Si el panel se abrió solo (link de propuesta), no había foco previo
            // al cual volver: el foco va al botón de la barra.
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) cartRef.current?.focus();
            });
          }}
        />
      )}
    </section>
  );
}
