// Guardado en localStorage con protección: si un dato está dañado no se pierde.
// Se copia UNA vez a «<clave>.danado.<fecha>», y solo si la copia se pudo guardar se repara la clave
// con el valor por defecto. El aviso al jugador lo muestra el gestor de escenas (hasProblems/takeProblems).
const PREFIX = 'ie3ds.';
const problems = [];
const seenBad = new Map();   // clave → texto dañado ya tratado en esta sesión

export function load(key, fallback) {
  let raw = null;
  try { raw = localStorage.getItem(PREFIX + key); } catch (_) { return clone(fallback); }
  if (raw == null) return clone(fallback);
  try {
    const v = JSON.parse(raw);
    if (v === null || typeof v !== 'object') throw new Error('formato');
    return v;
  } catch (_) {
    if (seenBad.get(key) !== raw) {
      seenBad.set(key, raw);
      const copy = PREFIX + key + '.danado.' + Date.now();
      let copied = false;
      try { localStorage.setItem(copy, raw); copied = true; } catch (_) {}
      // Reparación: el valor por defecto (o, si no hay, se quita la clave; «null» contaría otra vez como dañado)
      if (copied) { try { if (fallback == null) localStorage.removeItem(PREFIX + key); else localStorage.setItem(PREFIX + key, JSON.stringify(fallback)); } catch (_) {} }
      problems.push({ key, copy: copied ? copy : null });
    }
    return clone(fallback);
  }
}

export function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; }
  catch (_) { return false; }
}

export function remove(key) { try { localStorage.removeItem(PREFIX + key); } catch (_) {} }

// Avisos de datos dañados encontrados (se muestran una vez)
export const hasProblems = () => problems.length > 0;
export function takeProblems() { return problems.splice(0); }

const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
