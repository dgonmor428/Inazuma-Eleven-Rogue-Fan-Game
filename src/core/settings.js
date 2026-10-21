import { load, save } from './storage.js';

const DEFAULTS = {
  version: 1,
  layout: 'auto',        // auto | horiz | vert
  scale: 'entero',       // entero | ajustar
  musicVol: 0.8,
  sfxVol: 0.8,
  teamThemes: true,      // los rivales con tema propio suenan con su música
  minutes: 4,            // duración total del partido (dos partes)
  difficulty: 'medio',   // facil | medio | dificil
  control: 'teclado',    // teclado | raton
  techMode: 'boton',     // boton | auto
  slowmo: true,
  autoSwitch: true,
};

export const settings = Object.assign({}, DEFAULTS, load('ajustes', {}));
export function saveSettings() { save('ajustes', settings); }
export function resetSettings() { Object.assign(settings, DEFAULTS); saveSettings(); }
