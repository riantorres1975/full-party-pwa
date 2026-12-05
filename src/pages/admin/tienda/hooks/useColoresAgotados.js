import { useState, useEffect, useCallback, useMemo } from 'react';
import { getConfigEntries, setConfigEntries } from '../../../../lib/configAdmin';
import { useToast } from '../../../../components/ui/ToastProvider';
import {
  COLORES_AGOTADOS_KEY,
  parseColoresAgotados,
  serializeColoresAgotados,
  toggleCodigo,
  mismaLista,
} from '../tiendaColoresAgotados';

export function useColoresAgotados() {
  const [agotados, setAgotados] = useState([]);
  const [guardados, setGuardados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const entries = await getConfigEntries([COLORES_AGOTADOS_KEY]);
      const lista = parseColoresAgotados(entries[COLORES_AGOTADOS_KEY]);
      setAgotados(lista);
      setGuardados(lista);
    } catch (e) {
      console.error('[useColoresAgotados]', e);
      setError(e.message || 'No se pudieron cargar los colores agotados');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const isDirty = useMemo(() => !mismaLista(agotados, guardados), [agotados, guardados]);

  const toggle = useCallback((codigo) => setAgotados((prev) => toggleCodigo(prev, codigo)), []);
  const reset = useCallback(() => setAgotados(guardados), [guardados]);

  const save = useCallback(async () => {
    const valor = serializeColoresAgotados(agotados);
    setSaving(true);
    try {
      await setConfigEntries({ [COLORES_AGOTADOS_KEY]: valor });
      setGuardados(valor);
      toast.success('Colores agotados guardados');
      return true;
    } catch (e) {
      // Se conservan los cambios locales para reintentar.
      console.error('[useColoresAgotados.save]', e);
      toast.error(`No se pudieron guardar los colores agotados: ${e.message || 'error desconocido'}`);
      return false;
    } finally {
      setSaving(false);
    }
  }, [agotados, toast]);

  return { agotados, loading, error, saving, isDirty, toggle, reset, save, refetch: load };
}
