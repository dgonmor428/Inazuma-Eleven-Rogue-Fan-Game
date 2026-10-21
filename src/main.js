// Arranque: fuente, datos y primera escena.
import { fit, setLayout } from './core/console.js';
import { settings } from './core/settings.js';
import { go, start, showError } from './core/scenes.js';
import { loadCatalog } from './data/catalog.js';
import { loadFont } from './gfx/pixel.js';
import { ui } from './gfx/assets.js';
import { Title } from './scenes/title.js';

async function boot() {
  setLayout(settings.layout, settings.scale);
  fit();
  await Promise.all([loadFont(), loadCatalog(), ui('bg_title'), ui('logo_rogue'), ui('emblem')]);
  document.getElementById('boot').hidden = true;
  start();
  go(Title);
}
boot().catch(e => { console.error(e); showError(e); });

// Acceso para depurar desde la consola del navegador
window.__ie = { settings };
