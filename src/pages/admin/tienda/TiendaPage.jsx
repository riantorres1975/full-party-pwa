import { useEffect } from 'react';
import { Store, MapPin, Share2, Plus, Trash2, Save, ExternalLink, AlertCircle } from 'lucide-react';
import { useLanguage } from '../../../hooks/useLanguage';
import { useBreadcrumb } from '../../../contexts/BreadcrumbContext';
import PageHeader from '../../../components/admin/PageHeader';
import { useTiendaConfig } from './hooks/useTiendaConfig';
import { usePermission } from '../../../hooks/usePermission';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmModal from '../../../components/ui/ConfirmModal';
import DataErrorState from '../../../components/admin/DataErrorState';
import ColoresAgotadosSection from './components/ColoresAgotadosSection';

function Section({ icon: Icon, title, children }) {
  return (
    <div className="bg-admin-card rounded-xl border border-admin-border overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-admin-border">
        <Icon size={15} className="text-admin-muted" />
        <h2 className="text-sm font-black text-admin-text">{title}</h2>
      </div>
      <div className="p-4 space-y-4">{children}</div>
    </div>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className={error ? '[&_input]:border-red-500 [&_input]:focus:ring-red-500/30' : ''}>
      <label htmlFor={id} className="block text-xs font-body font-bold text-admin-muted uppercase tracking-wide mb-1.5">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[11px] font-body font-bold text-red-500">
          <AlertCircle size={11} aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-admin-muted mt-1">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls = 'min-h-11 w-full rounded-lg border border-admin-border bg-admin-input px-3 py-2 text-base text-admin-text transition-colors focus:outline-none focus:ring-2 focus:ring-violet-600/60 sm:text-sm';

export default function TiendaPage() {
  const { t } = useLanguage();
  const setBreadcrumb = useBreadcrumb();
  const canEdit = usePermission('configuracion.edit');
  const { isOpen, config, confirm, onConfirm, onCancel } = useConfirm();
  const {
    info, sucursales, redes,
    loading, saving, error, isDirty, isValid, validationErrors,
    updateInfo, updateSucursal, updateRedes,
    addSucursal, removeSucursal,
    save, reset, refetch,
  } = useTiendaConfig();

  useEffect(() => {
    setBreadcrumb([t('tienda.title')]);
  }, [setBreadcrumb, t]);

  useEffect(() => {
    if (!canEdit || !isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [canEdit, isDirty]);

  const handleRemoveSucursal = async (id) => {
    const accepted = await confirm({
      title: t('tienda.eliminarSucursal'),
      message: t('tienda.eliminarSucursalConfirm'),
      confirmLabel: t('tienda.eliminarSucursal'),
      variant: 'danger',
    });
    if (accepted) removeSucursal(id);
  };

  const getError = (id) => validationErrors[id] ? t(validationErrors[id]) : '';
  const getValidationProps = (id) => ({
    'aria-invalid': Boolean(validationErrors[id]),
    'aria-describedby': validationErrors[id] ? `${id}-error` : undefined,
  });

  const handleSave = async () => {
    if (!isValid) {
      const firstInvalidId = Object.keys(validationErrors)[0];
      document.getElementById(firstInvalidId)?.focus();
    }
    await save();
  };

  const handleReset = async () => {
    const accepted = await confirm({
      title: t('tienda.descartar'),
      message: t('tienda.descartarConfirm'),
      confirmLabel: t('tienda.descartar'),
      variant: 'warning',
    });
    if (accepted) reset();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="w-7 h-7 rounded-full border-[3px] border-purple-700 border-t-purple-300 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeader title={t('tienda.title')} subtitle={t('tienda.subtitle')} />
        <DataErrorState message={error} onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={t('tienda.title')} subtitle={t('tienda.subtitle')} />

      {!canEdit && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-body text-admin-text">
          {t('tienda.soloLectura')}
        </div>
      )}

      {canEdit && isDirty && !isValid && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-body font-bold text-red-600">
          <AlertCircle size={16} aria-hidden="true" />
          {t('tienda.validacion.resumen').replace('{count}', Object.keys(validationErrors).length)}
        </div>
      )}

      <fieldset disabled={!canEdit || saving} className="min-w-0 space-y-5">

      {/* Info general */}
      <Section icon={Store} title={t('tienda.seccion.info')}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="tienda-nombre" label={t('tienda.campo.nombre')} error={getError('tienda-nombre')}>
            <input
              id="tienda-nombre"
              {...getValidationProps('tienda-nombre')}
              type="text"
              value={info.nombre}
              onChange={e => updateInfo('nombre', e.target.value)}
              placeholder="Full Party"
              className={inputCls}
            />
          </Field>
          <Field id="tienda-whatsapp" label={t('tienda.campo.whatsapp')} hint={t('tienda.campo.whatsappHint')} error={getError('tienda-whatsapp')}>
            <input
              id="tienda-whatsapp"
              {...getValidationProps('tienda-whatsapp')}
              type="text"
              value={info.whatsapp}
              onChange={e => updateInfo('whatsapp', e.target.value)}
              placeholder="521XXXXXXXXXX"
              className={inputCls}
            />
          </Field>
          <Field id="tienda-horario" label={t('tienda.campo.horario')}>
            <input
              id="tienda-horario"
              type="text"
              value={info.horario}
              onChange={e => updateInfo('horario', e.target.value)}
              placeholder="Lun–Sáb 9am–7pm"
              className={inputCls}
            />
          </Field>
          <Field id="tienda-direccion" label={t('tienda.campo.direccion')}>
            <input
              id="tienda-direccion"
              type="text"
              value={info.direccion}
              onChange={e => updateInfo('direccion', e.target.value)}
              placeholder="Calle, Colonia, Ciudad"
              className={inputCls}
            />
          </Field>
          <Field id="tienda-maps-url" label={t('tienda.campo.mapsUrl')} hint={t('tienda.campo.mapsHint')} error={getError('tienda-maps-url')}>
            <input
              id="tienda-maps-url"
              {...getValidationProps('tienda-maps-url')}
              type="url"
              value={info.maps_url}
              onChange={e => updateInfo('maps_url', e.target.value)}
              placeholder="https://maps.google.com/..."
              className={inputCls}
            />
          </Field>
        </div>
      </Section>

      {/* Sucursales */}
      <Section icon={MapPin} title={t('tienda.seccion.sucursales')}>
        <div className="space-y-4">
          {sucursales.map((suc, i) => (
            <div key={suc.id} className="rounded-lg border border-admin-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-body font-black text-admin-text">
                  {t('tienda.sucursal')} {i + 1}
                  {suc.badge && <span className="ml-2 text-xs font-bold text-admin-muted">— {suc.badge}</span>}
                </span>
                {sucursales.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSucursal(suc.id)}
                    aria-label={t('tienda.eliminarSucursal')}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-admin-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field id={`sucursal-${suc.id}-badge`} label={t('tienda.campo.badge')}>
                  <input id={`sucursal-${suc.id}-badge`} type="text" value={suc.badge} onChange={e => updateSucursal(suc.id, 'badge', e.target.value)} placeholder="Sucursal Centro" className={inputCls} />
                </Field>
                <Field id={`sucursal-${suc.id}-nombre`} label={t('tienda.campo.nombre')} error={getError(`sucursal-${suc.id}-nombre`)}>
                  <input id={`sucursal-${suc.id}-nombre`} {...getValidationProps(`sucursal-${suc.id}-nombre`)} type="text" value={suc.nombre} onChange={e => updateSucursal(suc.id, 'nombre', e.target.value)} placeholder="Av. Principal 123" className={inputCls} />
                </Field>
                <Field id={`sucursal-${suc.id}-direccion`} label={t('tienda.campo.direccion')} error={getError(`sucursal-${suc.id}-direccion`)}>
                  <input id={`sucursal-${suc.id}-direccion`} {...getValidationProps(`sucursal-${suc.id}-direccion`)} type="text" value={suc.direccion} onChange={e => updateSucursal(suc.id, 'direccion', e.target.value)} placeholder="Dirección completa" className={inputCls} />
                </Field>
                <Field id={`sucursal-${suc.id}-maps-url`} label={t('tienda.campo.mapsUrl')} error={getError(`sucursal-${suc.id}-maps-url`)}>
                  <div className="flex gap-2">
                    <input id={`sucursal-${suc.id}-maps-url`} {...getValidationProps(`sucursal-${suc.id}-maps-url`)} type="url" value={suc.maps_url} onChange={e => updateSucursal(suc.id, 'maps_url', e.target.value)} placeholder="https://maps.google.com/..." className={inputCls} />
                    {suc.maps_url && (
                      <a href={suc.maps_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center w-9 h-9 rounded-lg border border-admin-border text-admin-muted hover:text-admin-text hover:bg-admin-elevated transition-colors shrink-0">
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </Field>
                <Field id={`sucursal-${suc.id}-facebook`} label="Facebook" error={getError(`sucursal-${suc.id}-facebook`)}>
                  <input id={`sucursal-${suc.id}-facebook`} {...getValidationProps(`sucursal-${suc.id}-facebook`)} type="url" value={suc.facebook} onChange={e => updateSucursal(suc.id, 'facebook', e.target.value)} placeholder="https://facebook.com/..." className={inputCls} />
                </Field>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addSucursal}
            className="flex items-center gap-2 text-sm font-body font-bold text-fiesta-magenta hover:text-fiesta-magenta/80 transition-colors"
          >
            <Plus size={14} />
            {t('tienda.agregarSucursal')}
          </button>
        </div>
      </Section>

      {/* Redes sociales */}
      <Section icon={Share2} title={t('tienda.seccion.redes')}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field id="redes-facebook" label="Facebook" error={getError('redes-facebook')}>
            <input id="redes-facebook" {...getValidationProps('redes-facebook')} type="url" value={redes.facebook} onChange={e => updateRedes('facebook', e.target.value)} placeholder="https://facebook.com/..." className={inputCls} />
          </Field>
          <Field id="redes-instagram" label="Instagram" error={getError('redes-instagram')}>
            <input id="redes-instagram" {...getValidationProps('redes-instagram')} type="url" value={redes.instagram} onChange={e => updateRedes('instagram', e.target.value)} placeholder="https://instagram.com/..." className={inputCls} />
          </Field>
          <Field id="redes-tiktok" label="TikTok" error={getError('redes-tiktok')}>
            <input id="redes-tiktok" {...getValidationProps('redes-tiktok')} type="url" value={redes.tiktok} onChange={e => updateRedes('tiktok', e.target.value)} placeholder="https://tiktok.com/..." className={inputCls} />
          </Field>
        </div>
      </Section>

      </fieldset>

      <ColoresAgotadosSection canEdit={canEdit} />

      {canEdit && isDirty && (
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-admin-border bg-admin-card p-3 shadow-card lg:bottom-0">
          <p className="text-sm font-bold text-admin-text-secondary" role="status">{t('tienda.cambiosPendientes')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleReset} disabled={saving} className="min-h-10 rounded-lg border border-admin-border px-3 text-xs font-bold text-admin-text-secondary hover:bg-admin-elevated disabled:opacity-50">{t('tienda.descartar')}</button>
            <button type="button" onClick={handleSave} disabled={saving} className="flex min-h-10 items-center gap-1.5 rounded-lg bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800 disabled:opacity-50"><Save size={15} aria-hidden="true" />{saving ? t('common.saving') : t('tienda.guardar')}</button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={isOpen}
        {...config}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}
