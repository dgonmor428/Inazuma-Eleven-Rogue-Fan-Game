// Fichas dibujadas en la pantalla superior (estilo de las fichas del juego):
// jugador (retrato, puesto, elemento, estadísticas, técnicas) y equipo (escudo y caras).
import { W, H } from '../core/console.js';
import { PLAYER, TECH, ROLE_LABEL, ROLE_SHORT, ELEM_LABEL, STAT_KEYS, STAT_LABEL, TYPE_LABEL } from '../data/catalog.js';
import { readyFace, readyCrest, readyUi } from '../gfx/assets.js';
import { text, rect, frame, bar, fitText, textWidth } from '../gfx/pixel.js';

import { ELEM_HEX } from '../gfx/palette.js';

export function panel(g, x, y, w, h, fill = 'rgba(24,32,65,0.92)') {
  rect(g, x, y, w, h, '#101010'); frame(g, x + 1, y + 1, w - 2, h - 2, '#dedede'); rect(g, x + 2, y + 2, w - 4, h - 4, fill);
}
export function chip(g, x, y, label, color) {
  const w = textWidth(g, label) + 5;
  rect(g, x, y, w + 2, 11, '#101010'); rect(g, x + 1, y + 1, w, 9, color);
  text(g, label, x + 3, y + 9, { color: '#101010', outline: null });
  return w + 4;
}
export function face(g, ref, x, y, size = 64) {
  const img = readyFace(ref);
  rect(g, x - 1, y - 1, size + 2, size + 2, '#101010'); rect(g, x, y, size, size, '#3f6fc0');
  if (img) {
    if (size >= 64) g.drawImage(img, 0, ref.row * 64, 64, 64, x, y, 64, 64);
    else { const c = Math.round((64 - size) / 2); g.drawImage(img, c, ref.row * 64 + Math.max(0, c - 4), size, size, x, y, size, size); }
  }
}

// Estrellas (0–5) dibujadas en píxeles
export function starsPx(g, x, y, n, max = 5) {
  for (let i = 0; i < max; i++) { rect(g, x + i * 7, y, 6, 6, '#101010'); rect(g, x + i * 7 + 1, y + 1, 4, 4, i < n ? '#ffd23a' : '#3a4060'); }
}
export const RAR_HEX = { comun: '#b9c2b4', rara: '#5aa9ff', epica: '#b07cff', legendaria: '#ffd23a' };
const RAR_LABEL = { comun: 'Común', rara: 'Rara', epica: 'Épica', legendaria: 'Legendaria' };

// Ficha completa de un jugador. techs: ids de las técnicas con las que juega.
// stat(k) / cap(k): valores de la colección (si no, las estadísticas del juego × factor); stars y rarity opcionales
export function playerCard(g, id, ref, { role, techs, title, factor = 1, stat = null, cap = null, stars = null, rarity = null, note = null } = {}) {
  const pd = PLAYER(id); if (!pd) return;
  const bg = readyUi('bg_stripes');
  rect(g, 0, 0, W, H, '#29295a'); if (bg) for (let y = 0; y < H; y += bg.height) g.drawImage(bg, 0, y);
  panel(g, 2, 2, W - 4, H - 4);
  face(g, ref, 7, 7, 64);
  text(g, fitText(g, pd.full, W - 84), 78, 17, { color: '#ffe81a' });
  let cx = 78;
  cx += chip(g, cx, 22, ROLE_SHORT[role || pd.role], '#bdf6ff') + 3;
  cx += chip(g, cx, 22, ELEM_LABEL[pd.elem] || pd.elem, ELEM_HEX[pd.elem] || '#bbb') + 3;
  if (rarity) cx += chip(g, cx, 22, RAR_LABEL[rarity], RAR_HEX[rarity]) + 3;
  text(g, title || ROLE_LABEL[role || pd.role], 78, 46, { color: '#ffb44a' });
  if (stars != null) starsPx(g, 78, 52, stars);
  if (role && role !== pd.role) text(g, '(natural: ' + ROLE_SHORT[pd.role] + ')', 78, 70, { color: '#ff8a7a', outline: null });
  else if (note) text(g, fitText(g, note, W - 86), 78, 70, { color: '#bdf6ff', outline: null });
  // Estadísticas (0–100) en dos columnas
  STAT_KEYS.forEach((k, i) => {
    const x = 8 + (i % 2) * 122, y = 84 + Math.floor(i / 2) * 15, v = stat ? stat(k) : Math.round(pd.ie[k] * factor);
    text(g, STAT_LABEL[k], x, y, { color: '#bdf6ff', outline: null });
    text(g, String(v), x + 74, y, { align: 'right', color: '#ffffff', outline: null });
    bar(g, x + 78, y - 6, 36, 4, v / 100, v >= 85 ? '#ffe81a' : v >= 70 ? '#7ee36a' : '#4fc8f0');
    if (cap) { const c = Math.round(cap(k) / 100 * 36); rect(g, x + 78 + Math.min(35, c), y - 7, 1, 6, '#ffffff'); }   // tope de entrenamiento
  });
  // Técnicas
  const list = (techs || []).map(TECH).filter(Boolean).slice(0, 2);
  text(g, 'Supertécnicas', 8, 136, { color: '#ffb44a' });
  if (!list.length) text(g, 'Ninguna', 8, 150, { color: '#8a96b0', outline: null });
  list.forEach((t, i) => {
    const y = 150 + i * 16;
    rect(g, 7, y - 10, 10, 10, ELEM_HEX[t.elem] || '#bbb');
    text(g, fitText(g, t.name, 150), 21, y, { color: '#ffffff', outline: null });
    text(g, `${TYPE_LABEL[t.type]} ${t.power}`, W - 10, y, { align: 'right', color: '#bdf6ff', outline: null });
  });
}

// Ficha de equipo: escudo, nombre y caras de sus cinco jugadores
export function teamCard(g, team, { y0 = 6, label = '', level = null } = {}) {
  panel(g, 4, y0, W - 8, 86);
  const c = readyCrest(team.crest);
  if (c) g.drawImage(c, 10, y0 + 6);
  text(g, label, 56, y0 + 15, { color: '#ffb44a' });
  text(g, fitText(g, team.name, W - 70), 56, y0 + 29, { color: '#ffe81a' });
  if (level != null) text(g, 'Nivel ' + level, W - 12, y0 + 15, { align: 'right', color: '#bdf6ff', outline: null });
  team.refs.slice(0, 5).forEach((ref, i) => face(g, ref, 12 + i * 47, y0 + 42, 40));
}
