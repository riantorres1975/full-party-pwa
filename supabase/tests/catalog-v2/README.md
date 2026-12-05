# Harness de pruebas SQL — Catálogo V2

Aplica el esquema de `supabase/migrations/`, que empieza con el baseline del esquema vivo (TAREA-008). Después carga los datos demo del catálogo V2 (`supabase/legacy/root/006_catalog_seed.sql` y `011_catalog_glomex_pricing.sql`) y corre los casos de prueba obligatorios del §33 del plan maestro, más las verificaciones RLS. Requiere **PostgreSQL 17**, porque el baseline otorga el privilegio `MAINTAIN`.

## Contenido

| Archivo | Rol |
|---|---|
| `00_bootstrap.sql` | Stubs del entorno Supabase en Postgres vanilla: esquema `auth` + `auth.uid()` (configurable con `SET test.uid`), roles `anon`/`authenticated`/`service_role`, esquema `extensions`, publicación `supabase_realtime` y un `storage` mínimo (`buckets`, `objects`) |
| `96_grants_hardening.sql` | Grants (TAREA-029): anon sin acceso directo ni TRUNCATE en `profiles`/`profiles_pending`, ningún cliente con TRUNCATE/REFERENCES/TRIGGER/MAINTAIN, triggers sin EXECUTE para clientes pero activos, y flujo invitación → `get_invite_by_token` → alta en `auth.users` → perfil con rol |
| `97_configuracion_public_select.sql` | RLS de `configuracion`: anon lee solo las claves públicas, incluida `colores_agotados` (TAREA-022c) |
| `98_test_cases_a.sql` | Casos A–H: seeds, mayoreo, caja, oasis/espuma, producto simple, combinaciones inexistentes, constraints, RPCs de lectura |
| `99_test_cases_b.sql` | Casos I–L: validación de carrito, pedidos + snapshot, inventario compartido/separado, idempotencia, sobreventa, compatibilidad V1 (SKIP: `productos` ya no existe), RLS público vs panel |
| `run_all.sh` | Runner: bootstrap → `migrations/*.sql` en orden → datos demo → pruebas, con `ON_ERROR_STOP` |

## Ejecutar (Docker)

```bash
docker run -d --name pg-catalog-test -e POSTGRES_PASSWORD=postgres postgres:17-alpine
# esperar unos segundos a que inicie
docker exec pg-catalog-test psql -U postgres -c "CREATE DATABASE catalog_test;"
docker exec pg-catalog-test mkdir -p /harness /repo/migrations /repo/legacy

# copiar el esquema (migraciones) y los datos demo
for f in supabase/migrations/*.sql; do docker cp "$f" pg-catalog-test:/repo/migrations/; done
for f in supabase/legacy/root/006_catalog_seed.sql supabase/legacy/root/011_catalog_glomex_pricing.sql; do docker cp "$f" pg-catalog-test:/repo/legacy/; done
for f in supabase/tests/catalog-v2/*; do docker cp "$f" pg-catalog-test:/harness/; done

docker exec pg-catalog-test sh /harness/run_all.sh
```

Salida esperada: líneas `PASS …` (y `SKIP K`/`SKIP L0b`, que dependen de tablas V1 que ya no existen) y
`══ TODOS LOS CASOS DE PRUEBA + RLS PASARON ══`.

Para una corrida limpia:

```bash
docker exec pg-catalog-test psql -U postgres -c "DROP DATABASE catalog_test;"
docker exec pg-catalog-test psql -U postgres -c "CREATE DATABASE catalog_test;"
docker exec pg-catalog-test sh /harness/run_all.sh
```

## Cobertura (§33 del plan maestro)

- [x] Globo con mayoreo: 11×$85, 12×$78, 20×$78, nivel indicado, total del servidor
- [x] Globo por caja: 1 caja = 100 bolsas, precio de caja independiente ($900), snapshot y mensaje por caja
- [x] Tarifario Glomex: Standard 5/10/12 y Chrome 12 con mayoreo desde 12 bolsas
- [x] Caja de piezas (oasis, sin bolsa)
- [x] Caja de latas (espuma, anidación de presentaciones)
- [x] Producto simple (bomba, sin gama/color/medida)
- [x] Combinación inexistente (Chrome Dorado 5″)
- [x] Inventario compartido (reserva en unidades base)
- [x] Inventario separado (reserva por presentación)
- [x] Carrito canónico (precio de servidor, nivel, contenido total)
- [x] Pedido con snapshot completo + idempotencia + bloqueo de sobreventa
- [x] RLS: público solo lee activos / no lee inventario / no escribe; panel por rol
- [x] Operación masiva atómica: variante + presentación + mayoreo + caja + inventario
- [x] RPC masiva bloqueada para `anon` y `viewer`
