-- =============================================================================
-- TAREA-029 · Hardening de grants (aprobado por el dueño)
--
-- Solo cambia privilegios. No toca políticas RLS ni datos.
--
-- Lo que la app usa por PostgREST (revisado en src/ y en las RPC del baseline):
--   * /admin/registro (anon): RPC get_invite_by_token (SECURITY DEFINER) y
--     auth.signUp. El perfil lo crea el trigger handle_new_user (SECURITY
--     DEFINER, dueño postgres) sobre auth.users, que también borra la
--     invitación. anon no necesita ningún grant en profiles ni profiles_pending.
--   * Admin → usuarios (authenticated):
--       profiles          SELECT (useUsuarios, PermissionsContext) y UPDATE de
--                         role/activo (useUsuarios). Nunca INSERT ni DELETE:
--                         el alta la hace handle_new_user.
--       profiles_pending  SELECT, upsert (INSERT + UPDATE), UPDATE y DELETE
--                         (useInvitarUsuario, usePendingInvites).
--   * check_email_exists: RPC SECURITY DEFINER (authenticated).
-- TRUNCATE, REFERENCES, TRIGGER y MAINTAIN no los usa ninguna ruta. TRUNCATE
-- además no pasa por RLS.
-- =============================================================================

-- 1. Privilegios sin uso, en todas las tablas de public (hoy solo profiles y
--    profiles_pending los tienen; el resto queda igual).
revoke truncate, references, trigger, maintain
  on all tables in schema public
  from anon, authenticated;

-- 2. anon: ningún acceso directo a perfiles ni invitaciones.
revoke all on table public.profiles from anon;
revoke all on table public.profiles_pending from anon;

-- 3. authenticated en profiles: queda SELECT + UPDATE (RLS sigue decidiendo
--    qué filas). profiles_pending conserva SELECT/INSERT/UPDATE/DELETE.
revoke insert, delete on table public.profiles from authenticated;

-- 4. Funciones de trigger: el rol que dispara la operación no necesita
--    EXECUTE (PostgreSQL solo lo exige al crear el trigger). Las RPC que llama
--    la app no se tocan.
revoke execute on function public.catalog_check_inventory_policy() from public, anon, authenticated;
revoke execute on function public.catalog_check_nested_same_variant() from public, anon, authenticated;
revoke execute on function public.catalog_prevent_category_cycle() from public, anon, authenticated;
revoke execute on function public.catalog_prevent_presentation_cycle() from public, anon, authenticated;
revoke execute on function public.catalog_set_updated_at() from public, anon, authenticated;
revoke execute on function public.check_order_rate_limit() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.normalize_public_pedido() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.update_profile_timestamp() from public, anon, authenticated;
revoke execute on function public.validate_pedido_update() from public, anon, authenticated;

-- 5. Tablas futuras creadas por postgres: que ya no hereden los privilegios
--    sin uso. El resto del default de Supabase (SELECT/INSERT/UPDATE/DELETE y
--    EXECUTE en funciones) no cambia: cada migración nueva debe declarar sus
--    grants y activar RLS.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;
