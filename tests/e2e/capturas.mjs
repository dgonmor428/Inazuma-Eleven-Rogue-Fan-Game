// Capturas de todas las pantallas para revisión visual (no es una prueba automática).
// Uso:  node tests/e2e/capturas.mjs   → tests/e2e/salida/pantalla_*.png
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { start } from '../../server.js';

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, 'salida');
mkdirSync(OUT, { recursive: true });
const exe = [process.env.NAVEGADOR, 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find(p => existsSync(p));
const srv = await start({ port: 0, dir: join(here, '..', '..'), quiet: true });
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--mute-audio'] });
const page = await (await browser.newContext()).newPage();
await page.setViewportSize({ width: 1600, height: 900 });
await page.goto(srv.url); await page.waitForFunction(() => document.getElementById('boot').hidden);
const shot = async name => { await page.waitForTimeout(450); await page.screenshot({ path: join(OUT, `pantalla_${name}.png`) }); };
const key = async (k, ms = 250) => { await page.keyboard.press(k); await page.waitForTimeout(ms); };
await shot('titulo');
await key('Enter', 400); await shot('menu');
const MENU = ['Modo roguelike', 'Partido amistoso', 'Gacha', 'Plantilla', 'Sala de música', 'Ajustes', 'Información'];
const menuItem = async n => {   // vuelve al menú principal y pulsa la opción por su texto
  for (let i = 0; i < 4 && !(await page.locator('#scrBot .bar').innerText()).includes('MENÚ PRINCIPAL'); i++) await key('Escape', 300);
  await page.locator('#scrBot .btn', { hasText: MENU[n] }).first().click(); await page.waitForTimeout(400);
};
// orden del menú: 0 roguelike, 1 amistoso, 2 gacha, 3 plantilla, 4 música, 5 ajustes, 6 información
await key('Enter'); await shot('roguelike');
await key('Enter'); await shot('roguelike_preparacion');
await key('Escape'); await key('Escape'); await page.waitForTimeout(200);
await menuItem(1); await shot('amistoso');
await key('ArrowUp'); await key('ArrowUp'); await key('ArrowUp'); await key('ArrowUp'); await key('ArrowUp');
await key('Enter'); await key('ArrowDown'); await key('ArrowDown'); await shot('selector');
await key('Escape'); await key('ArrowDown'); await key('Enter'); await shot('alineacion');
await key('Escape'); await key('Escape');
await menuItem(2); await shot('gacha');
await key('Escape'); await menuItem(3); await shot('plantilla');
await key('Escape'); await menuItem(4); await shot('musica');
await key('Escape'); await menuItem(5); await shot('ajustes');
await key('Escape'); await menuItem(6); await shot('informacion');
await browser.close(); srv.server.close();
console.log('Capturas en', OUT);
