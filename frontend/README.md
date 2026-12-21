# Cardwise Angular application

Nueva aplicación modular de CARDWISE. La versión legacy de producción continúa en `/index.html` de la rama `main` hasta que se apruebe y complete el cambio reversible.

## Stack
- Angular 22 standalone components y lazy routes.
- TypeScript strict mode.
- Angular HttpClient y RxJS para APIs.
- Hash routing compatible con GitHub Pages.

## Desarrollo
```bash
cd frontend
npm install
npm start
```

## Validación
```bash
npm run typecheck
npm run build
```

El workflow de GitHub Actions ejecuta ambos pasos. Un build correcto no demuestra por sí solo que APIs externas, persistencia legacy o comportamiento visual estén validados.

## Estructura
- `src/app/core`: almacenamiento, economía, modelos y componentes compartidos.
- `src/app/features`: sobres, álbumes, grading, explorar, escáner, Topps, Arena, tienda y Wishboard.
- `src/app/app.routes.ts`: rutas lazy.
- `MIGRATION_HANDOFF.md`: cobertura, claves de persistencia, límites y procedimiento de cambio a producción.
- `MIGRATION_PARITY_AUDIT.md`: correspondencia entre secciones legacy y rutas Angular.

## Reglas de migración
1. Mantener `main` y el `index.html` actual intactos hasta aprobación explícita.
2. Conservar las claves y formatos `cw_*` existentes.
3. No reiniciar almacenamiento ni sustituir datos del usuario.
4. Mantener reglas de dominio y persistencia en servicios; las páginas gestionan presentación e interacción.
5. Validar funcionalidad, APIs y responsive antes de cambiar GitHub Pages.
6. Crear el backup exacto del `index.html` solo después de recibir aprobación.
