// Campo prerenderizado en píxeles: césped a franjas, líneas, vallas y público.
// Proyección oblicua: x → x·PX, y → y·PX·K (el fondo del campo se ve algo achatado), z → −z·PXZ.
// NOTA: el ZIP no trae gráficos del campo; todo esto se dibuja con código imitando el estilo DS.
import { F } from './engine.js';
import { ellipse, line } from '../gfx/pixel.js';

export const PX = 12, K = 0.8, PXZ = 11;
export const MX = 6, MY = 7;                 // margen alrededor del campo (m)
export const PW = Math.round((F.w + MX * 2) * PX), PH = Math.round((F.l + MY * 2) * PX * K);
// Mundo (m) → píxel del lienzo del campo
export const wx = x => (x + MX) * PX;
export const wy = (y, z = 0) => (y + MY) * PX * K - z * PXZ;

export const THEME = {
  grassA: '#3f8f3a', grassB: '#489d42', runoff: '#2f7330', runoffDither: '#2a6a2c',
  line: '#f2f6ec', board: ['#1f2e68', '#ee7300', '#ffd23a', '#d8361a', '#2f8f3a', '#e8e8e8'],
};

let seed = 11;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function renderPitch(crestA, crestB) {
  seed = 11;
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  // Fondo exterior (pista) con un tramado suave
  g.fillStyle = THEME.runoff; g.fillRect(0, 0, PW, PH);
  g.fillStyle = THEME.runoffDither;
  for (let y = 0; y < PH; y += 2) for (let x = (y / 2) % 2 ? 1 : 0; x < PW; x += 2) if (r() < 0.25) g.fillRect(x, y, 1, 1);

  // Gradas con público (generadas): arriba se ve de frente, a los lados de perfil
  crowd(g, 0, 0, PW, Math.round(wy(-4.2)), 'front');
  crowd(g, 0, Math.round(wy(F.l + 4.6)), PW, PH - Math.round(wy(F.l + 4.6)), 'back');
  crowd(g, 0, 0, Math.round(wx(-4.4)), PH, 'side');
  crowd(g, Math.round(wx(F.w + 4.4)), 0, PW - Math.round(wx(F.w + 4.4)), PH, 'side');

  // Vallas de publicidad (sin marcas: paneles de color y los escudos de los equipos)
  boards(g, crestA, crestB);

  // Césped a franjas horizontales de 4 m
  const x0 = Math.round(wx(-1.6)), x1 = Math.round(wx(F.w + 1.6));
  const yTop = Math.round(wy(-2.2)), yBot = Math.round(wy(F.l + 2.2));
  for (let i = 0, y = -2.2; y < F.l + 2.2; i++, y += 4) {
    const a = Math.round(wy(Math.max(y, -2.2))), b = Math.round(wy(Math.min(y + 4, F.l + 2.2)));
    g.fillStyle = i % 2 ? THEME.grassB : THEME.grassA;
    g.fillRect(x0, a, x1 - x0, b - a);
  }
  // Brillos del césped (motas claras y oscuras)
  for (let k = 0; k < 900; k++) {
    const x = x0 + Math.floor(r() * (x1 - x0)), y = yTop + Math.floor(r() * (yBot - yTop));
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,40,0,0.14)';
    g.fillRect(x, y, 1, 1);
  }

  // Líneas
  const L = THEME.line, X = v => Math.round(wx(v)), Y = v => Math.round(wy(v));
  const hline = (xa, xb, y) => { g.fillStyle = L; g.fillRect(X(xa), Y(y), X(xb) - X(xa) + 1, 1); };
  const vline = (x, ya, yb) => { g.fillStyle = L; g.fillRect(X(x), Y(ya), 1, Y(yb) - Y(ya) + 1); };
  const box = (xa, xb, ya, yb) => { hline(xa, xb, ya); hline(xa, xb, yb); vline(xa, ya, yb); vline(xb, ya, yb); };
  box(0, F.w, 0, F.l);
  hline(0, F.w, F.l / 2);
  const cx = F.w / 2;
  ellipse(g, X(cx), Y(F.l / 2), F.circleR * PX, F.circleR * PX * K, L);
  g.fillStyle = L; g.fillRect(X(cx) - 1, Y(F.l / 2) - 1, 3, 2);
  for (const [base, s] of [[0, 1], [F.l, -1]]) {
    const b0 = Math.min(base, base + s * F.boxD), b1 = Math.max(base, base + s * F.boxD);
    box(cx - F.boxW / 2, cx + F.boxW / 2, b0, b1);
    const s0 = Math.min(base, base + s * F.smallD), s1 = Math.max(base, base + s * F.smallD);
    box(cx - F.smallW / 2, cx + F.smallW / 2, s0, s1);
    const spotY = base + s * F.spot;
    g.fillStyle = L; g.fillRect(X(cx), Y(spotY), 2, 1);
    // Semicírculo del área (la parte que queda fuera)
    const a0 = Math.asin((F.boxD - F.spot) / F.circleR);
    if (s > 0) ellipse(g, X(cx), Y(spotY), F.circleR * PX, F.circleR * PX * K, L, a0, Math.PI - a0);
    else ellipse(g, X(cx), Y(spotY), F.circleR * PX, F.circleR * PX * K, L, Math.PI + a0, Math.PI * 2 - a0);
  }
  // Córners
  ellipse(g, X(0), Y(0), PX, PX * K, L, 0, Math.PI / 2);
  ellipse(g, X(F.w), Y(0), PX, PX * K, L, Math.PI / 2, Math.PI);
  ellipse(g, X(0), Y(F.l), PX, PX * K, L, -Math.PI / 2, 0);
  ellipse(g, X(F.w), Y(F.l), PX, PX * K, L, Math.PI, Math.PI * 1.5);
  // Banderines
  for (const [x, y] of [[0, 0], [F.w, 0], [0, F.l], [F.w, F.l]]) {
    g.fillStyle = '#e8e8e8'; g.fillRect(X(x), Y(y) - 12, 1, 12);
    g.fillStyle = '#ffd23a'; g.fillRect(X(x) + 1, Y(y) - 12, 4, 3);
  }
  return c;
}

function crowd(g, x, y, w, h, kind) {
  if (w <= 0 || h <= 0) return;
  const SH = ['#e8e8e8', '#d84a3a', '#3a6ad8', '#f0c030', '#40a050', '#ff8a2a', '#7a4ad8', '#2a2a2a', '#9fd0ff', '#ff9fc0'];
  const SK = ['#f0c8a0', '#d9a878', '#b8875a', '#f6d8b8'], HA = ['#2a1a10', '#5a3a1a', '#111111', '#c89a40'];
  g.fillStyle = '#3b3f4a'; g.fillRect(x, y, w, h);
  // Escalones
  g.fillStyle = '#343842';
  if (kind === 'side') for (let i = x; i < x + w; i += 5) g.fillRect(i, y, 1, h);
  else for (let j = y; j < y + h; j += 5) g.fillRect(x, j, w, 1);
  for (let j = y + 1; j < y + h - 3; j += 5) for (let i = x + (((j - y) / 5) % 2 ? 2 : 0); i < x + w - 2; i += 4) {
    if (r() < 0.32) continue;
    g.fillStyle = SH[Math.floor(r() * SH.length)]; g.fillRect(i, j + 2, 3, 2);
    g.fillStyle = kind === 'back' ? HA[Math.floor(r() * HA.length)] : SK[Math.floor(r() * SK.length)]; g.fillRect(i + 1, j, 1, 2);
  }
}

function boards(g, crestA, crestB) {
  const B = THEME.board;
  // Valla del fondo (arriba): se ve de frente, 9 px de alto
  const yb = Math.round(wy(-3.6)) - 9, x0 = Math.round(wx(-3.6)), x1 = Math.round(wx(F.w + 3.6));
  for (let x = x0, k = 0; x < x1; x += 32, k++) {
    g.fillStyle = B[k % B.length]; g.fillRect(x, yb, Math.min(32, x1 - x), 9);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, yb + 1, Math.min(32, x1 - x), 1);
    g.fillStyle = '#101010'; g.fillRect(x, yb, 1, 9);
  }
  g.fillStyle = '#101010'; g.fillRect(x0, yb + 9, x1 - x0, 1);
  // Escudos de los dos equipos en la valla del fondo
  const mid = Math.round(wx(F.w / 2));
  if (crestA) g.drawImage(crestA, 0, 0, 40, 40, mid - 46, yb - 3, 14, 14);
  if (crestB) g.drawImage(crestB, 0, 0, 40, 40, mid + 32, yb - 3, 14, 14);
  // Valla de abajo: la vemos por detrás (oscura)
  const yd = Math.round(wy(F.l + 3.6));
  g.fillStyle = '#20242c'; g.fillRect(x0, yd, x1 - x0, 6);
  g.fillStyle = '#101010'; g.fillRect(x0, yd + 6, x1 - x0, 1);
  // Vallas laterales: tiras finas de color
  for (const xs of [Math.round(wx(-3.6)) - 3, Math.round(wx(F.w + 3.6))]) {
    for (let y = yb, k = 0; y < yd; y += 24, k++) { g.fillStyle = B[(k + 2) % B.length]; g.fillRect(xs, y, 3, Math.min(24, yd - y)); }
    g.fillStyle = '#101010'; g.fillRect(xs + (xs < PW / 2 ? 3 : -1), yb, 1, yd - yb);
  }
}

/* ---------- Porterías (se dibujan aparte para ordenarlas con los jugadores) ---------- */
// side: 'top' (y = 0, se ve de frente) o 'bottom' (y = L, se ve por detrás)
export function drawGoal(g, side, camX, camY) {
  const cx = F.w / 2, hw = F.goalW / 2, d = F.goalDepth * (side === 'top' ? -1 : 1), y0 = side === 'top' ? 0 : F.l;
  const P = (x, y, z) => [Math.round(wx(x) - camX), Math.round(wy(y, z) - camY)];
  const zb = F.barZ, zBack = 1.5;
  const net = 'rgba(235,240,255,0.55)', netFill = 'rgba(235,240,255,0.10)';
  // Red: fondo, techo y laterales
  const fl = P(cx - hw, y0, zb), fr = P(cx + hw, y0, zb), bl = P(cx - hw, y0 + d, zBack), br = P(cx + hw, y0 + d, zBack);
  const gl = P(cx - hw, y0 + d, 0), gr = P(cx + hw, y0 + d, 0);
  g.fillStyle = netFill;
  g.beginPath(); g.moveTo(...bl); g.lineTo(...br); g.lineTo(...gr); g.lineTo(...gl); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(...fl); g.lineTo(...fr); g.lineTo(...br); g.lineTo(...bl); g.closePath(); g.fill();
  // Malla: verticales en el fondo y líneas del techo
  for (let i = 0; i <= 11; i++) {
    const x = cx - hw + (hw * 2) * i / 11;
    const a = P(x, y0 + d, 0), b = P(x, y0 + d, zBack), c = P(x, y0, zb);
    line(g, a[0], a[1], b[0], b[1], net); line(g, b[0], b[1], c[0], c[1], net);
  }
  for (let j = 1; j <= 3; j++) { const z = zBack * j / 4; const a = P(cx - hw, y0 + d, z), b = P(cx + hw, y0 + d, z); line(g, a[0], a[1], b[0], b[1], net); }
  for (const x of [cx - hw, cx + hw]) {   // laterales
    for (let j = 0; j <= 3; j++) { const t = j / 3, a = P(x, y0 + d * t, 0), b = P(x, y0 + d * t, zb + (zBack - zb) * t); line(g, a[0], a[1], b[0], b[1], net); }
    const a = P(x, y0 + d, zBack), b = P(x, y0 + d, 0); line(g, a[0], a[1], b[0], b[1], net);
  }
  // Marco: postes y larguero (blanco con borde oscuro)
  const post = (x) => { const a = P(x, y0, 0), b = P(x, y0, zb); g.fillStyle = '#101010'; g.fillRect(a[0] - 2, b[1] - 1, 4, a[1] - b[1] + 2); g.fillStyle = '#ffffff'; g.fillRect(a[0] - 1, b[1], 2, a[1] - b[1] + 1); };
  post(cx - hw); post(cx + hw);
  g.fillStyle = '#101010'; g.fillRect(fl[0] - 2, fl[1] - 2, fr[0] - fl[0] + 4, 4);
  g.fillStyle = '#ffffff'; g.fillRect(fl[0] - 1, fl[1] - 1, fr[0] - fl[0] + 2, 2);
}
