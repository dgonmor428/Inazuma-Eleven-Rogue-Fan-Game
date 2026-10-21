# Cambios

## 0.3.0 — 2026-10-21 (modo roguelike, gacha y plantilla)

### Añadido
- **Modo roguelike:** 4 etapas (Inazuma Eleven 1, 2 y las dos fases del 3) con sus rivales en orden y el último
  como jefe; dificultad (Fácil 5 partidos y 3 vidas, Normal 6 y 2, Difícil 7 y 1); gol de oro; tras cada victoria
  se elige una de tres recompensas (técnica nueva, evolución, fichaje temporal del rival vencido, habilidad o
  monedas); derrota = una vida menos y se repite rival; etapas que se desbloquean; la partida se guarda en cada
  paso y se puede continuar.
- **Colección:** empiezas con la plantilla del Raimon del IE1; monedas, tickets y Rayos Raimon (1 cada 5 victorias).
- **Gacha:** grupos Héroes, Rivales y Villanos; épica o mejor asegurada cada 10 tiradas; técnicas legendarias;
  repetidos suben estrellas; máquina de cápsulas.
- **Plantilla:** ficha de cada jugador, entrenamiento con monedas (tope según estrellas), Rayos y técnicas equipadas.
- **Mi equipo:** editor de alineación con tu colección y «Mejor equipo automático»; lo usan el amistoso y el roguelike.

### Corregido
- Navegación con flechas: a izquierda/derecha se priorizan los botones de la misma fila.
- Guardado: un dato dañado cuyo valor por defecto es vacío se repara quitando la clave.
- Los retratos dentro de los menús ya no se colocan encima del título.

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
