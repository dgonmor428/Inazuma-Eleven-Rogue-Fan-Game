# PROGRESO — punto de reanudación

Última actualización: 2026-10-21 (sesión 2: fases 1–5 del plan de estabilización hechas; versión `v0.2.0`;
subida a GitHub pendiente de decisión del usuario). Diagnóstico en `AUDITORIA.md`.

## 0. Estado actual (sesión 2) — leer primero

**Versión estable actual: `v0.2.0`** (etiqueta Git en `game/`). Todo lo de abajo está verificado salvo donde se indica.

- **Encargo vigente (2026-10-21):** actuar como arquitecto/responsable técnico; conservar lo hecho, estabilizar,
  preparar una publicación responsable y evaluar con honestidad los riesgos de derechos. Fases 1–6 con pruebas,
  resumen, `PROGRESO.md` actualizado y versión recuperable al final de cada una. No refactorizar a lo grande sin
  aprobación; no empezar de cero.
- **Decisiones del usuario:** el `index.html` de referencia **no es suyo** (lo publicó otro usuario); plan aprobado;
  `playwright-core` aceptado (solo desarrollo); Git aprobado; propuso subir a
  `https://github.com/Smaricraft/Inazuma-Eleven-Rogue-Fan-Game.git`; pidió **cambiar el puerto** (usa el 8080 para PHP)
  → ahora 3080.
- **Fases hechas:** 1 auditoría + copia (`AUDITORIA.md`, `../backups/2026-10-21_fase1/`); 2 correcciones P1–P10;
  3 pruebas (unitarias + E2E en Brave); 4 build de producción (`tools/build.mjs`, `dist/`, `releases/`);
  5 documentación (`LICENCIAS.md`, `DESPLIEGUE.md`, `RECUPERACION.md`, `CHANGELOG.md`). Copia final en
  `../backups/2026-10-21_v0.2.0/`.
- **Git (`game/`):** rama `main`, commits por fase, etiquetas `v0.1.0` (estado auditado) y `v0.2.0`.
  Los recursos de terceros (`assets/`, `data/game.json`) **no** están en Git: se importan con
  `node tools/importar-recursos.mjs [carpeta]` y se verifican contra `data/manifest.json`.
- **GitHub: NO subido.** El repositorio `Smaricraft/Inazuma-Eleven-Rogue-Fan-Game` es **público** y está vacío; la
  cuenta con sesión en este equipo (`dgonmor428`) **no tiene permiso de escritura** (comprobado con `gh api`).
  Además, subirlo publicaría el código adaptado del HTML de otro usuario (sin licencia conocida) y el correo de
  los commits (`dgonmor428@g.educaand.es`). Pendiente de que el usuario decida (pregunta hecha al final de la sesión 2).
- **Pruebas (última ejecución):** `node --test` 7/7; `npm run test:e2e` 5/5 y `npm run test:e2e:dist` 5/5 en Brave
  (`C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe`). 1 fallo intermitente en 13 ejecuciones
  de la E2E de desarrollo antes de hacer determinista el tiro; después, 12/12 sin fallos.
- **Pendiente:** P12 (mando) sin probar por falta de hardware; que el usuario escuche el audio de verdad (solo se ha
  medido la señal); efectos de sonido auténticos (no existen en el ZIP); licencia propia del código (sin elegir);
  permiso del autor del HTML de referencia.
- **Decisión del usuario sobre GitHub (2026-10-21):** repositorio **privado** y subir código + documentación (sin
  recursos de terceros, que ya están fuera de Git); **mantener** el correo `dgonmor428@g.educaand.es` en los commits.
  Remoto `origin` ya configurado: `https://github.com/Smaricraft/Inazuma-Eleven-Rogue-Fan-Game.git`.
- **Siguiente paso exacto:** cuando el usuario confirme que (1) puso el repositorio en privado y (2) dio acceso de
  escritura a `dgonmor428` (y se aceptó la invitación), comprobar con
  `gh api repos/Smaricraft/Inazuma-Eleven-Rogue-Fan-Game --jq '{private, permissions}'` que `private` es `true` y
  `push` es `true`; **solo entonces** `git push -u origin main --tags` desde `game/`. Si sigue público, NO subir.
  Después, Fase 6 (funciones nuevas) solo con su aprobación: modo roguelike (plan en §9), duelos estilo DS.
- Las secciones 1–12 describen la sesión 1; lo que contradiga a esta sección está superado.

## 1. Objetivo general

Recreación para **navegador de PC** de **Inazuma Eleven (Nintendo 3DS)**, lo más fiel posible a los
materiales originales disponibles (el `index.html` original y el ZIP con sprites, interfaz, audio y datos).
Fidelidad visual y funcional por encima de la cantidad de funciones.

## 2. Instrucciones principales del usuario (resumen del encargo)

- Proyecto NUEVO desde cero; no continuar ninguna implementación fallida anterior.
- Solo navegador (nada de Electron/Tauri/móvil/backend). Forma clara de ejecutar en local; sin servicios externos para lo esencial.
- No borrar ni sobrescribir el `index.html` original ni el ZIP. Trabajar en una carpeta limpia.
- No inventar personajes, sprites, música ni datos si existen los originales; registrar exactamente lo que falte.
- Referencia visual: Inazuma Eleven 3DS (campo, perspectiva, menús, iconos, tipografía). Estudiar cómo
  representar las dos pantallas en una ventana de PC; no convertir el campo en uno horizontal genérico.
- Primero un partido jugable (campo, jugadores, movimiento, balón, pases, tiros, portero, goles, marcador,
  cronómetro, pausa, final, controles claros). Después, gradualmente: técnicas, regates, duelos, formaciones,
  resistencia, progresión, modo roguelike, carrera, guardado.
- Menús funcionales: ningún botón que no haga nada; nada de pantallas vacías.
- Audio: música y efectos reales cuando existan; desbloqueo tras la primera interacción; no afirmar que suena sin probarlo.
- Guardado en localStorage sin destruir progreso ante datos corruptos.
- Probar en el navegador tras cada hito; mantener este registro. No marcar nada como hecho sin comprobarlo.
- Responder en español.

## 3. Qué se inspeccionó (detalle en `INVENTARIO.md`)

- ZIP `C:\Users\david\Downloads\inazuma_rogue_completo.zip` (SHA-256 `07d36501…9acf4f`), descomprimido sin
  cambios en `..\_original\` (index.html, sprites/, ui/, audio/).
- `index.html` original (SHA-256 `1375ee21…6b7acf4f`): «Inazuma Rogue» v0.26.0, Phaser 3 desde CDN,
  5 contra 5. Leídos: CSS (paleta), objeto `GAME` (datos), Sprites/recoloreado, Sound (56 pistas y bucles),
  `Logic` (motor del partido completo), formaciones, perfil/gacha/recorrido, controles, dibujo Phaser,
  TechFX (efectos inventados), App (menús, intro). El modo carrera solo se revisó por encima.
- Datos: 2.518 jugadores, 377 técnicas, 54 equipos de 5 jugadores, 17 evoluciones, tabla de 47 fotogramas.
- Sprites validados píxel a píxel (decodificador PNG propio): las 2.494 referencias de jugadores y las 270 de
  equipos apuntan a celdas reales con contenido. 23 rivales del IE2 solo tienen sprite de rival.
- Audio: 56 MP3 MPEG‑1 Layer III 32 kHz válidos (no necesitan conversión). **No hay efectos de sonido.**
- Fuente InaPixel: rejilla de 12 px/em, Latin‑1 completo (no tiene ◀ ▶ ↑ ↓ ● ª correcto).
- Faltan en el ZIP: efectos de sonido, animaciones de supertécnicas, gráficos del campo/balón/marcador,
  plantillas de 11, logo oficial, afinidades de elementos, PT de la mayoría de técnicas.

## 4. Estructura actual

```
Inazuma RogueLike/
  _original/                  ZIP descomprimido, INTACTO (no tocar)
  .claude/launch.json         Configuración del servidor de vista previa ("inazuma": node game/server.js 3080)
  PROGRESO.md                 Puntero corto a este archivo
  game/
    index.html                Página: dos pantallas (#scrTop, #scrBot) con <canvas> 256×192 + capa .ui (DOM)
    styles/main.css           Estilo en «píxeles de consola» (paleta del original), botones, paneles, toasts
    server.js                 Servidor estático Node sin dependencias (MIME, rangos)
    iniciar.bat               Arranca Node (o Python) y abre http://localhost:3080
    package.json              Scripts: start, datos, test
    README.md                 Cómo jugar, controles, estructura, qué es auténtico
    INVENTARIO.md             Informe de la Fase 1
    PROGRESO.md               ESTE archivo
    assets/sprites|ui|audio   Copias de los recursos del ZIP (338 + 73 + 56 archivos)
    data/game.json            Catálogo GAME extraído tal cual del index.html original
    data/manifest.json        Inventario de assets con tamaños y hashes
    tools/extract-data.mjs    Reextrae game.json y manifest.json del HTML original
    tests/engine.test.mjs     Pruebas del motor (node --test)
    src/main.js               Arranque: fuente, catálogo, imágenes del título, escena Title
    src/core/console.js       Escalado de la «consola» (lado a lado / vertical), coordenadas del ratón
    src/core/scenes.js        Gestor de escenas, bucle rAF, fundido, toasts, pantalla de error
    src/core/input.js         Teclado, mando, acciones de menú, estado por fotograma del partido
    src/core/settings.js      Ajustes con valores por defecto (localStorage "ie3ds.ajustes")
    src/core/storage.js       load/save seguros: datos dañados se copian a "<clave>.danado.<fecha>" y se avisa
    src/data/catalog.js       Carga game.json; PLAYER/TECH/TEAM; etiquetas; collRef/faceFile
    src/gfx/assets.js         Carga de imágenes con caché, hoja del partido, recoloreado de kit Raimon, retratos
    src/gfx/pixel.js          Texto InaPixel con contorno, líneas/elipses/barras sin suavizado
    src/audio/sound.js        56 pistas con bucles, música por rival, jingles, efectos SINTETIZADOS, medidor de nivel
    src/match/engine.js       Motor 5v5 (portado de Logic del original y revisado): ver §6
    src/match/teams.js        Formaciones, técnicas iniciales, jugadores de partido, Raimon y equipos de datos
    src/match/pitch.js        Campo prerenderizado (proyección oblicua PX=12, K=0.8), gradas, vallas, porterías
    src/match/view.js         Dibujo del partido: cámara, sprites/animaciones, balón, partículas, cut-ins, rótulos
    src/match/hud.js          Pantalla superior en el partido: marcador, radar, ficha del jugador, crónica
    src/scenes/title.js       Título (bg_title + logo)
    src/scenes/mainmenu.js    Menú principal (ilustración + descripción arriba)
    src/scenes/registry.js    Opciones del menú: Partido amistoso, Sala de música, Ajustes, Información
    src/scenes/friendly.js    Amistoso: configuración, selector de equipos, alineación, VS (PreMatch), Result
    src/scenes/match.js       Escena del partido: entrada teclado/ratón, pausa, eventos→sonido, final
    src/scenes/settings.js    Ajustes y pantalla de controles (Keys)
    src/scenes/jukebox.js     Sala de música con medidor de señal
    src/scenes/info.js        Recursos usados y los que faltan
    src/ui/menu.js            page(), nav() (navegación geométrica teclado/ratón), dialog()
    src/ui/cards.js           Fichas en canvas: jugador (retrato, stats, técnicas) y equipo
```

Ayudas de depuración que existen a propósito: `window.__ie` (main.js) y `window.__ie.match` (match.js,
estado del partido en curso).

## 5. Qué funciona (comprobado) y qué no

### Comprobado en el navegador integrado (con capturas)
- Título → menú principal (teclado). Fondo/logo/ilustraciones del ZIP visibles.
- Partido amistoso: pantalla de configuración, selector de equipos (abierto y elegido Raimon), pantalla VS.
- Partido Raimon–Occult: campo, sprites del juego animados, porterías, vallas con escudos, radar, marcador,
  reloj, ficha del jugador con retrato y técnicas, presentación de supertécnica (cut-in con retrato), robos
  y jugador caído, «DESCANSO», segunda parte, «¡FIN DEL PARTIDO!», pantalla de resultado con fin.png.
- Teclado en partido: W/Mayús/L procesados por el motor (comprobado leyendo el estado).
- Audio: AudioContext «running», pista «title» sonando, señal real a la salida (nivel 0,14–0,32), 3 pistas
  decodificadas. (No puedo oírlo; la prueba es el medidor de señal.)

### Comprobado fuera del navegador
- `node --test`: 3/3 OK (partido completo IA–IA con dos partes; determinismo con semilla; los 54 equipos juegan).
- `node --check` de todos los módulos: sin errores de sintaxis.
- Hashes de `_original/index.html` y del ZIP sin cambios.

### NO comprobado todavía (no darlo por hecho)
- **Modo ratón** completo (mover, pase a compañero, tiro mantenido sobre la portería, clic derecho, entrada).
- **Menú de pausa** (P/Esc), su pantalla de controles y «Abandonar» → resultado «Abandono».
- Editor de **alineación**, pantallas de **Ajustes**, **Sala de música** e **Información** en el navegador.
- Goles vistos en pantalla (los goles solo se han verificado en las pruebas de Node; el partido del navegador acabó 0-0).
- Últimos cambios visuales sin revisar con captura: reubicación del radar/crónica (`hud.js`), nombre largo en
  el cut-in (cae a 12 px si no cabe) y cut-in borrado al terminar (`view.js`).
- Rendimiento (FPS) durante un partido.

### Problema abierto en el momento de la pausa (RESUELTO en la sesión 2: no era un fallo del juego, ver §0)
- Tras **Resultado → «Revancha»** (pulsado con eventos de teclado simulados por JS y con `settings.control`
  puesto a `'raton'` solo en memoria, sin guardar), la captura mostró **las dos pantallas en negro**.
  Diagnóstico parcial: la escena actual era Match, el bucle rAF iba a ~145 fps, no había errores en consola y
  el canvas inferior tenía 49.152/49.152 píxeles no negros (es decir, sí había contenido dibujado).
  `window.__ie.match` seguía apuntando al partido anterior. **Sin resolver**: puede ser un artefacto de la
  captura o un fallo real al reiniciar el partido.

## 6. Decisiones importantes

- Canvas 2D + DOM, módulos ES, sin dependencias (el original dependía de Phaser en un CDN).
- Dos pantallas de 256×192: lado a lado si la ventana es ancha, una encima de otra si es alta; escalado
  entero cuando la escala es ≥ 2 (Ajustes → Pantallas / Escalado).
- Pantalla superior = información; inferior = campo/menús (como la consola).
- Campo vertical, tu equipo (A) ataca hacia arriba. Proyección oblicua (K = 0,8) **pendiente de contrastar**
  con capturas reales: no hay imágenes del partido en el ZIP.
- 5 contra 5 (los datos solo tienen 5 por equipo). 11 contra 11 no se hace sin inventar plantillas.
- Motor portado de `Logic`: cambios hechos — dos partes de `minutes/2` sin cambio de campo; RNG con semilla
  (`mulberry32`); órdenes de ratón (`passTo`, `switchTo`, `aimX`, `clearDir`); esprint solo con Mayús/RT/stick
  a tope (`input.analog`); estadísticas de tiros/técnicas; `forfeit()`.
- Amistoso «Nivel igualado» (por defecto): ambos equipos al nivel del más flojo. «Real (datos)» usa las
  estadísticas tal cual.
- Raimon = jugadores del IE1 del catálogo (ids 1,3,2,6,10,11,9,4,5,7,8,12,29) con sprites de colección;
  alineación por defecto 1-2-1-1: Mark, Jack, Nathan, Steve, Axel. Se guarda en `ie3ds.equipo`.
- Efectos de sonido sintetizados y etiquetados como provisionales (`SFX_FILES` permite sustituirlos).
- No se usan del original: gacha, códigos de regalo, campos temáticos por equipo, efectos TechFX (inventados).
- Claves de localStorage: `ie3ds.ajustes`, `ie3ds.equipo`, `ie3ds.amistoso`.

## 7. Limitaciones conocidas

- Símbolos ◀ ▶ ↑ ↓ ● y «ª» no existen en InaPixel (salen con la fuente de reserva o como «º»).
- Caras pequeñas (22 px) en la pantalla VS se recortan de forma algo rara.
- Sin sonido de efectos auténtico; sin animaciones de técnicas del juego.
- La alineación solo existe para el Raimon; los equipos de datos juegan con sus 5 fijos.

## 8. Tarea en curso al pausar

Pruebas en el navegador del modo ratón: estaba en el paso «Resultado → Revancha → partido» para luego hacer
clics reales en el campo, cuando apareció el problema de la pantalla negra (§5).

**Último paso completado con éxito:** correcciones del marcador superior y del cut-in guardadas en disco;
`node --check` y `node --test` (3/3) OK; `PROGRESO.md` y `README.md` actualizados.

## 9. Siguientes pasos exactos al reanudar (en este orden)

> **Nota de la sesión 2:** los pasos 1–7 de esta lista ya se hicieron (resultados en `AUDITORIA.md` §2). El siguiente paso real está en §0. Los pasos 9–10 siguen pendientes (Fase 6), después de estabilizar.

1. Arrancar el servidor (ver §10) y abrir `http://localhost:3080` en el navegador integrado
   (`preview_start` con nombre `inazuma`).
2. Reproducir el problema de §5 con pulsaciones **reales** (herramienta `computer`, tecla Enter):
   Título → Partido amistoso → ¡Al campo! → ¡Empezar! → forzar final (`window.__ie.match.s.time = 1` dos veces,
   una por parte) → en Resultado pulsar «Revancha» → ¡Empezar!. Hacer captura y `read_console_messages`.
   Si se reproduce, revisar `Match.enter/exit` en `src/scenes/match.js` y el fundido en `src/core/scenes.js`.
3. Verificar con captura los cambios de `hud.js` (radar en y=33, crónica en y=141 con 3 líneas) y del cut-in.
4. Probar el modo ratón: Ajustes → Control → Ratón; en partido hacer clics reales (mover, pase, mantener sobre
   la portería rival y soltar, clic derecho, clic en el rival con balón). Comprobar el estado con `window.__ie.match`.
5. Probar pausa (P): Continuar, Controles, Abandonar → «Abandono» en Resultado.
6. Probar en el navegador: Alineación (cambiar formación y jugadores, guardar), Ajustes, Sala de música, Información.
7. Ver un gol en pantalla (p. ej. partido con `window.__ie.match.s.settings.allAI = true` y esperar).
8. Actualizar este archivo con los resultados.
9. Fase 5 — **modo roguelike** (nuevo `src/scenes/run.js`, registrar en `src/scenes/registry.js`):
   recorrido por etapas con los equipos de datos en orden (`kind` story → IE1, story2 → IE2, story3 + story4 → IE3),
   vidas, recompensas tras cada victoria (técnica nueva de las que aprende el jugador, evolución con `GAME.evo`,
   fichaje temporal de un jugador del rival vencido), guardado en `ie3ds.run` con `storage.js`, «Continuar»
   en el menú principal. Base de diseño: `Run`/`makeRewards` del HTML original (líneas 2105–2307 de
   `_original/index.html`). Con golden goal (`golden: true`) para no empatar.
10. Después: duelos con comandos estilo DS como opción, más pulido visual, pruebas finales (Fase 6).

## 10. Comandos para volver a arrancar

(Actualizado en la sesión 2: puerto 3080; ver también `README.md` y `DESPLIEGUE.md`.)

```bash
cd "C:/Users/david/Downloads/Inazuma RogueLike/game"
node tools/importar-recursos.mjs      # solo si faltan assets/ o data/game.json (p. ej. tras clonar)
node server.js                        # http://localhost:3080 (o el siguiente puerto libre)
node --test                           # pruebas unitarias
npm install && npm run test:e2e       # pruebas en navegador (Brave/Chrome/Edge)
npm run build && npm run test:e2e:dist   # build de producción y sus pruebas
npm run release                       # releases/inazuma-<versión>.zip + .sha256
```

Comandos de la sesión 1 (válidos):

```bash
cd "C:/Users/david/Downloads/Inazuma RogueLike/game"
node server.js 3080
```
Abrir `http://localhost:3080`. Alternativas: doble clic en `game\iniciar.bat`, o `python -m http.server 3080`
dentro de `game`. Pruebas: `node --test` (dentro de `game`). Reextraer datos: `node tools/extract-data.mjs`.

## 11. Qué leer primero al volver

1. Este archivo.
2. `INVENTARIO.md` (qué hay y qué falta en el ZIP).
3. `src/scenes/match.js`, `src/core/scenes.js` (problema abierto).
4. `src/match/engine.js` (contrato de entrada del motor en el comentario de `handleUser`).
5. `src/scenes/friendly.js` y `src/scenes/registry.js` (cómo se añaden modos al menú).

## 12. Pruebas realizadas y resultado

| Prueba | Resultado |
|---|---|
| Decodificación de los 338 sprites y validación de 2.494 + 270 referencias | OK |
| Cabeceras de los 56 MP3 (formato, duración) | OK, reproducibles en navegador |
| `node --test` (3 pruebas del motor) | 3/3 OK (última ejecución al pausar) |
| `node --check` de todos los módulos | OK |
| Navegador: título, menú, amistoso, selector, VS, partido, descanso, final, resultado | OK con capturas |
| Navegador: teclado en partido | OK (estado del motor) |
| Navegador: audio con medidor de señal | OK |
| Navegador: Revancha tras resultado | **Pantallas negras en captura, sin resolver** |
| Navegador: ratón, pausa, alineación, ajustes, sala de música, información, gol visible | No probado |

---

## 13. Registro de la sesión 2 (2026-10-21)

- Comprobado que nada cambió en disco tras la pausa; originales y 467 recursos verificados por hash.
- Copia de seguridad verificada (`backups/2026-10-21_fase1/`).
- `node --test` 3/3 OK; `node --check` OK; auditoría de rutas OK (0 rotas); 5 importaciones sin usar.
- Pruebas E2E con Brave (sin interfaz) y con el panel integrado: ver `AUDITORIA.md` §2.
- Diagnóstico, opciones de publicación e inventario de derechos en `AUDITORIA.md`.
- Sin cambios en el código hasta la aprobación.
- Aprobación recibida: puerto 3080; Git local (`v0.1.0`); Fase 2 (P1–P10) con pruebas nuevas; Fase 3 (E2E en
  Brave guardadas en `tests/e2e/`); Fase 4 (build versionado, probado también desde subcarpeta); Fase 5
  (documentación); `v0.2.0` etiquetada; release y copia de seguridad final verificadas.
- GitHub no subido: sin permiso de escritura con la cuenta disponible; decisión pendiente del usuario.
- El ZIP de versión se genera ahora con zlib de Node (el `tar` de Git Bash no crea ZIP en Windows); la etiqueta
  local `v0.2.0` se movió a ese commit (`5a2c7f1`) antes de publicar nada. Paquete `releases/inazuma-0.2.0.zip`
  (sha256 `72b5169a…`) comprobado: descomprimido en otra carpeta pasa la E2E 5/5. Copia final:
  `../backups/2026-10-21_v0.2.0/` (673 archivos, incluye `.git` y el paquete; 0 diferencias al re-extraer).

---

## INSTRUCCIONES PARA REANUDAR

Cuando el usuario escriba CONTINÚA, lee primero este archivo y revisa el estado real de los archivos. Recupera el contexto, identifica el siguiente paso pendiente y continúa desde ahí. No reinicies el proyecto, no repitas trabajo ya terminado y no vuelvas a pedir al usuario información que ya esté documentada. Si detectas que el estado real no coincide con este archivo, comprueba las diferencias y actualiza el plan antes de continuar.
