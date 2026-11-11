# Diseño: control táctil (ratón/dedo) y batallas con menú

Fecha: 2026-11-11 · Estado: **aprobado por el responsable** (en conversación) · Versión objetivo: 0.4.0

## Por qué

El partido se manejaba con teclado (WASD, J, K, L…) y eso no se parece a los juegos de DS/3DS, que se juegan
con el lápiz en la pantalla táctil. El responsable quiere que el partido se juegue **solo con ratón o dedo**,
con las batallas de menú del original.

Referencia consultada: manual electrónico oficial de Inazuma Eleven 3 (3DS), secciones «Pantalla de partido»,
«Desplazarse y pasar», «Tiros a puerta», «Batallas», «PE/PT/PTE» y «Afinidades». El de Inazuma Eleven 2 no se
encontró; puede haber diferencias de detalle entre entregas.

## Decisiones del responsable

1. Energía de supertécnicas: **PT como en el original** (reserva por jugador, no se recupera en el partido).
2. Teclado y mando en el partido: **se quitan del todo**. Los menús de fuera del partido no cambian.
3. Órdenes: a **cualquier jugador propio**; los que no reciben órdenes se mueven solos.
4. Móvil: el control debe responder al **dedo**; adaptar la disposición a teléfonos queda para otra fase.

## Control

| Gesto | Efecto |
|---|---|
| Arrastrar desde un jugador propio | Dibuja una línea verde; el jugador la recorre y luego vuelve a moverse solo |
| Clic en un compañero (con balón tu equipo) | Pase a ese compañero |
| Clic en un punto vacío del campo (con balón) | Pase a ese punto; el compañero más cercano va a por él |
| Clic en la portería rival (con balón) | Menú de tiro; el balón va al lado de la portería donde se hizo clic |
| Clic en el rival que lleva el balón | Tu jugador más cercano va a por él |
| Botón de pausa en pantalla | Pausa (continuar, cómo se juega, abandonar) |

Los compañeros fuera de la pantalla se muestran con una marca en el borde, que también se puede pulsar para
pasarles. El portero no recibe órdenes de movimiento. Tu jugador con balón avanza solo, pero no pasa ni chuta
por su cuenta (salvo en los saques, si pasan 5 s sin que decidas).

## Batallas (decisiones con menú)

El partido se congela, aparece el menú en la pantalla de abajo con una barra de **5 segundos** y, si se agota,
se elige **al azar** entre las opciones disponibles. La máquina decide al instante.

| Situación | Opciones normales | Supertécnicas |
|---|---|---|
| Llevas el balón y te cruzas con un rival | Regate seguro / arriesgado | de regate |
| Un rival con balón se cruza con uno tuyo | Entrada segura / arriesgada | de bloqueo |
| Chutas (clic en la portería) | Tiro normal | de tiro |
| Te chutan a puerta | Despeje normal | de parada |

- **Valor de batalla** = estadísticas (control y físico para regatear; defensa para robar) + opción elegida
  (arriesgada o supertécnica suman) y **afinidad** (ventaja de elemento +10 %, desventaja −10 %).
  El de mayor valor tiene más probabilidad de ganar; nunca es seguro (entre 10 % y 90 %).
- **Segura / arriesgada** (el manual da dos opciones normales por batalla): la arriesgada suma valor, pero quien
  pierde con ella cae al suelo más tiempo y, si atacaba, el rival se queda el balón; con la segura, si el atacante
  pierde, el balón queda suelto.
- Tras una batalla, sus dos jugadores no entran en otra durante unos segundos.
- La pantalla de arriba muestra a los dos jugadores: retrato, elemento, PT y valor de batalla.
- Afinidades (manual): Aire/Viento supera a Montaña, Montaña a Fuego, Fuego a Bosque y Bosque a Viento.

## PT

- Cada jugador empieza el partido con sus PT al máximo; no se recuperan durante el partido.
- Coste de una técnica: el de los datos si existe (103 técnicas); si no, `17 + 0,43 × potencia` (ajuste por
  mínimos cuadrados sobre esas 103; error medio 2 PT).
- PT máximos: los datos no los traen. **Valor propio:** `80 + media de las 6 estadísticas` (unos 150–175),
  pensado para unas 3 técnicas fuertes por partido.
- Una técnica que no se puede pagar aparece apagada.
- Roguelike: la habilidad «Ultratécnica» abarata las técnicas un 20 % (antes acortaba la recarga).
- El aguante (PE) no cambia: correr cansa y un jugador agotado no esprinta.

## Arquitectura

- `src/match/battle.js` (nuevo): reglas puras de batalla — afinidades, coste en PT, opciones disponibles, valor de
  batalla, probabilidad y elección de la máquina. Sin estado ni interfaz.
- `src/match/engine.js`: se quita el control directo (jugador controlado, cargas de tiro y pase, entradas y
  regates en tiempo real, recargas). Se añaden órdenes (`orderPath`, `orderPass`, `orderShoot`, `orderPress`),
  el estado `s.decision` que congela el partido y `choose(s, id)`. Con `allAI` las dos partes deciden al
  instante, así los partidos automáticos de las pruebas siguen funcionando.
- `src/scenes/match.js`: gestos de puntero, menú de decisión, botón de pausa.
- `src/match/view.js` y `hud.js`: líneas de órdenes, marcas de borde, PT y panel de batalla.
- `src/core/input.js`, `src/scenes/settings.js`: fuera las teclas del partido y los ajustes que dependían de ellas.

## Pruebas

- Unitarias: afinidades, costes y opciones; apertura de cada tipo de decisión; elección; tiempo agotado → azar;
  gasto de PT; órdenes de trayectoria, pase a compañero y a punto; partidos completos IA–IA con semilla.
- E2E (Brave): partido con arrastre y clics de ratón, menú de batalla, tiro con menú, pausa con botón, y lo mismo
  con eventos táctiles.

## Fuera de alcance

Adaptar la disposición a móviles, tiros al primer toque, tiros lejanos especiales, furor y supertácticas.
