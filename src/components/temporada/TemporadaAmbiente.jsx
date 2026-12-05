import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { useTemporada } from '../../hooks/landing/useTemporada';

// Solo se descarga en temporada: fuera de ella el sitio no carga JS ni CSS navideño.
const NavidadAmbiente = lazy(() => import('./NavidadAmbiente'));

/** Efectos de temporada para todo el sitio público (no en /admin). */
export default function TemporadaAmbiente() {
  const { pathname } = useLocation();
  const temporada = useTemporada();
  if (temporada !== 'navidad' || pathname.startsWith('/admin')) return null;
  return (
    <Suspense fallback={null}>
      <NavidadAmbiente />
    </Suspense>
  );
}
