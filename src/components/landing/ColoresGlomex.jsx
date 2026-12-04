import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Link2, Plus, Search, Share2, X, ChevronUp, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import SectionTitle from './SectionTitle';
import Reveal from './Reveal';
import { WaIcon } from '../icons/SocialIcons';
import { GAMAS_GLOMEX, imagenColor } from '../../data/coloresGlomex';
import { buildContactWhatsAppUrl } from '../../data/siteContact';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { trackEvent } from '../../utils/analytics';
import {
  agruparPorGama,
  claveColor,
  codigosDeClaves,
  coincidenciasEnOtrasGamas,
  construirLinkColores,
  construirMensajeColores,
  filtrarColores,
  parsearCodigosColores,
  resolverGama,
  textoCodigosDesconocidos,
} from '../../utils/coloresMensaje';
import './ColoresGlomex.css';

const SECTION_ID = 'colores';
const PANEL_ID = 'colores-panel';
const LISTA_ID = 'colores-lista';
// Miniaturas visibles en el botón de la barra antes del "+N".
const MAX_MINIATURAS = 3;

// Índice clave → { gama, color } para las miniaturas de la barra.
const INDICE_COLORES = new Map(
  GAMAS_GLOMEX.flatMap((gama) => gama.colores.map((color) => [claveColor(gama.slug, color.slug), { gama, color }])),
);

const PROPUESTA_VACIA = { claves: [], desconocidos: [], presente: false };

// Link de propuesta (?colores=CH-33,RE-21): el equipo arma la lista y el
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

function ColorDialog({ detalle, lista, elegido, onToggle, onNavigate, onClose }) {
  const containerRef = useRef(null);
  const closeRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  useDialogFocus({ open: true, containerRef, initialFocusRef: closeRef, onClose });
  const { gama, color } = detalle;
  const index = lista.findIndex(({ slug }) => slug === color.slug);
  const anterior = index > 0 ? lista[index - 1] : null;
  const siguiente = index >= 0 && index < lista.length - 1 ? lista[index + 1] : null;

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
        <img
          key={color.slug}
          className="cg-dialog__img"
          src={imagenColor(gama.slug, color)}
          width="480"
          height="480"
          decoding="async"
          alt={`Globo Glomex ${color.nombre}, gama ${gama.nombre}`}
        />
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
          <p className="cg-dialog__state">
            {elegido && <><Check size={16} aria-hidden="true" /> Está en tu lista</>}
          </p>
        </div>
      </div>
    </div>
  );
}

// Panel "Mi lista de colores": bottom sheet en móvil y panel lateral desde 768px.
function ListaDialog({
  grupos, total, whatsappHref, onSend, onVer, onQuitar, onQuitarTodos, onCompartir, onClose, bloqueado, propuesta,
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
                  return (
                    <li key={clave} className="cg-row">
                      <button
                        type="button"
                        className="cg-row__open"
                        data-lista-key={clave}
                        onClick={() => onVer(gama, color)}
                      >
                        <span className="sr-only">Ver en grande: </span>
                        <img
                          className="cg-row__img"
                          src={imagenColor(gama.slug, color)}
                          width="64"
                          height="64"
                          decoding="async"
                          alt=""
                        />
                        <span className="cg-row__text">
                          <span className="cg-row__name">{color.nombre}</span>
                          <span className="cg-row__meta">Gama {gama.nombre} · {color.codigo}</span>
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
  // Color que abrió el diálogo: al cerrar después de navegar, el foco va a la
  // foto del último color visto en lugar de la que lo abrió.
  const abiertoDesdeRef = useRef(null);
  const [propuesta] = useState(leerPropuesta);
  const [gamaActiva, setGamaActiva] = useState(() => gamaInicial(propuesta));
  const [busqueda, setBusqueda] = useState('');
  // Es el mismo arreglo de la propuesta hasta que el cliente modifica la lista.
  const [seleccion, setSeleccion] = useState(propuesta.claves);
  const [detalle, setDetalle] = useState(null);
  const [listaAbierta, setListaAbierta] = useState(propuesta.claves.length > 0);
  const propuestaVigente = seleccion === propuesta.claves && propuesta.claves.length > 0;
  const [aviso, setAviso] = useState('');
  // Las fotos se montan solo cuando la sección se acerca al viewport: el
  // umbral nativo de loading="lazy" en Chromium es de ~2000px y la sección
  // está más abajo del pliegue.
  const [cerca, setCerca] = useState(false);

  const gama = GAMAS_GLOMEX.find(({ slug }) => slug === gamaActiva) ?? GAMAS_GLOMEX[0];
  const colores = useMemo(() => filtrarColores(gama.colores, busqueda), [gama, busqueda]);
  const elegidos = useMemo(() => new Set(seleccion), [seleccion]);
  const grupos = useMemo(() => agruparPorGama(GAMAS_GLOMEX, seleccion), [seleccion]);
  // Miniaturas de la barra: los últimos colores elegidos, el más reciente encima.
  const miniaturas = useMemo(
    () => seleccion.slice(-MAX_MINIATURAS).reverse().map((clave) => INDICE_COLORES.get(clave)).filter(Boolean),
    [seleccion],
  );
  const otrasGamas = useMemo(
    () => (colores.length === 0 ? coincidenciasEnOtrasGamas(GAMAS_GLOMEX, busqueda, gama.slug) : []),
    [colores.length, busqueda, gama.slug],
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

  useEffect(() => {
    if (detalle) return;
    const ultimo = abiertoDesdeRef.current;
    abiertoDesdeRef.current = null;
    if (!ultimo) return;
    if (ultimo.navegado) {
      const atributo = ultimo.desdeLista ? 'data-lista-key' : 'data-color-key';
      sectionRef.current?.querySelector(`[${atributo}="${ultimo.clave}"]`)?.focus();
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
    if (seleccion === propuesta.claves) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('colores')) return;
    url.searchParams.delete('colores');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [seleccion, propuesta]);

  const cambiarGama = useCallback((slug, { focus = false } = {}) => {
    setGamaActiva(slug);
    if (focus) tabRefs.current[slug]?.focus();
    const url = new URL(window.location.href);
    url.searchParams.set('gama', slug);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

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
    cambiarGama(GAMAS_GLOMEX[destino].slug, { focus: true });
  };

  const toggleColor = useCallback((clave) => {
    setSeleccion((prev) => (prev.includes(clave) ? prev.filter((c) => c !== clave) : [...prev, clave]));
  }, []);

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
      codigosDeClaves(GAMAS_GLOMEX, grupos.flatMap(({ gama: g, colores: delaGama }) => (
        delaGama.map((color) => claveColor(g.slug, color.slug))
      ))),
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

  // El mensaje sale agrupado por gama en el orden del catálogo, igual que el panel.
  const mensaje = construirMensajeColores(grupos.flatMap(({ gama: g, colores: delaGama }) => (
    delaGama.map(({ nombre, codigo }) => ({ gama: g.nombre, nombre, codigo }))
  )));
  const whatsappHref = buildContactWhatsAppUrl(mensaje);
  const totalGamas = grupos.length;
  const trackEnvio = () => trackEvent('colores_whatsapp_click', { color_count: seleccion.length, gama_count: totalGamas });
  const extra = seleccion.length - miniaturas.length;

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

        <div className="cg-toolbar">
          <div className="cg-tabs" role="tablist" aria-label="Gamas de color">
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
                  onClick={() => cambiarGama(slug)}
                  onKeyDown={handleTabKeyDown}
                >
                  {nombre}<span className="cg-tab__count"> · {delaGama.length}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div id={PANEL_ID} role="tabpanel" aria-labelledby={`colores-tab-${gama.slug}`} className="cg-panel">
          <div className="cg-panel__head">
            <p className="cg-medidas">
              <strong>Medidas:</strong> {gama.medidas.join(' ')}
            </p>
            <button type="button" className="cg-share" onClick={compartir}>
              <Share2 size={17} aria-hidden="true" /> Compartir esta gama
            </button>
          </div>

          <label className="cg-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Buscar color en la gama {gama.nombre}</span>
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder={`Buscar en ${gama.nombre} (ej. ${gama.colores[0]?.nombre.toLowerCase() ?? 'azul'})`}
              autoComplete="off"
            />
          </label>

          <p className="sr-only" role="status" aria-live="polite">
            {busqueda.trim() ? `${colores.length} colores encontrados en ${gama.nombre}` : ''}
          </p>

          {colores.length > 0 ? (
            <ul className="cg-grid">
              {colores.map((color) => {
                const clave = claveColor(gama.slug, color.slug);
                const elegido = elegidos.has(clave);
                return (
                  <li key={clave} className={`cg-card${elegido ? ' is-selected' : ''}`}>
                    <button
                      type="button"
                      className="cg-card__photo"
                      data-color-key={clave}
                      onClick={() => {
                        abiertoDesdeRef.current = { clave, navegado: false };
                        setDetalle({ gama, color });
                      }}
                    >
                      <span className="sr-only">Ver en grande: </span>
                      {cerca ? (
                        <img
                          src={imagenColor(gama.slug, color)}
                          width="480"
                          height="480"
                          loading="lazy"
                          decoding="async"
                          alt={`Globo Glomex ${color.nombre}, gama ${gama.nombre}`}
                        />
                      ) : (
                        <span className="cg-card__placeholder">
                          <span className="sr-only">{`Globo Glomex ${color.nombre}, gama ${gama.nombre}`}</span>
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="cg-card__pick"
                      aria-pressed={elegido}
                      aria-label={`Elegir ${color.nombre} (${color.codigo})`}
                      onClick={() => toggleColor(clave)}
                    >
                      {elegido ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
                    </button>
                    <div className="cg-card__info">
                      <span className="cg-card__name">{color.nombre}</span>
                      <span className="cg-code">{color.codigo}</span>
                      {elegido && <span className="cg-card__badge" aria-hidden="true"><Check size={12} strokeWidth={3} /> Elegido</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="cg-empty">
              {otrasGamas.length > 0 ? (
                <>
                  <p>No encontramos “{busqueda.trim()}” en {gama.nombre}.</p>
                  <p className="cg-empty__found">
                    <span>Encontrado en:</span>
                    {otrasGamas.map(({ slug, nombre, total }) => (
                      <button key={slug} type="button" className="cg-empty__gama" onClick={() => cambiarGama(slug)}>
                        {nombre} ({total})
                      </button>
                    ))}
                  </p>
                </>
              ) : (
                <p>No encontramos “{busqueda.trim()}” en {gama.nombre}. Prueba con otra gama o pregúntanos por WhatsApp.</p>
              )}
            </div>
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
                    src={imagenColor(g.slug, color)}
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
            : colores}
          onNavigate={(color) => {
            const clave = claveColor(detalle.gama.slug, color.slug);
            if (abiertoDesdeRef.current) abiertoDesdeRef.current = { ...abiertoDesdeRef.current, clave, navegado: true };
            setDetalle({ ...detalle, color });
          }}
          elegido={elegidos.has(claveColor(detalle.gama.slug, detalle.color.slug))}
          onToggle={() => toggleColor(claveColor(detalle.gama.slug, detalle.color.slug))}
          onClose={() => setDetalle(null)}
        />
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
          onQuitarTodos={() => setSeleccion([])}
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
