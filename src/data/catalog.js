// Catálogo del juego (data/game.json, extraído sin cambios del index.html original).
import { VERSION } from '../version.js';
export let GAME = null;
const byId = {};

export async function loadCatalog(data) {
  if (data) GAME = data;
  else {
    const r = await fetch('data/game.json?v=' + VERSION);   // ?v=: la caché no sirve datos de otra versión
    if (!r.ok) throw new Error('No se pudo cargar data/game.json (' + r.status + ')');
    GAME = await r.json();
  }
  for (const p of GAME.players) {
    byId[p.id] = p;
    p.full = p.name;
    // Mote oficial del juego (Mark, Axel...) para el campo; el nombre completo queda en p.full
    p.short = p.nick ? p.nick + ((p.full.match(/ \((IE2|IE3|Oscuro)\)$/) || [''])[0]) : p.full;
  }
  return GAME;
}

export const PLAYER = id => byId[id];
// Entradas que no son del juego: el HTML original añadió un jugador propio («Karl Kappa (Papi Gavi)»,
// marcado special/anyRole). No se muestra en ningún sitio y no cuenta en los totales.
export const isAuthentic = p => !p.special && !p.anyRole;
export const TECH = id => GAME.techniques[String(id)];
export const TEAM = key => GAME.teams.find(t => t.key === key);
export const EVO = id => GAME.evo[String(id)];

export const ROLES = ['POR', 'DEF', 'MED', 'DEL'];
export const ROLE_LABEL = { POR: 'Portero', DEF: 'Defensa', MED: 'Centrocampista', DEL: 'Delantero' };
export const ROLE_SHORT = { POR: 'PT', DEF: 'DF', MED: 'CC', DEL: 'DL' };
export const ELEM_LABEL = { fuego: 'Fuego', viento: 'Viento', bosque: 'Bosque', 'montaña': 'Montaña', neutro: '-' };
export const ELEM_CSS = { fuego: 'fuego', viento: 'viento', bosque: 'bosque', 'montaña': 'montana', neutro: '' };
export const TYPE_LABEL = { tiro: 'Tiro', regate: 'Regate', bloqueo: 'Bloqueo', parada: 'Parada' };
export const STAT_KEYS = ['tiro', 'fisico', 'control', 'defensa', 'rapidez', 'aguante'];
export const STAT_LABEL = { tiro: 'Tiro', fisico: 'Físico', control: 'Control', defensa: 'Defensa', rapidez: 'Rapidez', aguante: 'Aguante' };

// Equipos de la historia por juego, en el orden de los datos
export const storyTeams = kind => GAME.teams.filter(t => t.kind === kind);

// Referencia de sprite de un jugador de la colección (equipación Raimon): cNN.png, fila
export const collRef = pd => pd && pd.cs ? { file: 'c' + String(pd.cs[0]).padStart(2, '0') + '.png', row: pd.cs[1] } : null;
// Retrato que corresponde a una hoja: cNN → fNN, rNN → qNN
export const faceFile = file => file.replace(/^c/, 'f').replace(/^r/, 'q');
