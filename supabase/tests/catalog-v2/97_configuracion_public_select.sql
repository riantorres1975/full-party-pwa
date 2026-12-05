-- ═══════════════════════════════════════════════════════════════════════════
-- 97 — configuracion: lectura pública por clave (TAREA-022c)
-- Requiere supabase_security_hardening.sql, supabase_category_config.sql y
-- supabase/migrations/20261204120000_configuracion_colores_agotados.sql.
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

INSERT INTO public.configuracion (clave, valor) VALUES
  ('anuncio', '{"texto":"test"}'),
  ('pedidos_habilitados', 'true'),
  ('catalogo_categorias', '[]'),
  ('colores_agotados', '["CH-33","ES-05"]'),
  ('test_clave_privada', '{"secreto":true}')
ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor;

SET ROLE anon;

DO $$
DECLARE n INT;
BEGIN
  SELECT count(*) INTO n FROM public.configuracion
  WHERE clave IN ('anuncio', 'pedidos_habilitados', 'catalogo_categorias', 'colores_agotados');
  IF n <> 4 THEN
    RAISE EXCEPTION 'FAIL CFG1: anon debería leer las 4 claves públicas, leyó %', n;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.configuracion
    WHERE clave = 'colores_agotados' AND valor = '["CH-33","ES-05"]'::jsonb
  ) THEN
    RAISE EXCEPTION 'FAIL CFG2: anon no lee colores_agotados';
  END IF;

  IF EXISTS (SELECT 1 FROM public.configuracion WHERE clave = 'test_clave_privada') THEN
    RAISE EXCEPTION 'FAIL CFG3: anon leyó una clave privada';
  END IF;

  BEGIN
    UPDATE public.configuracion SET valor = '[]' WHERE clave = 'colores_agotados';
    IF FOUND THEN
      RAISE EXCEPTION 'FAIL CFG4: anon modificó colores_agotados';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  RAISE NOTICE 'PASS CFG: anon lee anuncio, pedidos_habilitados, catalogo_categorias y colores_agotados, nada más, y no escribe';
END $$;

RESET ROLE;

DELETE FROM public.configuracion WHERE clave = 'test_clave_privada';
