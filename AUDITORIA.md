# Auditoría técnica y de publicación (Fase 1)

Fecha: 2026-10-21 · Versión auditada: la de la sesión 1 (etiquetada después como `v0.1.0`).
Alcance: todo `game/`, los originales de `../_original/` y el ZIP. **No se modificó código** durante la auditoría.

> **Estado posterior (misma fecha):** el usuario aprobó el plan. Corregidos P1–P10 en `v0.2.0`
> (detalle en `CHANGELOG.md`); P11 resuelto con `tests/e2e/`; P12 (mando) sigue sin probar.
> Decisiones: (a) el `index.html` de referencia **no es del usuario**, lo publicó otra persona → el código
> adaptado de él necesita su permiso para publicarse (ver `LICENCIAS.md` §2); (b) plan aprobado;
> (c) `playwright-core` aceptado como dependencia de desarrollo; (d) Git local creado; el usuario propuso
> subirlo a GitHub (ver `PROGRESO.md` §0).

> Aviso: lo relativo a derechos de autor y marcas es un análisis técnico y de riesgos, no asesoramiento
> jurídico. Antes de publicar conviene consultar con un profesional de propiedad intelectual.

---

## 1. Copia de seguridad

| | |
|---|---|
| Archivo | `../backups/2026-10-21_fase1/inazuma-game_2026-10-21_fase1.zip` (79,9 MB) |
| Contenido | `game/` completo (código, datos, docs, 467 recursos), `PROGRESO.md` raíz, `.claude/launch.json` — 506 archivos |
| Verificación | Extraída en una carpeta temporal y comparada archivo a archivo con SHA‑256: **0 diferencias**; `testzip` sin errores |
| Hashes | `../backups/2026-10-21_fase1/SHA256SUMS.txt` (uno por archivo + el del ZIP: `1f0925f5…02eb9`) |
| Originales | No se duplican: `_original/index.html` y el ZIP conservan sus hashes (`1375ee21…`, `07d36501…`) y los 467 recursos copiados en `game/assets` son idénticos byte a byte a `data/manifest.json` |
| Git | El proyecto **no** es un repositorio Git (no hay nada confirmado ni pendiente que proteger en Git) |

Restaurar: descomprimir el ZIP en una carpeta vacía; queda `game/` listo para `node server.js 3080`.

## 2. Pruebas ejecutadas

| Prueba | Herramienta | Resultado |
|---|---|---|
| Motor: partido completo IA–IA, determinismo, los 54 equipos | `node --test` | **3/3 OK** |
| Sintaxis de todos los módulos | `node --check` | OK |
| Rutas de recursos (sensibles a mayúsculas, como en un servidor Linux): 5.586 referencias de datos, 56 pistas, todas las rutas literales | script de auditoría | **0 rutas rotas** |
| Importaciones sin usar | script de auditoría | 5 (código muerto menor) |
| Ventanas 1920×1080, 1366×768, 1280×720, 900×1000, 600×500 | Brave sin interfaz (Playwright) | Cabe en todas; escala entera ×3/×2 salvo 600×500 (×1,16) |
| Errores de consola y peticiones fallidas en todo el recorrido | Brave | **0 errores, 0 fallos** |
| Rendimiento en partido (5 s, fotogramas reales) | Brave | **144 fps**, peor fotograma 15,1 ms; el reloj del partido avanza 1:1 |
| Coste por fotograma (motor + dibujo de las dos pantallas) | panel integrado, 600 fotogramas | **1,1 ms** (presupuesto: 16,7 ms) |
| Flujo título → menú → amistoso → VS → partido → resultado → revancha | Brave + panel integrado | OK |
| Teclado (mover, cargar y soltar el tiro) | Brave | OK (1 tiro registrado) |
| Pausa: congela el reloj; Abandonar → «Abandono» | panel integrado | OK |
| Ratón: pase a compañero, mover al punto, cargar/soltar tiro en la portería, entrada sobre el rival, técnica con clic derecho | panel integrado (eventos de puntero) | OK |
| Alineación: cambiar jugador del puesto 5 y guardar | panel integrado | OK (se guarda en `ie3ds.equipo`) |
| Ajustes (volumen, disposición) y persistencia | panel integrado | OK |
| Sala de música: reproducir una pista | panel integrado | OK: contexto `running`, señal 0,09–0,31 a la salida |
| Información | panel integrado | OK |
| Guardado dañado (`ie3ds.equipo` = `{roto`) | Brave | **FALLO** (ver P1) |

**Sobre la «pantalla negra» pendiente de la sesión anterior:** no es un fallo del juego. El panel del navegador
integrado estaba oculto y en ese estado la página solo recibe ~1 fotograma por segundo (medido: 3 fotogramas en
3 s); las capturas mostraban fotogramas congelados. Con fotogramas reales (Brave) la revancha funciona y el campo
se dibuja (46.641 píxeles de césped, 0 negros).

## 3. Qué está bien y hay que conservar

- **Arquitectura sin dependencias**: módulos ES, Canvas 2D y DOM; se sirve con cualquier servidor estático.
  Separación ya razonable: `core/` (consola, escenas, entrada, guardado), `data/`, `gfx/`, `audio/`, `match/`
  (motor sin gráficos ↔ dibujo ↔ marcador), `scenes/`, `ui/`.
- **Motor del partido** (`match/engine.js`): probado, determinista con semilla, sin dependencias del navegador.
- **Presentación de dos pantallas** a resolución 256×192 con escalado entero y paso automático horizontal/vertical.
- **Recursos auténticos bien usados**: hojas de sprites con 47 fotogramas y recoloreado de equipación, retratos,
  escudos, fondos, fuente, 56 pistas con sus bucles.
- **Rutas relativas** en todo el código: funciona igual en `localhost`, en una subcarpeta o en un dominio.
- **Guardado protegido** (`core/storage.js`): no borra datos dañados (pero ver P1).
- Rendimiento muy holgado (1,1 ms por fotograma).
- Documentación de inventario, progreso y ejecución.

## 4. Problemas encontrados (con evidencia)

| Id | Gravedad | Problema | Evidencia | Arreglo propuesto |
|---|---|---|---|---|
| P1 | **Alta** | Con el equipo guardado dañado, la pantalla de amistoso crea una copia de seguridad **en cada fotograma** | 149 copias en 1 s, 437 en 3 s (Brave). Causa: `Friendly.draw → teamInfo → myTeam() → load('equipo')` en cada fotograma, y `load()` copia el dato dañado cada vez | Leer el equipo una vez (caché) y que `load()` copie un dato dañado **una sola vez** y lo repare con el valor por defecto |
| P2 | Media | El aviso de datos dañados solo aparece al **volver** al menú principal, no cuando se detecta | Brave: el aviso salió al pulsar Esc después | Mostrar el aviso desde el gestor de escenas en cuanto se detecta |
| P3 | **Alta** (memoria) | Las pistas decodificadas **nunca se liberan**: ~28 MB de RAM por pista (48 kHz, estéreo, float32) | Cálculo sobre las duraciones reales: escuchar las 56 pistas ≈ **1,6 GB** | Caché limitada (pista actual + jingles + 1–2 recientes) |
| P4 | Media | Las hojas de sprites (≈ 6,9 MB decodificadas cada una) se quedan en memoria para siempre | Código de `gfx/assets.js` (`Map` sin límite) | Liberar las hojas que ya no usa el partido |
| P5 | Media | Al publicar una actualización, el navegador puede mezclar módulos viejos y nuevos (sin control de caché ni número de versión) | No hay versión ni «cache busting» | Paso de construcción sin dependencias que copie a `dist/` con carpeta versionada |
| P6 | Baja | Código muerto: 5 importaciones sin usar, `void X;`, `lineState.keep`, restos en `dialog()` | Script de auditoría | Limpiar |
| P7 | Baja | Ayudantes duplicados (colores de elemento en `hud.js` y `cards.js`; texto grande en `view.js` y `hud.js`; paneles) | Lectura del código | Unificar en `gfx/` y `ui/cards.js` |
| P8 | Baja | Símbolos que la fuente no tiene (◀ ▶ ↑ ↓ ● y «ª» sale como «º») | Capturas | Usar caracteres de la fuente o iconos dibujados |
| P9 | Baja | En segundo plano la música sigue mientras el partido se congela | Comportamiento estándar de `requestAnimationFrame` | Pausa automática al ocultar la pestaña |
| P10 | Info | `data/game.json` contiene un jugador inventado por el autor del HTML original («Karl Kappa (Papi Gavi)», id 39001) y campos de su gacha (`rarity`, `banner`) | Datos | Marcarlo como no auténtico y no mostrarlo |
| P11 | Info | Sin pruebas automáticas de interfaz en el proyecto (las de hoy usaron un script temporal) | — | Guardar el script E2E (opcional; necesita `playwright-core` como dependencia de desarrollo) |
| P12 | Info | Mando: implementado pero **no probado** (no hay mando disponible) | — | Probar cuando haya uno |

## 5. Mejoras necesarias y opcionales

**Necesarias antes de publicar:** P1, P2, P3, P5 (y P4 recomendable).
**Recomendables:** P6, P7, P8, P9, P10, número de versión visible, exportar/importar la partida guardada a un archivo.
**Opcionales:** pruebas E2E en el repositorio (P11), PWA para jugar sin conexión, dividir `engine.js` (995 líneas)
en motor + IA. **No** se recomienda cambiar de tecnología ni reorganizar carpetas: la estructura actual ya separa
las responsabilidades y funciona.

## 6. Opciones de publicación

**A. Web estática (enlace y jugar).** Técnicamente es la opción natural: el juego ya es estático (≈ 83 MB, pero
solo se descarga lo que se usa; `game.json` comprime a una fracción con gzip). Valen GitHub Pages, Cloudflare Pages,
Netlify o itch.io (HTML5). Limitaciones: todos estos servicios atienden avisos de retirada por derechos de autor
(p. ej. DMCA) y pueden retirar el sitio o el repositorio; en GitHub los avisos son públicos y pueden afectar
también a las copias (forks). Riesgo de retirada: **alto** mientras se distribuyan los recursos del juego.

**B. Cliente descargable (Electron/Tauri).** No aporta ninguna función que hoy falte (no se necesita acceso al disco
ni a nada nativo), añade ~100 MB de runtime, firma de código y actualizaciones. Para jugar sin conexión basta el
ZIP del build con `iniciar.bat` (ya existe) o una PWA. Riesgo legal: el mismo que A (se distribuyen los mismos
archivos). No recomendado.

**C. Separar cliente, datos y recursos.** Beneficios técnicos reales: el código puede tener su propia licencia y
repositorio; un manifiesto de recursos (ya existe `data/manifest.json`) permite comprobar qué hay, mostrar un
sustituto **marcado como provisional** si falta algo y actualizar código sin volver a subir 80 MB. Limitaciones:
sin los recursos el juego pierde su identidad; los datos (nombres de jugadores y técnicas) siguen siendo material
de Inazuma Eleven; y un modelo en el que cada jugador aporta sus propios archivos **no elimina el riesgo legal**:
cambia quién distribuye qué, y obtener esos archivos puede tener sus propios problemas. Es una decisión
de arquitectura legítima, no un mecanismo para evitar reclamaciones, y requiere asesoramiento antes de apoyarse en ella.

**D. Servidor (cuentas, guardado en la nube, multijugador).** No es necesario para nada de lo implementado ni
planificado: el guardado local funciona. Añadiría costes, seguridad y tratamiento de datos personales (RGPD).
Alternativa sin servidor: exportar/importar la partida a un archivo.

**E. Copias, versiones y recuperación.** Recomendado: repositorio Git **local** (o privado) con etiquetas por
versión (`v0.1.0`…), `CHANGELOG.md`, build reproducible a `dist/`, ZIP de cada versión con sus hashes, y un
procedimiento documentado para volver a la versión anterior (volver a desplegar el ZIP o la etiqueta previos).
Los recursos de terceros no deberían ir a un repositorio público.

**F. Demo con recursos autorizados.** Hoy solo son claramente propios el código y los gráficos y sonidos
generados por código (campo, porterías, balón, partículas, efectos sintetizados). Una demo «limpia» necesitaría
sustituir sprites, retratos, escudos, fondos, fuente y música por material propio o con licencia, y aun así los
nombres y técnicas seguirían siendo de Inazuma Eleven. Se puede mantener un inventario separado (sección 7)
para saber exactamente qué habría que sustituir o para qué pedir permiso. No he verificado si LEVEL-5 o Nintendo
publican directrices para contenido de fans; habría que comprobarlo.

**Valoración honesta:** distribuir gratis, decir que es un fan game o separar cliente y recursos **no** garantiza
que no haya reclamaciones. Nintendo publicó Inazuma Eleven en Europa y tiene un historial público de pedir la
retirada de fan games; la postura de LEVEL-5 no la conozco. Lo que sí se puede hacer es preparar el proyecto para
que una retirada no destruya el trabajo: código separado y respaldado, inventario claro y la posibilidad de
cambiar el contenido sin rehacer el motor.

## 7. Inventario de derechos

| Grupo | Archivos | Origen | Estado |
|---|---|---|---|
| Código creado en este proyecto | `src/**`, `styles/`, `index.html`, `server.js`, `iniciar.bat`, `tools/`, `tests/`, documentación | Escrito en estas sesiones | Propio, **pero** partes están portadas del `index.html` original (ver fila siguiente) |
| Código portado del HTML original | Motor (`match/engine.js`, del módulo `Logic`), tabla de pistas y bucles (`audio/sound.js`), recoloreado de kits (`gfx/assets.js`), tabla de animaciones (`match/view.js`), formaciones y técnicas iniciales (`match/teams.js`), paleta CSS | `index.html` «Inazuma Rogue (Copy)» v0.26.0, **autor no indicado** | **Por confirmar**: si el HTML es tuyo, sin problema; si es de otra persona, hace falta su permiso o reescribir esas partes |
| Gráficos y sonido generados por código | Campo, gradas, vallas, porterías, balón, partículas, cut-ins, efectos sintetizados | Propios | Propio |
| Datos | `data/game.json` | Extraídos de los juegos de DS por el autor del HTML, con campos añadidos por él (rareza, gacha, jugador especial) | Contenido de Inazuma Eleven (nombres, técnicas, estadísticas; textos de la localización española) → **requiere autorización** |
| Sprites y retratos | `assets/sprites/c*, f*, r*, q*` (338) | Juegos de DS | Inazuma Eleven (LEVEL-5; Nintendo como editora en Europa) → **requiere autorización** |
| Fondos, ilustraciones, escudos, rótulo | `assets/ui/bg_*`, `ill*`, `crest*`, `fin.png` | Juegos | Inazuma Eleven → **requiere autorización** |
| Logotipo y emblema «Inazuma Rogue» | `assets/ui/logo_rogue.png`, `emblem.png` | Hechos por el autor del HTML imitando el estilo del logo oficial; sin metadatos | **Autoría y licencia sin aclarar**; derivados de una marca |
| Fuente | `assets/ui/inapixel.ttf` | Desconocido: sin copyright, licencia ni fabricante en el archivo | **Licencia sin aclarar** |
| Música | `assets/audio/*.mp3` (56) | Bandas sonoras de IE1 e IE2, recodificadas con FFmpeg | Inazuma Eleven (y sus compositores/editoras) → **requiere autorización**; es el material con más riesgo de detección automática |
| Nombres y marcas | «Inazuma Eleven», personajes, técnicas | LEVEL-5 | Marca y obra protegidas → uso **requiere autorización** |

## 8. Plan priorizado (pendiente de tu aprobación)

1. **Fase 2 · Correcciones** (sin refactorización grande): P1 y P2 (guardado), P3 y P4 (memoria), P6, P8, P9, P10.
   Pruebas: `node --test` + una prueba nueva de guardado dañado + recorrido E2E.
2. **Fase 3 · Pruebas**: script E2E con Brave guardado en el proyecto (si aceptas `playwright-core` como dependencia
   **solo de desarrollo**), lista de comprobación manual (mando, sonido real escuchado por ti).
3. **Fase 4 · Producción**: número de versión, `tools/build.mjs` sin dependencias → `dist/` versionado, ZIP de
   versión con hashes, comprobación de rutas en el build.
4. **Fase 5 · Documentación**: `DESPLIEGUE.md`, `RECUPERACION.md`, `CHANGELOG.md`, `LICENCIAS.md` (a partir de la
   sección 7), y, si lo apruebas, `git init` local con la etiqueta `v0.1.0`.
5. **Fase 6 · Funciones**: modo roguelike (ya planificado en `PROGRESO.md`), duelos estilo DS, etc.

Decisiones que necesito de ti: (a) ¿el `index.html` original es tuyo? (b) ¿apruebas el plan y el orden?
(c) ¿aceptas `playwright-core` como dependencia solo de desarrollo para las pruebas E2E? (d) ¿quieres Git local?
