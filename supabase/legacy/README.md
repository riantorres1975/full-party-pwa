# SQL histórico (archivado en TAREA-008)

**No ejecutes nada de esta carpeta contra ninguna base.** Desde el 2026-12-04 la
única fuente de verdad del esquema es `supabase/migrations/`, que empieza con
`20261204200000_baseline_live_schema.sql`. Ese baseline se generó a partir del
esquema vivo (`supabase/inspect/snapshot-20261204-{1,2,3}.json`), y en Docker
(`supabase/postgres` 17.6) quedó con **cero diferencias** respecto al vivo
(`supabase/inspect/compare_snapshots.py`). Aquí se conserva el SQL que produjo ese
esquema, para consultar su historia.

## `root/`: los 25 `*.sql` que estaban en la raíz del repo

Entre marzo y julio de 2026 se aplicaron a mano en el SQL Editor (los
`supabase_*.sql`) o con herramientas de Supabase (`001`–`010`, que en el historial aparecen como `catalog_v2_*`). La mayoría no quedó
registrada en el historial de migraciones. La clasificación detallada de cada
archivo (vigente, superado, legacy) está en `docs/agents/backend-datos.md`
(TAREA-003).

| Grupo | Archivos | Estado |
|---|---|---|
| V1 base | `supabase_setup.sql`, `supabase_profiles_migration.sql`, `supabase_invites_migration.sql`, `supabase_pagos_migration.sql`, `supabase_security_hardening.sql`, `supabase_public_order_rpc.sql`, `supabase_order_idempotency.sql`, `supabase_category_config.sql`, `supabase_rate_limit.sql`, `supabase_security_fixes.sql`, `supabase_order_integrity.sql` | Lo vigente de estos archivos (`pedidos`, `configuracion`, `admins`, `profiles`, `profiles_pending` y sus RLS y funciones) ya está en el baseline. Algunas partes están superadas. |
| V1 eliminado | `supabase_inventario_migration.sql`, `supabase_productos_mayoreo_migration.sql`, `supabase_catalog_scalability.sql` | Trabajan sobre `productos`, que `007` eliminó. |
| Catálogo v2 | `001`–`007`, `009`, `010`, `011` | Lo vigente está en el baseline. `006` y `011` se siguen usando **solo como datos demo** del harness `supabase/tests/catalog-v2/`. |
| Rollback | `008_catalog_rollback.DO_NOT_RUN.sql` | **Obsoleto y peligroso.** Borraría todo el catálogo v2 y recrearía `productos` sin PK ni RLS. Tiene una guarda que aborta la transacción. Para revertir cambios usa backups/PITR de Supabase o una migración nueva hacia adelante. |

## `migrations-pre-baseline/`: las 15 migraciones anteriores al baseline

Su efecto ya está en el baseline. Las versiones locales **no coinciden** con las
del historial remoto, porque al aplicarlas en remoto se registraron con
otro timestamp. `20261204120000_configuracion_colores_agotados.sql` se aplicó en
producción, pero no quedó en el historial.

## Historial remoto → archivo

| Versión remota | Nombre remoto | Archivo archivado |
|---|---|---|
| 20260727230314 | catalog_v2_001_backup_and_cleanup | `root/001_catalog_backup_and_cleanup.sql` |
| 20260727230347 | catalog_v2_002_schema | `root/002_catalog_schema.sql` |
| 20260727230349 | catalog_v2_003_constraints_indexes | `root/003_catalog_constraints_indexes.sql` |
| 20260727230351 | catalog_v2_004_rls | `root/004_catalog_rls.sql` |
| 20260727230555 | catalog_v2_005_functions | `root/005_catalog_functions.sql` |
| 20260727230613 | catalog_v2_006_seed | `root/006_catalog_seed.sql` |
| 20260727231043 | order_idempotency_canonical_total | `root/supabase_order_idempotency.sql` (aprox.) |
| 20260727231305 | catalog_v2_009_rls_policy_optimization | `root/009_catalog_rls_policy_optimization.sql` |
| 20260728001751 | catalog_v2_010_bulk_operations | `root/010_catalog_bulk_operations.sql` |
| 20260728002233, 002319, 002424 | catalog_v2_010_bulk_operations_{diagnostics,json_null_fix,result_ids} | sin archivo (la versión final de la función está en el baseline) |
| 20260728161109 | catalog_inventory_lifecycle | `migrations-pre-baseline/20260728160342_…` |
| 20260728162135 | remove_legacy_catalog_v1 | `root/007_catalog_remove_legacy.sql` |
| 20260728163729 | secure_admins_rls | `migrations-pre-baseline/20260728163558_…` |
| 20260728163929 | restrict_email_lookup_to_admins | `migrations-pre-baseline/20260728163857_…` |
| 20260728164246 | harden_order_helper_functions | `migrations-pre-baseline/20260728164200_…` |
| 20260728170728 | move_pg_trgm_to_extensions | `migrations-pre-baseline/20260728170415_…` |
| 20260728170730 | harden_product_image_storage | `migrations-pre-baseline/20260728170416_…` |
| 20260728173151 | import_catalog_v1 | `migrations-pre-baseline/20260728172352_…` |
| 20260728180543 | remove_macarron_line | `migrations-pre-baseline/20260728180515_…` |
| 20260728221826 | normalize_glomex_standard_matrix | `migrations-pre-baseline/20260728221447_…` |
| 20260728222633 | add_glomex_standard_18_five_piece_bag | `migrations-pre-baseline/20260728222526_…` |
| 20260728223645 | normalize_glomex_pastel_matrix | `migrations-pre-baseline/20260728223339_…` |
| 20260728224345 | normalize_glomex_retro_matrix | `migrations-pre-baseline/20260728224500_…` |
| 20260728224601 | fix_glomex_retro_color_labels | `migrations-pre-baseline/20260728225000_…` |
| 20260728232108 | cleanup_glomex_retro_inherited_images | `migrations-pre-baseline/20260728232038_…` |

## Reparación del historial remoto (pendiente; requiere aprobación del dueño)

Hasta que se haga, **nadie debe correr `supabase db push`**. Intentaría aplicar
el baseline sobre producción, fallaría con "already exists" y la transacción se
revertiría.

1. Respaldo, de solo lectura:
   `npx --no-install supabase db query --remote=<ref> --read-only -f supabase/inspect/migration_history_backup.sql`
   → `supabase/inspect/snapshot-YYYYMMDD-migration-history.json`
2. Quitar las 27 versiones remotas. Esto escribe en `supabase_migrations.schema_migrations`; el esquema no cambia:
   `npx --no-install supabase migration repair --status reverted 20260727230314 20260727230347 20260727230349 20260727230351 20260727230555 20260727230613 20260727231043 20260727231305 20260728001751 20260728002233 20260728002319 20260728002424 20260728161109 20260728162135 20260728163729 20260728163929 20260728164246 20260728170728 20260728170730 20260728173151 20260728180543 20260728221826 20260728222633 20260728223645 20260728224345 20260728224601 20260728232108 --linked`
3. Marcar el baseline como aplicado:
   `npx --no-install supabase migration repair --status applied 20261204200000 --linked`
4. Verificar: `npx --no-install supabase migration list --linked` debe mostrar una sola fila, 20261204200000, en local y en remoto. `npx --no-install supabase db push --dry-run --linked` no debe tener nada pendiente.

## Pendiente de decisión (fuera del baseline)

- Las tablas `public.productos_backup_v1` y `public.catalog_v1_object_backup` siguen en producción. Tienen RLS y no tienen grants para anon ni authenticated. El baseline no las incluye.
- Seed de datos (catálogo y `configuracion`) para entornos nuevos. El baseline es solo esquema.
