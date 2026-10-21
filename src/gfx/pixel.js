// Primitivas de dibujo «en píxeles» (sin suavizado) para las pantallas de 256×192.
export const FONT = '12px InaPixel';

export async function loadFont() {
  const f = new FontFace('InaPixel', 'url(assets/ui/inapixel.ttf)');
  await f.load();
  document.fonts.add(f);
  await document.fonts.ready;
}

// Texto de la fuente del juego. y = línea base. Contorno de 1 px opcional (como los rótulos del DS).
export function text(g, str, x, y, { color = '#f4f8ff', outline = '#101010', align = 'left', shadow = null } = {}) {
  str = String(str);
  g.font = FONT; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const w = Math.round(g.measureText(str).width);
  let x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const y0 = Math.round(y);
  if (shadow) { g.fillStyle = shadow; g.fillText(str, x0 + 1, y0 + 1); }
  if (outline) {
    g.fillStyle = outline;
    for (const [dx, dy] of OFFS) g.fillText(str, x0 + dx, y0 + dy);
  }
  g.fillStyle = color; g.fillText(str, x0, y0);
  return w;
}
const OFFS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
export function textWidth(g, str) { g.font = FONT; return Math.round(g.measureText(String(str)).width); }

// Recorta un texto para que quepa en w píxeles
export function fitText(g, str, w) {
  str = String(str);
  if (textWidth(g, str) <= w) return str;
  while (str.length > 1 && textWidth(g, str + '.') > w) str = str.slice(0, -1);
  return str + '.';
}

export function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function frame(g, x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  g.fillStyle = c; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h);
}

// Línea de Bresenham (1 px)
export function line(g, x0, y0, x1, y1, c) {
  g.fillStyle = c;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// Elipse de 1 px (o un arco entre a0 y a1, en radianes). Se dibuja punto a punto sin huecos.
export function ellipse(g, cx, cy, rx, ry, c, a0 = 0, a1 = Math.PI * 2) {
  g.fillStyle = c;
  const n = Math.max(16, Math.ceil((rx + ry) * 4 * Math.abs(a1 - a0) / (Math.PI * 2)));
  let px = null, py = null;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (x !== px || y !== py) { g.fillRect(x, y, 1, 1); px = x; py = y; }
  }
}
export function fillEllipse(g, cx, cy, rx, ry, c) {
  g.fillStyle = c;
  for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}

// Barra con marco (aguante, recarga, carga del tiro...)
export function bar(g, x, y, w, h, frac, fill, back = '#0a1230', border = '#101010') {
  rect(g, x - 1, y - 1, w + 2, h + 2, border);
  rect(g, x, y, w, h, back);
  rect(g, x, y, Math.max(0, Math.min(1, frac)) * w, h, fill);
}

// Texto a 24 px (la fuente de píxeles al doble) con contorno de 2 px y/o sombra desplazada.
// outline: color del contorno (null = sin contorno); dirs: 8 (completo) o 4 (en cruz); drop: [dx, dy] de la sombra.
export function bigText(g, str, x, y, { color = '#ffffff', outline = '#101010', dirs = 8, drop = null, dropColor = null, align = 'left' } = {}) {
  str = String(str);
  g.font = '24px InaPixel'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const w = Math.round(g.measureText(str).width);
  const x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = Math.round(y);
  if (outline) {
    g.fillStyle = outline;
    for (let dx = -2; dx <= 2; dx += 2) for (let dy = -2; dy <= 2; dy += 2) {
      if (!dx && !dy) continue;
      if (dirs === 4 && dx && dy) continue;
      g.fillText(str, x0 + dx, y0 + dy);
    }
  }
  if (drop) { g.fillStyle = dropColor || outline || '#101010'; g.fillText(str, x0 + drop[0], y0 + drop[1]); }
  g.fillStyle = color; g.fillText(str, x0, y0);
  return w;
}

// Parte un texto en líneas que quepan en w píxeles y las dibuja; devuelve la y siguiente
export function wrapText(g, str, x, y, w, lineH = 12, opts = {}) {
  const words = String(str).split(' ');
  let line = '';
  for (const word of words) {
    const t = line ? line + ' ' + word : word;
    if (line && textWidth(g, t) > w) { text(g, line, x, y, opts); y += lineH; line = word; }
    else line = t;
  }
  if (line) { text(g, line, x, y, opts); y += lineH; }
  return y;
}
