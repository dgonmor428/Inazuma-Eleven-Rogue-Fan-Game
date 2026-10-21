// Pruebas del guardado: un dato dañado no se pierde, se copia una sola vez y se repara;
// si no se puede copiar (almacenamiento lleno), el original no se toca.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

class FakeStorage {
  constructor() { this.m = new Map(); this.full = false; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  keys() { return [...this.m.keys()]; }
}
const fake = new FakeStorage();
Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true, writable: true });
const storage = await import('../src/core/storage.js');

beforeEach(() => { fake.m.clear(); fake.full = false; storage.takeProblems(); });

test('un dato correcto se lee tal cual', () => {
  storage.save('equipo', { formation: '1-2-1-1', lineup: [1, 2, 3, 4, 5] });
  assert.deepEqual(storage.load('equipo', {}), { formation: '1-2-1-1', lineup: [1, 2, 3, 4, 5] });
  assert.equal(storage.hasProblems(), false);
});

test('un dato dañado se copia UNA vez, se repara y se avisa', () => {
  fake.setItem('ie3ds.equipo', '{roto');
  const def = { formation: '1-2-1-1', lineup: [1, 3, 2, 6, 10] };
  for (let i = 0; i < 200; i++) assert.deepEqual(storage.load('equipo', def), def);   // 200 lecturas (antes: 200 copias)
  const copies = fake.keys().filter(k => k.includes('.danado.'));
  assert.equal(copies.length, 1);
  assert.equal(fake.getItem(copies[0]), '{roto');                       // el original se conserva
  assert.deepEqual(JSON.parse(fake.getItem('ie3ds.equipo')), def);      // la clave queda reparada
  const p = storage.takeProblems();
  assert.equal(p.length, 1); assert.equal(p[0].key, 'equipo'); assert.equal(p[0].copy, copies[0]);
  assert.equal(storage.hasProblems(), false);
});

test('si no se puede copiar, no se toca el original', () => {
  fake.m.set('ie3ds.ajustes', 'no es json');
  fake.full = true;
  assert.deepEqual(storage.load('ajustes', { a: 1 }), { a: 1 });
  assert.equal(fake.getItem('ie3ds.ajustes'), 'no es json');
  const p = storage.takeProblems();
  assert.equal(p.length, 1); assert.equal(p[0].copy, null);
});

test('valores que no son objetos cuentan como dañados', () => {
  fake.m.set('ie3ds.amistoso', '42');
  assert.deepEqual(storage.load('amistoso', { a: 'Raimon' }), { a: 'Raimon' });
  assert.equal(storage.takeProblems().length, 1);
});
