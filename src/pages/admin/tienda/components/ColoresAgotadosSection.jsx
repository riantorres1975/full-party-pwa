import { useEffect, useMemo, useState } from 'react';
import { Palette, Search, Save, ChevronDown, X } from 'lucide-react';
import { GAMAS_GLOMEX, imagenColor } from '../../../../data/coloresGlomex';
import DataErrorState from '../../../../components/admin/DataErrorState';
import { useColoresAgotados } from '../hooks/useColoresAgotados';
import { filtrarGamas, textoContador } from '../tiendaColoresAgotados';

const inputCls = 'min-h-11 w-full rounded-lg border border-admin-border bg-admin-input pl-9 pr-9 py-2 text-base text-admin-text transition-colors focus:outline-none focus:ring-2 focus:ring-violet-600/60 sm:text-sm';

function ColorItem({ gama, color, agotado, onToggle }) {
  const id = `color-agotado-${color.codigo}`;
  return (
    <label
      htmlFor={id}
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-2.5 py-2 transition-colors ${
        agotado ? 'border-red-500/40 bg-red-500/10' : 'border-admin-border hover:bg-admin-elevated'
      }`}
    >
      <img
        src={imagenColor(gama, color)}
        alt=""
        loading="lazy"
        decoding="async"
        width={40}
        height={40}
        className={`h-10 w-10 shrink-0 rounded-md bg-admin-elevated object-cover ${agotado ? 'opacity-60 grayscale' : ''}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-admin-text">{color.nombre}</span>
        <span className="block text-[11px] font-bold uppercase tracking-wide text-admin-muted">
          {color.codigo}
          {agotado && <span className="ml-1.5 text-red-500">· Agotado</span>}
        </span>
      </span>
      <input
        id={id}
        type="checkbox"
        checked={agotado}
        onChange={() => onToggle(color.codigo)}
        aria-label={`${color.nombre} (${color.codigo}) agotado`}
        className="h-5 w-5 shrink-0 cursor-pointer accent-red-600"
      />
    </label>
  );
}

export default function ColoresAgotadosSection({ canEdit }) {
  const { agotados, loading, error, saving, isDirty, toggle, reset, save, refetch } = useColoresAgotados();
  const [busqueda, setBusqueda] = useState('');

  const agotadosSet = useMemo(() => new Set(agotados), [agotados]);
  const gamas = useMemo(() => filtrarGamas(GAMAS_GLOMEX, busqueda), [busqueda]);
  const buscando = busqueda.trim().length > 0;

  useEffect(() => {
    if (!canEdit || !isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [canEdit, isDirty]);

  return (
    <section
      aria-labelledby="colores-agotados-title"
      data-testid="tienda-colores-agotados"
      className="bg-admin-card rounded-xl border border-admin-border overflow-hidden"
    >
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-admin-border">
        <Palette size={15} className="text-admin-muted" aria-hidden="true" />
        <h2 id="colores-agotados-title" className="text-sm font-black text-admin-text">Colores agotados</h2>
        {!loading && !error && (
          <span
            role="status"
            data-testid="colores-agotados-contador"
            className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold ${
              agotados.length ? 'bg-red-500/10 text-red-600' : 'bg-admin-elevated text-admin-muted'
            }`}
          >
            {textoContador(agotados.length)}
          </span>
        )}
      </div>

      <div className="p-4 space-y-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 rounded-full border-[3px] border-purple-700 border-t-purple-300 animate-spin" />
          </div>
        ) : error ? (
          <DataErrorState message={error} onRetry={refetch} />
        ) : (
          <>
            <p className="text-[11px] text-admin-muted">
              Marca los colores Glomex sin existencia. En el catálogo de colores de la página principal aparecerán como “Agotado”.
            </p>

            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre o código (ej. CH-33)"
                aria-label="Buscar color por nombre o código"
                className={inputCls}
              />
              {buscando && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-admin-muted hover:bg-admin-elevated hover:text-admin-text"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <fieldset disabled={!canEdit || saving} className="min-w-0 space-y-2">
              <legend className="sr-only">Colores por gama</legend>
              {gamas.length === 0 ? (
                <p className="py-6 text-center text-sm text-admin-muted">No hay colores que coincidan con “{busqueda}”.</p>
              ) : (
                gamas.map((gama) => {
                  const agotadosGama = gama.colores.filter((c) => agotadosSet.has(c.codigo)).length;
                  return (
                    <details
                      key={gama.slug}
                      open={buscando || undefined}
                      className="group rounded-lg border border-admin-border"
                    >
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                        <ChevronDown size={15} className="shrink-0 text-admin-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                        <span className="text-sm font-black text-admin-text">{gama.nombre}</span>
                        <span className="text-xs text-admin-muted">({gama.colores.length})</span>
                        {agotadosGama > 0 && (
                          <span className="ml-auto rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-600">
                            {agotadosGama} agotado{agotadosGama === 1 ? '' : 's'}
                          </span>
                        )}
                      </summary>
                      <div className="grid grid-cols-1 gap-2 border-t border-admin-border p-2 sm:grid-cols-2 lg:grid-cols-3">
                        {gama.colores.map((color) => (
                          <ColorItem
                            key={color.codigo}
                            gama={gama.slug}
                            color={color}
                            agotado={agotadosSet.has(color.codigo)}
                            onToggle={toggle}
                          />
                        ))}
                      </div>
                    </details>
                  );
                })
              )}
            </fieldset>

            {canEdit && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-admin-border pt-3">
                {isDirty && (
                  <p className="mr-auto text-xs font-bold text-admin-text-secondary" role="status">Cambios sin guardar</p>
                )}
                {isDirty && (
                  <button
                    type="button"
                    onClick={reset}
                    disabled={saving}
                    className="min-h-10 rounded-lg border border-admin-border px-3 text-xs font-bold text-admin-text-secondary hover:bg-admin-elevated disabled:opacity-50"
                  >
                    Descartar
                  </button>
                )}
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || !isDirty}
                  className="flex min-h-10 items-center gap-1.5 rounded-lg bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  <Save size={15} aria-hidden="true" />
                  {saving ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
