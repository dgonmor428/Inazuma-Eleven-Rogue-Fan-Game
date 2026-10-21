// Opciones del menú principal (solo las que funcionan). Se definen aquí para evitar
// dependencias circulares entre escenas.
import { go } from '../core/scenes.js';
import { Jukebox } from './jukebox.js';
import { Settings } from './settings.js';
import { Info } from './info.js';
import { Friendly } from './friendly.js';
import { RunMenu } from './run.js';
import { loadRun } from '../game/run.js';

export const MENU_ITEMS = () => [
  { id: 'run', label: 'Modo roguelike', badge: loadRun() ? 'continuar' : '', desc: 'Recorre la historia con vidas y mejoras.', ill: 'ill03', go: () => go(RunMenu) },
  { id: 'friendly', label: 'Partido amistoso', desc: 'Raimon o cualquier equipo contra un rival.', ill: 'ill05', go: () => go(Friendly) },
  { id: 'music', label: 'Sala de música', desc: 'Escucha las 56 pistas originales.', ill: 'ill15', go: () => go(Jukebox) },
  { id: 'settings', label: 'Ajustes', desc: 'Volumen, pantallas, partido y controles.', ill: 'bg_team', go: () => go(Settings) },
  { id: 'info', label: 'Información', desc: 'Recursos auténticos usados y los que faltan.', ill: 'ill31', go: () => go(Info) },
];
