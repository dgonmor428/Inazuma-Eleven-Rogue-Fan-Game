// Las mismas pruebas E2E, pero contra el build de producción (dist/). Antes: npm run build
process.env.E2E_DIR = 'dist';
await import('./recorrido.mjs');
