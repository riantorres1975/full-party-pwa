"""Compara un snapshot local (local-{1,2,3}.json) con el vivo. TAREA-008 fase 2.

Uso: python compare_snapshots.py <dir_vivo> <dir_local> <fecha>. Solo lee JSON.
"""
import json, sys
live_dir, local_dir, date = sys.argv[1], sys.argv[2], sys.argv[3]
EXCL = {'productos_backup_v1', 'catalog_v1_object_backup'}
def live(n):
    d = json.load(open(f'{live_dir}/snapshot-{date}-{n}.json', encoding='utf-8'))
    v = d['rows'][0][f'snapshot_{n}']; return json.loads(v) if isinstance(v, str) else v
def local(n): return json.load(open(f'{local_dir}/local-{n}.json', encoding='utf-8'))
diffs = []
def cmp(path, a, b):
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b)): cmp(f'{path}.{k}', a.get(k, '<falta>'), b.get(k, '<falta>'))
    elif isinstance(a, list) and isinstance(b, list) and all(isinstance(x, dict) and 'name' in x for x in a + b) and (a or b):
        key = lambda x: x.get('table', '') + '/' + x['name']
        da, db = {key(x): x for x in a}, {key(x): x for x in b}
        for k in sorted(set(da) | set(db)): cmp(f'{path}[{k}]', da.get(k, '<falta>'), db.get(k, '<falta>'))
    elif a != b:
        diffs.append((path, a, b))
for n in (1, 2, 3):
    a, b = live(n), local(n)
    for k in ('generated_at', 'server_version'): a.pop(k, None); b.pop(k, None)
    if n == 1:
        a['tables'] = [t for t in a['tables'] if t['name'] not in EXCL]
    if n == 2:
        a['functions'] = {f['signature']: f for f in a['functions']}; b['functions'] = {f['signature']: f for f in b['functions']}
    if n == 3:
        # Solo lo que el baseline controla; lo demás es plataforma.
        for x in (a, b):
            x.pop('migration_history', None); x.pop('storage_tables', None); x.pop('default_privileges_public', None)
            x['storage_buckets'] = [{k: v for k, v in bk.items() if k in ('id', 'name', 'public', 'file_size_limit', 'allowed_mime_types')} for bk in x['storage_buckets']]
            x['extensions'] = [e for e in x['extensions'] if e['name'] in ('btree_gist', 'pg_trgm', 'pgcrypto', 'unaccent', 'uuid-ossp')]
            x['extensions'] = [{k: v for k, v in e.items() if k != 'version'} for e in x['extensions']]
    cmp(f's{n}', a, b)
for p, a, b in diffs:
    print('DIFF', p); print('   vivo :', json.dumps(a, ensure_ascii=False)[:400]); print('   local:', json.dumps(b, ensure_ascii=False)[:400])
print('TOTAL DIFERENCIAS:', len(diffs))
