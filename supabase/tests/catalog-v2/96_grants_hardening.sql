-- ═══════════════════════════════════════════════════════════════════════════
-- 96 — HARDENING DE GRANTS (TAREA-029)
-- Comprueba 20261204210000_harden_grants.sql:
--   * anon no tiene acceso directo a profiles ni profiles_pending (ni TRUNCATE);
--   * ningún rol cliente tiene TRUNCATE/REFERENCES/TRIGGER/MAINTAIN en public;
--   * las funciones de trigger no son ejecutables por anon/authenticated,
--     pero los triggers siguen disparándose;
--   * el flujo de invitación y registro sigue funcionando por la vía de la
--     app: upsert del admin → get_invite_by_token (anon) → alta en auth.users
--     → handle_new_user crea el perfil con el rol invitado.
-- Autocontenido: crea sus propios usuarios y datos.
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

-- ─── Preparación (como postgres, igual que Supabase Auth) ───────────────────
INSERT INTO auth.users (id, email) VALUES
  ('33333333-3333-3333-3333-333333333333', 'admin-grants@test.local');
UPDATE public.profiles SET role = 'admin' WHERE id = '33333333-3333-3333-3333-333333333333';

-- ─── G1. Privilegios en el catálogo del sistema ─────────────────────────────
DO $$
DECLARE r RECORD;
BEGIN
  IF has_table_privilege('anon', 'public.profiles', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') THEN
    RAISE EXCEPTION 'FAIL G1a: anon conserva privilegios en profiles';
  END IF;
  IF has_table_privilege('anon', 'public.profiles_pending', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') THEN
    RAISE EXCEPTION 'FAIL G1b: anon conserva privilegios en profiles_pending';
  END IF;
  IF has_table_privilege('authenticated', 'public.profiles', 'INSERT, DELETE') THEN
    RAISE EXCEPTION 'FAIL G1c: authenticated conserva INSERT/DELETE en profiles';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.profiles', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.profiles', 'UPDATE') THEN
    RAISE EXCEPTION 'FAIL G1d: authenticated perdió SELECT/UPDATE en profiles';
  END IF;
  IF NOT (has_table_privilege('authenticated', 'public.profiles_pending', 'SELECT')
          AND has_table_privilege('authenticated', 'public.profiles_pending', 'INSERT')
          AND has_table_privilege('authenticated', 'public.profiles_pending', 'UPDATE')
          AND has_table_privilege('authenticated', 'public.profiles_pending', 'DELETE')) THEN
    RAISE EXCEPTION 'FAIL G1e: authenticated perdió privilegios de uso en profiles_pending';
  END IF;

  FOR r IN SELECT c.oid::regclass AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') LOOP
    IF has_table_privilege('anon', r.t, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
       OR has_table_privilege('authenticated', r.t, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN') THEN
      RAISE EXCEPTION 'FAIL G1f: % conserva TRUNCATE/REFERENCES/TRIGGER/MAINTAIN para un rol cliente', r.t;
    END IF;
  END LOOP;

  FOR r IN SELECT p.oid::regprocedure AS f FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.prorettype = 'trigger'::regtype LOOP
    IF has_function_privilege('anon', r.f, 'EXECUTE') OR has_function_privilege('authenticated', r.f, 'EXECUTE') THEN
      RAISE EXCEPTION 'FAIL G1g: la función de trigger % es ejecutable por un rol cliente', r.f;
    END IF;
  END LOOP;

  IF NOT has_function_privilege('anon', 'public.get_invite_by_token(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('anon', 'public.catalog_create_order(text,text,text,text,jsonb,uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.check_email_exists(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL G1h: se perdió EXECUTE en una RPC que usa la app';
  END IF;
  RAISE NOTICE 'PASS G1: privilegios de tablas, triggers y RPCs según TAREA-029';
END $$;

-- ─── G2. Default privileges: una tabla nueva no hereda TRUNCATE para anon ────
BEGIN;
CREATE TABLE public.zz_grants_probe (id int);
DO $$
BEGIN
  IF has_table_privilege('anon', 'public.zz_grants_probe', 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN') THEN
    RAISE EXCEPTION 'FAIL G2: una tabla nueva hereda TRUNCATE/REFERENCES/TRIGGER/MAINTAIN para anon';
  END IF;
  RAISE NOTICE 'PASS G2: tablas futuras sin TRUNCATE/REFERENCES/TRIGGER/MAINTAIN para clientes';
END $$;
ROLLBACK;

-- ─── G3. anon no escribe ni trunca perfiles/invitaciones ────────────────────
SET ROLE anon;
DO $$
DECLARE stmt TEXT;
BEGIN
  FOREACH stmt IN ARRAY ARRAY[
    'TRUNCATE public.profiles',
    'TRUNCATE public.profiles_pending',
    'SELECT count(*) FROM public.profiles',
    'UPDATE public.profiles SET role = ''admin''',
    'DELETE FROM public.profiles',
    'INSERT INTO public.profiles_pending (email, role) VALUES (''x@test.local'', ''admin'')',
    'UPDATE public.profiles_pending SET role = ''admin''',
    'DELETE FROM public.profiles_pending'
  ] LOOP
    BEGIN
      EXECUTE stmt;
      RAISE EXCEPTION 'FAIL G3: anon pudo ejecutar: %', stmt;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;
  RAISE NOTICE 'PASS G3: anon sin TRUNCATE, lectura ni escritura directa en profiles/profiles_pending';
END $$;
RESET ROLE;

-- ─── G4. Flujo de invitación como lo hace la app ────────────────────────────
-- useInvitarUsuario: upsert onConflict email, luego reenvío (UPDATE).
SET ROLE authenticated;
SET test.uid = '33333333-3333-3333-3333-333333333333';
INSERT INTO public.profiles_pending (email, role, token, expires_at, invited_by)
VALUES ('nuevo-empleado@test.local', 'viewer', 'aaaaaaaa-0000-0000-0000-000000000001',
        now() + interval '7 days', '33333333-3333-3333-3333-333333333333')
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, token = EXCLUDED.token,
  expires_at = EXCLUDED.expires_at, invited_by = EXCLUDED.invited_by;
INSERT INTO public.profiles_pending (email, role, token, expires_at, invited_by)
VALUES ('nuevo-empleado@test.local', 'empleado', 'aaaaaaaa-0000-0000-0000-000000000002',
        now() + interval '7 days', '33333333-3333-3333-3333-333333333333')
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, token = EXCLUDED.token,
  expires_at = EXCLUDED.expires_at, invited_by = EXCLUDED.invited_by;
UPDATE public.profiles_pending SET token = 'aaaaaaaa-0000-0000-0000-000000000003'
WHERE email = 'nuevo-empleado@test.local';
-- usePendingInvites: listar y cancelar otra invitación.
INSERT INTO public.profiles_pending (email, role) VALUES ('cancelada@test.local', 'viewer');
DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles_pending WHERE email IN ('nuevo-empleado@test.local', 'cancelada@test.local')) <> 2 THEN
    RAISE EXCEPTION 'FAIL G4a: el admin no ve las invitaciones';
  END IF;
END $$;
DELETE FROM public.profiles_pending WHERE email = 'cancelada@test.local';
RESET test.uid;
RESET ROLE;

-- /admin/registro: anon valida el token por RPC.
SET ROLE anon;
DO $$
DECLARE r RECORD;
BEGIN
  SELECT * INTO r FROM public.get_invite_by_token('aaaaaaaa-0000-0000-0000-000000000003');
  IF r.email IS DISTINCT FROM 'nuevo-empleado@test.local' OR r.role IS DISTINCT FROM 'empleado' THEN
    RAISE EXCEPTION 'FAIL G4b: get_invite_by_token no devolvió la invitación: %', r;
  END IF;
  RAISE NOTICE 'PASS G4: admin invita (upsert/update/delete) y anon valida el token por RPC';
END $$;
RESET ROLE;

-- auth.signUp: Supabase Auth inserta en auth.users y handle_new_user crea el perfil.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('44444444-4444-4444-4444-444444444444', 'nuevo-empleado@test.local', '{"nombre": "Empleado Nuevo"}');
DO $$
BEGIN
  IF (SELECT role FROM public.profiles WHERE id = '44444444-4444-4444-4444-444444444444') IS DISTINCT FROM 'empleado' THEN
    RAISE EXCEPTION 'FAIL G5a: el perfil no se creó con el rol invitado';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles_pending WHERE email = 'nuevo-empleado@test.local') THEN
    RAISE EXCEPTION 'FAIL G5b: la invitación no se consumió';
  END IF;
  RAISE NOTICE 'PASS G5: registro con invitación crea el perfil con su rol';
END $$;

-- ─── G6. Admin → usuarios: leer y editar perfiles; triggers siguen activos ───
UPDATE public.profiles SET updated_at = now() - interval '1 day'
WHERE id = '44444444-4444-4444-4444-444444444444';
SET ROLE authenticated;
SET test.uid = '33333333-3333-3333-3333-333333333333';
UPDATE public.profiles SET role = 'manager' WHERE id = '44444444-4444-4444-4444-444444444444';
UPDATE public.profiles SET activo = false WHERE id = '44444444-4444-4444-4444-444444444444';
DO $$
DECLARE r RECORD;
BEGIN
  SELECT role, activo, updated_at INTO r FROM public.profiles WHERE id = '44444444-4444-4444-4444-444444444444';
  IF r.role <> 'manager' OR r.activo THEN
    RAISE EXCEPTION 'FAIL G6a: el admin no pudo editar el perfil: %', r;
  END IF;
  IF r.updated_at < now() - interval '1 hour' THEN
    RAISE EXCEPTION 'FAIL G6b: el trigger update_profile_timestamp no se disparó';
  END IF;

  BEGIN
    INSERT INTO public.profiles (id, email, role) VALUES ('55555555-5555-5555-5555-555555555555', 'x@test.local', 'admin');
    RAISE EXCEPTION 'FAIL G6c: authenticated insertó en profiles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.profiles WHERE id = '44444444-4444-4444-4444-444444444444';
    RAISE EXCEPTION 'FAIL G6d: authenticated borró en profiles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    EXECUTE 'TRUNCATE public.profiles_pending';
    RAISE EXCEPTION 'FAIL G6e: authenticated truncó profiles_pending';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS G6: admin lee y edita perfiles; trigger de perfil activo; sin INSERT/DELETE/TRUNCATE';
END $$;
RESET test.uid;
RESET ROLE;

-- ─── G7. Triggers de pedidos sin EXECUTE del rol cliente ────────────────────
INSERT INTO public.pedidos (cliente_nombre, cliente_telefono, tipo_entrega, total, detalles_json)
VALUES ('Cliente Grants', '4529990000', 'tienda', 10, '[{"sku": "X", "cantidad": 1}]');
SET ROLE authenticated;
SET test.uid = '33333333-3333-3333-3333-333333333333';
DO $$
DECLARE v_id UUID; v_before TIMESTAMPTZ; v_after TIMESTAMPTZ;
BEGIN
  SELECT id, updated_at INTO v_id, v_before FROM public.pedidos WHERE cliente_telefono = '4529990000';
  PERFORM pg_sleep(0.01);
  -- validate_pedido_update debe seguir bloqueando cambios de folio.
  BEGIN
    UPDATE public.pedidos SET folio = 'FP-HACK' WHERE id = v_id;
    RAISE EXCEPTION 'FAIL G7a: el trigger validate_pedido_update no se disparó';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE 'Order identifiers%' THEN RAISE; END IF;
  END;
  UPDATE public.pedidos SET estado = 'Armando Pedido' WHERE id = v_id;
  SELECT updated_at INTO v_after FROM public.pedidos WHERE id = v_id;
  IF v_after IS NULL OR v_after = v_before THEN
    RAISE EXCEPTION 'FAIL G7b: el trigger de updated_at no se disparó';
  END IF;
  RAISE NOTICE 'PASS G7: triggers de pedidos activos sin EXECUTE para clientes';
END $$;
RESET test.uid;
RESET ROLE;

SELECT 'grants hardening ok' AS status;
