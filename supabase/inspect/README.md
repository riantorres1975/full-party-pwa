# Snapshot del esquema vivo (TAREA-008)

Son tres consultas de **solo lectura**: `schema_snapshot_1_tables.sql`, `schema_snapshot_2_functions.sql` y `schema_snapshot_3_storage_misc.sql`. Cada una devuelve una celda JSON.
El dueño no tiene que ejecutar nada. Las corre el Tech Lead, una por archivo, con `npx --no-install supabase db query --remote=<project-ref> --read-only -f supabase/inspect/<archivo>.sql`.
Guarda cada salida como `supabase/inspect/snapshot-YYYYMMDD-<n>.json`, donde `<n>` es 1, 2 o 3, sin cambiar el contenido. Si sale envuelta en `{rows:[...]}`, también vale. Los `snapshot-*.json` están en `.gitignore`.
Plan B, sin CLI: en el SQL Editor del panel de Supabase pega un archivo a la vez, córrelo, copia la celda y guárdala con el mismo nombre.
Las consultas solo leen `pg_catalog`, `information_schema`, `storage.buckets` y `supabase_migrations`. No modifican la base.

Herramientas de la fase 2. Ninguna se conecta a una base:
- `gen_baseline.py <dir> <fecha> <salida.sql>` genera el baseline a partir de los tres snapshots.
- `compare_snapshots.py <dir_vivo> <dir_local> <fecha>` compara los snapshots de un Postgres local (`local-{1,2,3}.json`) con los del vivo.
- `migration_history_backup.sql` es una consulta de solo lectura que respalda el historial completo, incluido `statements`, antes del `migration repair`. Ver `supabase/legacy/README.md`.
