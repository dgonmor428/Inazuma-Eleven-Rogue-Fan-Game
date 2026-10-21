// Ajustes: volumen, pantalla, partido y controles. ←/→ cambian el valor; Enter también.
import { top, bot, W, H, setLayout } from '../core/console.js';
import { go } from '../core/scenes.js';
import { settings, saveSettings } from '../core/settings.js';
import { readyUi } from '../gfx/assets.js';
import { text, rect } from '../gfx/pixel.js';
import { setVolume, sfx, applyVolumes } from '../audio/sound.js';
import { page, nav, esc } from '../ui/menu.js';
import { MainMenu } from './mainmenu.js';

const pct = v => Math.round(v * 100) + ' %';
const OPTS = [
  { k: 'musicVol', label: 'Música', vals: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1], fmt: pct, desc: 'Volumen de la música (pistas originales del ZIP).' },
  { k: 'sfxVol', label: 'Efectos', vals: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1], fmt: pct, desc: 'Efectos SINTETIZADOS: el ZIP no trae efectos de sonido del juego.' },
  { k: 'teamThemes', label: 'Tema del rival', vals: [true, false], fmt: v => v ? 'Sí' : 'No', desc: 'Royal Academy, Génesis... suenan con su propia música.' },
  { k: 'layout', label: 'Pantallas', vals: ['auto', 'horiz', 'vert'], fmt: v => ({ auto: 'Automático', horiz: 'Lado a lado', vert: 'Una encima' }[v]), desc: 'Lado a lado aprovecha mejor un monitor panorámico.' },
  { k: 'scale', label: 'Escalado', vals: ['entero', 'ajustar'], fmt: v => v === 'entero' ? 'Píxel exacto' : 'Llenar ventana', desc: 'Píxel exacto: múltiplos enteros, sin deformar los sprites.' },
  { k: 'minutes', label: 'Duración', vals: [2, 4, 6, 8, 10], fmt: v => v + ' min', desc: 'Duración total del partido (dos partes).' },
  { k: 'difficulty', label: 'Dificultad', vals: ['facil', 'medio', 'dificil'], fmt: v => ({ facil: 'Fácil', medio: 'Normal', dificil: 'Difícil' }[v]), desc: 'Velocidad, presión y acierto de la IA rival.' },
  { k: 'control', label: 'Control', vals: ['teclado', 'raton'], fmt: v => v === 'teclado' ? 'Teclado' : 'Ratón', desc: 'Ratón: como el lápiz táctil, en la pantalla de abajo.' },
  { k: 'techMode', label: 'Supertécnicas', vals: ['boton', 'auto'], fmt: v => v === 'boton' ? 'Con botón' : 'Automáticas', desc: 'Automáticas: se lanzan solas al chutar, regatear o bloquear.' },
  { k: 'slowmo', label: 'Cámara lenta', vals: [true, false], fmt: v => v ? 'Sí' : 'No', desc: 'Ralentiza la acción durante las supertécnicas.' },
  { k: 'autoSwitch', label: 'Cambio automático', vals: [true, false], fmt: v => v ? 'Sí' : 'No', desc: 'Pasas al compañero mejor situado al defender.' },
];
let ctl = null, focus = 0, el = null;

function render() {
  el = page(bot.ui, {
    title: 'AJUSTES',
    scroll: true,
    body: `<div class="list">${OPTS.map((o, i) => `<button class="btn" data-o="${i}">${esc(o.label)}<small>< ${esc(o.fmt(settings[o.k]))} ></small></button>`).join('')}
      <button class="btn" data-a="keys">Controles<small>ver</small></button>
      <button class="btn" data-a="back">Volver</button></div>`,
    foot: '<b>Izq./Der.</b> cambiar - <b>Esc</b> volver',
  });
  ctl = nav(el, {
    initial: focus,
    onFocus: (_, i) => { focus = i; },
    onOk: b => {
      if (b.dataset.o != null) change(+b.dataset.o, 1);
      else if (b.dataset.a === 'keys') go(Keys);
      else go(MainMenu, { focus: 'settings' });
    },
    onBack: () => go(MainMenu, { focus: 'settings' }),
  });
  el.querySelectorAll('[data-o] small').forEach(s => s.addEventListener('contextmenu', e => e.preventDefault()));
}
function change(i, d) {
  const o = OPTS[i], k = o.vals.findIndex(v => v === settings[o.k]);
  const n = o.vals[(Math.max(0, k) + d + o.vals.length) % o.vals.length];
  if (o.k === 'musicVol') setVolume('music', n);
  else if (o.k === 'sfxVol') { setVolume('sfx', n); sfx('ok'); }
  else settings[o.k] = n;
  saveSettings(); applyVolumes();
  if (o.k === 'layout' || o.k === 'scale') setLayout(settings.layout, settings.scale);
  const b = el.querySelector(`[data-o="${i}"] small`); b.textContent = `< ${o.fmt(settings[o.k])} >`;
}

export const Settings = {
  enter() { render(); },
  menu(a) {
    const b = ctl.selected();
    if ((a === 'left' || a === 'right') && b && b.dataset.o != null) { change(+b.dataset.o, a === 'left' ? -1 : 1); sfx('cursor'); return; }
    ctl.handle(a);
  },
  draw() {
    const g = top.ctx, img = readyUi('bg_team');
    if (img) g.drawImage(img, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
    const o = OPTS[focus];
    rect(g, 4, H - 38, W - 8, 34, '#101010'); rect(g, 5, H - 37, W - 10, 32, '#f4f8ff'); rect(g, 6, H - 36, W - 12, 30, '#294a83');
    text(g, o ? o.label : focus === OPTS.length ? 'Controles' : 'Volver', 10, H - 25, { color: '#ffe81a' });
    text(g, o ? o.desc : focus === OPTS.length ? 'Teclas del partido y de los menús.' : 'Vuelve al menú principal.', 10, H - 11);
  },
};

// Ayuda de controles
const KEYS_TXT = [
  ['Mover', 'WASD / flechas'], ['Esprint', 'Mayús'], ['Pase (mantén = fuerte)', 'J'], ['Pase al hueco', 'K'],
  ['Tiro (mantén y suelta)', 'L'], ['Supertécnica', 'Espacio'], ['Cambiar técnica', 'U'], ['Regate', 'I'],
  ['Entrada (sin balón)', 'J'], ['Cambiar jugador', 'Q'], ['Pausa', 'P / Esc'],
];
const MOUSE_TXT = [
  ['Mover / conducir', 'clic o arrastrar en el campo'], ['Pasar', 'clic en un compañero'], ['Chutar', 'clic en la portería rival'],
  ['Supertécnica', 'clic derecho'], ['Entrada', 'clic en el rival con balón'], ['Elegir jugador', 'clic en un compañero (defendiendo)'],
];
export const Keys = {
  enter() {
    const el = page(bot.ui, {
      title: 'CONTROLES', scroll: true,
      body: `<div class="panel"><div class="gold">Teclado / mando</div>${KEYS_TXT.map(([a, k]) => `<div class="row"><span style="flex:1">${a}</span><span class="sky">${k}</span></div>`).join('')}</div>
        <div class="panel"><div class="gold">Ratón (modo táctil)</div>${MOUSE_TXT.map(([a, k]) => `<div>${a}: <span class="sky">${k}</span></div>`).join('')}</div>
        <button class="btn center">Volver</button>`,
    });
    ctl = nav(el, { onOk: () => go(Settings), onBack: () => go(Settings) });
  },
  menu(a) { ctl.handle(a); },
  draw() { const g = top.ctx, img = readyUi('bg_whistle'); if (img) g.drawImage(img, 0, 0); text(g, 'Mando: A pase - X tiro - B al hueco', 8, 150); text(g, 'Y técnica - LB cambiar - RB regate - RT esprint', 8, 164); },
};
