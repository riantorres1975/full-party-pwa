#!/bin/sh
# Harness: aplica el baseline del esquema vivo + datos demo + casos de prueba.
# Desde TAREA-008 el esquema sale de supabase/migrations/ (baseline). Los SQL
# históricos están en supabase/legacy/ y solo se usan aquí como datos demo.
# Requiere PostgreSQL 17 (el baseline usa el privilegio MAINTAIN).
set -e

cd /repo

echo "== 00_bootstrap.sql"
psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -q -f /harness/00_bootstrap.sql

# Esquema: todas las migraciones vigentes, en orden de versión.
for f in $(ls /repo/migrations/*.sql | sort); do
  echo "== migrations/$(basename "$f")"
  psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -q -1 -f "$f"
done
echo "== ESQUEMA (BASELINE) APLICADO OK"

# Datos demo que esperan las pruebas (semilla y precios Glomex del catálogo V2).
for f in 006_catalog_seed.sql 011_catalog_glomex_pricing.sql; do
  echo "== legacy/root/$f (datos demo)"
  psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -q -f "/repo/legacy/$f"
done
echo "== DATOS DEMO APLICADOS OK"

echo "== 96_grants_hardening.sql"
psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -f /harness/96_grants_hardening.sql

echo "== 97_configuracion_public_select.sql"
psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -f /harness/97_configuracion_public_select.sql

echo "== 98_test_cases_a.sql"
psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -q -f /harness/98_test_cases_a.sql

echo "== 99_test_cases_b.sql"
psql -U postgres -d catalog_test -v ON_ERROR_STOP=1 -f /harness/99_test_cases_b.sql
