// Sala de música: escuchar las 56 pistas del ZIP agrupadas como en el original.
import { top, bot, W, H } from '../core/console.js';
import { go } from '../core/scenes.js';
import { readyUi } from '../gfx/assets.js';
import { text, rect, bar, fitText } from '../gfx/pixel.js';
import { TRACKS, TRACK_GROUPS, play, stop, jingle, current, level, status } from '../audio/sound.js';
import { page, nav, esc } from '../ui/menu.js';
import { MainMenu } from './mainmenu.js';

let ctl = null, focusKey = null, meter = [];

export const Jukebox = {
  enter() {
    const groups = TRACK_GROUPS.map(gr => `<div class="gold" style="margin-top:2px">${esc(gr)}</div>` +
      Object.values(TRACKS).filter(t => t.group === gr).map(t => `<button class="btn" data-k="${t.key}">${esc(t.name)}<small>${t.key}</small></button>`).join('')).join('');
    const el = page(bot.ui, {
      title: 'SALA DE MÚSICA', right: Object.keys(TRACKS).length + ' pistas', scroll: true,
      body: `<div class="list">${groups}<button class="btn center" data-a="back">Volver</button></div>`,
      foot: '<b>Enter</b> escuchar · <b>Esc</b> volver',
    });
    ctl = nav(el, {
      onFocus: b => { focusKey = b.dataset.k || null; },
      onOk: b => {
        if (b.dataset.a) { play('title'); return go(MainMenu, { focus: 'music' }); }
        const t = TRACKS[b.dataset.k];
        if (t.jingle) jingle(t.key); else play(t.key, { restart: true });
      },
      onBack: () => { play('title'); go(MainMenu, { focus: 'music' }); },
    });
    meter = [];
  },
  menu(a) { ctl.handle(a); },
  draw() {
    const g = top.ctx, img = readyUi('ill15');
    if (img) g.drawImage(img, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
    const cur = current() && TRACKS[current()], f = focusKey && TRACKS[focusKey];
    rect(g, 4, 4, W - 8, 44, '#101010'); rect(g, 5, 5, W - 10, 42, 'rgba(24,32,65,.92)');
    text(g, 'Sonando:', 10, 17, { color: '#ffb44a' });
    text(g, cur ? fitText(g, cur.name, 190) : '—', 60, 17, { color: '#ffe81a' });
    text(g, f ? 'Archivo: audio/' + f.file : '', 10, 31, { color: '#bdf6ff' });
    text(g, f && f.loop ? `Bucle ${f.loop[0]} s → ${f.loop[1] || 'final'} s` : f ? 'Sin bucle' : '', 10, 43, { color: '#bdf6ff' });
    // Medidor de nivel real de la salida de audio
    meter.push(level()); if (meter.length > 60) meter.shift();
    rect(g, 4, H - 22, W - 8, 18, '#101010');
    meter.forEach((v, i) => rect(g, 6 + i * 4, H - 6 - Math.round(v * 14), 3, Math.max(1, Math.round(v * 14)), '#ffe81a'));
    const st = status();
    text(g, st.state === 'running' ? '' : 'Audio: ' + st.state, W - 8, H - 26, { align: 'right', color: '#ff8a7a' });
  },
};
