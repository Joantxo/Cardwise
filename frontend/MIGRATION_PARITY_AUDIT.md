# Cardwise — auditoría de paridad de migración

Esta auditoría acompaña a la migración Angular. No autoriza despliegue ni cambios en `main`.

## Correspondencia de secciones legacy

| Sección legacy / flujo | Implementación Angular |
|---|---|
| Catálogo y apertura de sobres | `features/packs` — catálogo, búsqueda, filtro, orden, paginación, apertura gratuita/de pago/especial con límite diario también para premios de ruleta, devoluciones, reintento, resumen y abrir otro sobre |
| Ruleta diaria | `features/packs/daily-wheel.service.ts` + UI de `PacksPage` |
| Álbum digital | `features/album/digital-album.page` + `digital-album.service` — progreso, hitos, filtros, orden, ficha, slab y ventas |
| Grading | `features/grading` — cuota, pago, inspección, nota, regrading, historial, certificado visual y venta |
| Explorador TCGdex | `features/discover` — series, expansiones, búsqueda global y sugerencias, ficha y alta por idioma |
| Colección física | `features/album/album.page` + `physical-collection.service` — búsqueda, ficha, edición, cantidades y transacciones |
| Escáner PokéInvest | `features/scanner` — cámara/galería, compresión, identificación y guardado |
| Arena | `features/arena` — equipo, búsqueda, tipos Pokédex, HP/movimientos impresos, rivales, combate, tácticas, ligas, recompensas diarias y ruleta de ascenso |
| Tienda | `features/store` — catálogo de demostración, sin cobros reales |
| Wishboard | `features/wishlist` — alta, persistencia y eliminación |
| Topps | `features/topps` — colecciones fútbol/NBA/Disney, checklist externo y alta en colección física |
| Studio | `features/studio` — resumen de colección y accesos a acciones |
| Saldo y economía | `core/components/wallet-balance` + `core/services/digital-economy.service` |
| Avisos de recompensa | `core/services/reward-popup.service` + overlay global de `AppComponent` |
| Bloqueo durante revelado/apertura | `core/services/pack-reveal-state.service` + navegación global |
| Efectos de sonido | `core/services/cardwise-sound.service` |

## Rutas Angular

- `/packs`
- `/digital-album`
- `/album`
- `/grading`
- `/discover`
- `/scanner`
- `/arena`
- `/store`
- `/wishlist`
- `/topps`
- `/studio`

Todas las rutas cargan componentes standalone mediante lazy loading. El shell y el saldo son compartidos.

## Comprobaciones automáticas

- TypeScript estricto.
- Build Angular de producción.
- Existencia del artefacto `dist/cardwise/browser/index.html`.
- Verificación de que el directorio de salida contiene archivos publicables.
- Smoke test de TCGdex en CI: catálogo ES/EN, fallback de catálogo vacío y detalle de una expansión conocida.
- El workflow de migración corre en `refactor/angular-foundation`; el workflow de Pages se activa únicamente en `main`.

## Límites que no deben confundirse con paridad de código

- PokéInvest, TCGdex, Cardboard Checklist y los proveedores de cambio son dependencias externas; sus respuestas y CORS no se pueden garantizar desde el build.
- La tienda permanece en demostración porque no hay pasarela de pago.
- El grading CARDWISE es una simulación y el certificado es una representación visual local; no es una certificación PSA ni una verificación pública externa.
- El build no sustituye una prueba funcional real ni una revisión visual en iPhone/tablet.

## Regla de producción

No modificar `main`, no reemplazar `index.html`, no crear el backup final ni desplegar Angular hasta que el propietario revise el árbol completo y dé aprobación explícita.
