# CARDWISE — auditoría de paridad Angular

## Referencia

La referencia visual y funcional es el `index.html` original de `main`, commit `da02bf73e867b3b046ed407ba2b7c81c26abc15f`.

La migración debe mantener exactamente la experiencia original y dividir el código en Angular + TypeScript. No se autoriza rediseño ni funcionalidades nuevas.

## Navegación principal obligatoria

| Nombre visible | Ruta Angular | Sección original |
|---|---|---|
| Sobres | `/packs` | `#packs` |
| Álbum | `/album` | `#digitalAlbum` |
| Grading | `/grading` | `#grader` |
| Arena | `/arena` | `#arena` |
| Tienda | `/store` | `#store` |

La pestaña Álbum es el álbum digital. La colección física no debe sustituirla ni aparecer como una sexta opción principal.

## Cambios realizados en la rama Angular

- Menú y rutas limitados a las cinco secciones anteriores.
- Ruta `/album` conectada a `DigitalAlbumPage`.
- Shell con distribución oscura, barra lateral y cabecera basadas en el original.
- Hoja de estilos global original trasladada a `frontend/src/styles.css`.
- Ajustes iniciales de paleta y contenedores de vista en las páginas Angular.

## Estado de paridad

**Pendiente de validación visual y funcional.** La hoja de estilos original se ha recuperado y el shell Angular se ha aproximado al original. Las plantillas Angular siguen siendo implementaciones separadas y no se ha verificado que todas las pantallas reproduzcan el original.

**Build verificado:** CI `51673330207`, commit `47b57c837de5003fbc731e4fc93928935a1fbe83`, completado correctamente: TypeScript estricto, build de producción, artefacto publicable y smoke test TCGdex ES/EN. Esto demuestra que compila, no que la paridad visual y funcional esté terminada.

## Pruebas necesarias

- TypeScript estricto y build de producción sobre el último commit.
- Sobres: catálogo, filtros, apertura, revelado, pagos internos, devoluciones, ruleta y límites diarios.
- Álbum digital: progreso, hitos, repetidas, gradeadas, detalles, slab y ventas.
- Grading: confirmación, cuota, pagos, inspección, notas, regrading, historial y venta.
- Arena: equipo, rivales, reglas de combate, turnos, cambios, persistencia, ligas y recompensas.
- Tienda: paquetes y saldo en modo demostración, sin cobros reales.
- Persistencia legacy `cw_*` sin reinicios ni cambios de formato.
- Responsive real en móvil y tablet.

No marcar una prueba como completada sin ejecutarla. No desplegar en producción hasta tener paridad aprobada por el propietario.
