"""Genera la migración baseline a partir de los snapshots JSON (TAREA-008 fase 2).

Uso: python gen_baseline.py <dir_snapshots> <fecha> <salida.sql>
Solo lee los JSON; no se conecta a ninguna base.
"""
import json
import re
import sys

SNAP_DIR, DATE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
EXCLUDED_TABLES = {'productos_backup_v1', 'catalog_v1_object_backup'}
MANAGED_ROLES = ['anon', 'authenticated', 'service_role']
PRIV = {'a': 'INSERT', 'r': 'SELECT', 'w': 'UPDATE', 'd': 'DELETE', 'D': 'TRUNCATE',
        'x': 'REFERENCES', 't': 'TRIGGER', 'm': 'MAINTAIN', 'X': 'EXECUTE', 'U': 'USAGE'}
# Extensiones que crea el proyecto (las de plataforma, como vault y pg_stat_statements, no).
PROJECT_EXTENSIONS = ['btree_gist', 'pg_trgm', 'pgcrypto', 'unaccent', 'uuid-ossp']


def load(n):
    with open(f'{SNAP_DIR}/snapshot-{DATE}-{n}.json', encoding='utf-8') as fh:
        d = json.load(fh)
    v = d['rows'][0][f'snapshot_{n}']
    return json.loads(v) if isinstance(v, str) else v


def ident(name):
    return name if re.fullmatch(r'[a-z_][a-z0-9_]*', name) else '"' + name.replace('"', '""') + '"'


def lit(s):
    return "'" + s.replace("'", "''") + "'"


def parse_acl(entries):
    """Devuelve {grantee: [(priv, with_grant)]} sin el dueño postgres."""
    out = {}
    for e in entries or []:
        grantee, rest = e.split('=', 1)
        privs, grantor = rest.split('/', 1)
        grantee = grantee or 'PUBLIC'
        if grantee == 'postgres':
            continue
        items, i = [], 0
        while i < len(privs):
            p = privs[i]
            wg = i + 1 < len(privs) and privs[i + 1] == '*'
            items.append((PRIV[p], wg))
            i += 2 if wg else 1
        out[grantee] = items
    return out


def grant_lines(obj_sql, acl):
    lines = [f'revoke all on {obj_sql} from public, {", ".join(MANAGED_ROLES)};']
    for grantee, items in parse_acl(acl).items():  # orden del vivo
        plain = [p for p, wg in items if not wg]
        withg = [p for p, wg in items if wg]
        g = 'public' if grantee == 'PUBLIC' else ident(grantee)
        if plain:
            lines.append(f'grant {", ".join(plain)} on {obj_sql} to {g};')
        if withg:
            lines.append(f'grant {", ".join(withg)} on {obj_sql} to {g} with grant option;')
    return lines


s1, s2, s3 = load(1), load(2), load(3)
tables = [t for t in s1['tables'] if t['name'] not in EXCLUDED_TABLES]
assert not s1['views'] and not s1['sequences'] and not s1['types'], 'hay vistas/secuencias/tipos: ampliar el generador'
assert not s2['aggregates_or_window'] and not s2['extension_functions_in_public']

L = []
w = L.append
w(f'''-- =============================================================================
-- Baseline del esquema vivo · TAREA-008 fase 2
--
-- Generado a partir de supabase/inspect/snapshot-{DATE}-{{1,2,3}}.json
-- (PostgreSQL {s1['server_version']}, {s1['generated_at']}). Refleja el esquema tal como
-- está en producción, incluidos los objetos creados desde el Dashboard y los
-- SQL de la raíz que ahora están en supabase/legacy/. No corrige nada: los
-- defectos detectados se arreglan en migraciones posteriores.
--
-- En la base viva esta versión se marca como aplicada con
-- `supabase migration repair` (ver supabase/legacy/README.md). NO se ejecuta
-- contra producción.
--
-- Fuera del baseline, a propósito:
--   * tablas de respaldo productos_backup_v1 y catalog_v1_object_backup
--     (su eliminación está pendiente de aprobación del dueño);
--   * datos (catálogo, configuración, pedidos): el baseline es solo esquema;
--   * objetos de plataforma: esquemas auth/storage/realtime, extensiones
--     supabase_vault y pg_stat_statements, default privileges de Supabase;
--   * comentarios de columnas (el snapshot no los captura).
-- =============================================================================

set check_function_bodies = false;
select pg_catalog.set_config('search_path', 'public', false);
''')

w('-- -----------------------------------------------------------------------------')
w('-- Extensiones')
w('-- -----------------------------------------------------------------------------')
w('create schema if not exists extensions;')
live_ext = {e['name']: e for e in s3['extensions']}
for name in PROJECT_EXTENSIONS:
    e = live_ext[name]
    w(f'create extension if not exists {ident(name) if name.isidentifier() else chr(34) + name + chr(34)} with schema {e["schema"]};')
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Funciones (check_function_bodies = false: los cuerpos se validan al usarse)')
w('-- -----------------------------------------------------------------------------')
for f in s2['functions']:
    w(f"-- {f['signature']}")
    w(f['definition'].rstrip() + ';')
    w('')
for f in s2['functions']:
    if f.get('comment'):
        w(f"comment on function public.{f['signature']} is {lit(f['comment'])};")
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Tablas')
w('-- -----------------------------------------------------------------------------')
for t in tables:
    cols = []
    for c in t['columns']:
        s = f"  {ident(c['name'])} {c['type']}"
        if c['generated'] == 's':
            s += f" generated always as ({c['default']}) stored"
        elif c['default'] is not None:
            s += f" default {c['default']}"
        if c['identity']:
            raise SystemExit('identity no soportado: ' + t['name'])
        if not c['nullable']:
            s += ' not null'
        cols.append(s)
    w(f"create table public.{ident(t['name'])} (\n" + ',\n'.join(cols) + '\n);')
    if t.get('comment'):
        w(f"comment on table public.{ident(t['name'])} is {lit(t['comment'])};")
    w('')

w('-- -----------------------------------------------------------------------------')
w('-- Constraints (PK, UNIQUE, CHECK, EXCLUDE; después FOREIGN KEY)')
w('-- -----------------------------------------------------------------------------')
order = {'PRIMARY KEY': 0, 'UNIQUE': 1, 'EXCLUDE': 2, 'CHECK': 3}
for t in tables:
    for co in sorted(t['constraints'] or [], key=lambda c: (order.get(c['type'], 9), c['name'])):
        if co['type'] == 'FOREIGN KEY':
            continue
        w(f"alter table public.{ident(t['name'])} add constraint {ident(co['name'])} {co['definition']};")
w('')
for t in tables:
    for co in sorted(t['constraints'] or [], key=lambda c: c['name']):
        if co['type'] == 'FOREIGN KEY':
            w(f"alter table public.{ident(t['name'])} add constraint {ident(co['name'])} {co['definition']};")
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Índices (los que no respaldan un constraint)')
w('-- -----------------------------------------------------------------------------')
for t in tables:
    con_names = {c['name'] for c in (t['constraints'] or []) if c['type'] in ('PRIMARY KEY', 'UNIQUE', 'EXCLUDE')}
    for i in t['indexes'] or []:
        if i['name'] not in con_names:
            w(i['definition'] + ';')
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Triggers')
w('-- -----------------------------------------------------------------------------')
for t in tables:
    for tg in t['triggers'] or []:
        assert tg['enabled'] == 'O', tg
        w(tg['definition'] + ';')
for tg in s3['external_triggers_calling_public']:
    assert tg['enabled'] == 'O', tg
    w(tg['definition'] + ';')
w('')

w('-- -----------------------------------------------------------------------------')
w('-- RLS y políticas')
w('-- -----------------------------------------------------------------------------')


def policy_sql(schema, table, p):
    roles = ', '.join('public' if r == 'public' else ident(r) for r in p['roles'])
    s = f"create policy {ident(p['name'])} on {schema}.{ident(table)} as {p['permissive'].lower()} for {p['command'].lower()} to {roles}"
    if p['using'] is not None:
        s += f"\n  using ({p['using']})"
    if p['with_check'] is not None:
        s += f"\n  with check ({p['with_check']})"
    return s + ';'


for t in tables:
    if t['rls_enabled']:
        w(f"alter table public.{ident(t['name'])} enable row level security;")
    if t['rls_forced']:
        w(f"alter table public.{ident(t['name'])} force row level security;")
w('')
for t in tables:
    for p in t['policies'] or []:
        w(policy_sql('public', t['name'], p))
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Grants (exactos: se revoca lo que dan los default privileges de Supabase)')
w('-- -----------------------------------------------------------------------------')
for t in tables:
    for line in grant_lines(f"table public.{ident(t['name'])}", t['acl']):
        w(line)
    for c in t['columns']:
        if c['column_grants']:
            for grantee, privs in c['column_grants'].items():
                w(f"grant {', '.join(privs)} ({ident(c['name'])}) on table public.{ident(t['name'])} to {ident(grantee)};")
w('')
for f in s2['functions']:
    for line in grant_lines(f"function public.{f['signature']}", f['acl']):
        w(line)
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Realtime')
w('-- -----------------------------------------------------------------------------')
pubs = {}
for p in s1['publications']:
    pubs.setdefault(p['publication'], []).append(p['table'])
for pub, tabs in sorted(pubs.items()):
    w(f"""do $$
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = {lit(pub)}) then
    create publication {ident(pub)};
  end if;
end
$$;""")
    w(f"alter publication {ident(pub)} add table " + ', '.join(f'public.{ident(x)}' for x in sorted(tabs)) + ';')
w('')

w('-- -----------------------------------------------------------------------------')
w('-- Storage')
w('-- -----------------------------------------------------------------------------')
for b in s3['storage_buckets']:
    mimes = 'null' if b['allowed_mime_types'] is None else 'array[' + ', '.join(lit(m) for m in b['allowed_mime_types']) + ']::text[]'
    size = 'null' if b['file_size_limit'] is None else str(b['file_size_limit'])
    w(f"""insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ({lit(b['id'])}, {lit(b['name'])}, {str(b['public']).lower()}, {size}, {mimes})
on conflict (id) do update set name = excluded.name, public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;""")
for p in s3['storage_policies']:
    w(policy_sql('storage', p['table'], p))
w('')

w('reset check_function_bodies;')
w("select pg_catalog.set_config('search_path', '\"$user\", public, extensions', false);")

with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(L) + '\n')
print('ok', OUT, sum(1 for _ in L))
