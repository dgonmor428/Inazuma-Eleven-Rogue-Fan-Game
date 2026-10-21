# Inventario de recursos (Fase 1)

Fecha: 2026-10-20 · Fuente: `inazuma_rogue_completo.zip` (proporcionado por el responsable del proyecto)
(SHA-256 `07d36501…9acf4f`, 85,9 MB descomprimido, 471 entradas).

El ZIP se ha descomprimido **sin modificar** en `../_original/`. El proyecto nuevo (`game/`) trabaja
sobre copias. Ni el ZIP ni `_original/` se tocan.

Todo lo de este documento se ha comprobado leyendo los archivos (no por el nombre):
cabeceras PNG/MP3/TTF decodificadas, celdas de sprites con píxeles reales, referencias cruzadas
entre datos y archivos.

## 1. `index.html` original (1,34 MB, SHA-256 `1375ee21…6b7acf4f`)

Juego «Inazuma Rogue» v0.26.0 de una sola página, hecho con **Phaser 3.80.1 cargado desde un CDN**
(cdnjs). Retrato, 5 contra 5, pensado para móvil y PC.

| Bloque (líneas) | Contenido | Valoración |
|---|---|---|
| 8–485 | CSS: fuente InaPixel, paleta azul marino/naranja/dorado «sacada del juego», paneles, botones, HUD | Paleta y estilo de paneles reutilizables |
| 513 | `const GAME = {...}` (916 KB): catálogo de datos | **Reutilizado íntegro** (`data/game.json`) |
| 519–620 | Carga de hojas de sprites, retratos, recoloreado de equipación | Lógica reutilizada (recoloreado del kit Raimon) |
| 625–770 | Sonido: 56 pistas con nombre y puntos de bucle, roles (menú, partido…), jingles; efectos **sintetizados** con WebAudio | Tabla de pistas y bucles reutilizada |
| 777–1752 | `Logic`: motor del partido sin Phaser (metros/segundos): pases, tiros cargados, regate, entradas, supertécnicas con recarga, porteros, fuera de juego, saques, IA | **Base del motor nuevo** (portado y revisado) |
| 1758–2307 | Datos derivados: formaciones de 5, gacha, perfil, recorrido roguelite, recompensas | Formaciones y recorrido aprovechables; gacha/códigos de regalo son invenciones del autor |
| 2315–3075 | Modo carrera (mánager, ligas, mercado) | No prioritario |
| 3076–3317 | Entrada (teclado, táctil, mando), HUD DOM | Mapa de teclas reutilizado |
| 3322–3760 | Dibujo con Phaser: campo **plano cenital**, gradas generadas, porterías, sprites 1,4× | Se rehace en Canvas 2D a resolución DS |
| 3768–4505 | Efectos de supertécnicas **dibujados con código** (no son del juego) | No se reutilizan como «auténticos» |
| 4519–6195 | Menús DOM, intro tipo tráiler, ajustes | Referencia de flujo; se rehacen |

Problemas detectados en el original: depende de un CDN externo para funcionar; un único archivo de
6.200 líneas; campo cenital sin la perspectiva del juego; menús en formato móvil de una columna en vez
de la disposición de dos pantallas; muchos sistemas inventados (gacha, códigos, carrera) mezclados con
datos auténticos.

## 2. Datos (`GAME`, extraídos a `data/game.json`)

| Catálogo | Cantidad | Campos | Notas |
|---|---|---|---|
| Jugadores | 2.518 | nombre, mote, puesto (POR/DEF/MED/DEL), elemento, 6 estadísticas (`ie`: tiro, físico, control, defensa, rapidez, aguante), técnicas que aprende con nivel (`moves`) | Del IE1, IE2 e IE3 de DS. `rarity`, `gacha`, `banner` son del diseño del HTML original, no del juego. `ie_orig` (2.305) guarda valores previos al reajuste del autor |
| Técnicas | 377 | nombre, tipo (tiro 155 · bloqueo 85 · parada 72 · regate 65), potencia, elemento | Nombres en español (las del IE3 aparecen en inglés). Solo 103 traen `tp` |
| Equipos | 54 | nombre, escudo, 5 jugadores con hoja y fila de sprite | Historia IE1 (9), IE2 (9), IE3 (15), especiales (9), cadenas (8), oscuros (4). **Solo 5 jugadores por equipo** |
| Evoluciones | 17 | técnica → versión mejorada | |
| Fotogramas | 47 | índice original (de 64) de cada columna de las hojas | |

Elementos: fuego 636 · viento 655 · bosque 670 · montaña 557 jugadores.

**Lo que NO hay en los datos:** plantillas completas de 11 (solo 5 por equipo y los jugadores no
indican su equipo), estadística «valor», PT/PE por jugador, tabla de afinidades entre elementos,
textos de historia/diálogos, coste en PT de 274 técnicas.

## 3. Sprites (`sprites/`, 338 PNG, 34 MB)

| Archivos | Tamaño | Contenido | Validación |
|---|---|---|---|
| `c00`–`c156` (157) | 2256×768 (2 son más bajos) | 16 jugadores por hoja, 47 fotogramas de 48×48 (5 direcciones: de pie, carrera, chut, caído). **Equipación Raimon** (amarilla/azul): la de cualquier jugador fichado | 2.494 jugadores con `cs` → todas las celdas existen y tienen píxeles |
| `f00`–`f156` (157) | 64×1024 | Retratos 64×64 del juego, misma fila que `cNN` | Todos los retratos existen y no están vacíos |
| `r00`–`r11` (12) | 2256×(144–768) | Rivales con **su propia equipación** | Las 270 referencias de equipos son válidas |
| `q00`–`q11` (12) | 64×1024 | Retratos de los rivales | Válidos |

23 jugadores (rivales del IE2: Galileo, Janus, Bryce Whitingale…) no tienen hoja de colección, pero
sí sprite de rival a través de su equipo.

## 4. Interfaz (`ui/`, 73 archivos)

| Archivo | Tamaño | Contenido |
|---|---|---|
| `bg_title` | 256×192 | Fondo azul con el rayo (pantalla de título del DS) |
| `bg_team`, `bg_vs`, `bg_whistle`, `bg_green`, `bg_stripes` | 256×192 / 256×56 | Fondos de menús del juego |
| `ill03` … `ill31` (10) | 256×192 | Ilustraciones del juego (entrenamiento, celebración, equipo…) |
| `crest*.png` (53) | 40×40 | Escudos de equipos (todos los usados por los datos existen) |
| `fin.png` | 256×32 | Rótulo «FIN DEL PARTIDO» |
| `emblem.png` | 64×63 | Icono «Inazuma Rogue» (del autor del HTML) |
| `logo_rogue.png` | 960×404 | Logotipo «Inazuma Rogue» (fan-made, no es el logo oficial) |
| `inapixel.ttf` | 24,8 KB | Fuente de píxeles «InaPixel»: rejilla de 12 px por em, Latin‑1 completo (á é í ó ú ñ ¿ ¡) |

Las imágenes de 256×192 tienen exactamente el tamaño de una pantalla de DS/3DS inferior: confirman la
resolución de referencia.

## 5. Audio (`audio/`, 56 MP3, 48 MB)

Todos son MPEG‑1 Layer III, 32 kHz, estéreo, VBR (~96 kbps), recodificados con FFmpeg (Lavf60).
**Se reproducen directamente en cualquier navegador; no hace falta conversión.**

- Inicio: `title`, `title2`, `op00`, `op2`, `bg_end`
- Partidos IE1: `m01`–`m05`, `p01`, `p07`, `pb01`, `e01`, `d01`
- Partidos IE2: `p05`, `p06`, `p10`, `p11`, `p15`
- Rivales IE2: `p04`, `p12`, `p16`–`p19`, `e07`, `e204`, `e210`, `e211`
- Historia IE2: `e01b`, `e03`, `e05`, `e201`–`e203`, `e205`–`e209`, `e212`, `s201`
- Lugares IE2: `m201`, `m205`–`m208`, `m213`, `m214`, `m216`–`m218`
- Jingles: `j13` (gol, 2,3 s), `j01` (victoria, 6,6 s), `j07` (derrota, 7,3 s)

Los nombres y puntos de bucle vienen del HTML original (no hay metadatos de título en los MP3).

**No hay ningún efecto de sonido** (silbato, chut, público…). El original los sintetizaba con WebAudio.

## 6. Qué falta (registro exacto)

- Efectos de sonido auténticos: **ninguno** en el ZIP.
- Animaciones de supertécnicas del juego: **ninguna** (solo hay sprites de personaje).
- Elementos gráficos del partido del juego (césped, porterías, balón, marcador, radar, botones de
  comando): **ninguno**; se dibujan con código imitando el estilo.
- Logotipo oficial de Inazuma Eleven: no; solo el logo fan «Inazuma Rogue».
- Fondos de estadio/gradas: no.
- Plantillas de 11 jugadores: no (solo 5 por equipo) → el partido es 5 contra 5.
- Afinidades de elementos y costes de PT completos: no.
- Texto de historia, diálogos, cinemáticas: no.
