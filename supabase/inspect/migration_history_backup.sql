-- =============================================================================
-- Respaldo del historial de migraciones · TAREA-008 fase 2 · SOLO LECTURA
--
-- Devuelve una celda JSON con TODAS las filas de
-- supabase_migrations.schema_migrations, incluida la columna `statements`
-- (el SQL que se registró al aplicar cada migración). Hay que correrla ANTES
-- de `supabase migration repair --status reverted`, porque el repair borra
-- esas filas.
--
-- Guarda la salida como supabase/inspect/snapshot-YYYYMMDD-migration-history.json
-- (ignorado por git: incluye created_by, que puede ser un correo).
-- Compatible con PostgreSQL 15 y 17. Solo SELECT; sin DO blocks.
-- =============================================================================
select jsonb_build_object(
  'snapshot', 'historial de migraciones (respaldo previo al repair)',
  'generated_at', now(),
  'server_version', current_setting('server_version'),
  'row_count', (select count(*) from supabase_migrations.schema_migrations),
  'rows', coalesce((
    select jsonb_agg(to_jsonb(m) order by m.version)
    from supabase_migrations.schema_migrations m
  ), '[]'::jsonb)
)::text as migration_history_backup;
