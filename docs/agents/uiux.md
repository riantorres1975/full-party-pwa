# Bitácora · UI/UX Reviewer

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-011] Revisión UI/UX del Catálogo de colores (solo diagnóstico)
- Pedido por: Tech Lead
- Archivos revisados: src/components/landing/ColoresGlomex.jsx, ColoresGlomex.css, src/data/coloresGlomex.js, public/colores/glomex/*, integración en LandingPage.jsx, LatexFeature.jsx, PublicSiteHeader.jsx. No se modificó código.
- Hallazgos: sin críticos. Altos: (1) el diálogo de foto no permite pasar al color anterior/siguiente; (2) la búsqueda solo opera dentro de la gama activa y no hay conteo por gama; (3) foto de 106px en celular (3 columnas) con 6 globos por tarjeta, tonos parecidos difíciles de comparar; las fuentes son 480px con artefactos de compresión visibles en el diálogo. Medios: instrucción de uso poco explícita (el "+" es la única pista), lista abierta ocupa ~36% del alto en 390×844 sin fondo de cierre, toast queda bajo/encima de la barra abierta, "ej. rosa" en placeholder no existe en todas las gamas. Bajos: pestañas en 2 filas, badge "Elegido" cambia la altura de la tarjeta, hover/transiciones del diálogo.
- Pruebas: `npm run build` + `npm run preview` con variables de CI, Playwright 390×844 y 1280×800 → sin errores de página; entrada `/?gama=chrome#colores` y `?gama=hazy#colores` abren la gama correcta y hacen scroll a la sección (top ≈ 80px, bajo el header). Capturas en test-results/uiux-colores/.
- Estado: listo para revisión

## 2026-12-04 · [TAREA-032] Revisión rápida UI/UX de temporada navideña (TAREA-031) y buscador global (TAREA-030) (solo diagnóstico)
- Pedido por: Tech Lead
- Archivos revisados: src/components/landing/TemporadaNavidad.jsx/.css, src/components/temporada/*, PublicSiteHeader.jsx, ColoresGlomex.jsx/.css. No se modificó código.
- Hallazgos: sin bloqueantes. Rápidas: (1) en 390px la sección #temporada mide 1143px (1.35 pantallas) y el catálogo de colores queda a ~2620px; ocultar marquesina en <640px y reducir el escaparate recupera ~230px; (2) placeholder del buscador se corta en 390/320px ("dorado chro…"); (3) kicker a 11.5px (<12px). Después: nieve sobre texto/fotos (decorativa, pointer-events none), mouseenter pega la pausa en táctil, pestaña activa subrayada durante la búsqueda, gorro tapa una esquina del logo (intencional).
- Pruebas: build propio + preview 4232; Playwright 390/1280/320, con y sin reducedMotion; sin errores de página, sin scroll horizontal en 320px, controles ≥44px, foco visible (#ffd66b), con reduced-motion no hay nieve ni rotación (arranca en pausa).
- Estado: listo para revisión
