# Cardwise Angular migration

This folder is the new Angular + TypeScript application. The existing production site remains at the repository root while features are migrated and validated.

## Stack
- Angular 22.3.2 (standalone components and lazy routes)
- TypeScript strict mode
- Angular HttpClient for external APIs
- GitHub Pages-compatible hash routing and base href

## Local development
```bash
cd frontend
npm install
npm start
```

## Build
```bash
npm run build
npm run typecheck
```

## Migration rules
1. Keep the root legacy site as the production fallback until feature parity is verified.
2. Migrate one feature at a time; do not duplicate or reset user data.
3. Preserve existing localStorage keys and data formats until a deliberate, tested migration exists.
4. Move domain rules into typed services; components own presentation and user interaction.
5. Add regression tests for the feature before switching production routing.
6. Only switch GitHub Pages to the Angular build after all core flows pass.

## Initial boundaries
- `core/services`: shared infrastructure (storage and TCGdex API).
- `core/models`: typed domain contracts.
- `features/grading`, `album`, `arena`, `packs`: isolated feature entry points.
- `app.routes.ts`: lazy-loaded feature navigation.
