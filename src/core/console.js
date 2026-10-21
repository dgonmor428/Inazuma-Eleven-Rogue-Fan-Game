// La «consola»: dos pantallas de 256×192 (superior e inferior/táctil), escaladas para el PC.
// Disposición horizontal (pantallas una al lado de la otra) o vertical (como en la consola).
export const W = 256, H = 192;

const ds = document.getElementById('ds');
function screen(id) {
  const el = document.getElementById(id);
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  return { el, canvas, ctx, ui: el.querySelector('.ui') };
}
export const top = screen('scrTop');
export const bot = screen('scrBot');

let layout = 'auto', scaleMode = 'entero', current = { scale: 1, dir: 'horiz' };

export function setLayout(l, s) { if (l) layout = l; if (s) scaleMode = s; fit(); }
export const scale = () => current.scale;

export function fit() {
  const vw = innerWidth, vh = innerHeight, pad = 12, gap = 6 + 4 + 6, frame = 12;
  const sizes = {
    horiz: { w: W * 2 + gap + frame, h: H + frame },
    vert: { w: W + frame, h: H * 2 + gap + frame },
  };
  const fitScale = d => Math.min((vw - pad * 2) / sizes[d].w, (vh - pad * 2) / sizes[d].h);
  let dir = layout === 'auto' ? (fitScale('horiz') >= fitScale('vert') ? 'horiz' : 'vert') : layout;
  let s = fitScale(dir);
  if (scaleMode === 'entero' && s >= 2) s = Math.floor(s);
  s = Math.max(0.5, s);
  ds.classList.toggle('vert', dir === 'vert');
  ds.classList.toggle('horiz', dir === 'horiz');
  const w = sizes[dir].w * s, h = sizes[dir].h * s;
  ds.style.transform = `scale(${s})`;
  ds.style.left = Math.round((vw - w) / 2) + 'px';
  ds.style.top = Math.round((vh - h) / 2) + 'px';
  document.documentElement.style.setProperty('--s', s);
  current = { scale: s, dir };
}
addEventListener('resize', fit);

// Coordenadas de pantalla (píxeles de consola) a partir de un evento del ratón
export function local(scr, e) {
  const r = scr.canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}

// Fundido a negro de las dos pantallas (como al cambiar de escena en el juego)
export function clear(ctx, color = '#000') { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
