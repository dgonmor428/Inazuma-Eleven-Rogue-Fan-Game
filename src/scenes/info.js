// Información: qué recursos auténticos usa el juego y qué falta (resumen de INVENTARIO.md).
import { top, bot, W, H } from '../core/console.js';
import { go } from '../core/scenes.js';
import { GAME, isAuthentic } from '../data/catalog.js';
import { VERSION } from '../version.js';
import { readyUi, failures } from '../gfx/assets.js';
import { rect } from '../gfx/pixel.js';
import { TRACKS } from '../audio/sound.js';
import { page, nav } from '../ui/menu.js';
import { MainMenu } from './mainmenu.js';

let ctl = null;
export const Info = {
  enter() {
    const real = GAME.players.filter(isAuthentic), withSprite = real.filter(p => p.cs).length;
    const el = page(bot.ui, {
      title: 'INFORMACIÓN', scroll: true,
      body: `<div class="panel"><div class="gold">Recursos del ZIP en uso</div>
        <div>Jugadores: <span class="yel">${real.length}</span> (${withSprite} con sprite y retrato)</div>
        <div>Supertécnicas: <span class="yel">${Object.keys(GAME.techniques).length}</span></div>
        <div>Equipos: <span class="yel">${GAME.teams.length}</span> (5 jugadores cada uno)</div>
        <div>Música: <span class="yel">${Object.keys(TRACKS).length}</span> pistas MP3</div>
        <div>Fondos e ilustraciones: 16 - Escudos: 53</div></div>
        <div class="panel"><div class="gold">No incluido en el ZIP</div>
        <div>- Efectos de sonido (se sintetizan)</div>
        <div>- Animaciones de supertécnicas</div>
        <div>- Gráficos del campo, balón y marcador</div>
        <div>- Plantillas de 11 (solo hay 5 por equipo)</div>
        <div>- Logotipo oficial (se usa el del HTML)</div></div>
        <div class="panel dim">Versión ${VERSION}. Recreación sin ánimo de lucro, no oficial. Inazuma Eleven es una marca de LEVEL-5; sus personajes, gráficos y música pertenecen a sus titulares (ver LICENCIAS.md).</div>
        ${failures().length ? `<div class="panel" style="color:#ff8a7a">No cargaron: ${failures().join(', ')}</div>` : ''}
        <button class="btn center">Volver</button>`,
    });
    ctl = nav(el, { onOk: () => go(MainMenu, { focus: 'info' }), onBack: () => go(MainMenu, { focus: 'info' }) });
  },
  menu(a) { ctl.handle(a); },
  draw() {
    const g = top.ctx, img = readyUi('ill31');
    if (img) g.drawImage(img, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
  },
};
