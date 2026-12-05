-- TAREA-022c: la landing lee configuracion.clave = 'colores_agotados'
-- (lista de códigos de colores Glomex agotados). Se recrea la política de
-- lectura pública agregando esa clave y conservando las actuales; el resto de
-- la configuración sigue privada. Idempotente.

BEGIN;

DROP POLICY IF EXISTS configuracion_public_select ON public.configuracion;
CREATE POLICY configuracion_public_select
  ON public.configuracion FOR SELECT
  TO anon, authenticated
  USING (
    clave IN (
      'anuncio',
      'pedidos_habilitados',
      'catalogo_categorias',
      'colores_agotados'
    )
  );

COMMIT;
