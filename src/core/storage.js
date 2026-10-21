// Guardado en localStorage con protección: si un dato está dañado no se borra,
// se aparta a una copia «.danado.<fecha>» y se avisa al jugador.
const PREFIX = 'ie3ds.';
const problems = [];

export function load(key, fallback) {
  let raw = null;
  try { raw = localStorage.getItem(PREFIX + key); } catch (_) { return clone(fallback); }
  if (raw == null) return clone(fallback);
  try {
    const v = JSON.parse(raw);
    if (v === null || typeof v !== 'object') throw new Error('formato');
    return v;
  } catch (_) {
    const copy = PREFIX + key + '.danado.' + Date.now();
    try { localStorage.setItem(copy, raw); } catch (_) {}
    problems.push({ key, copy });
    return clone(fallback);
  }
}

export function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; }
  catch (_) { return false; }
}

export function remove(key) { try { localStorage.removeItem(PREFIX + key); } catch (_) {} }

// Avisos de datos dañados encontrados al cargar (se muestran una vez)
export function takeProblems() { return problems.splice(0); }

const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
