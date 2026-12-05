# Bitácora · Frontend Admin

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-022b] Editor de colores agotados en admin → Tienda
- Pedido por: Tech Lead
- Archivos: src/pages/admin/tienda/tiendaColoresAgotados.js (nuevo), src/pages/admin/tienda/hooks/useColoresAgotados.js (nuevo), src/pages/admin/tienda/components/ColoresAgotadosSection.jsx (nuevo), src/pages/admin/tienda/TiendaPage.jsx (import + render de la sección), tests/tiendaColoresAgotados.test.js (nuevo)
- Cambio: sección "Colores agotados" en Tienda con los 144 colores de `GAMAS_GLOMEX` en secciones plegables por gama (miniatura con `imagenColor`, nombre, código, checkbox), buscador por nombre/código sin acentos, contador ("3 colores agotados") y por gama, botones Guardar/Descartar propios y aviso `beforeunload` con cambios pendientes. Guarda en `configuracion`, clave `colores_agotados`, con `setConfigEntries` existente (sin tocar `configAdmin.js`). `valor` es JSONB (`supabase_setup.sql`), así que se escribe un arreglo ordenado y sin duplicados, p. ej. `["CH-33","ES-01"]`; la lectura acepta arreglo, texto con comas o texto JSON. Error al guardar: toast con el mensaje y se conservan los cambios. Permiso: `configuracion.edit` (igual que Tienda); sin él la sección queda de solo lectura (fieldset deshabilitado, sin botones). Textos en español directo en el componente (no se editó `src/i18n`). No se tocó BD ni migraciones.
- Pruebas: `node --test tests/tiendaColoresAgotados.test.js` → pasó 7/7. `npm test` → pasó 176/176. `npm run build` → pasó (built in 10.74s). Sin E2E nuevo ni capturas (requiere sesión admin; no se levantó servidor).
- Estado: listo para revisión
