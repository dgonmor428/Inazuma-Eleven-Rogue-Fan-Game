// Pantalla superior durante el partido: marcador, radar del campo completo,
// ficha del jugador destacado (retrato, PT, técnicas y su coste), panel de batalla y crónica.
import { W, H } from '../core/console.js';
import { ELEM_LABEL, ROLE_SHORT } from '../data/catalog.js';
import { F, controlled, possession } from './engine.js';
import { techCost, canPay, affinity } from './battle.js';
import { text, rect, frame, bar, fitText, textWidth, bigText } from '../gfx/pixel.js';
import { readyFace, readyCrest, readyUi } from '../gfx/assets.js';
import { ELEM_HEX } from '../gfx/palette.js';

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
    if (s.decision) this.drawBattle(g, s.decision);
    else { this.drawRadar(g, 5, 33); this.drawPlayer(g, 86, 33); }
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
    bigText(g, sc, W / 2, 22, { align: 'center', color: '#ffe81a', dirs: 4 });
    const t = Math.max(0, Math.ceil(s.time)), clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    text(g, s.golden ? 'Gol de oro' : ('Parte ' + s.half), 26, 25, { color: '#ffb44a' });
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
    // Aguante y PT
    text(g, 'Aguante', tx, y0 + 37, { color: '#ffb44a' });
    bar(g, tx + 44, y0 + 32, pw - 108, 4, me.stamina, me.tired ? '#e04a3a' : '#7ee36a');
    text(g, 'PT ' + me.tp, tx, y0 + 49, { color: '#ffb44a' });
    bar(g, tx + 44, y0 + 44, pw - 108, 4, me.tp / me.tpMax, '#6fe3ff');
    // Técnicas con su coste en PT (apagadas si no alcanza)
    let ty = y0 + 66;
    if (!me.techs.length) text(g, 'Sin supertécnicas', x0 + 6, ty, { color: '#bdf6ff' });
    for (const t of me.techs.slice(0, 3)) {
      const ready = canPay(me, t);
      rect(g, x0 + 4, ty - 10, pw - 8, 15, '#101010');
      rect(g, x0 + 5, ty - 9, pw - 10, 13, ready ? '#294a83' : '#182041');
      rect(g, x0 + 6, ty - 8, 11, 11, ELEM_HEX[t.elem] || '#bbb');
      text(g, TYPE_ICON[t.type] || '?', x0 + 12, ty + 1, { align: 'center', color: '#101010', outline: null });
      text(g, fitText(g, t.name, pw - 52), x0 + 20, ty + 1, { color: ready ? '#ffffff' : '#8a96b0', outline: null });
      text(g, String(techCost(me, t)), x0 + pw - 8, ty + 1, { align: 'right', color: ready ? '#6fe3ff' : '#8a96b0', outline: null });
      ty += 16;
    }
  }

  // Batalla: tu jugador contra el rival, con elemento, PT, valor de batalla y ventaja de afinidad
  drawBattle(g, d) {
    const y0 = 33, title = { regate: '¡BATALLA! Regate', entrada: '¡BATALLA! Entrada', tiro: 'TIRO A PUERTA', parada: '¡TE CHUTAN!' }[d.role];
    rect(g, 4, y0 - 2, W - 8, 108, '#101010'); rect(g, 5, y0 - 1, W - 10, 106, 'rgba(24,32,65,0.92)');
    text(g, title, W / 2, y0 + 11, { align: 'center', color: '#ffe81a' });
    const side = (p, x, val, col, right) => {
      if (!p) return;
      const face = readyFace(p.sprite), fx = right ? x + 62 : x;
      rect(g, fx, y0 + 16, 50, 50, '#101010'); rect(g, fx + 1, y0 + 17, 48, 48, col);
      if (face) g.drawImage(face, 8, p.sprite.row * 64 + 4, 48, 48, fx + 1, y0 + 17, 48, 48);
      const tx = right ? x + 58 : x + 54, al = right ? 'right' : 'left';
      text(g, fitText(g, p.name, 58), tx, y0 + 27, { align: al, color: '#ffffff' });
      const el = ELEM_LABEL[p.elem], ew = textWidth(g, el) + 4, ex = right ? tx - ew : tx;
      rect(g, ex - 1, y0 + 31, ew + 2, 11, '#101010'); rect(g, ex, y0 + 32, ew, 9, ELEM_HEX[p.elem] || '#bbb');
      text(g, el, ex + 2, y0 + 40, { color: '#101010', outline: null });
      text(g, 'PT ' + p.tp, tx, y0 + 53, { align: al, color: '#6fe3ff' });
      g.font = '24px InaPixel';
      bigText(g, String(val), right ? x + 86 : x + 26, y0 + 92, { align: 'center', color: right ? '#ffc8c0' : '#bde0ff', dirs: 4 });
    };
    side(d.p, 8, d.values.mine, '#3f6fc0', false);
    side(d.opp, W - 120, d.values.theirs, '#c04a3f', true);
    text(g, 'VS', W / 2, y0 + 46, { align: 'center', color: '#ffb44a' });
    text(g, 'Valor', W / 2, y0 + 88, { align: 'center', color: '#ffb44a' });
    const af = d.opp ? affinity(d.p.elem, d.opp.elem) : 0;
    if (af) text(g, af > 0 ? 'Ventaja de elemento' : 'Desventaja de elemento', W / 2, y0 + 102, { align: 'center', color: af > 0 ? '#7ee36a' : '#ff8a7a' });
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
