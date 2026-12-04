# Bitácora · UI/UX Reviewer

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-011] Revisión UI/UX del Catálogo de colores (solo diagnóstico)
- Pedido por: Tech Lead
- Archivos revisados: src/components/landing/ColoresGlomex.jsx, ColoresGlomex.css, src/data/coloresGlomex.js, public/colores/glomex/*, integración en LandingPage.jsx, LatexFeature.jsx, PublicSiteHeader.jsx. No se modificó código.
- Hallazgos: sin críticos. Altos: (1) el diálogo de foto no permite pasar al color anterior/siguiente; (2) la búsqueda solo opera dentro de la gama activa y no hay conteo por gama; (3) foto de 106px en celular (3 columnas) con 6 globos por tarjeta, tonos parecidos difíciles de comparar; las fuentes son 480px con artefactos de compresión visibles en el diálogo. Medios: instrucción de uso poco explícita (el "+" es la única pista), lista abierta ocupa ~36% del alto en 390×844 sin fondo de cierre, toast queda bajo/encima de la barra abierta, "ej. rosa" en placeholder no existe en todas las gamas. Bajos: pestañas en 2 filas, badge "Elegido" cambia la altura de la tarjeta, hover/transiciones del diálogo.
- Pruebas: `npm run build` + `npm run preview` con variables de CI, Playwright 390×844 y 1280×800 → sin errores de página; entrada `/?gama=chrome#colores` y `?gama=hazy#colores` abren la gama correcta y hacen scroll a la sección (top ≈ 80px, bajo el header). Capturas en test-results/uiux-colores/.
- Estado: listo para revisión
