import './navidad.css';

/** Gorro de Santa (SVG decorativo) que va sobre el logo del header público. */
export function GorroSanta() {
  return (
    <svg className="fp-gorro" data-testid="gorro-santa" viewBox="0 0 64 54" aria-hidden="true" focusable="false">
      <path d="M9 42C10 24 22 9 39 9c10 0 17 7 18 18-5-5-10-6-14-4 4 6 7 12 8 19Z" fill="#d6203a" />
      <path d="M39 9c10 0 17 7 18 18-5-5-10-6-14-4-2-5-3-9-4-14Z" fill="#a8122a" opacity="0.55" />
      <rect x="4" y="38" width="52" height="12" rx="6" fill="#fff" stroke="#e8e2ee" strokeWidth="1" />
      <circle cx="57" cy="29" r="6.5" fill="#fff" stroke="#e8e2ee" strokeWidth="1" />
    </svg>
  );
}

const FOCOS = Array.from({ length: 28 }, (_, i) => i);

/** Guirnalda de luces en el borde inferior del header. */
export function GuirnaldaLuces() {
  return (
    <div className="fp-guirnalda" aria-hidden="true" data-testid="guirnalda">
      {FOCOS.map((i) => <span key={i} className="fp-foco" />)}
    </div>
  );
}

export default GorroSanta;
