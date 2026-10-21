// Pantalla superior durante el partido: marcador, radar del campo completo,
// ficha del jugador que controlas (retrato, técnicas y recarga) y crónica.
import { W, H } from '../core/console.js';
import { ELEM_LABEL, ROLE_SHORT } from '../data/catalog.js';
import { F, controlled, contextTech, possession } from './engine.js';
import { text, rect, frame, bar, fitText, textWidth } from '../gfx/pixel.js';
import { readyFace, readyCrest, readyUi } from '../gfx/assets.js';
import { ELEM_COL } from './view.js';

const ELEM_HEX = { fuego: '#ff7a1a', viento: '#4fc8f0', bosque: '#5cc94a', 'montaña': '#c98f42', neutro: '#bbbbbb' };
const TYPE_ICON = { tiro: 'T', regate: 'R', bloqueo: 'B', parada: 'P' };

export class MatchHud {
  constructor(s, names, crests) {
    this.s = s; this.names = names; this.crests = crests;
    this.log = [];
  }
  event(e) {
    const s = this.s, nm = t => this.names[t];
    const add = (txt, c = '#f4f8ff') => { this.log.push({ txt, c }); if (this.log.length > 3) this.log.shift(); };
    if (e.type === 'goal') add(`¡Gol de ${e.scorer || nm(e.team)}!${e.tech ? ' (' + e.tech + ')' : ''}`, e.team === 'A' ? '#ffe81a' : '#ffb4a8');
    else if (e.type === 'techStart') { const p = s.players.find(q => q.id === e.id); add(`${p ? p.name : ''}: ${e.name}`, ELEM_HEX[e.elem] || '#fff'); }
    else if (e.type === 'save' && e.big) add(e.team === 'A' ? '¡Paradón de tu portero!' : '¡Para el portero rival!', '#bdf6ff');
    else if (e.type === 'halftime') add('Final de la primera parte', '#ffb44a');
    else if (e.type === 'setpiece' && e.kind === 'offside') add('Fuera de juego', '#ffffff');
  }

  draw(g) {
    const s = this.s;
    const bg = readyUi('bg_stripes');
    rect(g, 0, 0, W, H, '#29295a');
    if (bg) for (let y = 0; y < H; y += bg.height) g.drawImage(bg, 0, y);
    this.drawScore(g);
    this.drawRadar(g, 5, 33);
    this.drawPlayer(g, 86, 33);
    this.drawLog(g);
  }

  drawScore(g) {
    const s = this.s;
    rect(g, 0, 0, W, 29, '#101010');
    rect(g, 0, 0, W, 28, '#1f2e68'); rect(g, 0, 0, W, 1, '#6fb0ff');
    const ca = readyCrest(this.crests.A), cb = readyCrest(this.crests.B);
    if (ca) g.drawImage(ca, 0, 0, 40, 40, 3, 4, 20, 20);
    if (cb) g.drawImage(cb, 0, 0, 40, 40, W - 23, 4, 20, 20);
    text(g, fitText(g, this.names.A, 70), 26, 13, { color: '#bde0ff' });
    text(g, fitText(g, this.names.B, 70), W - 26, 13, { align: 'right', color: '#ffc8c0' });
    // Marcador grande en el centro
    rect(g, W / 2 - 30, 2, 60, 24, '#101010'); rect(g, W / 2 - 29, 3, 58, 22, '#182041');
    g.font = '24px InaPixel';
    const sc = `${s.score.A}-${s.score.B}`;
    big(g, sc, W / 2, 22, '#ffe81a');
    const t = Math.max(0, Math.ceil(s.time)), clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    text(g, s.golden ? 'Gol de oro' : (s.half === 1 ? '1.ª parte' : '2.ª parte'), 26, 25, { color: '#ffb44a' });
    text(g, clock, W - 26, 25, { align: 'right', color: '#ffe81a' });
  }

  drawRadar(g, x0, y0) {
    const s = this.s, k = 2, w = F.w * k, h = F.l * k;
    rect(g, x0 - 2, y0 - 2, w + 4, h + 4, '#101010'); frame(g, x0 - 2, y0 - 2, w + 4, h + 4, '#dedede');
    for (let i = 0; i < 13; i++) rect(g, x0, y0 + i * 8, w, Math.min(8, h - i * 8), i % 2 ? '#3a8a36' : '#45973f');
    const L = 'rgba(242,246,236,0.8)';
    frame(g, x0, y0, w, h, L); rect(g, x0, y0 + h / 2, w, 1, L);
    frame(g, x0 + (F.w / 2 - F.boxW / 2) * k, y0, F.boxW * k, F.boxD * k + 1, L);
    frame(g, x0 + (F.w / 2 - F.boxW / 2) * k, y0 + h - F.boxD * k, F.boxW * k, F.boxD * k, L);
    rect(g, x0 + (F.w / 2 - F.goalW / 2) * k, y0 - 2, F.goalW * k, 2, '#ffffff');
    rect(g, x0 + (F.w / 2 - F.goalW / 2) * k, y0 + h, F.goalW * k, 2, '#ffffff');
    for (const p of s.players) {
      const px = Math.round(x0 + p.x * k), py = Math.round(y0 + p.y * k), me = p.id === s.controlledId && !s.settings.allAI;
      rect(g, px - 2, py - 2, 5, 5, '#101010');
      rect(g, px - 1, py - 1, 3, 3, me ? '#ffe81a' : p.team === 'A' ? '#3a8aff' : '#ff4a3a');
    }
    const b = s.ball;
    rect(g, Math.round(x0 + b.x * k) - 1, Math.round(y0 + b.y * k) - 1, 2, 2, '#ffffff');
  }

  drawPlayer(g, x0, y0) {
    const s = this.s, me = s.settings.allAI ? (s.ball.owner || s.players[0]) : controlled(s);
    if (!me) return;
    const pw = W - x0 - 4;
    rect(g, x0, y0 - 2, pw, 108, '#101010'); rect(g, x0 + 1, y0 - 1, pw - 2, 106, 'rgba(24,32,65,0.92)');
    // Retrato del juego (recorte central de 48×48 del retrato de 64×64)
    const face = readyFace(me.sprite);
    rect(g, x0 + 3, y0 + 1, 50, 50, '#101010'); rect(g, x0 + 4, y0 + 2, 48, 48, '#3f6fc0');
    if (face) g.drawImage(face, 8, me.sprite.row * 64 + 4, 48, 48, x0 + 4, y0 + 2, 48, 48);
    const tx = x0 + 58;
    text(g, fitText(g, me.name, pw - 62), tx, y0 + 11, { color: '#ffffff' });
    rect(g, tx, y0 + 15, 18, 11, '#101010'); rect(g, tx + 1, y0 + 16, 16, 9, '#294a83');
    text(g, ROLE_SHORT[me.role], tx + 9, y0 + 24, { align: 'center', color: '#bdf6ff', outline: null });
    const ec = ELEM_HEX[me.elem] || '#bbb';
    rect(g, tx + 21, y0 + 15, textWidth(g, ELEM_LABEL[me.elem]) + 6, 11, '#101010'); rect(g, tx + 22, y0 + 16, textWidth(g, ELEM_LABEL[me.elem]) + 4, 9, ec);
    text(g, ELEM_LABEL[me.elem], tx + 24, y0 + 24, { color: '#101010', outline: null });
    // Aguante
    text(g, 'Aguante', tx, y0 + 38, { color: '#ffb44a' });
    bar(g, tx, y0 + 42, pw - 64, 4, me.stamina, me.tired ? '#e04a3a' : '#7ee36a');
    // Técnicas con su recarga
    const ctx = contextTech(s, me);
    let ty = y0 + 66;
    if (!me.techs.length) text(g, 'Sin supertécnicas', x0 + 6, ty, { color: '#bdf6ff' });
    for (const t of me.techs.slice(0, 3)) {
      const cdFrac = t.cd ? (me.cd[t.id] || 0) / t.cd : 0, ready = cdFrac <= 0, sel = ctx && ctx.tech.id === t.id;
      rect(g, x0 + 4, ty - 10, pw - 8, 15, sel ? '#ffe81a' : '#101010');
      rect(g, x0 + 5, ty - 9, pw - 10, 13, ready ? '#294a83' : '#182041');
      rect(g, x0 + 6, ty - 8, 11, 11, ELEM_HEX[t.elem] || '#bbb');
      text(g, TYPE_ICON[t.type] || '?', x0 + 12, ty + 1, { align: 'center', color: '#101010', outline: null });
      text(g, fitText(g, t.name, pw - 48), x0 + 20, ty + 1, { color: ready ? '#ffffff' : '#8a96b0', outline: null });
      if (!ready) bar(g, x0 + pw - 24, ty - 4, 16, 3, 1 - cdFrac, '#ffb44a');
      else text(g, String(t.power), x0 + pw - 8, ty + 1, { align: 'right', color: '#ffe81a', outline: null });
      ty += 16;
    }
  }

  drawLog(g) {
    const y0 = 141;
    rect(g, 0, y0, W, H - y0, '#101010'); rect(g, 0, y0 + 1, W, H - y0 - 1, '#182041');
    const s = this.s;
    const pos = possession(s) === 'A';
    text(g, s.ball.owner ? `Balón: ${s.ball.owner.name}` : 'Balón suelto', 6, y0 + 12, { color: pos ? '#bde0ff' : '#ffc8c0', outline: null });
    this.log.forEach((l, i) => text(g, fitText(g, l.txt, W - 12), 6, y0 + 24 + i * 12, { color: l.c, outline: null }));
  }
}
function big(g, str, x, y, color) {
  g.font = '24px InaPixel'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const w = Math.round(g.measureText(str).width), x0 = Math.round(x - w / 2);
  g.fillStyle = '#101010'; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) g.fillText(str, x0 + dx, y + dy);
  g.fillStyle = color; g.fillText(str, x0, y);
}
void ELEM_COL;
