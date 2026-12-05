# Instalación — Full Party Uruapan PWA

Guía breve para levantar el proyecto en local y desplegarlo. Arquitectura y
convenciones: [`CLAUDE.md`](CLAUDE.md).

## Requisitos

- Node.js 22 (la versión que usa el CI en `.github/workflows/security.yml`).
- Un proyecto de Supabase (base de datos, Auth y Storage).
- [Supabase CLI](https://supabase.com/docs/guides/cli) para aplicar migraciones.
- Una cuenta de Vercel para el despliegue.

## 1. Variables de entorno

Copia `.env.example` como `.env` y rellénalo. Las variables `VITE_*` se
incrustan en el build y son públicas; no pongas secretos en ellas.

| Variable | Uso |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API. La anon key es pública; RLS protege los datos. |
| `VITE_WHATSAPP_NUMBER` | Número de WhatsApp de pedidos, con lada y sin espacios (`521…`). |
| `VITE_NOMBRE_NEGOCIO`, `VITE_HORARIO_TIENDA`, `VITE_SITE_URL`, `VITE_MONEDA` | Datos del negocio y URL pública del sitio. |
| `VITE_SUC1_*`, `VITE_SUC2_*` | Nombre, etiqueta, dirección, Google Maps y Facebook de cada sucursal. |
| `VITE_ADMIN_EMAILS` | Lista secundaria de correos admin, separados por coma. El acceso real lo da el rol en `profiles`. |
| `VITE_TIKTOK_URL` | Red social; vacío oculta el botón. |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | Solo para las pruebas E2E del panel, en local o en CI. |

Las funciones de `api/` leen `SUPABASE_URL` / `SUPABASE_ANON_KEY` y `SITE_URL`,
y si no existen usan sus equivalentes `VITE_*`.

## 2. Instalar y correr

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build de producción en dist/
npm run preview    # sirve el build en http://localhost:4173
```

## 3. Base de datos (Supabase)

El historial de migraciones está en `supabase/migrations/`. Para aplicarlo con
la CLI:

```bash
supabase login
supabase link --project-ref <ref-del-proyecto>
supabase db push
```

> **Nota:** `supabase/migrations/` empieza con un *baseline* del esquema vivo
> (`20261204200000_baseline_live_schema.sql`, TAREA-008), así que `db push` crea el
> esquema completo en un proyecto vacío. **No crea datos** (catálogo, configuración).
> Los SQL antiguos están archivados en `supabase/legacy/`: no los ejecutes.

Para el panel `/admin` hace falta un usuario en Supabase Auth con rol
`admin`, `manager`, `empleado` o `viewer` en la tabla `profiles`. Los nuevos
usuarios se registran con invitación en `/admin/registro`. Cómo asignar el
primer administrador en un proyecto nuevo: **pendiente de confirmar**.

## 4. Pruebas

```bash
npm test                  # unitarias (node --test, tests/*.test.js)
npm run test:e2e:public   # E2E públicas con Playwright
```

Detalles, E2E del panel y Lighthouse: [`docs/testing.md`](docs/testing.md).
Pruebas SQL del catálogo v2 (Postgres en Docker):
[`supabase/tests/catalog-v2/README.md`](supabase/tests/catalog-v2/README.md).

## 5. Despliegue en Vercel

1. Importa el repositorio en Vercel. Vite se detecta solo: el build es
   `npm run build` y la salida es `dist/`.
2. En Project Settings → Environment Variables, carga las mismas variables del
   `.env` (sin las `E2E_*`).
3. `vercel.json` ya define las reescrituras de la SPA, `/p/:id` (vista previa
   de producto), la vista previa de `?colores=` para crawlers, la redirección
   del dominio sin `www` y los headers de seguridad (CSP). Si agregas un origen
   externo, actualiza `connect-src` / `img-src` en la CSP.
4. El dominio y su DNS se configuran en Vercel → Domains.
