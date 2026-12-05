-- =============================================================================
-- Snapshot del esquema vivo de Supabase · TAREA-008 fase 1 · SOLO LECTURA
-- Solo SELECT sobre catálogos. Compatible con PostgreSQL 15 y 17. Sin DO blocks
-- ni funciones temporales. Devuelve una fila con una celda JSON. Ver README.md.
-- =============================================================================

-- =============================================================================
-- CONSULTA 3/3 · SOLO LECTURA
-- Storage (buckets, RLS y políticas de storage.objects/buckets), triggers de
-- otros esquemas que llaman funciones de public (p. ej. auth.users ->
-- handle_new_user), extensiones, privilegios del esquema public y sus
-- privilegios por defecto, y el historial de migraciones aplicadas.
-- El historial se lee con query_to_xml (función nativa) para que la consulta
-- no falle si la tabla supabase_migrations.schema_migrations no existe.
-- =============================================================================
select jsonb_build_object(
  'snapshot', '3/3 storage, triggers externos, extensiones, privilegios, migraciones',
  'generated_at', now(),
  'server_version', current_setting('server_version'),
  'storage_buckets', coalesce((
    select jsonb_agg(to_jsonb(b) order by b.id)
    from storage.buckets b
  ), '[]'::jsonb),
  'storage_tables', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c.relname,
      'rls_enabled', c.relrowsecurity,
      'rls_forced', c.relforcerowsecurity,
      'acl', c.relacl::text[]
    ) order by c.relname)
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'storage' and c.relkind in ('r', 'p')
  ), '[]'::jsonb),
  'storage_policies', coalesce((
    select jsonb_agg(jsonb_build_object(
      'table', p.tablename,
      'name', p.policyname,
      'permissive', p.permissive,
      'command', p.cmd,
      'roles', to_jsonb(p.roles),
      'using', p.qual,
      'with_check', p.with_check
    ) order by p.tablename, p.policyname)
    from pg_catalog.pg_policies p
    where p.schemaname = 'storage'
  ), '[]'::jsonb),
  'external_triggers_calling_public', coalesce((
    select jsonb_agg(jsonb_build_object(
      'table', tg.tgrelid::regclass::text,
      'name', tg.tgname,
      'enabled', tg.tgenabled,
      'function', tg.tgfoid::regprocedure::text,
      'definition', pg_catalog.pg_get_triggerdef(tg.oid, true)
    ) order by tg.tgrelid::regclass::text, tg.tgname)
    from pg_catalog.pg_trigger tg
    join pg_catalog.pg_class c on c.oid = tg.tgrelid
    join pg_catalog.pg_namespace tn on tn.oid = c.relnamespace
    join pg_catalog.pg_proc p on p.oid = tg.tgfoid
    join pg_catalog.pg_namespace pn on pn.oid = p.pronamespace
    where not tg.tgisinternal and tn.nspname <> 'public' and pn.nspname = 'public'
  ), '[]'::jsonb),
  'extensions', coalesce((
    select jsonb_agg(jsonb_build_object('name', e.extname, 'version', e.extversion, 'schema', n.nspname) order by e.extname)
    from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid = e.extnamespace
  ), '[]'::jsonb),
  'schema_public_acl', (
    select n.nspacl::text[] from pg_catalog.pg_namespace n where n.nspname = 'public'
  ),
  'default_privileges_public', coalesce((
    select jsonb_agg(jsonb_build_object(
      'role', pg_catalog.pg_get_userbyid(da.defaclrole),
      'object_type', case da.defaclobjtype when 'r' then 'TABLE' when 'S' then 'SEQUENCE' when 'f' then 'FUNCTION' when 'T' then 'TYPE' when 'n' then 'SCHEMA' else da.defaclobjtype::text end,
      'acl', da.defaclacl::text[]
    ) order by pg_catalog.pg_get_userbyid(da.defaclrole), da.defaclobjtype)
    from pg_catalog.pg_default_acl da
    join pg_catalog.pg_namespace n on n.oid = da.defaclnamespace
    where n.nspname = 'public'
  ), '[]'::jsonb),
  'migration_history', case
    when to_regclass('supabase_migrations.schema_migrations') is null then null
    else convert_from(decode((xpath('/row/j/text()', query_to_xml(
      'select encode(convert_to(coalesce(jsonb_agg(to_jsonb(m) - ''statements'' order by m.version), ''[]''::jsonb)::text, ''UTF8''), ''base64'') as j from supabase_migrations.schema_migrations m',
      false, true, '')))[1]::text, 'base64'), 'UTF8')::jsonb
  end
)::text as snapshot_3;
