import { lazy, Suspense, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { C } from '../styles/tokens';
import { WaIcon } from './icons/SocialIcons';
import Button from './ui/Button';
import { trackEvent } from '../utils/analytics';
import { buildContactWhatsAppUrl } from '../data/siteContact';
import { CATALOGO_PWA_ACTIVO } from '../data/siteLinks';
import { useTemporada } from '../hooks/landing/useTemporada';
import './PublicSiteHeader.css';

// Decoración navideña: solo se descarga en temporada (src/data/temporada.js).
const GorroSanta = lazy(() => import('./temporada/NavidadHeader').then((m) => ({ default: m.GorroSanta })));
const GuirnaldaLuces = lazy(() => import('./temporada/NavidadHeader').then((m) => ({ default: m.GuirnaldaLuces })));

const WHATSAPP_URL = buildContactWhatsAppUrl('Hola, vi su página web y quiero ayuda para cotizar un pedido');

const NAV_LINKS = [
  ...(CATALOGO_PWA_ACTIVO ? [{ label: 'Catálogo', href: '/catalogo' }] : []),
  { label: 'Colores', href: '/#colores', hash: true },
  { label: 'Destacados', href: '/destacados' },
  { label: 'Cómo comprar', href: '/como-funciona' },
  { label: 'Sucursales', href: '/sucursales' },
  { label: 'Blog', href: '/blog' },
];

// Los enlaces a una sección de la landing (/#colores) usan Link: NavLink los
// marcaría como página actual en "/" porque ignora el hash.
const navLinkClass = (base, link) => (link.hash ? base : ({ isActive }) => `${base}${isActive ? ' is-active' : ''}`);

function NavItem({ link, ...props }) {
  const Component = link.hash ? Link : NavLink;
  return <Component to={link.href} {...props}>{link.label}</Component>;
}

export default function PublicSiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleRef = useRef(null);
  const navidad = useTemporada() === 'navidad';

  const closeMenu = () => setMenuOpen(false);

  const handleMenuKeyDown = (event) => {
    if (event.key !== 'Escape' || !menuOpen) return;
    closeMenu();
    menuToggleRef.current?.focus();
  };

  return (
    <nav className="lp-main-nav sticky top-0 z-50" aria-label="Navegación principal" onKeyDown={handleMenuKeyDown}>
      <div className="lp-main-nav-inner max-w-6xl mx-auto px-5 flex items-center justify-between">
        <Link
          to="/"
          onClick={closeMenu}
          className={`${navidad ? 'relative ' : ''}flex items-center gap-3 min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2`}
        >
          {navidad && <Suspense fallback={null}><GorroSanta /></Suspense>}
          <img
            src="/icons/logo-96.webp"
            alt=""
            width="44"
            height="44"
            className="w-11 h-11 rounded-xl flex-shrink-0"
            style={{ boxShadow: `0 4px 12px ${C.pink}44` }}
          />
          <div className="lp-main-nav-brand min-w-0 leading-none">
            <span className="lp-main-nav-title font-display text-2xl block">
              <span className="lp-brand-full">Full</span>
              {/* Espacio real con ancho cero: el nombre accesible queda "Full Party" sin mover el diseño. */}
              <span className="lp-brand-gap"> </span>
              <span className="lp-brand-party">Party</span>
            </span>
            <span className="lp-main-nav-subtitle text-[10px] font-black tracking-widest uppercase">
              Mayoreo · Uruapan
            </span>
          </div>
        </Link>

        <div className="hidden lg:flex items-center gap-0.5">
          {NAV_LINKS.map((link) => (
            <NavItem
              key={link.label}
              link={link}
              className={navLinkClass('lp-nav-link px-3 py-2 whitespace-nowrap text-xs', link)}
            />
          ))}
          <Button
            variant="outline"
            size="sm"
            as="a"
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            iconLeft={<WaIcon size={13} />}
            className="lp-nav-whatsapp ml-2 whitespace-nowrap"
            onClick={() => trackEvent('nav_whatsapp_click')}
          >
            WhatsApp
          </Button>
        </div>

        <button
          type="button"
          ref={menuToggleRef}
          className="lp-mobile-nav-toggle lg:hidden p-2 rounded-xl flex-shrink-0"
          style={{ background: C.surfaceLavender, color: '#5b3080' }}
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="public-site-mobile-menu"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div
        id="public-site-mobile-menu"
        className="lp-mobile-nav-panel border-t bg-white px-5 py-4 gap-1"
        hidden={!menuOpen}
        style={{ borderColor: C.borderSoft }}
      >
        {NAV_LINKS.map((link) => (
          <NavItem
            key={link.label}
            link={link}
            onClick={closeMenu}
            className={navLinkClass('lp-mobile-nav-link text-left px-4 py-3 rounded-xl text-sm font-black transition-all hover:bg-purple-50', link)}
          />
        ))}
        <Button
          variant="primary"
          size="md"
          as="a"
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          iconLeft={<WaIcon size={14} />}
          fullWidth
          className="lp-nav-whatsapp mt-1"
          onClick={() => {
            closeMenu();
            trackEvent('nav_whatsapp_click');
          }}
        >
          Contactar por WhatsApp
        </Button>
      </div>
      {navidad && <Suspense fallback={null}><GuirnaldaLuces /></Suspense>}
    </nav>
  );
}
