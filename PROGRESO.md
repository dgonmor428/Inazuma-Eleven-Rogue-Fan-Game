# PROGRESO — estado del proyecto y punto de reanudación

Última actualización: 2026-10-21 · Versión estable: **v0.3.0** · Rama `main` en GitHub (repositorio privado del
responsable del proyecto; se transferirá a otra cuenta más adelante).

Rutas relativas a la carpeta del proyecto (`game/`). Los originales están en `../_original/` (el ZIP
`inazuma_rogue_completo.zip` descomprimido, sin tocar) y las copias de seguridad en `../backups/`.

---

## 1. Objetivo y reglas del encargo

Fan game gratuito de **Inazuma Eleven (Nintendo 3DS)** para navegador de PC, lo más fiel posible a los recursos
disponibles (sprites, retratos, escudos, fondos, fuente, música y datos del ZIP de referencia).

Reglas del responsable del proyecto (vigentes):
- **Conservar** lo que funciona; no reescribir ni cambiar de tecnología sin una razón demostrada. Nada de empezar de cero.
- Trabajar por fases pequeñas y verificables; al final de cada una: pruebas, resumen de archivos, estado real en este
  archivo y una versión recuperable (commit/etiqueta, copia de seguridad).
- No inventar contenido para aparentar funciones terminadas; no sustituir recursos auténticos por genéricos;
  registrar lo que falta. No dejar botones que no hagan nada.
- No afirmar que algo funciona sin probarlo (en el navegador). El audio solo se ha comprobado midiendo la señal.
- Sin backend, cuentas ni multijugador mientras no hagan falta. Guardado en `localStorage` sin perder datos.
- Honestidad sobre derechos: no prometer que el proyecto esté a salvo de reclamaciones (ver `LICENCIAS.md`).
- No usar el puerto 8080 en local (lo ocupa otro trabajo del responsable); el juego usa el **3080**.
- Responder en español.

## 2. Estado actual

### Funciona y está probado
- Consola de dos pantallas de 256×192 (lado a lado o una encima de otra, escalado entero), título, menú principal
  con ilustraciones, ajustes, sala de música (56 pistas), información.
- Partido amistoso 5 contra 5: elegir equipos (Raimon o cualquiera de los 54 de los datos), nivel igualado o real,
  duración, alineación del Raimon (7 formaciones), pantalla VS, partido, resultado con estadísticas, revancha.
- Partido: movimiento, pases, tiro cargado, regate, entradas, robos, supertécnicas con recarga y presentación con
  retrato, porteros, fuera de juego, saques, dos partes, gol de oro, pausa (manual y automática al ocultar la
  pestaña), abandono. Teclado y ratón (modo lápiz táctil). Marcador, radar y ficha en la pantalla superior.
- Guardado protegido: un dato dañado se copia una vez, se repara y se avisa.
- Memoria acotada (audio decodificado y hojas de sprites).
- Build de producción versionado (`dist/`), paquete de versión (`releases/`), recursos de terceros fuera de Git
  e importables con verificación de hashes.
- **Modo roguelike** (v0.3.0): 4 etapas, dificultad con partidos y vidas, mapa, gol de oro, recompensas (técnica,
  evolución, fichaje temporal, habilidad, monedas), derrota con pérdida de vida, desbloqueo de etapas, guardar y
  continuar. **Colección** (empieza con el Raimon del IE1), **gacha** (3 grupos, piedad cada 10, técnicas
  legendarias, máquina de cápsulas), **plantilla** (entrenar, Rayos, técnicas) y **Mi equipo** (también en el amistoso).

### No probado o pendiente
- Mando: implementado, sin probar (no hay mando disponible).
- Audio escuchado por una persona (solo se ha medido la señal).
- Efectos de sonido auténticos: no existen en el ZIP (se sintetizan).
- Licencia propia del código: sin elegir. HTML de referencia: el responsable indica que su código es abierto y
  pedirá permiso a su autor antes de hacer público el repositorio; falta anotar licencia exacta y origen (`LICENCIAS.md` §2).
- El historial de Git contiene, en versiones antiguas de este archivo, rutas locales y un correo; si el repositorio
  se hace público, valorar limpiar el historial antes.

## 3. Estructura

```
index.html, styles/main.css     página y estilo (paleta de los menús del juego)
server.js, iniciar.bat          servidor local sin dependencias (puerto 3080)
src/main.js, src/version.js     arranque y número de versión
src/core/                       consola de dos pantallas, escenas, entrada, ajustes, guardado
src/data/catalog.js             acceso a data/game.json
src/gfx/                        imágenes, recoloreado de equipación, dibujo en píxeles, paleta
src/audio/sound.js              música (MP3 del ZIP) y efectos sintetizados
src/match/                      motor (engine), equipos, campo, dibujo, marcador
src/scenes/                     título, menú, amistoso, partido, resultado, música, ajustes, información
src/ui/                         componentes de menú y fichas
tests/                          pruebas unitarias (node --test) y E2E en navegador (tests/e2e/)
tools/                          importar recursos, extraer datos, build
assets/, data/game.json         recursos de terceros (NO en Git; se importan)
data/manifest.json              hashes de los recursos (sí en Git)
```

Documentos: `README.md` (uso), `INVENTARIO.md` (qué hay en el ZIP), `AUDITORIA.md` (diagnóstico y publicación),
`LICENCIAS.md` (derechos), `DESPLIEGUE.md`, `RECUPERACION.md`, `CHANGELOG.md`.

## 4. Decisiones importantes

- Canvas 2D + DOM con módulos ES, sin dependencias para jugar (`playwright-core` solo para pruebas).
- Pantalla superior = información; inferior = campo y menús, como en la consola.
- Campo vertical, tu equipo ataca hacia arriba; proyección oblicua (profundidad ×0,8), sin contrastar con capturas
  reales del juego (no hay en el ZIP).
- 5 contra 5: los datos solo traen 5 jugadores por equipo.
- Motor portado del módulo `Logic` del HTML de referencia y ampliado (dos partes, semilla, ratón).
- Amistoso «Nivel igualado» por defecto (los dos equipos al nivel del más flojo).
- Recursos de terceros fuera de Git; `tools/importar-recursos.mjs` los copia y verifica.
- Repositorio en GitHub **privado** hasta tener el permiso del autor del HTML; el correo de los commits es el de la
  configuración de Git del responsable (decisión suya).

## 5. Comandos

```bash
node tools/importar-recursos.mjs [carpeta]   # recursos del ZIP (tras clonar o si faltan)
node server.js                               # http://localhost:3080 (o el siguiente puerto libre)
node --test                                  # pruebas unitarias
npm install && npm run test:e2e              # pruebas en navegador (Brave, Chrome o Edge)
npm run build && npm run test:e2e:dist       # build de producción y sus pruebas
npm run release                              # releases/inazuma-<versión>.zip + .sha256
git push && git push --tags                  # subir a GitHub
```

## 6. Últimas pruebas (v0.2.0)

| Prueba | Resultado |
|---|---|
| `node --test` (motor 3 + guardado 4) | 7/7 |
| `npm run test:e2e` (Brave) | 5/5 (1 fallo intermitente en 13 ejecuciones antes de fijar el tiro; luego 12/12) |
| `npm run test:e2e:dist` | 5/5 |
| E2E contra el ZIP de versión descomprimido en otra carpeta | 5/5 |
| Build servido desde una subcarpeta | sin errores |
| Copia de seguridad `../backups/2026-10-21_v0.2.0/` re-extraída | 0 diferencias |

## 7. Trabajo en curso y siguiente paso

**En curso (Fase 6, aprobada por el responsable): gacha y modo roguelike**, basados en los sistemas del HTML de
referencia (perfil con colección, gacha por grupos con piedad cada 10 tiradas, entrenamiento, recorrido por etapas
con vidas y recompensas), adaptados a las dos pantallas.

Plan de la fase 6:
1. `src/game/profile.js`: perfil persistente (colección con estrellas y entrenamiento, monedas, tickets, Rayos,
   progreso de etapas). Colección inicial: la plantilla del Raimon del IE1.
2. `src/game/gacha.js` + escenas de gacha (grupos Héroes/Rivales/Villanos, ×1/×10, cápsulas).
3. Plantilla: lista de la colección, ficha, entrenar, Rayos, técnicas equipadas; «Mi equipo» con jugadores de la colección.
4. `src/game/run.js` + escenas del roguelike (etapas, dificultad, mapa, partido, recompensas, final; guardado y «Continuar»).
5. Pruebas unitarias y E2E de cada parte; documentación; versión `v0.3.0`.

**Fase 7 (pedida por el responsable, después de la 6): publicar en la web** (Vercel o GitHub Pages) para jugar sin
descargar nada. Puntos a resolver entonces: los recursos no están en Git, así que hay que desplegar el build `dist/`
(no el repositorio tal cual); GitHub Pages en un repositorio privado necesita un plan de pago, y en uno público
expone también los recursos; Vercel permite desplegar `dist/` desde su CLI con la cuenta del responsable (revisar
sus límites de tamaño, ~86 MB). Publicar el build es distribuir material de Inazuma Eleven: riesgo de retirada
(ver `LICENCIAS.md`), y el responsable quiere el permiso del autor del HTML antes.

## 8. Historial resumido

- **Sesión 1 (2026-10-20):** inventario del ZIP, proyecto nuevo, núcleo, menús, amistoso, partido y resultado.
- **Sesión 2 (2026-10-21):** auditoría (`AUDITORIA.md`) y copia; Git; correcciones P1–P10; pruebas E2E; build de
  producción; documentación de publicación; `v0.2.0`; repositorio privado en GitHub; puerto 3080. Inicio de la fase 6.

## 9. Qué leer primero al volver

Este archivo → `CHANGELOG.md` → `git log --oneline --decorate` → los archivos de la tarea en curso (§7).

---

## INSTRUCCIONES PARA REANUDAR

Cuando el usuario escriba CONTINÚA, lee primero este archivo y revisa el estado real de los archivos. Recupera el contexto, identifica el siguiente paso pendiente y continúa desde ahí. No reinicies el proyecto, no repitas trabajo ya terminado y no vuelvas a pedir al usuario información que ya esté documentada. Si detectas que el estado real no coincide con este archivo, comprueba las diferencias y actualiza el plan antes de continuar.
