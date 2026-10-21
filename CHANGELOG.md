# Cambios

## 0.2.0 — 2026-10-21 (estabilización)

### Corregido
- Guardado dañado: se copia una sola vez y la clave se repara solo si la copia se guardó (antes: unas 145
  copias por segundo en la pantalla de amistoso). El aviso aparece en cuanto se detecta.
- Memoria: las pistas de música decodificadas (~28 MB cada una) ya no se acumulan; se conservan la actual y
  las 3 más recientes. Las hojas de sprites se liberan al empezar el partido.
- Textos con símbolos que la fuente no tiene (·, flechas, triángulos…). «Parte 1/2» en vez de «1.ª/2.ª».
- Código muerto y colores/textos duplicados.

### Añadido
- Pausa automática y audio en pausa al ocultar la pestaña.
- Versión visible en el título y en Información.
- Servidor en el puerto 3080 (prueba el siguiente si está ocupado); `--dir` y `--abrir`.
- Build de producción versionado (`npm run build`, `npm run release`).
- Importación y verificación de recursos (`tools/importar-recursos.mjs`); los recursos de terceros ya no
  van en Git.
- Pruebas: guardado (4) y de extremo a extremo en navegador real (5 grupos).
- Documentación: `AUDITORIA.md`, `LICENCIAS.md`, `DESPLIEGUE.md`, `RECUPERACION.md`.

## 0.1.0 — 2026-10-20 (primera versión jugable)

- Consola de dos pantallas (256×192), título, menú, amistoso, alineación del Raimon, pantalla VS, partido
  5 contra 5 con teclado, mando y ratón, supertécnicas, resultado, sala de música, ajustes e información.
