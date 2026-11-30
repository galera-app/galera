'use strict';
// El ayudante de pruebas de propiedad (propiedad.js): repetible con la misma semilla, achica el caso que falla y lo informa.
const test = require('node:test');
const assert = require('node:assert/strict');
const { propiedad, g, azar } = require('./propiedad.js');

test('propiedad.js: la misma semilla da la misma secuencia', () => {
  const a = azar(42), b = azar(42), c = azar(43);
  const xa = Array.from({ length: 20 }, () => a()), xb = Array.from({ length: 20 }, () => b()), xc = Array.from({ length: 20 }, () => c());
  assert.deepEqual(xa, xb);
  assert.notDeepEqual(xa, xc);
  xa.forEach(x => assert.ok(x >= 0 && x < 1));
});

test('propiedad.js: entero, texto, lista y objeto respetan sus límites', () => {
  propiedad(g.objeto({ n: g.entero(-5, 5), s: g.texto('ab', 2, 4), xs: g.lista(g.entero(0, 3), 1, 3), d: g.decimal(0, 10, 2) }), o => {
    assert.ok(Number.isInteger(o.n) && o.n >= -5 && o.n <= 5);
    assert.ok(/^[ab]{2,4}$/.test(o.s));
    assert.ok(o.xs.length >= 1 && o.xs.length <= 3 && o.xs.every(x => x >= 0 && x <= 3));
    assert.ok(o.d >= 0 && o.d <= 10 && Math.abs(Math.round(o.d * 100) - o.d * 100) < 1e-6);
  }, { n: 500 });
});

test('propiedad.js: una propiedad falsa informa la semilla y un caso mínimo', () => {
  let err;
  try { propiedad(g.lista(g.entero(0, 1000), 0, 20), xs => xs.every(x => x < 500), { n: 200, semilla: 7 }); } catch (e) { err = e; }
  assert.ok(err, 'tenía que fallar');
  assert.match(err.message, /semilla 7/);
  assert.match(err.message, /GALERA_SEMILLA=7/);
  // Achicada: una lista de un solo número, y el número lo más chico posible que sigue fallando.
  assert.equal(err.caso.length, 1);
  assert.ok(err.caso[0] >= 500 && err.caso[0] <= 1000);
  assert.ok(err.caso[0] < 520, 'achicó el número: ' + err.caso[0]);
});

test('propiedad.js: cualquiera() genera basura variada sin tirar', () => {
  const vistos = new Set();
  propiedad(g.cualquiera(3), v => { vistos.add(Array.isArray(v) ? 'lista' : v === null ? 'null' : typeof v); }, { n: 400 });
  for (const t of ['lista', 'null', 'object', 'string', 'number', 'boolean', 'undefined']) assert.ok(vistos.has(t), 'no generó ' + t);
});
