# CARDWISE — instrucciones de continuidad para Claude

## Objetivo del trabajo

Completar la migración del CARDWISE original a Angular + TypeScript **sin rediseñar la aplicación ni añadir funcionalidades**. La versión Angular debe reproducir la experiencia visual, las pantallas, los datos, los flujos y los comportamientos del último `index.html` original. La única diferencia estructural permitida es que el código quede separado en componentes, servicios y modelos Angular mantenibles.

## Fuentes de verdad

- Repositorio: `Joantxo/Cardwise`.
- Rama de trabajo: `refactor/angular-foundation`.
- Aplicación original: `index.html` en `main`.
- Commit de referencia del original: `da02bf73e867b3b046ed407ba2b7c81c26abc15f`.
- Aplicación Angular: carpeta `frontend/`.
- **No modificar `main`, el `index.html` original ni producción** sin aprobación expresa del propietario.

## Navegación obligatoria

La aplicación tiene exactamente estas cinco secciones principales, en este orden:

1. Sobres — `/packs`.
2. Álbum — `/album`. Esta pestaña corresponde al **álbum digital original** (`id="digitalAlbum"`), no a la colección física.
3. Grading — `/grading`.
4. Arena — `/arena`.
5. Tienda — `/store`.

No añadir opciones de menú ni rutas principales para Explorar, Studio, Topps, Escáner, Wishboard o colección física. No mostrar nombres como “Álbum digital” en la navegación: el nombre visible de la pestaña es “Álbum”.

## Estado real de la migración

La migración **NO está terminada ni tiene paridad visual/funcional demostrada**.

Cambios recientes ya aplicados en esta rama:
- La navegación y las rutas principales se han limitado a las cinco secciones indicadas.
- `/album` ahora carga `DigitalAlbumPage`, que es el álbum digital original.
- Se ha recuperado la hoja de estilos global del `index.html` original y adaptado el shell Angular a la distribución oscura original: barra lateral, cabecera y saldo.
- Se han añadido contenedores `view active` a las cinco páginas y ajustes de paleta oscura.
- Se han corregido una secuencia de salto de línea y una referencia local al logo que impedían compilar el CSS.
- **CI verificado correctamente** en el commit `47b57c837de5003fbc731e4fc93928935a1fbe83` (run `51673330207`): instalación, TypeScript estricto, build de producción, artefacto publicable, smoke test TCGdex ES/EN y subida del artefacto completados con éxito. Se corrigieron los dos errores CSS que había detectado el intento anterior. El presupuesto inicial se elevó temporalmente para permitir la hoja de estilos original; revisarlo cuando se optimicen los estilos.

## Trabajo pendiente obligatorio

1. Ejecutar `npm run typecheck` y `npm run build` en `frontend/` sobre el último commit. No declarar éxito hasta que ambos pasen.
2. Comparar las cinco páginas Angular con los bloques originales `packs`, `digitalAlbum`, `grader`, `arena` y `store` del commit de referencia.
3. Recuperar la estructura y los estilos exactos de cada pantalla. No basta con copiar la paleta: las plantillas actuales son reimplementaciones y aún no se ha demostrado que reproduzcan el HTML, la distribución y los estados visuales originales.
4. Auditar cada flujo del JavaScript original contra su servicio/componente TypeScript. No omitir animaciones, modales, confirmaciones, estados vacíos, errores, persistencia, límites diarios, pagos internos, recompensas ni estados de combate.
5. Mantener compatibilidad con las claves legacy `cw_*`. No borrar, renombrar ni reiniciar datos locales.
6. Comprobar responsive en móvil y tablet y realizar pruebas funcionales reales de los cinco apartados.
7. Actualizar este documento y `MIGRATION_PARITY_AUDIT.md` solo con resultados realmente comprobados.

## Reglas para Claude

- No crear una nueva propuesta visual. La referencia es el original, no una inspiración.
- No añadir funcionalidades ni secciones.
- No sustituir el comportamiento original por placeholders, mensajes de “próximamente” o simulaciones nuevas.
- Mantener Angular standalone y TypeScript estricto; separar páginas, componentes reutilizables, servicios y modelos.
- Conservar las claves y formatos de persistencia legacy.
- Hacer cambios incrementales, revisar el diff y compilar después de cada bloque.
- No tocar producción ni desplegar a `main`.
- Antes de editar un archivo, leer su versión actual en la rama y trabajar sobre ella.
