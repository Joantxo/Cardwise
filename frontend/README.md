# Cardwise Angular application

Nueva aplicación modular de CARDWISE. La versión original de producción continúa en `/index.html` de la rama `main` y no debe modificarse hasta completar y aprobar la migración.

## Objetivo

Trasladar la aplicación original a Angular + TypeScript sin rediseñarla ni añadir funciones. La referencia es el `index.html` de `main`, commit `da02bf73e867b3b046ed407ba2b7c81c26abc15f`.

La navegación principal debe contener exactamente: **Sobres, Álbum, Grading, Arena y Tienda**. Álbum corresponde al álbum digital original.

## Stack

- Angular standalone components y lazy routes.
- TypeScript strict mode.
- Angular HttpClient y RxJS para APIs.
- Servicios y modelos separados de las plantillas.

## Desarrollo y validación

```bash
cd frontend
npm install
npm start
```

```bash
npm run typecheck
npm run build
```

Un build correcto no demuestra por sí solo la paridad visual, las APIs externas, la persistencia legacy ni los flujos funcionales.

## Estructura

- `src/app/core`: almacenamiento, economía, modelos y componentes compartidos.
- `src/app/features`: componentes y servicios de las cinco secciones originales.
- `src/app/app.routes.ts`: rutas lazy de las cinco secciones.
- `MIGRATION_HANDOFF.md`: instrucciones completas para continuar la migración con Claude.
- `MIGRATION_PARITY_AUDIT.md`: estado real de paridad y pruebas pendientes.

## Reglas

1. Mantener `main` y el `index.html` original intactos hasta aprobación explícita.
2. Conservar las claves y formatos `cw_*` existentes.
3. No reiniciar almacenamiento ni sustituir datos del usuario.
4. No añadir opciones, pantallas ni funcionalidades nuevas.
5. Comparar cada pantalla con el original y validar funcionalidad, APIs y responsive antes de cambiar producción.
6. No afirmar que la migración está completa hasta que las pruebas se hayan ejecutado y aprobado.
