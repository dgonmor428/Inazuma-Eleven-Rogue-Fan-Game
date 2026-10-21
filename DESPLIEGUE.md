# Despliegue

> Antes de publicar, lee `LICENCIAS.md`. Publicar el build completo **distribuye material de Inazuma Eleven
> sin autorización**: cualquier plataforma puede retirarlo si recibe una reclamación, y no hay forma técnica
> de garantizar lo contrario.

## 1. Preparar una versión

1. Sube el número en `src/version.js` y en `package.json` (mismo valor) y añade la entrada en `CHANGELOG.md`.
2. Comprueba que los recursos están importados y verificados:
   ```bash
   node tools/importar-recursos.mjs "ruta/a/inazuma_rogue_completo descomprimido"
   ```
3. Pruebas:
   ```bash
   node --test
   npm run build
   npm run test:e2e:dist
   ```
4. Paquete de la versión (ZIP con su hash en `releases/`, fuera de Git):
   ```bash
   npm run release
   ```
5. Confirma y etiqueta en Git:
   ```bash
   git commit -am "Versión X.Y.Z"
   git tag -a vX.Y.Z -m "vX.Y.Z"
   ```

## 2. Qué contiene `dist/`

```
dist/index.html          página (apunta al código de esta versión)
dist/v/X.Y.Z/src, styles código de la versión: cada versión en su carpeta, así la caché del navegador
                         nunca mezcla archivos de versiones distintas
dist/data/game.json      datos (se piden con ?v=X.Y.Z)
dist/assets/             recursos (iguales en todas las versiones)
dist/AVISO.txt           aviso de proyecto no oficial y de derechos
dist/build.json          versión, fecha, número de archivos y hash de los datos
```

Todas las rutas son relativas: funciona en la raíz de un dominio o en una subcarpeta
(`usuario.github.io/repositorio/`). Comprobado con `npm run test:e2e:dist` y sirviendo `dist/` como subcarpeta.

## 3. Probar el build en local

```bash
node server.js --dir dist --abrir
```

## 4. Publicación actual: Vercel

El juego está publicado en **https://inazuma-eleven-rogue.vercel.app** (proyecto `inazuma-eleven-rogue` de la
cuenta del responsable). Se despliega el build `dist/` directamente desde la CLI de Vercel, no el repositorio
(los recursos no están en Git).

Actualizar la web con una versión nueva (tras los pasos de la sección 1):

```bash
npm run publicar        # build + vercel deploy --prod desde dist/
```

La primera vez en un equipo hay que iniciar sesión (`npx vercel login`, autorización en el navegador) y vincular
el proyecto: `cd dist` y `npx vercel link --yes --project inazuma-eleven-rogue`. El build conserva ese enlace
(`dist/.vercel`) y genera `dist/.vercelignore`, que impide publicar `.env*` (`vercel link` crea un `.env.local`
con un token) y el propio enlace. Comprobación tras publicar:

```bash
set E2E_URL=https://inazuma-eleven-rogue.vercel.app
node --test tests/e2e/recorrido.mjs
```

(En Git Bash o Linux: `E2E_URL=https://inazuma-eleven-rogue.vercel.app node --test tests/e2e/recorrido.mjs`.)

Volver a la versión anterior publicada: en el panel de Vercel (Deployments → la anterior → «Promote to
Production») o con `npx vercel rollback` desde `dist/`.

## 5. Otros hostings estáticos


Cualquier hosting de archivos estáticos sirve; no hace falta servidor propio. Tamaño: ~86 MB y ~500 archivos,
pero cada jugador solo descarga lo que usa.

| Opción | Cómo | A tener en cuenta |
|---|---|---|
| itch.io (HTML5) | Subir `releases/inazuma-X.Y.Z.zip`, tipo «HTML», marcar «se juega en el navegador» | Límite de archivos y tamaño por proyecto HTML (revisar sus condiciones actuales); atiende reclamaciones de derechos |
| GitHub Pages | Publicar el contenido de `dist/` en una rama o carpeta de Pages | Un repositorio **público** expone todo su contenido e historial; las reclamaciones DMCA se publican y pueden afectar a las copias |
| Netlify / Cloudflare Pages | Arrastrar la carpeta `dist/` o conectar el repositorio | Igual que los anteriores respecto a reclamaciones |

Cabeceras recomendadas si el hosting lo permite: `index.html` sin caché (`Cache-Control: no-cache`) y
`v/*`, `assets/*` con caché larga (cambian de ruta en cada versión o nunca cambian).

## 6. Repositorio de código

`git` guarda el código y la documentación; los recursos de terceros están en `.gitignore`. Subir el
repositorio a un sitio **público** publica el código, incluido el adaptado del HTML de referencia
(ver `LICENCIAS.md` §2). Para trabajar en otro equipo: clonar, `npm install` (solo pruebas) e importar los
recursos con `tools/importar-recursos.mjs`.
