// Música (56 pistas MP3 del ZIP) y efectos.
// IMPORTANTE: el ZIP no trae efectos de sonido; los efectos de aquí son SINTETIZADOS con WebAudio
// (provisionales, como en el HTML original) y se pueden sustituir por archivos en SFX_FILES.
import { settings, saveSettings } from '../core/settings.js';

// Pistas: nombre y bucle [inicio, fin] en segundos (datos del HTML original)
export const TRACK_GROUPS = ['Inicio', 'Partidos - Inazuma Eleven', 'Partidos - Inazuma Eleven 2', 'Rivales - Inazuma Eleven 2', 'Historia - Inazuma Eleven 2', 'Lugares - Inazuma Eleven 2', 'Jingles'];
export const TRACKS = {};
[
  ['Inicio', [
    ['title', 'Título - Inazuma Eleven', [0, 0]], ['title2', 'Título - Inazuma Eleven 2', [0, 0]],
    ['op00', 'Opening - Inazuma Eleven', null], ['op2', 'Opening - Inazuma Eleven 2', null], ['bg_end', 'Ending - Inazuma Eleven', null]]],
  ['Partidos - Inazuma Eleven', [
    ['m01', 'Partido 1', [3.5, 68.32]], ['m02', 'Partido 2', [0, 65.93]], ['m03', 'Partido 3', [5.05, 79.07]], ['m04', 'Partido 4', [4.29, 70.71]], ['m05', 'Partido 5', [0.28, 67.57]],
    ['p07', 'Ritmo rápido', [0, 50.37]], ['pb01', 'Contraataque - ¡Al rojo vivo!', [6.48, 77.59]], ['p01', 'Tema épico', [20.79, 93.93]],
    ['e01', 'Tensión', [0, 33.68]], ['d01', 'El centro de entrenamiento Osakaland', [0, 79.32]]]],
  ['Partidos - Inazuma Eleven 2', [
    ['p10', 'El poder del Raimon', [1.55, 76.9]], ['p11', 'Ataque relámpago', [9.93, 72.83]], ['p05', 'Cruzada gloriosa', [6.1, 94.58]],
    ['p06', 'Centro de entrenamiento', [6.77, 66.77]], ['p15', 'Tema de partido (P15)', [1.66, 93.1]]]],
  ['Rivales - Inazuma Eleven 2', [
    ['p04', 'Atronadora Royal Academy', [0, 76.6]], ['e07', 'Royal Academy', [0.25, 65.81]], ['p16', 'R. A. Redux - Supertécnicas milagrosas', [0, 84.48]],
    ['p12', 'Emperadores Oscuros - El campo del trueno', [1.45, 73.21]], ['e204', 'La sombra negra - Tema de Ray Dark', [0, 58.29]],
    ['p17', 'Géminis - El balón negro', [3.69, 62.77]], ['p18', 'Épsilon - Ira infernal', [14.64, 86.43]], ['p19', 'Génesis - El equipo G', [6, 81]],
    ['e211', 'Génesis - Los superhumanos', [7.3, 87.92]], ['e210', 'El poder de la Academia Alius', [12.8, 93.87]]]],
  ['Historia - Inazuma Eleven 2', [
    ['e201', 'Los sueños del Raimon', [0.09, 79]], ['e01b', 'El club de fútbol', [0, 50.53]], ['e205', '¡Vamos allá!', [0.23, 37.73]], ['e208', 'Alma de luchador', [0, 81.25]],
    ['e206', 'La amenaza del trueno', [4, 73.33]], ['e03', 'La última batalla', [0.23, 29.77]], ['e05', 'Terreno sagrado', [0.21, 73.73]], ['e202', 'Su Majestad', [0, 61.97]],
    ['e209', 'Tiempos difíciles', [0, 96.77]], ['e207', 'Sueños rotos', [0, 86.81]], ['e203', 'Axel y Julia - Un final feliz', [0, 89.46]],
    ['e212', 'El astro del balón - Versión para piano', [0, 56.49]], ['s201', 'El óvalo - Estadio', [0, 32]]]],
  ['Lugares - Inazuma Eleven 2', [
    ['m201', 'La Caravana Inazuma', [8.64, 79.55]], ['m205', 'La ciudad de Inazuma', [12, 71.52]], ['m206', 'Zona residencial - Una promesa solemne', [4.88, 74.59]],
    ['m207', '¡Hacia el infinito!', [9.7, 104.21]], ['m208', 'Hokkaido - Paraíso nevado', [0, 55.27]], ['m213', 'Okinawa - Fútbol bajo el sol', [6, 84]],
    ['m214', 'Osakaland', [12.41, 105.52]], ['m216', 'Royal Academy - Versión del juego', [0, 62.5]], ['m217', 'El bosque del monte Fuji', [0, 89.14]],
    ['m218', 'La base de la Academia Alius', [4.8, 76.8]]]],
  ['Jingles', [['j13', 'Gol', null], ['j01', 'Victoria', null], ['j07', 'Derrota', null]]],
].forEach(([group, list]) => list.forEach(([k, name, loop]) => { TRACKS[k] = { key: k, file: k + '.mp3', name, loop, group, jingle: group === 'Jingles' }; }));

// Rivales con tema propio en el juego
export const TEAM_THEMES = { 'Royal Academy': 'p04', 'Royal Academy Redux': 'p16', 'Emperadores Oscuros': 'p12', 'Tormenta de Géminis': 'p17',
  'Épsilon': 'p18', 'Épsilon Plus': 'p18', 'Génesis': 'p19', Caos: 'e210' };
const MATCH_POOL = ['m01', 'm02', 'm03', 'm04', 'm05', 'p10', 'p11', 'pb01'];

// Archivos de efectos (vacío: el ZIP no trae ninguno). Ej.: { whistle: 'assets/sfx/silbato.mp3' }
export const SFX_FILES = {};

let ctx = null, musicGain = null, sfxGain = null, analyser = null, cur = null, curKey = null;
const buffers = {};

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.connect(analyser);
  sfxGain = ctx.createGain(); sfxGain.connect(analyser);
  applyVolumes();
  return ctx;
}
// Pestaña oculta: el audio se detiene (el partido también se pausa) y vuelve al mostrarla
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});

export function applyVolumes() {
  if (!ctx) return;
  musicGain.gain.value = 0.6 * settings.musicVol;
  sfxGain.gain.value = 0.7 * settings.sfxVol;
}
export function setVolume(kind, v) {
  if (kind === 'music') settings.musicVol = v; else settings.sfxVol = v;
  saveSettings(); applyVolumes();
}

function load(key, url) {
  if (buffers[key]) return buffers[key];
  return (buffers[key] = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); })
    .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).catch(e => { delete buffers[key]; throw e; }));
}
// Memoria: cada pista decodificada ocupa ~28 MB (48 kHz, estéreo, 32 bits). Se conservan la que suena y
// las MAX_MUSIC más recientes; los jingles (2-7 s) se quedan siempre. La que suena no se pierde aunque
// salga de la caché: el reproductor mantiene su propia referencia.
const MAX_MUSIC = 3;
const recent = [];
function remember(key) {
  if (TRACKS[key].jingle) return;
  const i = recent.indexOf(key); if (i >= 0) recent.splice(i, 1);
  recent.push(key);
  while (recent.length > MAX_MUSIC) {
    const old = recent.find(k => k !== curKey && k !== key);
    if (!old) break;
    recent.splice(recent.indexOf(old), 1);
    delete buffers[old];
  }
}
const loadTrack = key => { remember(key); return load(key, 'assets/audio/' + TRACKS[key].file); };

export async function play(key, opts = {}) {
  if (!ctx || !TRACKS[key]) return;
  if (key === curKey && cur && !opts.restart) return;
  stop(0.4);
  curKey = key;
  let buf; try { buf = await loadTrack(key); } catch (_) { if (curKey === key) curKey = null; return; }
  if (curKey !== key) return;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  const L = TRACKS[key].loop;
  if (L && !opts.once) { src.loop = true; src.loopStart = L[0]; src.loopEnd = L[1] || buf.duration; }
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.4);
  src.connect(g).connect(musicGain); src.start();
  src.onended = () => { if (cur && cur.src === src) { cur = null; curKey = null; } };
  cur = { src, g, key, started: ctx.currentTime };
}
export function stop(fade = 0.3) {
  if (!cur || !ctx) { curKey = null; return; }
  const { src, g } = cur; cur = null; curKey = null;
  g.gain.cancelScheduledValues(ctx.currentTime);
  g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
  try { src.stop(ctx.currentTime + fade + 0.05); } catch (_) {}
}
// Música de partido: la del rival si tiene tema propio; si no, la indicada o una al azar
export function matchMusic(rival, key) {
  if (rival && settings.teamThemes && TEAM_THEMES[rival]) key = TEAM_THEMES[rival];
  if (!key) key = MATCH_POOL[Math.floor(Math.random() * MATCH_POOL.length)];
  play(key);
  return key;
}
// Jingle corto encima de la música (gol, victoria...): baja la música mientras suena
export async function jingle(key) {
  if (!ctx || !TRACKS[key]) return;
  let buf; try { buf = await loadTrack(key); } catch (_) { return; }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = 0.9;
  const c = cur;
  if (c) { c.g.gain.setTargetAtTime(0.25, ctx.currentTime, 0.1); setTimeout(() => { if (cur === c) c.g.gain.setTargetAtTime(1, ctx.currentTime, 0.3); }, buf.duration * 1000); }
  src.connect(g).connect(musicGain); src.start();
}

/* ---------- Efectos SINTETIZADOS (provisionales: no hay efectos en el ZIP) ---------- */
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, dur, peak, t = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), T = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(f1, T + dur);
  env(g, T, 0.005, dur, peak); o.connect(g).connect(sfxGain); o.start(T); o.stop(T + dur + 0.05);
}
function hiss(freq, q, dur, peak, t = 0, sweep) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), T = ctx.currentTime + t;
  s.buffer = noise(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, T); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, T + dur);
  env(g, T, Math.min(0.08, dur / 3), dur, peak); s.connect(f).connect(g).connect(sfxGain); s.start(T); s.stop(T + dur + 0.1);
}
const FX = {
  kick: () => { tone('sine', 160, 50, 0.12, 0.9); hiss(1800, 1, 0.05, 0.4); },
  pass: () => { tone('sine', 220, 90, 0.08, 0.5); hiss(2200, 1.5, 0.04, 0.25); },
  tackle: () => { hiss(500, 0.8, 0.22, 0.6); tone('triangle', 120, 60, 0.15, 0.5); },
  whiff: () => hiss(900, 0.7, 0.18, 0.3, 0, 300),
  whistle: () => { for (const t of [0, 0.22]) { tone('sine', 2850, 2750, 0.16, 0.25, t); tone('sine', 3050, 2950, 0.16, 0.12, t); } },
  whistleEnd: () => { [0, 0.25, 0.5].forEach(t => tone('sine', 2850, 2750, t === 0.5 ? 0.6 : 0.16, 0.25, t)); },
  save: () => { tone('sine', 110, 55, 0.2, 0.9); hiss(400, 0.6, 0.18, 0.4); },
  tech: () => { hiss(300, 0.9, 0.7, 0.5, 0, 3200); tone('sawtooth', 110, 440, 0.6, 0.12); },
  goal: () => { hiss(1200, 0.4, 2.6, 0.5); hiss(700, 0.5, 2.2, 0.35, 0.1); },
  cursor: () => tone('square', 1200, 1100, 0.03, 0.08),
  ok: () => { tone('square', 880, 880, 0.04, 0.1); tone('square', 1320, 1320, 0.06, 0.1, 0.045); },
  back: () => tone('square', 660, 440, 0.07, 0.1),
  buzz: () => tone('square', 140, 120, 0.12, 0.12),
  reveal: () => { tone('triangle', 520, 1040, 0.25, 0.25); tone('sine', 780, 1560, 0.3, 0.15, 0.05); },
  coin: () => { tone('square', 1320, 1320, 0.05, 0.08); tone('square', 1760, 1760, 0.08, 0.08, 0.05); },
};
export function sfx(name) {
  if (!ctx || settings.sfxVol <= 0) return;
  const file = SFX_FILES[name];
  if (file) {
    load('sfx:' + name, file).then(buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(sfxGain); s.start(); }).catch(() => {});
    return;
  }
  if (FX[name]) { try { FX[name](); } catch (_) {} }
}

// Diagnóstico: nivel de señal a la salida (para comprobar que de verdad suena algo)
export function level() {
  if (!analyser) return 0;
  const d = new Uint8Array(analyser.fftSize); analyser.getByteTimeDomainData(d);
  let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128));
  return m / 128;
}
export const status = () => ({ state: ctx ? ctx.state : 'sin iniciar', track: curKey, decoded: Object.keys(buffers).length, time: ctx ? +ctx.currentTime.toFixed(2) : 0 });
export const current = () => curKey;
