# Inazuma Eleven · recreación para navegador

## ▶ [Jugar ahora en el navegador](https://inazuma-eleven-rogue.vercel.app)

**https://inazuma-eleven-rogue.vercel.app** — no hay que descargar ni instalar nada (navegador de PC; el partido
se juega con el ratón, o con el dedo en pantallas táctiles). El progreso se guarda en tu navegador.

Recreación no oficial de Inazuma Eleven (Nintendo 3DS / DS) que se juega en un navegador de PC.
Usa los sprites, retratos, escudos, fondos, fuente y música del ZIP de referencia
(`inazuma_rogue_completo.zip`) y el catálogo de jugadores/técnicas/equipos del `index.html` original.

## Cómo jugar en local

El juego usa módulos de JavaScript y carga archivos (`fetch`), así que **necesita un servidor local**
(abrir `index.html` con doble clic no funciona por las restricciones `file://` del navegador).

**0. Recursos (solo la primera vez en una copia nueva del repositorio).** Los sprites, la interfaz, la música y
los datos del juego **no están en Git** (ver `LICENCIAS.md`). Descomprime `inazuma_rogue_completo.zip` e
impórtalos; la herramienta comprueba cada archivo con los hashes de `data/manifest.json`:

```bash
node tools/importar-recursos.mjs "ruta/a/la/carpeta/descomprimida"
```

(Sin argumento usa `../_original`.)

**1. Windows:** doble clic en `iniciar.bat` (usa Node.js si está instalado y, si no, Python).

**2. Node.js 18 o superior:**

```bash
node server.js
```

Usa el puerto **3080**; si está ocupado prueba el siguiente libre y lo indica. Otro puerto: `node server.js 4000`.
Abrir el navegador automáticamente: `node server.js --abrir`.

**3. Python 3:**

```bash
python -m http.server 3080 --bind 127.0.0.1
```

Después abre `http://localhost:3080` en Chrome, Edge, Brave o Firefox.

No hay dependencias que instalar para jugar ni servicios externos.

## Modos de juego

- **Modo roguelike:** recorre la historia por etapas con vidas; tras cada victoria eliges una mejora temporal.
- **Partido amistoso:** tu equipo (o cualquiera de los 54) contra el rival que elijas.
- **Gacha y Plantilla:** consigue jugadores con tickets, entrénalos con monedas y elige tu equipo.
- **Sala de música, Ajustes e Información.**

El progreso (colección, monedas, tickets, etapas y el recorrido en curso) se guarda en el navegador.

## Controles

El partido se juega **solo con el ratón (o el dedo)** en la pantalla de abajo, como con el lápiz de la consola:

| Gesto | Qué hace |
|---|---|
| Arrastrar desde un jugador tuyo | Dibuja una línea verde: el jugador la recorre y luego sigue por su cuenta |
| Tocar a un compañero (con balón) | Pase a ese compañero (también sirve su marca en el borde si está fuera de pantalla) |
| Tocar un punto del campo (con balón) | Pase a ese punto; el compañero más cercano va a por él |
| Tocar la portería rival (con balón) | Menú de tiro: tiro normal o supertécnica; el balón va al lado que tocaste |
| Tocar al rival que lleva el balón | Tu jugador más cercano va a por él |
| Botón **II** (arriba a la derecha) | Pausa |

**Batallas.** Cuando tu jugador con balón se cruza con un rival (o al revés), cuando chutas y cuando te chutan,
el partido se detiene y eliges en un menú: opción segura, arriesgada o una supertécnica. Tienes **5 segundos**
(la barra amarilla); si se acaba, se elige al azar. Gana más a menudo quien tiene más «valor» (estadísticas +
opción + ventaja de elemento: Viento > Montaña > Fuego > Bosque > Viento), pero nunca es seguro.

**PT.** Las supertécnicas gastan PT del jugador y no se recuperan durante el partido: si no le quedan, la técnica
aparece apagada. Tu jugador con balón avanza solo, pero no pasa ni chuta hasta que tú lo digas.

Los menús de fuera del partido se manejan con el ratón o con teclado/mando (flechas + Enter, Esc para volver).

El audio arranca con la primera tecla o clic (los navegadores bloquean el sonido automático).

## Estructura

```
game/
  index.html, styles/main.css   Página y estilo (paleta de los menús del juego)
  server.js, iniciar.bat        Servidor local sin dependencias
  assets/sprites|ui|audio       Copia sin modificar de los recursos del ZIP (no se versiona)
  data/game.json                Catálogo extraído tal cual del index.html original (no se versiona)
  data/manifest.json            Inventario de recursos con tamaños y hashes
  tools/extract-data.mjs        Vuelve a extraer los datos del HTML original
  src/core/                     Consola de dos pantallas, escenas, entrada, ajustes, guardado
  src/data/                     Acceso al catálogo
  src/gfx/                      Carga de imágenes, recoloreado de equipación, dibujo en píxeles, paleta
  src/audio/                    Música (MP3 del ZIP, caché limitada) y efectos (sintetizados, ver abajo)
  src/version.js                Número de versión
  src/match/                    Motor del partido (sin gráficos), campo, dibujo, marcador, equipos
  src/scenes/                   Pantallas: título, menús, amistoso, partido, resultado…
  src/ui/                       Componentes de menú y fichas
  tests/                        Pruebas del motor y del guardado (node --test)
  tests/e2e/                    Pruebas en navegador real (npm run test:e2e)
  tools/importar-recursos.mjs   Importa y verifica los recursos de terceros desde el ZIP
```

Los originales están intactos en `../_original/` (y en el ZIP).

## Pruebas

```bash
node --test
```

Pruebas del motor (partidos completos IA contra IA, determinismo, los 54 equipos) y del guardado
(datos dañados: una sola copia, reparación, nunca se pierde el original).

Pruebas de extremo a extremo en un navegador real (Brave, Chrome o Edge instalados; necesitan `npm install`
para la dependencia de desarrollo `playwright-core`, que no se usa para jugar):

```bash
npm install
npm run test:e2e
```

Comprueban ventanas de varios tamaños, un partido con fotogramas reales manejado con ratón (trayectoria, pase,
tiro con menú, batalla, pausa, final, revancha, abandono) y con el dedo (eventos táctiles), el guardado dañado, el límite de memoria del audio y que no haya
errores de consola ni recursos que fallen. Otro navegador: variable `NAVEGADOR` con su ruta.

## Documentación

| Archivo | Para qué |
|---|---|
| `PROGRESO.md` | Estado real, decisiones y siguiente paso (leer primero al retomar) |
| `INVENTARIO.md` | Qué hay en el ZIP de referencia y qué falta |
| `AUDITORIA.md` | Diagnóstico técnico, opciones de publicación y riesgos |
| `LICENCIAS.md` | Qué es propio, qué es de terceros y qué necesita permiso |
| `DESPLIEGUE.md` | Cómo preparar y publicar una versión |
| `RECUPERACION.md` | Cómo volver a una versión anterior o reconstruir el proyecto |
| `CHANGELOG.md` | Cambios por versión |

## Qué es auténtico y qué no

Ver `INVENTARIO.md` (recursos del ZIP) y `LICENCIAS.md` (derechos).
Resumen: sprites, retratos, escudos, fondos, fuente, música, nombres, estadísticas y técnicas vienen
de los archivos de referencia. El césped, las porterías, el balón, el marcador, las partículas y **los
efectos de sonido** se generan con código porque el ZIP no los incluye.
