# Cardwise — estado de migración Angular

**Rama:** `refactor/angular-foundation`  
**Aplicación de producción actual:** `/index.html` en la raíz de `main`  
**Nueva aplicación:** `/frontend`  
**Estado:** paridad de secciones y flujos legacy identificados completada en la rama Angular; no desplegada en producción. El último CI (TypeScript estricto, build de producción y verificación del artefacto Pages) ha pasado. La validación visual y de APIs externas queda separada de la migración de código.

## Seguridad y reversibilidad

- No modificar `main`, GitHub Pages ni el `index.html` legacy antes de la aprobación explícita del propietario.
- No borrar, reiniciar ni renombrar claves `cw_*` del almacenamiento local.
- Antes de editar un archivo, recuperar su versión y SHA actuales de la rama; pueden existir cambios concurrentes.
- La copia de seguridad exacta de `index.html` se creará solo después de recibir aprobación.
- `pages-deploy.yml` en esta rama está preparado para compilar Angular y publicar `frontend/dist/cardwise/browser`; solo se activa al hacer push a `main`, nunca desde esta rama.
- El cambio de producción deberá poder revertirse restaurando el backup y el workflow anterior.

## Arquitectura

- Angular standalone, TypeScript estricto y rutas lazy.
- `src/app/core`: infraestructura, modelos compartidos y componentes comunes.
- `src/app/features`: módulos funcionales independientes.
- `src/app/app.routes.ts`: rutas; `src/app/app.ts` y `app.html`: navegación y shell.
- `src/app/core/components/wallet-balance`: saldo compartido.
- `CardwiseStorageService`: adaptador único de persistencia compatible con formatos legacy.
- Las páginas no deben acceder directamente a claves de almacenamiento si existe un servicio de dominio para ello.

## Funcionalidades migradas

- **Sobres:** catálogo TCGdex ES con fallback a EN si la respuesta española está vacía; detalle de expansión con fallback a EN si no contiene referencias de cartas; filtro de expansiones que acepta el mayor de los recuentos oficial/total; apertura que recorre todas las referencias de la expansión hasta reunir cinco cartas con imágenes válidas, sin limitarse a las primeras veinte; búsqueda, filtro, orden y paginación; carga del listado desacoplada de los servidores externos de arte e imágenes para que un fallo de imágenes no deje la pantalla vacía; apertura gratuita, de pago con selector monedas/tickets y especial (sin consumir el cupo gratuito diario); reembolso si falla la apertura; arte real de la expansión en la animación de apertura, revelado carta a carta y resumen con acción de abrir otro sobre; reintento y cierre de errores de apertura; búsqueda con borrado rápido; bloqueo de navegación durante la revelación; efectos de sonido; ruleta diaria con probabilidades legacy y ajuste circular responsive para tablet.
- **Álbum digital:** progreso por expansión, progreso global, hitos de recompensa al 25/50/75/100 %, filtros de colecciones/repetidas/gradeadas, paginación, ficha detallada con tipos Pokédex, ataques y certificado/slab interactivo, venta individual y masiva de duplicados, venta confirmada de cartas gradeadas y popup de recompensa.
- **Grading:** confirmación previa, aviso de exclusión de Arena, elección de pago con monedas o tickets, límite diario, animación de inspección, valoración simulada, probabilidades, reintentos, historial, certificado anverso/reverso y venta confirmada de cartas gradeadas con recompensa emergente.
- **Mi colección física:** búsqueda, cantidades, ficha detallada, edición de datos, idioma, variante, estado, notas, cotización manual, registro de compras/ventas con cantidades, importes, fechas e historial por carta, y eliminación.
- **Explorar:** series y expansiones, búsqueda global de cartas con sugerencias y prioridad por año, búsqueda dentro de expansiones, fichas con ataques/efectos/debilidades/resistencias, fallback de arte de expansión, datos TCGdex ES/EN fusionados y alta a la colección física con selector de idioma y precio solo cuando existe cotización explícita para ese idioma; conversión USD/EUR para mostrar referencias.
- **Escáner:** preparación y compresión de imagen, identificación mediante PokéInvest y alta a la colección física.
- **Topps:** colecciones curadas de fútbol, NBA y Disney, consulta de checklist externo mediante Cardboard Checklist y alta a la colección física.
- **Arena:** selección de equipo persistida y buscable, hidratación de tipos Pokédex con caché para Pokémon propios y rivales, generación de rivales, reglas de tipo/daño con límite para evitar KO de un golpe, ataques, defensa, concentración, cambio estratégico de Pokémon con PS persistentes por miembro, ligas, recompensas diarias y sobre por ascenso con selección ponderada 76/20/4 y fallback dentro de la misma categoría.
- **Tienda:** catálogo de paquetes de monedas en modo demostración; no existe pasarela de pago.
- **Wishboard:** alta y eliminación de objetivos persistidos.
- **Studio:** resumen conjunto de colección física/digital, valor estimado, duplicados, idioma predominante, objetivos e insights con accesos directos a acciones pendientes.

## Persistencia que debe conservarse

Entre otras, se mantienen estas claves legacy:

- `cw_digital_album`: álbum digital.
- `cw_album`: colección física.
- `cw_transactions`: historial de compras y ventas de la colección física.
- `cw_wishlist`: Wishboard.
- `cw_digital_tickets`, `cw_digital_wallet`, `cw_digital_coins`: economía.
- `cw_daily_quota_v2`, `cw_free_pack_day`, `cw_free_pack_count`, `cw_wheel_day`: límites diarios.
- `cw_wheel_pack_credits`: sobres especiales.
- `cw_arena_bonus_pack_set`: colección seleccionada para el sobre de ascenso pendiente.
- `cw_arena_bonus_pack_pending_rank`: ascenso pendiente de asignar a una colección verificada; se conserva hasta que TCGdex devuelva una expansión válida de su categoría.
- `cw_grading_daily_quota`: cuota diaria de grading.
- `cw_arena_total_wins`, `cw_arena_total_losses`, `cw_arena_reward_day`, `cw_arena_reward_count`, `cw_arena_team`, `cw_arena_pack_rewarded_rank`: Arena.
- `cw_album_reward_<setId>_<milestone>`: hitos de álbum.
- `cw_fx_usd_eur`: conversión USD/EUR almacenada.

No renombrar, limpiar ni reinterpretar estas claves sin comparar el formato legacy y preparar una migración reversible.

## Dependencias externas y limitaciones

- **TCGdex:** `https://api.tcgdex.net/v2/es` con fallback/merge de datos de `https://api.tcgdex.net/v2/en`. La carga de catálogo, cartas, precios e imágenes depende de disponibilidad externa.
- **PokéInvest:** `https://www.pokeinvest.io/api/identify`. La llamada se hace desde el navegador y puede fallar por CORS, autenticación, permisos, límites o cambios de API.
- **Cambio USD/EUR:** se actualiza al iniciar la app con Frankfurter y respaldo de ExchangeRate-API; conserva el último tipo de cambio guardado si los proveedores no responden.
- **Cardboard Checklist:** `https://www.cardboardchecklist.com/api/mcp`. El catálogo Topps depende del endpoint MCP externo y de su contrato.
- **Tienda:** solo demostración; los botones no realizan cobros.
- **Precios y grading:** las valoraciones son referencias o simulaciones, no precios garantizados ni certificaciones PSA.
- **Validación actual:** CI ejecuta chequeo estricto de TypeScript, build de producción, verificación del artefacto Pages y smoke test de disponibilidad/estructura de TCGdex ES/EN. La lista de sobres muestra expansiones con al menos cinco cartas sin depender de imágenes externas; la apertura verifica cinco cartas con imágenes válidas y el pago se devuelve si no se completa. Los precios de colección y grading solo se aplican si la fuente identifica explícitamente el mismo idioma de la carta. No sustituye pruebas funcionales reales, pruebas de API ni revisión visual en dispositivos.
- No se ha realizado todavía un smoke test completo de todos los flujos en iPhone/tablet ni un despliegue de preview de la nueva aplicación. El workflow de Pages está preparado en esta rama para publicar `frontend/dist/cardwise/browser` con fallback `404.html`, pero solo se ejecutará cuando el cambio llegue a `main` tras la aprobación. Los ajustes responsive de ruleta y Arena están implementados en CSS, pero necesitan revisión visual real en dispositivos.

## Antes de cambiar producción

1. **Hecho:** auditoría de correspondencia documentada en `MIGRATION_PARITY_AUDIT.md`; las once secciones tienen ruta Angular equivalente.
2. Probar manualmente los flujos críticos: sobres y devoluciones, economía, grading/regrading, hitos, venta de duplicados, colección física, escáner, Topps y Arena.
3. Revisar la persistencia con datos legacy reales sin reiniciarlos.
4. Verificar comportamiento responsive en móvil y tablet.
5. Con aprobación explícita: crear backup exacto de `index.html` en rama/tag, confirmar su recuperación y preparar el cambio reversible de GitHub Pages.
