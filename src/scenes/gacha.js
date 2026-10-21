// Gacha: elegir grupo y tirar (pantalla táctil); arriba, el cartel del grupo y la máquina de cápsulas.
import { top, bot, W, H } from '../core/console.js';
import { go, toast } from '../core/scenes.js';
import { PLAYER, TECH, ROLE_SHORT, ELEM_LABEL, TYPE_LABEL, collRef } from '../data/catalog.js';
import { readyUi, readyCrest } from '../gfx/assets.js';
import { text, rect, fitText, line, ellipse, wrapText } from '../gfx/pixel.js';
import { ELEM_HEX } from '../gfx/palette.js';
import { play, sfx } from '../audio/sound.js';
import { profile, saveProfile, owned, RARITY } from '../game/profile.js';
import { BANNERS, PULL_COST, bannerSize, bannerLegends, buyPull } from '../game/gacha.js';
import { page, nav, esc } from '../ui/menu.js';
import { panel, face, starsPx, RAR_HEX } from '../ui/cards.js';
import { wallet, faceEl } from '../ui/widgets.js';
import { MainMenu } from './mainmenu.js';

let ctl = null, focusBanner = 1;

export const Gacha = {
  enter() {
    const P = profile();
    focusBanner = P.banner || 1;
    const el = page(bot.ui, {
      title: 'GACHA', right: wallet({ coins: false }),
      body: `<div class="list">${BANNERS.map(b => `<button class="btn" data-b="${b.id}"><img src="assets/ui/crest${b.crest}.png" alt="">${esc(b.name)}${b.id === P.banner ? ' *' : ''}<small>${bannerSize(b.id)} jugadores</small></button>`).join('')}
        <div class="grid2"><button class="btn big" data-n="1"${P.tickets < PULL_COST ? ` aria-disabled="true" data-why="Necesitas ${PULL_COST} ticket"` : ''}>Tirar x1<small>${PULL_COST}</small></button>
        <button class="btn big" data-n="10"${P.tickets < PULL_COST * 10 ? ` aria-disabled="true" data-why="Necesitas ${PULL_COST * 10} tickets"` : ''}>Tirar x10<small>${PULL_COST * 10}</small></button></div>
        <button class="btn center" data-a="back">Volver</button></div>`,
      foot: `Épica o mejor asegurada en <b>${10 - Math.min(9, P.pity)}</b> tirada${10 - Math.min(9, P.pity) > 1 ? 's' : ''}`,
    });
    const btns = [...el.querySelectorAll('.btn')];
    ctl = nav(el, {
      initial: btns.findIndex(b => b.dataset.n === '1'),
      onFocus: b => { if (b.dataset.b) focusBanner = +b.dataset.b; },
      onOk: b => {
        if (b.dataset.b) { P.banner = +b.dataset.b; saveProfile(); return Gacha.enter(); }
        if (b.dataset.a) return go(MainMenu, { focus: 'gacha' });
        const n = +b.dataset.n, res = buyPull(n, P.banner);
        if (!res) { toast('No tienes tickets suficientes'); return; }
        go(GachaReveal, { res, banner: P.banner });
      },
      onBack: () => go(MainMenu, { focus: 'gacha' }),
    });
    play('title');
  },
  menu(a) { ctl.handle(a); },
  draw() {
    const g = top.ctx, B = BANNERS.find(b => b.id === focusBanner) || BANNERS[0];
    const bg = readyUi('bg_green'); if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#40c060');
    panel(g, 4, 4, W - 8, H - 8);
    const c = readyCrest(B.crest); if (c) g.drawImage(c, 10, 10);
    text(g, 'Grupo ' + B.name, 56, 22, { color: '#ffe81a' });
    wrapText(g, B.desc, 56, 36, W - 66, 11, { color: '#f4f8ff', outline: null });
    text(g, 'Legendarios', 10, 72, { color: '#ffb44a' });
    bannerLegends(B.id).slice(0, 7).forEach((p, i) => { face(g, collRef(p), 10 + i * 34, 78, 30); });
    text(g, 'Probabilidades', 10, 124, { color: '#ffb44a' });
    ['comun', 'rara', 'epica', 'legendaria'].forEach((t, i) => {
      const x = 10 + (i % 2) * 116, y = 129 + Math.floor(i / 2) * 12;
      rect(g, x, y, 8, 8, '#101010'); rect(g, x + 1, y + 1, 6, 6, RAR_HEX[t]);
      text(g, `${RARITY[t].label} ${RARITY[t].rate}%`, x + 11, y + 8, { outline: null });
    });
    wrapText(g, 'Legendario: la mitad de las veces, una técnica legendaria. Repetidos: +1 estrella (con 5, monedas).', 10, 165, W - 20, 11, { color: '#bdf6ff', outline: null });
  },
};

/* ---------- Máquina de cápsulas ---------- */
const MACHINE = { 1: ['#e8c21a', '#1f4fc0'], 2: ['#2a5fd0', '#e8e8f0'], 3: ['#5a1a8a', '#e01a4a'] };
const CAP = { comun: '#b8bcc8', rara: '#3f8fff', epica: '#a24cff', legendaria: '#ffcc22' };
function ballPx(g, x, y, r, col) {
  for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); g.fillStyle = yy < 0 ? col : '#f4f4f4'; g.fillRect(Math.round(x - w), Math.round(y + yy), w * 2 + 1, 1); }
  ellipse(g, x, y, r, r, '#10183a');
}
function drawMachine(g, M, t) {
  const [c1, c2] = MACHINE[M.banner] || MACHINE[1], ox = 80, oy = 26;
  // cúpula con cápsulas
  for (let yy = -34; yy <= 34; yy++) { const w = Math.round(Math.sqrt(34 * 34 - yy * yy)); g.fillStyle = 'rgba(190,225,255,0.35)'; g.fillRect(ox + 48 - w, oy + 40 + yy, w * 2 + 1, 1); }
  for (const b of M.balls) ballPx(g, ox + b.x, oy + b.y + (M.spin > 0 ? Math.round(Math.sin(t * 30 + b.x) * 1.5) : 0), 5, b.c);
  ellipse(g, ox + 48, oy + 40, 34, 34, '#10183a'); ellipse(g, ox + 48, oy + 40, 27, 27, 'rgba(255,255,255,0.7)', Math.PI * 1.1, Math.PI * 1.45);
  // cuerpo
  rect(g, ox + 10, oy + 64, 76, 4, '#10183a'); rect(g, ox + 12, oy + 66, 72, 58, '#10183a'); rect(g, ox + 14, oy + 68, 68, 54, c1);
  rect(g, ox + 70, oy + 68, 12, 54, 'rgba(0,0,0,0.18)'); rect(g, ox + 14, oy + 68, 4, 54, 'rgba(255,255,255,0.25)'); rect(g, ox + 14, oy + 72, 68, 6, c2);
  const cr = readyCrest(BANNERS.find(b => b.id === M.banner).crest); if (cr) g.drawImage(cr, 0, 0, 40, 40, ox + 24, oy + 84, 20, 20);
  rect(g, ox + 30, oy + 108, 24, 12, '#10183a'); rect(g, ox + 32, oy + 110, 20, 8, '#2a2a3a'); rect(g, ox + 32, oy + 110, 20, 3, c2);
  // manivela
  ballPx(g, ox + 66, oy + 94, 8, '#9aa4b8');
  const hx = ox + 66 + Math.cos(M.crank) * 9, hy = oy + 94 + Math.sin(M.crank) * 9;
  for (const d of [-1, 0, 1]) line(g, ox + 66 + d, oy + 94, hx + d, hy, '#10183a');
  line(g, ox + 66, oy + 94, hx, hy, '#d8dce6');
  ballPx(g, hx, hy, 3, c2);
  rect(g, ox + 16, oy + 122, 64, 6, '#10183a');
}

let R = null, rctl = null;
export const GachaReveal = {
  enter(p) {
    let seed = p.banner * 97; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cols = Object.values(CAP);
    R = { res: p.res, banner: p.banner, state: 'machine', crank: -Math.PI / 2, spin: 0, t: 0, focus: null, opened: 0,
      balls: Array.from({ length: 20 }, () => { const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * 24; return { x: 48 + Math.cos(a) * d, y: 40 + Math.abs(Math.sin(a)) * d * 0.9, c: cols[Math.floor(rr() * 4)] }; }),
      items: p.res.map(r => ({ r, shown: r.shown || r.tier, opened: false })) };
    render();
    top.canvas.addEventListener('pointerdown', crankClick);
  },
  exit() { top.canvas.removeEventListener('pointerdown', crankClick); },
  menu(a) { rctl.handle(a); },
  update(dt) {
    R.t += dt;
    if (R.spin > 0) {
      R.crank += dt * 9; R.spin -= dt;
      if (Math.floor(R.crank / (Math.PI / 2)) !== Math.floor((R.crank - dt * 9) / (Math.PI / 2))) sfx('cursor');
      if (R.spin <= 0) { R.state = 'caps'; render(); }
    }
  },
  draw() {
    const g = top.ctx, bg = readyUi('bg_whistle');
    if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#40c060');
    const it = R.focus;
    if (it && it.opened) return drawResult(g, it.r);
    drawMachine(g, R, R.t);
    const hint = R.state === 'machine' ? 'Pulsa Enter o haz clic en la máquina' : R.state === 'spin' ? '¡Gira, gira!' : 'Abre las cápsulas';
    text(g, hint, W / 2, 186, { align: 'center', color: '#ffe81a', outline: '#103010' });
  },
};
function crankClick() { if (R && R.state === 'machine') spinCrank(); }
function spinCrank() { if (R.state !== 'machine') return; R.state = 'spin'; R.spin = 0.8; sfx('ok'); render(); }

function drawResult(g, r) {
  panel(g, 20, 14, W - 40, H - 28);
  const tech = r.tech != null ? TECH(r.tech) : null;
  if (tech) {
    rect(g, 30, 26, 66, 66, '#101010'); rect(g, 31, 27, 64, 64, ELEM_HEX[tech.elem] || '#bbb');
    text(g, TYPE_LABEL[tech.type][0], 63, 66, { align: 'center', color: '#ffffff' });
    text(g, 'Técnica legendaria', 104, 36, { color: '#ffb44a' });
    wrapText(g, tech.name, 104, 52, W - 134, 12, { color: '#ffe81a' });
    text(g, `${TYPE_LABEL[tech.type]} - potencia ${tech.power}`, 104, 80, { color: '#f4f8ff', outline: null });
    text(g, ELEM_LABEL[tech.elem] || tech.elem, 104, 94, { color: ELEM_HEX[tech.elem], outline: null });
    text(g, r.isNew ? '¡NUEVA! La pueden equipar los jugadores de su elemento' : `Repetida: +${r.coins} monedas`, W / 2, 140, { align: 'center', color: '#ffe81a' });
    return;
  }
  const pd = PLAYER(r.id), o = owned(r.id);
  face(g, collRef(pd), 30, 26, 64);
  text(g, fitText(g, pd.full, W - 140), 104, 38, { color: '#ffe81a' });
  rect(g, 104, 44, 66, 11, '#101010'); rect(g, 105, 45, 64, 9, RAR_HEX[r.tier]);
  text(g, RARITY[r.tier].label, 108, 53, { color: '#101010', outline: null });
  text(g, `${ROLE_SHORT[pd.role]} - ${ELEM_LABEL[pd.elem]}`, 104, 70, { color: '#f4f8ff', outline: null });
  if (o) starsPx(g, 104, 78, o.stars);
  text(g, r.isNew ? '¡NUEVO JUGADOR!' : r.coins ? `Ya tiene 5 estrellas: +${r.coins} monedas` : `¡Sube a ${r.star} estrellas!`, W / 2, 120, { align: 'center', color: '#ffe81a' });
  wrapText(g, 'Se une a tu plantilla: entrénalo y ponlo en Mi equipo.', 32, 142, W - 64, 12, { color: '#bdf6ff', outline: null });
}

function render() {
  const items = R.items, all = items.every(i => i.opened);
  const el = page(bot.ui, {
    title: esc((BANNERS.find(b => b.id === R.banner) || {}).name || 'Gacha') + ' - ' + items.length + (items.length > 1 ? ' tiradas' : ' tirada'),
    right: wallet({ coins: true, tickets: false }), scroll: true,
    body: R.state === 'caps'
      ? `<div class="caps">${items.map((it, i) => capHtml(it, i)).join('')}</div>
         <div class="grid2" style="margin-top:2px">${all ? '' : '<button class="btn center" data-a="all">Abrir todas</button>'}${all ? '<button class="btn big" data-a="done">Continuar</button>' : ''}</div>`
      : `<div class="panel">Gira la manivela de la máquina para que salgan ${items.length > 1 ? 'las cápsulas' : 'la cápsula'}.</div>
         <button class="btn big" data-a="spin"${R.state === 'spin' ? ' aria-disabled="true"' : ''}>Girar la manivela</button>`,
    foot: R.state === 'caps' ? '<b>Enter</b> abrir - <b>Flechas</b> elegir' : '<b>Enter</b> girar',
  });
  el.querySelectorAll('.btn.cap[data-i]').forEach(b => { const it = items[+b.dataset.i]; if (it.opened) fillCard(b, it.r); });
  rctl = nav(el, {
    initial: Math.max(0, items.findIndex(i => !i.opened)),
    onFocus: b => { R.focus = b.dataset.i != null ? items[+b.dataset.i] : null; },
    onOk: b => {
      if (b.dataset.a === 'spin') return spinCrank();
      if (b.dataset.a === 'all') return openAll();
      if (b.dataset.a === 'done') return go(Gacha);
      if (b.dataset.i != null) openCap(+b.dataset.i);
    },
    onBack: () => { if (R.state !== 'caps' || items.every(i => i.opened)) go(Gacha); else openAll(); },
  });
}
const capHtml = (it, i) => `<button class="btn cap t-${it.shown}" data-i="${i}" data-sfx="cursor"><span class="ball"></span></button>`;
function fillCard(b, r) {
  b.className = 'btn cap opened' + (b.classList.contains('sel') ? ' sel' : '');
  b.innerHTML = '';
  if (r.tech != null) { const t = TECH(r.tech); b.insertAdjacentHTML('beforeend', `<span class="tag legendaria" style="width:32px;height:32px;line-height:30px;background:${ELEM_HEX[t.elem]}">${TYPE_LABEL[t.type][0]}</span><span class="cn">${esc(t.name)}</span><span class="ct">${r.isNew ? 'NUEVA' : '+' + r.coins}</span>`); }
  else { b.appendChild(faceEl(collRef(PLAYER(r.id)), 32)); b.insertAdjacentHTML('beforeend', `<span class="cn">${esc(PLAYER(r.id).short)}</span><span class="ct">${r.isNew ? 'NUEVO' : r.coins ? '+' + r.coins : 'Estr. ' + r.star}</span>`); }
}
function flash(col) { const f = document.createElement('div'); f.className = 'flash'; f.style.background = col; bot.el.appendChild(f); setTimeout(() => f.remove(), 450); }
function openCap(i) {
  const it = R.items[i], b = bot.ui.querySelector(`.btn.cap[data-i="${i}"]`);
  if (it.opened || it.opening || !b) return Promise.resolve();
  it.opening = true;
  return new Promise(done => {
    const up = it.shown !== it.r.tier;
    b.classList.add('shake'); sfx('cursor');
    setTimeout(() => {
      if (up) { b.classList.remove('t-' + it.shown); b.classList.add('t-' + it.r.tier); sfx('tech'); flash(CAP.legendaria); }
      setTimeout(() => {
        it.opened = true; it.opening = false;
        if (it.r.tier === 'legendaria' || it.r.tier === 'epica') { flash(CAP[it.r.tier]); sfx('reveal'); } else sfx('pass');
        fillCard(b, it.r);
        if (R.focus === it || !R.focus) R.focus = it;
        if (R.items.every(x => x.opened)) render();
        done();
      }, up ? 600 : 250);
    }, up ? 700 : 300);
  });
}
async function openAll() {
  for (let i = 0; i < R.items.length; i++) { if (!R || R.state !== 'caps') return; await openCap(i); await new Promise(r => setTimeout(r, 90)); }
}
