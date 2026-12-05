import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { WaIcon } from '../icons/SocialIcons';
import { buildContactWhatsAppUrl } from '../../data/siteContact';
import { PRODUCTOS_NAVIDAD, imagenNavidad, srcSetNavidad } from '../../data/temporadaNavidad';
import { prefiereMenosMovimiento } from '../../hooks/landing/useTemporada';
import { trackEvent } from '../../utils/analytics';
import Reveal from './Reveal';
import './TemporadaNavidad.css';

export const MENSAJE_WHATSAPP_NAVIDAD = 'Hola, me interesan los globos de temporada navideña';
const WHATSAPP_HREF = buildContactWhatsAppUrl(MENSAJE_WHATSAPP_NAVIDAD);
const INTERVALO_MS = 3500;
const TOTAL = PRODUCTOS_NAVIDAD.length;
// La marquesina usa la mitad de los productos (otros que los primeros del escaparate) y se duplica para el bucle.
const MARQUESINA = PRODUCTOS_NAVIDAD.filter((_, i) => i % 2 === 1);
const SIZES_ESCAPARATE = '(min-width: 1024px) 420px, (min-width: 640px) 380px, 312px';
const DESTELLOS = Array.from({ length: 14 }, (_, i) => i);

/**
 * Presentación de globos de temporada navideña (TAREA-031). No es catálogo:
 * sin precios ni carrito. Solo se monta en temporada (ver src/data/temporada.js).
 */
export default function TemporadaNavidad() {
  const sectionRef = useRef(null);
  const [reducido] = useState(prefiereMenosMovimiento);
  const [actual, setActual] = useState(0);
  // Pausa explícita (botón). Con movimiento reducido arranca en pausa: sin rotación automática.
  const [pausado, setPausado] = useState(reducido);
  // Pausa implícita mientras el mouse o el foco están en el escaparate.
  const [enfocado, setEnfocado] = useState(false);
  const [cerca, setCerca] = useState(false);
  const [marquesinaLista, setMarquesinaLista] = useState(false);
  const [cargadas, setCargadas] = useState(() => new Set());

  // Carga diferida: nada se pide hasta que la sección se acerca al viewport.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setCerca(true);
      return undefined;
    }
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setCerca(true);
        obs.disconnect();
      }
    }, { rootMargin: '150px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Se carga la imagen actual; la siguiente se pide cuando la actual ya cargó
  // (así el cambio no muestra una tarjeta vacía y no se compite con la primera).
  const marcarCargada = useCallback((indice) => {
    setCargadas((prev) => {
      if (prev.has(indice)) return prev;
      const next = new Set(prev);
      next.add(indice);
      return next;
    });
  }, []);

  useEffect(() => {
    if (cerca) marcarCargada(actual);
  }, [cerca, actual, marcarCargada]);

  // La marquesina espera a un momento libre después de que la sección está cerca.
  useEffect(() => {
    if (!cerca || marquesinaLista) return undefined;
    const listo = () => setMarquesinaLista(true);
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(listo, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(listo, 1200);
    return () => window.clearTimeout(id);
  }, [cerca, marquesinaLista]);

  const rotando = cerca && !pausado && !enfocado;

  useEffect(() => {
    if (!rotando) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setActual((i) => (i + 1) % TOTAL);
    }, INTERVALO_MS);
    return () => window.clearInterval(id);
  }, [rotando]);

  const ir = useCallback((delta) => setActual((i) => (i + delta + TOTAL) % TOTAL), []);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); ir(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); ir(-1); }
  };

  const onBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setEnfocado(false);
  };

  const producto = PRODUCTOS_NAVIDAD[actual];

  return (
    <section
      id="temporada"
      ref={sectionRef}
      className="tn-section px-5"
      aria-labelledby="temporada-heading"
      data-reducido={reducido || undefined}
    >
      <div className="tn-destellos" aria-hidden="true">
        {DESTELLOS.map((i) => <span key={i} className="tn-destello" />)}
      </div>

      <div className="tn-inner max-w-[1152px] mx-auto">
        <Reveal className="tn-copy">
          <p className="tn-kicker">Globos de temporada</p>
          <h2 id="temporada-heading" className="font-display">¡Llegó la Navidad!</h2>
          <p className="tn-lead">
            Santas, renos dorados, bastones de caramelo, cascanueces, árboles y esferas metálicas
            para decorar tu evento, tu casa o tu negocio esta temporada.
          </p>
          <a
            className="tn-cta"
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('temporada_whatsapp_click')}
          >
            <WaIcon size={20} /> Pregunta por los globos navideños
          </a>
          <p className="tn-nota">Te decimos existencias y precio de mayoreo por WhatsApp.</p>
        </Reveal>

        <Reveal className="tn-showcase-wrap" delay={0.1}>
          <div
            className="tn-showcase"
            role="region"
            aria-roledescription="carrusel"
            aria-label="Globos navideños"
            onKeyDown={onKeyDown}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setEnfocado(true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setEnfocado(false)}
            onFocus={() => setEnfocado(true)}
            onBlur={onBlur}
          >
            <div className="tn-stage" aria-live={rotando ? 'off' : 'polite'}>
              {PRODUCTOS_NAVIDAD.map((p, i) => {
                const activo = i === actual;
                const cargar = cargadas.has(i);
                return (
                  <figure
                    key={p.slug}
                    className="tn-slide"
                    data-activo={activo}
                    role="group"
                    aria-roledescription="diapositiva"
                    aria-label={`${i + 1} de ${TOTAL}: ${p.nombre}`}
                    aria-hidden={!activo}
                  >
                    <div className="tn-card">
                      {cargar && (
                        <img
                          src={imagenNavidad(p.slug)}
                          srcSet={srcSetNavidad(p.slug)}
                          sizes={SIZES_ESCAPARATE}
                          alt={p.alt}
                          width="720"
                          height="900"
                          decoding="async"
                          onLoad={activo ? () => marcarCargada((i + 1) % TOTAL) : undefined}
                        />
                      )}
                    </div>
                    <figcaption className="tn-nombre">{p.nombre}</figcaption>
                  </figure>
                );
              })}
            </div>

            <div className="tn-controles">
              <button type="button" className="tn-btn" onClick={() => ir(-1)} aria-label="Globo anterior">
                <ChevronLeft size={22} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tn-btn tn-btn--pausa"
                onClick={() => setPausado((v) => !v)}
                aria-label={pausado ? 'Reproducir el carrusel' : 'Pausar el carrusel'}
              >
                {pausado ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
                <span>{pausado ? 'Reproducir' : 'Pausar'}</span>
              </button>
              <button type="button" className="tn-btn" onClick={() => ir(1)} aria-label="Globo siguiente">
                <ChevronRight size={22} aria-hidden="true" />
              </button>
              <p className="tn-contador" data-testid="temporada-contador">
                <span className="sr-only">Globo </span>{actual + 1} / {TOTAL}
                <span className="sr-only">: {producto.nombre}</span>
              </p>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Marquesina decorativa: los mismos globos se presentan con nombre en el escaparate. */}
      <div className="tn-marquesina" aria-hidden="true" data-testid="temporada-marquesina">
        {marquesinaLista && (
          <div className="tn-marquesina-pista">
            {[...MARQUESINA, ...MARQUESINA].map((p, i) => (
              <div key={`${p.slug}-${i}`} className="tn-mini">
                <img src={imagenNavidad(p.slug, 480)} alt="" width="96" height="120" loading="lazy" decoding="async" />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
