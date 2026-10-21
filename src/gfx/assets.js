// Carga de imágenes (hojas de sprites, retratos, interfaz) bajo demanda, con caché.
import { faceFile } from '../data/catalog.js';

const cache = new Map();
const failed = new Set();
export function image(path) {
  if (!cache.has(path)) cache.set(path, new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => { cache.delete(path); failed.add(path); rej(new Error('No se pudo cargar ' + path)); };
    i.src = path;
  }));
  return cache.get(path);
}
export const sprite = file => image('assets/sprites/' + file);
export const ui = name => image('assets/ui/' + name + (name.includes('.') ? '' : '.png'));
export const crestPath = id => 'assets/ui/crest' + (id || 1) + '.png';
export const failures = () => [...failed];

// Imágenes ya cargadas (para dibujar sin esperar en el bucle)
const ready = new Map();
export function readyImage(path) {
  if (ready.has(path)) return ready.get(path);
  ready.set(path, null);
  image(path).then(i => ready.set(path, i)).catch(() => {});
  return null;
}
export const readyUi = name => readyImage('assets/ui/' + name + (name.includes('.') ? '' : '.png'));
export const readyCrest = id => readyImage(crestPath(id));

/* ---------- Equipación propia: recolorea la camiseta amarilla y las mangas/pantalón azules del Raimon ---------- */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
// Colores exactos del kit Raimon en las hojas cNN (tomados del HTML original)
const KIT_A = [[213, 180, 16], [164, 131, 16]];
const KIT_B = [[57, 82, 123], [74, 131, 172], [57, 131, 197], [65, 65, 139], [57, 82, 139], [74, 106, 189], [41, 98, 123]];
function kitMap(kit) {
  const m = new Map(), A = hex(kit.a), B = hex(kit.b);
  const put = (src, tgt, ref) => src.forEach(s => {
    const k = lum(s) / ref, o = tgt.map(v => Math.max(0, Math.min(255, Math.round(v * k + (k > 1 ? (k - 1) * 60 : 0)))));
    m.set((s[0] << 16) | (s[1] << 8) | s[2], o);
  });
  put(KIT_A, A, lum(KIT_A[0])); put(KIT_B, B, lum([57, 131, 197]));
  return m;
}
function recolor(g, w, y0, kit) {
  const map = kitMap(kit), y = y0 + 20, h = 28, d = g.getImageData(0, y, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const o = map.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]);
    if (o) { p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; }
  }
  g.putImageData(d, 0, y);
}

// Hoja del partido: una fila (47 fotogramas de 48×48) por jugador, en el orden recibido
export async function matchSheet(refs) {
  const imgs = await Promise.all(refs.map(r => sprite(r.file)));
  const w = imgs[0].width;
  const c = document.createElement('canvas');
  c.width = w; c.height = refs.length * 48;
  const g = c.getContext('2d', { willReadFrequently: true });
  refs.forEach((r, k) => { g.drawImage(imgs[k], 0, r.row * 48, w, 48, 0, k * 48, w, 48); if (r.kit) recolor(g, w, k * 48, r.kit); });
  return c;
}

// Retrato 64×64 del juego en un <canvas> (para la interfaz DOM)
export function faceCanvas(ref, size = 64, cls = 'pix') {
  const c = document.createElement('canvas');
  c.width = c.height = 64; c.className = cls;
  c.style.width = c.style.height = size + 'px';
  if (ref) sprite(faceFile(ref.file)).then(i => c.getContext('2d').drawImage(i, 0, ref.row * 64, 64, 64, 0, 0, 64, 64)).catch(() => {});
  return c;
}
// Muñeco (primer fotograma, de frente) en un <canvas>
export function bodyCanvas(ref, size = 48, kit) {
  const c = document.createElement('canvas');
  c.width = c.height = 48; c.className = 'pix';
  c.style.width = c.style.height = size + 'px';
  if (ref) sprite(ref.file).then(i => { const g = c.getContext('2d', { willReadFrequently: !!kit }); g.drawImage(i, 0, ref.row * 48, 48, 48, 0, 0, 48, 48); if (kit) recolor(g, 48, 0, kit); }).catch(() => {});
  return c;
}
// Retrato listo para dibujar en un canvas del juego (null mientras carga)
export function readyFace(ref) {
  return ref ? readyImage('assets/sprites/' + faceFile(ref.file)) : null;
}
