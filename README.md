# Inazuma Eleven · recreación para navegador

Recreación no oficial de Inazuma Eleven (Nintendo 3DS / DS) que se juega en un navegador de PC.
Usa los sprites, retratos, escudos, fondos, fuente y música del ZIP de referencia
(`inazuma_rogue_completo.zip`) y el catálogo de jugadores/técnicas/equipos del `index.html` original.

## Cómo jugar en local

El juego usa módulos de JavaScript y carga archivos (`fetch`), así que **necesita un servidor local**
(abrir `index.html` con doble clic no funciona por las restricciones `file://` del navegador).

**Opción 1 (Windows):** doble clic en `iniciar.bat`. Usa Node.js si está instalado y, si no, Python.
Abre `http://localhost:3080`.

**Opción 2 (Node.js 18 o superior):**

```bash
node server.js 3080
```

**Opción 3 (Python 3):**

```bash
python -m http.server 3080
```

Después abre `http://localhost:3080` en Chrome, Edge o Firefox.

No hay dependencias que instalar ni servicios externos: todo está en esta carpeta.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Mover | WASD / flechas | Stick / cruceta |
| Esprint | Mayús | RT |
| Pase (mantén = fuerte) / entrada sin balón | J | A |
| Pase al hueco | K | B |
| Tiro (mantén para cargar, suelta para chutar) | L | X |
| Supertécnica | Espacio | Y |
| Cambiar de técnica | U | LT |
| Regate | I | RB |
| Cambiar de jugador | Q | LB |
| Pausa | P / Esc | Start |
| Menús | flechas + Enter, Esc para volver | cruceta + A / B |

**Modo ratón** (Ajustes → Control → Ratón), pensado como el lápiz táctil de la consola, en la pantalla
de abajo: clic o arrastrar en el campo para mover/conducir, clic en un compañero para pasar (o para
controlarlo si defiendes), clic mantenido en la portería rival para cargar y soltar el tiro, clic
derecho para la supertécnica y clic en el rival con balón para hacer una entrada.

El audio arranca con la primera tecla o clic (los navegadores bloquean el sonido automático).

## Estructura

```
game/
  index.html, styles/main.css   Página y estilo (paleta de los menús del juego)
  server.js, iniciar.bat        Servidor local sin dependencias
  assets/sprites|ui|audio       Copia sin modificar de los recursos del ZIP
  data/game.json                Catálogo extraído tal cual del index.html original
  data/manifest.json            Inventario de recursos con tamaños y hashes
  tools/extract-data.mjs        Vuelve a extraer los datos del HTML original
  src/core/                     Consola de dos pantallas, escenas, entrada, ajustes, guardado
  src/data/                     Acceso al catálogo
  src/gfx/                      Carga de imágenes, recoloreado de equipación, dibujo en píxeles
  src/audio/                    Música (MP3 del ZIP) y efectos (sintetizados, ver abajo)
  src/match/                    Motor del partido (sin gráficos), campo, dibujo, marcador, equipos
  src/scenes/                   Pantallas: título, menús, amistoso, partido, resultado…
  src/ui/                       Componentes de menú y fichas
  tests/                        Pruebas del motor (node --test)
```

Los originales están intactos en `../_original/` (y en el ZIP).

## Pruebas

```bash
node --test
```

Juega partidos completos IA contra IA sin navegador, comprueba que terminan, que la misma semilla da el
mismo resultado y que los 54 equipos de los datos pueden jugar.

## Qué es auténtico y qué no

Ver `INVENTARIO.md` (recursos del ZIP) y `PROGRESO.md` (estado, decisiones y pendientes).
Resumen: sprites, retratos, escudos, fondos, fuente, música, nombres, estadísticas y técnicas vienen
de los archivos de referencia. El césped, las porterías, el balón, el marcador, las partículas y **los
efectos de sonido** se generan con código porque el ZIP no los incluye.
