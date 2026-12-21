# Cardwise — estado de migración Angular

Este documento es una guía de continuidad para revisar la migración. No significa que la migración esté terminada ni que exista paridad completa con la aplicación legacy.

## Entorno y seguridad

- Aplicación legacy de producción: `/index.html` en la raíz del repositorio.
- Nueva aplicación: `/frontend`, Angular standalone, TypeScript estricto.
- Rama de trabajo: `refactor/angular-foundation`.
- No cambiar `main`, GitHub Pages ni el `index.html` de producción durante esta fase.
- No ejecutar reinicios de almacenamiento ni borrar claves `cw_*`.
- Antes de editar un archivo, recuperar su versión y SHA más recientes de la rama; pueden existir commits concurrentes.

## Arquitectura actual

- `src/app/core/services/cardwise-storage.service.ts`: persistencia local compatible con claves legacy.
- `src/app/core/services/digital-economy.service.ts`: monedas, tickets, límites diarios y créditos de sobres.
- `src/app/features/packs`: catálogo TCGdex, aperturas, validación de imágenes, economía y ruleta diaria.
- `src/app/features/album`: álbum digital y colección física separados.
- `src/app/features/grading`: reglas, valoración y flujo de grading simulado.
- `src/app/features/discover`: explorador de expansiones/cartas y alta al álbum digital.
- `src/app/features/scanner`: integración experimental con PokéInvest.
- `src/app/features/arena`: equipo, combate, ligas y recompensas.
- `src/app/features/wishlist`: Wishboard.
- `src/app/features/store`: tienda de monedas de demostración.

Las rutas lazy se definen en `src/app/app.routes.ts`; el enrutado usa hash para GitHub Pages.

## Persistencia que debe conservarse

Entre otras, se utilizan estas claves legacy:

- `cw_digital_album`: álbum digital.
- `cw_album`: colección física.
- `cw_wishlist`: Wishboard.
- `cw_digital_tickets`, `cw_digital_wallet`, `cw_digital_coins`: economía.
- `cw_daily_quota_v2`, `cw_free_pack_day`, `cw_free_pack_count`, `cw_wheel_day`: límites diarios.
- `cw_wheel_pack_credits`: créditos de sobres.
- `cw_grading_daily_quota`: cuota diaria de grading.
- `cw_arena_total_wins`, `cw_arena_total_losses`, `cw_arena_reward_day`, `cw_arena_reward_count`, `cw_arena_team`, `cw_arena_pack_rewarded_rank`: Arena.
- `cw_fx_usd_eur`: conversión USD/EUR almacenada.

No renombrar, limpiar ni reinterpretar estas claves sin comparar primero el formato legacy y preparar migración reversible. Revisar especialmente la inicialización de saldo para no conceder saldo nuevo a usuarios existentes.

## APIs externas y límites conocidos

- TCGdex: `https://api.tcgdex.net/v2/es`.
- PokéInvest scanner: `https://www.pokeinvest.io/api/identify`. La llamada se hace desde el navegador y puede fallar por CORS, autenticación, permisos, límites o cambios en el contrato de la API. No afirmar que está validada en producción hasta probarla con una respuesta real.
- La tienda de monedas es solo demostrativa: no existe pasarela de pago y no debe mostrarse como compra funcional.
- Los precios y valores de grading son estimaciones/simulaciones, no valoraciones oficiales ni certificaciones PSA.

## Pendiente de paridad funcional

1. Comparar sección por sección la aplicación legacy con Angular, incluyendo vistas secundarias y estados ocultos.
2. Replicar la ruleta de recompensa por ascenso de Arena y la selección ponderada de sobres (76% estándar, 20% destacado, 4% premium), manteniendo la validación de sets e imágenes y evitando premios duplicados por rango.
3. Completar la experiencia de apertura de sobres: arte real, secuencia de rasgado/revelado, navegación entre cinco cartas, estados de carga/error y reversión de cobros/cuotas si falla el guardado.
4. Completar grading: certificado, historial, reintento, valoración y presentación; contrastar probabilidades, costes y multiplicadores con legacy.
5. Completar el explorador: búsqueda global/autocompletado, series, paginación completa, ficha de carta, filtros y selector de idioma/precio donde existan en legacy.
6. Completar colección física: campos de compra, estado, ubicación, variante, idioma, precios de referencia por idioma y fuentes; verificar que los datos legacy no se pierden al editar.
7. Revisar Arena contra las reglas legacy: daño, turnos, cambios de Pokémon, victoria/derrota, recompensas diarias, ligas y ascensos.
8. Comparar Wishboard, tienda, paneles de estadísticas y cualquier vista legacy adicional (incluidas las referencias a Topps) antes de declarar cobertura.
9. Añadir pruebas automatizadas de servicios/reglas y pruebas de integración de flujos críticos; realizar smoke test de navegación y persistencia.
10. Verificar build de producción y despliegue de preview; realizar revisión real en móvil/tablet antes de cualquier cambio de producción.

## Validación

Desde `frontend/`:

```bash
npm install
npm run typecheck
npm run build
```

El CI de GitHub Actions debe completar tanto el chequeo estricto de TypeScript como el build de producción. Un typecheck verde no sustituye pruebas funcionales ni visuales.

## Condición para sustituir producción

Solo después de completar la auditoría de paridad, resolver los pendientes críticos, revisar el árbol completo y recibir aprobación explícita del propietario:
1. Crear copia exacta del `index.html` de `main` en una rama/tag de backup.
2. Confirmar que el backup puede recuperarse.
3. Preparar el cambio de GitHub Pages de forma reversible.
4. No borrar ni alterar datos de usuario durante el cambio.
