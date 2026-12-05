-- =============================================================================
-- Snapshot del esquema vivo de Supabase · TAREA-008 fase 1 · SOLO LECTURA
-- Solo SELECT sobre catálogos. Compatible con PostgreSQL 15 y 17. Sin DO blocks
-- ni funciones temporales. Devuelve una fila con una celda JSON. Ver README.md.
-- =============================================================================

-- =============================================================================
-- CONSULTA 2/3 · SOLO LECTURA
-- Funciones y procedimientos del esquema public: firma, SECURITY DEFINER,
-- search_path y demás SET, volatilidad, dueño, ACL (EXECUTE) y la definición
-- completa con pg_get_functiondef. Las funciones que pertenecen a una
-- extensión se listan aparte, solo con su firma.
-- =============================================================================
with fns as (
  select p.oid, p.proname, p.prokind, p.prosecdef, p.provolatile, p.proconfig, p.proowner, p.proacl, p.prolang,
         exists (
           select 1 from pg_catalog.pg_depend dp
           where dp.classid = 'pg_catalog.pg_proc'::regclass and dp.objid = p.oid and dp.deptype = 'e'
         ) as from_extension
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
)
select jsonb_build_object(
  'snapshot', '2/3 public: funciones',
  'generated_at', now(),
  'server_version', current_setting('server_version'),
  'functions', coalesce((
    select jsonb_agg(jsonb_build_object(
      'signature', f.oid::regprocedure::text,
      'kind', case f.prokind when 'p' then 'PROCEDURE' else 'FUNCTION' end,
      'returns', pg_catalog.pg_get_function_result(f.oid),
      'language', l.lanname,
      'security_definer', f.prosecdef,
      'volatility', case f.provolatile when 'i' then 'IMMUTABLE' when 's' then 'STABLE' else 'VOLATILE' end,
      'search_path', (
        select substr(cfg, length('search_path=') + 1)
        from unnest(f.proconfig) cfg
        where cfg like 'search_path=%'
        limit 1
      ),
      'config', to_jsonb(f.proconfig),
      'owner', pg_catalog.pg_get_userbyid(f.proowner),
      'acl', f.proacl::text[],
      'comment', pg_catalog.obj_description(f.oid, 'pg_proc'),
      'definition', pg_catalog.pg_get_functiondef(f.oid)
    ) order by f.proname, f.oid::regprocedure::text)
    from fns f
    join pg_catalog.pg_language l on l.oid = f.prolang
    where f.prokind in ('f', 'p') and not f.from_extension
  ), '[]'::jsonb),
  'aggregates_or_window', coalesce((
    select jsonb_agg(f.oid::regprocedure::text order by f.oid::regprocedure::text)
    from fns f
    where f.prokind in ('a', 'w') and not f.from_extension
  ), '[]'::jsonb),
  'extension_functions_in_public', coalesce((
    select jsonb_agg(f.oid::regprocedure::text order by f.oid::regprocedure::text)
    from fns f
    where f.from_extension
  ), '[]'::jsonb)
)::text as snapshot_2;
