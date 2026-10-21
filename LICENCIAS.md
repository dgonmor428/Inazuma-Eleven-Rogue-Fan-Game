# Licencias, autoría y derechos

> Esto es un inventario técnico para saber qué es de quién y qué necesitaría permiso. **No es
> asesoramiento jurídico.** Antes de publicar conviene consultar con un profesional de propiedad intelectual.

Última revisión: 2026-10-21 (versión 0.2.0).

## Resumen

| Categoría | ¿Se puede publicar sin permiso? | En Git |
|---|---|---|
| Código propio de este proyecto | Sí (cuando tenga licencia elegida, ver abajo) | Sí |
| Código adaptado del HTML de referencia | **No está claro**: su autor no indicó licencia | Sí (mezclado en `src/`) |
| Gráficos y sonidos generados por código | Sí | Sí |
| Material de Inazuma Eleven (sprites, ilustraciones, escudos, música, datos, nombres) | **No**: requiere autorización de los titulares | **No** (`.gitignore`) |
| Fuente InaPixel y logotipo «Inazuma Rogue» | **No está claro** | **No** |

## 1. Código propio

Escrito en este proyecto (2026): `src/core/*`, `src/ui/*`, `src/scenes/*`, `src/match/pitch.js`,
`src/match/view.js` (salvo la tabla de animaciones), `src/match/hud.js`, `src/gfx/pixel.js`,
`src/gfx/palette.js`, `src/data/catalog.js`, `server.js`, `tools/*`, `tests/*`, `styles/main.css`
(salvo la paleta), `index.html` y la documentación.

**Todavía no tiene licencia.** Sin licencia, por defecto nadie más puede reutilizarlo. Si se quiere
compartir el código, hay que elegir una (por ejemplo MIT) y añadir un archivo `LICENSE`; eso solo puede
cubrir lo que es propio (ver sección 2).

## 2. Código adaptado del HTML de referencia — autorización pendiente

El `index.html` del ZIP («Inazuma Rogue (Copy)», v0.26.0) **no es del responsable de este proyecto**:
lo publicó otro usuario. Según el responsable, ese código se publicó como **código abierto**, y aun así pedirá
permiso a su autor antes de hacer público este repositorio.

Queda por anotar aquí **qué licencia exacta** tiene y **dónde se publicó**, porque de eso dependen las
obligaciones: casi todas las licencias abiertas exigen conservar el aviso de autoría y el texto de la licencia,
y algunas (p. ej. GPL) obligarían a publicar este proyecto con la misma licencia. El archivo del ZIP no incluye
ni autor ni licencia.

Partes de este proyecto que derivan directamente de ese código:

| Archivo | Qué se adaptó |
|---|---|
| `src/match/engine.js` | Motor del partido (módulo `Logic`): física, pases, tiros, entradas, IA, porteros, saques. Es la parte más grande |
| `src/match/teams.js` | Formaciones de 5, técnica «de historia», técnica de portero, fórmula de estadísticas, habilidades pasivas |
| `src/game/profile.js`, `gacha.js`, `run.js` | Diseño del perfil, el gacha (probabilidades, piedad, grupos) y el recorrido (calendario, vidas, recompensas) |
| `src/audio/sound.js` | Tabla de pistas, nombres y puntos de bucle; efectos sintetizados |
| `src/gfx/assets.js` | Recoloreado de la equipación Raimon (colores exactos del kit) |
| `src/match/view.js` | Tabla de fotogramas y direcciones de las hojas (`ANIM`, `dirOf`) |
| `styles/main.css` | Paleta de colores de los menús |
| `tools/extract-data.mjs` | Lee el bloque `GAME` de ese HTML |

Opciones para poder publicar el código: (a) pedir permiso o una licencia al autor del HTML (lo mejor: se
conserva todo el trabajo), (b) mantener el repositorio privado mientras tanto, o (c) reescribir esas partes
de forma independiente. Conviene guardar la referencia de dónde se publicó el HTML y quién es su autor.

## 3. Material de Inazuma Eleven — requiere autorización

Inazuma Eleven es una franquicia de LEVEL-5; en Europa los juegos los publicó Nintendo. La música tiene
además sus compositores y editoras. Nada de esto se ha autorizado para este proyecto.

| Archivos (no están en Git) | Contenido |
|---|---|
| `assets/sprites/c*.png, f*.png, r*.png, q*.png` (338) | Sprites y retratos extraídos de los juegos de DS |
| `assets/ui/bg_*.png, ill*.png` | Fondos e ilustraciones de los juegos |
| `assets/ui/crest*.png` (53) | Escudos de los equipos |
| `assets/ui/fin.png` | Rótulo «FIN DEL PARTIDO» de la versión española |
| `assets/audio/*.mp3` (56) | Bandas sonoras de Inazuma Eleven 1 y 2 |
| `data/game.json` | Jugadores, estadísticas, técnicas y equipos de los juegos (textos de la localización española), con campos añadidos por el autor del HTML |
| Nombres en el código y los datos | «Inazuma Eleven», personajes, técnicas, equipos, títulos de pistas |

Distribuir gratis, decir que es un proyecto de fans o separar el código de los recursos **no elimina** el
riesgo de reclamación ni la necesidad de autorización.

## 4. Autoría o licencia sin aclarar

| Archivo | Situación |
|---|---|
| `assets/ui/inapixel.ttf` | Sin autor, copyright ni licencia dentro del archivo (fabricante «????») |
| `assets/ui/logo_rogue.png`, `assets/ui/emblem.png` | Logotipo «Inazuma Rogue» del autor del HTML; imita el estilo del logotipo oficial |

## 5. Contenido no auténtico dentro de los datos

`data/game.json` incluye un jugador inventado por el autor del HTML («Karl Kappa (Papi Gavi)», id 39001), que el
juego no muestra ni cuenta, y campos de su diseño de gacha (`rarity`, `gacha`, `banner`) que **sí se usan** desde la
versión 0.3.0 para las rarezas y los grupos del gacha: son decisiones de ese autor, no datos de los juegos
originales. Los efectos de las habilidades pasivas también son suyos (los nombres provienen de los juegos).

## 6. Dependencias de desarrollo

| Paquete | Uso | Licencia |
|---|---|---|
| `playwright-core` 1.48.2 | Solo pruebas E2E; no se distribuye con el juego | Apache-2.0 |
