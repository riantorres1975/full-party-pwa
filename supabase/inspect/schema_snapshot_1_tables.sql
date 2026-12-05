-- =============================================================================
-- Snapshot del esquema vivo de Supabase · TAREA-008 fase 1 · SOLO LECTURA
-- Solo SELECT sobre catálogos. Compatible con PostgreSQL 15 y 17. Sin DO blocks
-- ni funciones temporales. Devuelve una fila con una celda JSON. Ver README.md.
-- =============================================================================

-- =============================================================================
-- CONSULTA 1/3 · SOLO LECTURA
-- Esquema public: tablas (columnas, constraints, índices, RLS, políticas,
-- grants a anon/authenticated/PUBLIC, triggers), vistas, secuencias, tipos
-- (enum/dominio/compuesto) y tablas publicadas para Realtime.
-- =============================================================================
with tabs as (
  select c.oid, c.relname, c.relowner, c.relacl, c.relrowsecurity, c.relforcerowsecurity, c.relkind
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
)
select jsonb_build_object(
  'snapshot', '1/3 public: tablas, vistas, secuencias, tipos, realtime',
  'generated_at', now(),
  'server_version', current_setting('server_version'),
  'tables', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', t.relname,
      'kind', t.relkind,
      'owner', pg_catalog.pg_get_userbyid(t.relowner),
      'comment', pg_catalog.obj_description(t.oid, 'pg_class'),
      'rls_enabled', t.relrowsecurity,
      'rls_forced', t.relforcerowsecurity,
      'columns', (
        select jsonb_agg(jsonb_build_object(
          'name', a.attname,
          'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
          'nullable', not a.attnotnull,
          'default', pg_catalog.pg_get_expr(d.adbin, d.adrelid),
          'identity', nullif(a.attidentity::text, ''),
          'generated', nullif(a.attgenerated::text, ''),
          'column_grants', (
            select jsonb_object_agg(g.grantee_name, g.privs)
            from (
              select case when x.grantee = 0 then 'PUBLIC' else pg_catalog.pg_get_userbyid(x.grantee) end as grantee_name,
                     jsonb_agg(x.privilege_type order by x.privilege_type) as privs
              from pg_catalog.aclexplode(a.attacl) x
              group by 1
            ) g
            where g.grantee_name in ('anon', 'authenticated', 'PUBLIC')
          )
        ) order by a.attnum)
        from pg_catalog.pg_attribute a
        left join pg_catalog.pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
      ),
      'constraints', (
        select jsonb_agg(jsonb_build_object(
          'name', co.conname,
          'type', case co.contype
                    when 'p' then 'PRIMARY KEY' when 'f' then 'FOREIGN KEY'
                    when 'u' then 'UNIQUE' when 'c' then 'CHECK'
                    when 'x' then 'EXCLUDE' when 't' then 'TRIGGER'
                    else co.contype::text end,
          'definition', pg_catalog.pg_get_constraintdef(co.oid, true)
        ) order by co.contype, co.conname)
        from pg_catalog.pg_constraint co
        where co.conrelid = t.oid
      ),
      'indexes', (
        select jsonb_agg(jsonb_build_object('name', i.indexname, 'definition', i.indexdef) order by i.indexname)
        from pg_catalog.pg_indexes i
        where i.schemaname = 'public' and i.tablename = t.relname
      ),
      'policies', (
        select jsonb_agg(jsonb_build_object(
          'name', p.policyname,
          'permissive', p.permissive,
          'command', p.cmd,
          'roles', to_jsonb(p.roles),
          'using', p.qual,
          'with_check', p.with_check
        ) order by p.policyname)
        from pg_catalog.pg_policies p
        where p.schemaname = 'public' and p.tablename = t.relname
      ),
      'grants', (
        select jsonb_object_agg(g.grantee_name, g.privs)
        from (
          select case when x.grantee = 0 then 'PUBLIC' else pg_catalog.pg_get_userbyid(x.grantee) end as grantee_name,
                 jsonb_agg(x.privilege_type order by x.privilege_type) as privs
          from pg_catalog.aclexplode(t.relacl) x
          group by 1
        ) g
        where g.grantee_name in ('anon', 'authenticated', 'PUBLIC')
      ),
      'acl', t.relacl::text[],
      'triggers', (
        select jsonb_agg(jsonb_build_object(
          'name', tg.tgname,
          'enabled', tg.tgenabled,
          'function', tg.tgfoid::regprocedure::text,
          'definition', pg_catalog.pg_get_triggerdef(tg.oid, true)
        ) order by tg.tgname)
        from pg_catalog.pg_trigger tg
        where tg.tgrelid = t.oid and not tg.tgisinternal
      )
    ) order by t.relname)
    from tabs t
  ), '[]'::jsonb),
  'views', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c.relname,
      'kind', case c.relkind when 'm' then 'MATERIALIZED VIEW' else 'VIEW' end,
      'owner', pg_catalog.pg_get_userbyid(c.relowner),
      'options', to_jsonb(c.reloptions),
      'acl', c.relacl::text[],
      'definition', pg_catalog.pg_get_viewdef(c.oid, true)
    ) order by c.relname)
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('v', 'm')
  ), '[]'::jsonb),
  'sequences', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c.relname,
      'type', pg_catalog.format_type(s.seqtypid, null),
      'start', s.seqstart,
      'increment', s.seqincrement,
      'owned_by', (
        select dc.relname || '.' || a.attname
        from pg_catalog.pg_depend dp
        join pg_catalog.pg_class dc on dc.oid = dp.refobjid
        join pg_catalog.pg_attribute a on a.attrelid = dp.refobjid and a.attnum = dp.refobjsubid
        where dp.classid = 'pg_catalog.pg_class'::regclass and dp.objid = c.oid
          and dp.refclassid = 'pg_catalog.pg_class'::regclass and dp.deptype in ('a', 'i')
        limit 1
      ),
      'acl', c.relacl::text[]
    ) order by c.relname)
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_sequence s on s.seqrelid = c.oid
    where n.nspname = 'public' and c.relkind = 'S'
  ), '[]'::jsonb),
  'types', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', ty.typname,
      'kind', case ty.typtype when 'e' then 'ENUM' when 'd' then 'DOMAIN' when 'c' then 'COMPOSITE' else ty.typtype::text end,
      'enum_labels', (
        select jsonb_agg(e.enumlabel order by e.enumsortorder)
        from pg_catalog.pg_enum e where e.enumtypid = ty.oid
      ),
      'domain_base', case when ty.typtype = 'd' then pg_catalog.format_type(ty.typbasetype, ty.typtypmod) end,
      'domain_constraints', (
        select jsonb_agg(pg_catalog.pg_get_constraintdef(co.oid, true))
        from pg_catalog.pg_constraint co where co.contypid = ty.oid
      ),
      'composite_columns', (
        select jsonb_agg(jsonb_build_object('name', a.attname, 'type', pg_catalog.format_type(a.atttypid, a.atttypmod)) order by a.attnum)
        from pg_catalog.pg_attribute a
        where ty.typtype = 'c' and a.attrelid = ty.typrelid and a.attnum > 0 and not a.attisdropped
      )
    ) order by ty.typname)
    from pg_catalog.pg_type ty
    join pg_catalog.pg_namespace n on n.oid = ty.typnamespace
    where n.nspname = 'public'
      and (ty.typtype in ('e', 'd')
           or (ty.typtype = 'c' and exists (
                 select 1 from pg_catalog.pg_class rc where rc.oid = ty.typrelid and rc.relkind = 'c')))
  ), '[]'::jsonb),
  'publications', coalesce((
    select jsonb_agg(jsonb_build_object('publication', pt.pubname, 'schema', pt.schemaname, 'table', pt.tablename)
                     order by pt.pubname, pt.schemaname, pt.tablename)
    from pg_catalog.pg_publication_tables pt
    where pt.schemaname = 'public'
  ), '[]'::jsonb)
)::text as snapshot_1;
