// Dibujo del partido en la pantalla táctil (256×192): cámara, jugadores con sus fotogramas
// del juego, balón, porterías, partículas, rótulos y presentación de supertécnicas.
import { W, H } from '../core/console.js';
import { GAME } from '../data/catalog.js';
import { F, controlled } from './engine.js';
import { PX, K, PXZ, PW, PH, wx, wy, renderPitch, drawGoal } from './pitch.js';
import { text, rect, fillEllipse, ellipse, bar, textWidth } from '../gfx/pixel.js';
import { readyFace } from '../gfx/assets.js';

// Fotogramas del juego de DS: 5 direcciones base; el resto se voltea (tabla del HTML original)
const ANIM = {
  stand: [0, 6, 10, 14, 18],
  run: [[21, 20, 21, 0, 22, 23, 22, 0], [25, 24, 25, 6, 26, 27, 26, 6], [29, 28, 29, 10, 30, 31, 30, 10], [33, 32, 33, 14, 34, 35, 34, 14], [37, 36, 37, 18, 38, 39, 38, 18]],
  runT: [2, 6, 2, 4, 2, 6, 2, 4],
  kick: [[22, 48], [26, 49], [30, 50], [34, 51], [38, 52]],
};
let FR = null;
function dirOf(facing) {
  const k = ((Math.round(facing / (Math.PI / 4)) % 8) + 8) % 8;
  return [[2, true], [1, true], [0, false], [1, false], [2, false], [3, false], [4, false], [3, true]][k];
}

export const ELEM_COL = {
  fuego: ['#fff1a0', '#ffc23a', '#ff7a1a', '#e8361a'], viento: ['#ffffff', '#d2f7ff', '#8fe9ff', '#3fb6e8'],
  bosque: ['#e2ffa8', '#9ee860', '#52b83e', '#2c7d2c'], 'montaña': ['#ffe6b0', '#e0aa60', '#ae7232', '#6e4622'],
  neutro: ['#ffffff', '#dddddd', '#bbbbbb', '#888888'],
};
export const ELEM_BAND = { fuego: ['#7a1404', '#ff6a10', '#ffd23a'], viento: ['#0b2f5e', '#2fa6e0', '#d2f7ff'], bosque: ['#174212', '#46ad35', '#e2ffa8'], 'montaña': ['#432a0e', '#b07434', '#ffe6b0'], neutro: ['#1d2752', '#6a7a9a', '#ffffff'] };
const TYPE_TXT = { tiro: 'Supertécnica de tiro', parada: 'Supertécnica de portero', regate: 'Supertécnica de regate', bloqueo: 'Supertécnica de bloqueo' };
const TEAM_COL = { A: '#3a8aff', B: '#ff4a3a' };

// Balón de 7×7 en tres fases de giro
function ballFrames() {
  const pats = [
    ['..###..', '.#www#.', '#wwbww#', '#wbbbw#', '#wwbww#', '.#www#.', '..###..'],
    ['..###..', '.#wwb#.', '#wwwbb#', '#bwwww#', '#bbwww#', '.#bww#.', '..###..'],
    ['..###..', '.#bww#.', '#bbwww#', '#wwwwb#', '#wwwbb#', '.#wwb#.', '..###..'],
  ];
  return pats.map(p => {
    const c = document.createElement('canvas'); c.width = c.height = 7;
    const g = c.getContext('2d');
    p.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '#' ? '#202020' : ch === 'w' ? '#ffffff' : '#303030'; g.fillRect(x, y, 1, 1); }));
    return c;
  });
}

export class MatchView {
  constructor(s, sheet, crests) {
    if (!FR) { FR = {}; GAME.frames.forEach((f, i) => { FR[f] = i; }); }
    this.s = s; this.sheet = sheet;
    this.pitch = renderPitch(crests.A, crests.B);
    this.ball = ballFrames();
    this.cam = null; this.camV = { x: 0, y: 0 };
    this.anim = new Map(); this.parts = []; this.banner = null; this.cut = null; this.msg = null; this.flash = 0; this.shake = 0;
    this.t = 0;
  }

  /* ---------- Eventos del motor → efectos visuales ---------- */
  event(e) {
    const s = this.s;
    switch (e.type) {
      case 'goal': {
        this.setBanner(e.team === 'A' ? '¡GOOOL!' : '¡GOL RIVAL!', e.team === 'A' ? '#ffe81a' : '#ffb4a8', 2.2);
        this.shake = 0.35; this.flash = 0.25;
        this.burst(e.x, e.y, 1, 40, e.elem || 'neutro', 6);
        break;
      }
      case 'halftime': this.setBanner('DESCANSO', '#ffe81a', 2); break;
      case 'golden': this.setBanner('¡GOL DE ORO!', '#ffd23a', 1.8); break;
      case 'kickoff': this.setBanner(s.half === 2 && !this.secondShown ? '2.ª PARTE' : (s.t < 0.1 ? '¡A JUGAR!' : ''), '#ffffff', 0.9); if (s.half === 2) this.secondShown = true; break;
      case 'setpiece': {
        const T = { banda: 'SAQUE DE BANDA', puerta: 'SAQUE DE PUERTA', corner: 'CÓRNER', offside: '¡FUERA DE JUEGO!' }[e.kind];
        this.setBanner(T, e.kind === 'offside' ? '#ffffff' : '#ffe81a', 1.1, true);
        break;
      }
      case 'save': this.burst(e.x, e.y, 0.8, e.big ? 28 : 12, e.elem || 'neutro', e.big ? 5 : 3); if (e.elem) { this.shake = 0.2; this.flash = 0.12; } break;
      case 'tackle': if (e.ok) this.burst(e.x, e.y, 0.1, 10, 'polvo', 2.5); break;
      case 'dribble': this.burst(e.x, e.y, 0.1, 5, 'polvo', 2); break;
      case 'techStart': {
        const p = s.players.find(q => q.id === e.id);
        this.cut = { name: e.name, elem: e.elem, kind: e.kind, team: e.team, ref: p && p.sprite, who: p && p.name, t: 0, dur: e.quick ? 1.1 : 1.35 };
        if (p) this.burst(p.x, p.y, 0.6, 18, e.elem, 4);
        this.flash = 0.1;
        break;
      }
      case 'techKick': this.burst(e.x, e.y, 1.2, 30, e.elem, 6); this.shake = 0.2; break;
      case 'techBurst': this.burst(e.x, e.y, 0.5, 20, e.elem, 5); break;
      case 'knock': this.burst(e.x, e.y, 0.5, 8, e.elem, 3); break;
      case 'blockOk': this.burst(e.x, e.y, 0.5, 22, e.elem, 5); break;
      case 'beaten': this.burst(e.x, e.y, 1, 14, e.elem, 4); break;
      case 'end': this.cut = null; this.setBanner('¡FIN DEL PARTIDO!', '#ffe81a', 3); break;
      case 'msg': this.say(e.text); break;
      case 'dodgeFail': this.say('¡' + e.name + ' lee el regate!'); break;
      case 'catch': this.say(e.team === 'A' ? 'Tu portero la atrapa' : 'El portero rival la atrapa'); break;
      case 'dribbleOk': if (e.team === 'A') this.say('¡Regate!'); break;
      case 'clear': break;
    }
  }
  setBanner(txt, color, dur, small) { if (txt) this.banner = { txt, color, t: 0, dur, small }; }
  say(txt, dur = 1.4) { this.msg = { txt, t: 0, dur }; }
  burst(x, y, z, n, elem, sp) {
    const cols = elem === 'polvo' ? ['#e8dcb8', '#c9b98a', '#a89868'] : ELEM_COL[elem] || ELEM_COL.neutro;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: (elem === 'polvo' ? 1 : 2.5) * Math.random() + 0.5,
        life: 0.4 + Math.random() * 0.5, t: 0, c: cols[Math.floor(Math.random() * cols.length)], sz: Math.random() < 0.3 ? 2 : 1 });
    }
  }

  /* ---------- Cámara ---------- */
  focus() {
    const s = this.s, me = controlled(s) || s.players[0], b = s.ball;
    if (this.cut && this.cut.t < this.cut.dur && s.tech) return { x: s.tech.p.x, y: s.tech.p.y, fast: true };
    if (s.ball.shot && s.ball.shot.tech && !s.ball.shot.resolved) return { x: b.x, y: b.y, fast: true };
    if (s.settings.allAI) return { x: b.x, y: b.y };
    const w = b.owner ? (b.owner === me ? 0 : 0.35) : 0.65;
    let x = me.x + (b.x - me.x) * w, y = me.y + (b.y - me.y) * w;
    const bv = b.owner ? me : b;
    x += Math.max(-3, Math.min(3, (bv.vx || 0) * 0.25)); y += Math.max(-4, Math.min(4, (bv.vy || 0) * 0.3));
    return { x, y };
  }
  updateCamera(dt) {
    const f = this.focus();
    const tx = wx(f.x) - W / 2, ty = wy(f.y) - H / 2 - 14;   // el jugador queda algo por debajo del centro: se ve más campo por delante
    if (!this.cam) { this.cam = { x: tx, y: ty }; }
    // Muelle amortiguado (sin tirones), con tope de velocidad
    const Wk = f.fast ? 6.5 : 4.2, V = this.camV;
    V.x += ((tx - this.cam.x) * Wk * Wk - V.x * 2 * Wk) * dt; V.y += ((ty - this.cam.y) * Wk * Wk - V.y * 2 * Wk) * dt;
    const vl = Math.hypot(V.x, V.y), VM = 700;
    if (vl > VM) { V.x *= VM / vl; V.y *= VM / vl; }
    this.cam.x += V.x * dt; this.cam.y += V.y * dt;
    this.cam.x = Math.max(0, Math.min(PW - W, this.cam.x));
    this.cam.y = Math.max(0, Math.min(PH - H, this.cam.y));
  }

  /* ---------- Dibujo ---------- */
  draw(g, dt) {
    const s = this.s;
    this.t += dt;
    this.updateCamera(dt);
    let cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    if (this.shake > 0) { this.shake -= dt; cx += Math.round((Math.random() - 0.5) * 4); cy += Math.round((Math.random() - 0.5) * 4); }
    g.drawImage(this.pitch, cx, cy, W, H, 0, 0, W, H);
    drawGoal(g, 'top', cx, cy);

    // Entidades ordenadas por profundidad (y)
    const ents = s.players.map(p => ({ y: p.y, p }));
    const b = s.ball;
    ents.push({ y: b.y + (b.z > 1.2 ? 100 : 0.01), ball: true });
    ents.push({ y: F.l + 0.001, goal: true });
    ents.sort((a, q) => a.y - q.y);
    // Sombras y aros primero (en el suelo)
    for (const e of ents) if (e.p) this.drawGround(g, e.p, cx, cy);
    this.drawBallShadow(g, cx, cy);
    for (const e of ents) {
      if (e.p) this.drawPlayer(g, e.p, cx, cy, dt);
      else if (e.ball) this.drawBall(g, cx, cy);
      else if (e.goal) drawGoal(g, 'bottom', cx, cy);
    }
    this.drawParticles(g, cx, cy, dt);
    this.drawMarkers(g, cx, cy);
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(0.6, this.flash * 3)})`; g.fillRect(0, 0, W, H); this.flash -= dt; }
    this.drawCutin(g, dt);
    this.drawBanner(g, dt);
    this.drawMsg(g, dt);
  }

  drawGround(g, p, cx, cy) {
    const x = Math.round(wx(p.x) - cx), y = Math.round(wy(p.y) - cy);
    if (x < -30 || x > W + 30 || y < -60 || y > H + 20) return;
    g.globalAlpha = 0.35; fillEllipse(g, x, y, 7, 2.5, '#000'); g.globalAlpha = 1;
    const me = p.id === this.s.controlledId;
    ellipse(g, x, y, me ? 9 : 8, me ? 3.5 : 3, me ? '#ffe81a' : TEAM_COL[p.team]);
  }

  frameOf(p, dt) {
    const s = this.s, [di, flip] = dirOf(p.facing);
    let f = ANIM.stand[di], down = false;
    const techP = s.tech && s.tech.p === p, spd = Math.hypot(p.vx, p.vy);
    if (p.stun > 0.3 && !p.tackle && !p.dash) { down = true; f = ANIM.stand[2]; }
    else if (p.tackle || (p.dash && p.dash.tech.type === 'bloqueo')) f = ANIM.run[di][(Math.floor(this.t / 0.07) % 2) * 4 + 1];
    else if (p.kickT > 0) f = ANIM.kick[di][1];
    else if (techP || (p.windup && typeof p.windup === 'object') || (s.shoot.charging && p.id === s.controlledId)) f = ANIM.kick[di][0];
    else if (spd > 0.6) {
      // La animación avanza con la distancia recorrida: los pies no patinan
      let a = (this.anim.get(p.id) || 0) + dt * spd * 13 * s.speed * (s.slowK || 1);
      this.anim.set(p.id, a);
      let t = a % 28, k = 0;
      while (t >= ANIM.runT[k]) { t -= ANIM.runT[k]; k++; }
      f = ANIM.run[di][k];
    }
    return { col: FR[f], flip, down };
  }

  drawPlayer(g, p, cx, cy, dt) {
    const x = Math.round(wx(p.x) - cx), y = Math.round(wy(p.y) - cy), z = Math.round(p.z * PXZ);
    if (x < -30 || x > W + 30 || y < -10 || y > H + 50) { this.frameOf(p, dt); return; }
    const { col, flip, down } = this.frameOf(p, dt);
    const sx = col * 48, sy = p.row * 48;
    g.save();
    if (down) {
      // Caído: el fotograma de pie, tumbado 90° (los de caído del juego vienen incompletos)
      g.translate(x, y - 6);
      g.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      g.drawImage(this.sheet, sx, sy, 48, 48, -24, -30, 48, 48);
    } else {
      g.translate(x, y - z);
      if (flip) g.scale(-1, 1);
      if (p.dash && !p.dash.tech.plain && Math.floor(this.t * 20) % 2) g.filter = 'brightness(1.6)';
      g.drawImage(this.sheet, sx, sy, 48, 48, -24, -43, 48, 48);
    }
    g.restore();
    // Estela de la carga/entrada: un fantasma detrás
    if (p.tackle) {
      g.save(); g.globalAlpha = 0.3; g.translate(Math.round(x - Math.cos(p.aim) * 8), Math.round(y - Math.sin(p.aim) * 5)); if (flip) g.scale(-1, 1);
      g.drawImage(this.sheet, sx, sy, 48, 48, -24, -43, 48, 48); g.restore();
    }
  }

  drawBallShadow(g, cx, cy) {
    const b = this.s.ball, x = Math.round(wx(b.x) - cx), y = Math.round(wy(b.y) - cy);
    const k = Math.max(0.4, 1 - b.z * 0.15);
    g.globalAlpha = 0.35; fillEllipse(g, x, y, 3 * k, 1.5 * k, '#000'); g.globalAlpha = 1;
  }
  drawBall(g, cx, cy) {
    const s = this.s, b = s.ball, x = Math.round(wx(b.x) - cx), y = Math.round(wy(b.y, b.z) - cy);
    const sp = Math.hypot(b.vx, b.vy) + (b.owner ? Math.hypot(b.owner.vx, b.owner.vy) : 0);
    this.ballRoll = (this.ballRoll || 0) + sp * 0.02;
    if (b.fire) {   // estela de la supertécnica
      const cols = ELEM_COL[b.fire] || ELEM_COL.neutro;
      for (let i = 0; i < 3; i++) this.parts.push({ x: b.x, y: b.y, z: b.z, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: Math.random(), life: 0.35, t: 0, c: cols[i % cols.length], sz: 2 });
      g.globalAlpha = 0.5; fillEllipse(g, x, y - 1, 6, 6, cols[1]); g.globalAlpha = 1;
    }
    g.drawImage(this.ball[Math.floor(this.ballRoll) % 3], x - 3, y - 6);
  }

  drawParticles(g, cx, cy, dt) {
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i]; q.t += dt;
      if (q.t >= q.life) { P.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(0, q.z + q.vz * dt); q.vz -= 6 * dt;
      g.fillStyle = q.c; g.globalAlpha = 1 - q.t / q.life;
      g.fillRect(Math.round(wx(q.x) - cx), Math.round(wy(q.y, q.z) - cy), q.sz, q.sz);
    }
    g.globalAlpha = 1;
    if (P.length > 600) P.splice(0, P.length - 600);
  }

  // Cursor sobre tu jugador, nombre, barras de carga y avisos de la IA
  drawMarkers(g, cx, cy) {
    const s = this.s, me = controlled(s);
    for (const p of s.players) {
      const x = Math.round(wx(p.x) - cx), y = Math.round(wy(p.y) - cy), top = y - 40 - Math.round(p.z * PXZ);
      if (p.windup && typeof p.windup === 'object') bar(g, x - 10, top - 6, 20, 2, p.windup.c, p.windup.c > 0.85 ? '#ff7a1a' : '#ffd23a');
      else if (typeof p.windup === 'number' && p.windup > 0) text(g, '!', x, top - 2, { align: 'center', color: '#ffd23a' });
      if (s.ball.owner === p && p !== me && !s.settings.allAI) {
        const w = textWidth(g, p.name);
        text(g, p.name, Math.max(w / 2 + 1, Math.min(W - w / 2 - 1, x)), top - 1, { align: 'center', color: p.team === 'A' ? '#bde0ff' : '#ffc8c0' });
      }
    }
    if (!me || s.settings.allAI) return;
    const x = Math.round(wx(me.x) - cx), y = Math.round(wy(me.y) - cy), top = y - 42 - Math.round(me.z * PXZ);
    if (x < -10 || x > W + 10 || y < -10 || y > H + 50) {   // fuera de pantalla: flecha en el borde
      const ex = Math.max(6, Math.min(W - 6, x)), ey = Math.max(6, Math.min(H - 6, y - 16));
      rect(g, ex - 3, ey - 3, 7, 7, '#101010'); rect(g, ex - 2, ey - 2, 5, 5, '#ffe81a');
      return;
    }
    const bob = Math.round(Math.sin(this.t * 6) * 1.5);
    // Flecha amarilla (cursor del jugador controlado)
    const ay = top - 8 + bob;
    g.fillStyle = '#101010'; g.beginPath(); g.moveTo(x - 5, ay - 1); g.lineTo(x + 6, ay - 1); g.lineTo(x + 0.5, ay + 6); g.closePath(); g.fill();
    g.fillStyle = '#ffe81a'; g.beginPath(); g.moveTo(x - 3.5, ay); g.lineTo(x + 4.5, ay); g.lineTo(x + 0.5, ay + 4); g.closePath(); g.fill();
    const w = textWidth(g, me.name);
    text(g, me.name, Math.max(w / 2 + 1, Math.min(W - w / 2 - 1, x)), ay - 3, { align: 'center', color: '#ffffff' });
    // Barras: tiro cargado, pase fuerte, aguante
    if (s.shoot.charging) bar(g, x - 12, y + 6, 24, 3, s.shoot.charge, s.shoot.charge > 0.85 ? '#ff7a1a' : '#ffd23a');
    else if (s.pass && s.pass.charge > 0.12) bar(g, x - 12, y + 6, 24, 3, s.pass.charge, s.pass.charge > 0.85 ? '#ffffff' : '#6fe3ff');
    if (me.stamina < 0.99) bar(g, x - 10, y + 11, 20, 1, me.stamina, me.tired ? '#e04a3a' : '#7ee36a');
    // Punto de mira en la portería mientras cargas el tiro
    if (s.shoot.charging) {
      const half = F.goalW / 2 - 0.35, tx = Math.round(wx(F.w / 2 + Math.max(-1, Math.min(1, s.shoot.aimX)) * half) - cx), ty = Math.round(wy(0, 1) - cy);
      ellipse(g, tx, ty, 4, 4, '#ffd23a'); rect(g, tx - 6, ty, 13, 1, '#ffd23a'); rect(g, tx, ty - 6, 1, 13, '#ffd23a');
    }
  }

  // Presentación de supertécnica: franja inclinada con retrato y nombre
  drawCutin(g, dt) {
    const c = this.cut; if (!c) return;
    c.t += dt;
    if (c.t > c.dur) { this.cut = null; return; }
    const band = ELEM_BAND[c.elem] || ELEM_BAND.neutro, rival = c.team === 'B';
    const k = Math.min(1, c.t / 0.18), out = Math.max(0, (c.t - (c.dur - 0.2)) / 0.2);
    const off = Math.round((1 - easeOut(k)) * (rival ? W : -W) + out * (rival ? -W : W) * 0.5);
    const y0 = rival ? 108 : 34, h = 50;
    g.save(); g.globalAlpha = 1 - out;
    // Franja con degradado en tres bandas de color
    for (let i = 0; i < h; i++) {
      const slope = Math.round((rival ? -1 : 1) * (i - h / 2) * 0.18);
      g.fillStyle = i < 2 || i >= h - 2 ? '#ffffff' : i < h * 0.35 ? band[2] : i < h * 0.7 ? band[1] : band[0];
      g.fillRect(off + slope - 20, y0 + i, W + 40, 1);
    }
    // Líneas de velocidad
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 7; i++) { const yy = y0 + 4 + ((i * 7 + Math.floor(c.t * 120)) % (h - 8)); g.fillRect(((i * 53 + c.t * 900) % (W + 60)) - 60 + off, yy, 30, 1); }
    // Retrato 64×64 recortado a 44 px de alto
    const face = readyFace(c.ref), fx = rival ? W - 56 + off : 8 + off;
    if (face) {
      rect(g, fx - 2, y0 + 1, 52, h - 2, '#ffffff'); rect(g, fx - 1, y0 + 2, 50, h - 4, band[0]);
      g.drawImage(face, 0, c.ref.row * 64 + 4, 64, 44, fx - 7, y0 + 3, 64, 44);
    }
    const tx = rival ? fx - 8 : fx + 58, al = rival ? 'right' : 'left';
    text(g, (rival ? 'Rival · ' : '') + (TYPE_TXT[c.kind] || 'Supertécnica'), tx, y0 + 14, { align: al, color: '#ffffff', outline: band[0] });
    // Nombre a 24 px si cabe; si no, a 12 px
    g.font = '24px InaPixel';
    if (g.measureText(c.name).width <= W - 72) text2x(g, c.name, tx, y0 + 38, al, '#ffffff', band[0]);
    else text(g, c.name, tx, y0 + 32, { align: al, color: '#ffffff', outline: band[0] });
    g.restore();
  }

  drawBanner(g, dt) {
    const b = this.banner; if (!b) return;
    b.t += dt;
    if (b.t > b.dur) { this.banner = null; return; }
    const k = Math.min(1, b.t / 0.15), y = b.small ? 30 : 84;
    g.save(); g.globalAlpha = Math.min(1, (b.dur - b.t) / 0.25);
    if (b.small) text(g, b.txt, W / 2, y, { align: 'center', color: b.color, outline: '#102060' });
    else {
      rect(g, 0, y - 22 + Math.round((1 - k) * 10), W, 30 - Math.round((1 - k) * 20), 'rgba(16,32,96,0.55)');
      text2x(g, b.txt, W / 2, y, 'center', b.color, '#102060');
    }
    g.restore();
  }
  drawMsg(g, dt) {
    const m = this.msg; if (!m) return;
    m.t += dt; if (m.t > m.dur) { this.msg = null; return; }
    const w = textWidth(g, m.txt) + 10, x = Math.round(W / 2 - w / 2), y = H - 20;
    rect(g, x - 1, y - 1, w + 2, 16, '#dedede'); rect(g, x, y, w, 14, '#294a83');
    text(g, m.txt, W / 2, y + 11, { align: 'center', color: '#ffb44a', outline: null });
  }
}
const easeOut = k => 1 - Math.pow(1 - k, 3);
// Texto a 24 px (la fuente de píxeles al doble) con contorno de 2 px
function text2x(g, str, x, y, align, color, outline) {
  g.font = '24px InaPixel'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const w = Math.round(g.measureText(str).width);
  const x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = Math.round(y);
  g.fillStyle = outline;
  for (let dx = -2; dx <= 2; dx += 2) for (let dy = -2; dy <= 2; dy += 2) if (dx || dy) g.fillText(str, x0 + dx, y0 + dy);
  g.fillText(str, x0, y0 + 3);
  g.fillStyle = color; g.fillText(str, x0, y0);
}
