// Fragmentos de interfaz compartidos (HTML): monedero, estrellas y rarezas.
import { profile, RARITY, MAX_STARS } from '../game/profile.js';
import { sprite } from '../gfx/assets.js';
import { faceFile } from '../data/catalog.js';

export function wallet({ coins = true, tickets = true, rayos = false } = {}) {
  const P = profile();
  return (coins ? `<span class="ico coin"></span>${P.coins}` : '') + (tickets ? `<span class="ico tk"></span>${P.tickets}` : '') + (rayos ? `<span class="ico rayo"></span>${P.rayos}` : '');
}
export const stars = n => `<span class="stars">${Array.from({ length: MAX_STARS }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
export const rarBar = r => `<span class="rar ${r}"></span>`;
export const rarTag = r => `<span class="tag ${r}">${RARITY[r] ? RARITY[r].label : r}</span>`;

// Retrato 64×64 del juego en un <canvas> para la interfaz HTML (recorte central si es más pequeño)
export function faceEl(ref, size = 32) {
  const c = document.createElement('canvas');
  c.width = c.height = size; c.className = 'pix';
  if (ref) sprite(faceFile(ref.file)).then(img => {
    const g = c.getContext('2d'), k = Math.round((64 - size) / 2);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, k, ref.row * 64 + Math.max(0, k - 4), size, size, 0, 0, size, size);
  }).catch(() => {});
  return c;
}
