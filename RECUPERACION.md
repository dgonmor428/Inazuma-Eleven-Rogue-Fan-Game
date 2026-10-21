# Recuperación

Qué hacer si una actualización rompe algo o se pierde el proyecto.

## Dónde está cada cosa

| Qué | Dónde | Cómo se verifica |
|---|---|---|
| Código e historial | Repositorio Git en `game/` (etiquetas `v0.1.0`, `v0.2.0`…) y copia en GitHub (privado: `dgonmor428/Inazuma-Eleven-Rogue-Fan-Game`, o la cuenta a la que se transfiera) | `git log --oneline --decorate`; `git fetch` y comparar `main` con `origin/main` |
| Recursos originales | `inazuma_rogue_completo.zip` (SHA-256 `07d36501…9acf4f`) y su copia `../_original/` | `data/manifest.json` + `tools/importar-recursos.mjs` |
| Paquetes publicados | `releases/inazuma-X.Y.Z.zip` + `.sha256` (fuera de Git) | `sha256sum -c` o comparar el hash |
| Copias completas del proyecto | `../backups/<fecha>_<fase>/` (ZIP + `SHA256SUMS.txt`) | Rehacer los hashes y comparar |

Guarda el ZIP original, `releases/` y `backups/` también fuera de este ordenador (disco externo o nube privada).

## Volver a una versión anterior del código

```bash
git log --oneline --decorate          # ver versiones
git switch -c arreglo v0.1.0          # rama nueva desde la versión buena (no se pierde nada)
node server.js                        # probar
```

Para deshacer un commit concreto sin reescribir el historial: `git revert <commit>`.

## Volver a publicar la versión anterior

En Vercel (publicación actual): panel del proyecto `inazuma-eleven-rogue` → Deployments → la versión buena →
«Promote to Production», o `npx vercel rollback` desde `dist/`. En otro hosting: sube de nuevo `releases/inazuma-<versión buena>.zip` (o la carpeta `dist/` generada desde esa etiqueta con
`npm run build`). Antes, comprueba su hash con el archivo `.sha256`.

## Reconstruir el proyecto desde cero

1. Clonar el repositorio (`git clone https://github.com/dgonmor428/Inazuma-Eleven-Rogue-Fan-Game.git`, con acceso) o
   descomprimir la última copia de `backups/`.
2. Descomprimir `inazuma_rogue_completo.zip` en una carpeta.
3. `node tools/importar-recursos.mjs <esa carpeta>` → copia y verifica los 467 recursos y `data/game.json`.
4. `node --test` y `node server.js`.

## Partidas guardadas dañadas

El juego guarda en `localStorage` con claves `ie3ds.*` (ajustes, equipo, amistoso). Si un dato está
dañado, el juego lo copia una vez como `ie3ds.<clave>.danado.<fecha>`, repara la clave con los valores por
defecto y avisa. El dato original sigue en esa copia (herramientas de desarrollo del navegador →
Aplicación → Almacenamiento local).
