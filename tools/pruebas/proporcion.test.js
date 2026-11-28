'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('./cargar.js');
const P = require('../../proporcion.js');
const casi = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, `${a} != ${b}`);

test('Van de Graaf: interior y superior valen 1/9, exterior e inferior 2/9, la caja 2/3', () => {
  const r = P.calcular({ formato: '14x21', canon: 'vdg' });
  casi(r.margenes.interior, 140 / 9); casi(r.margenes.exterior, 280 / 9);
  casi(r.margenes.superior, 210 / 9); casi(r.margenes.inferior, 420 / 9);
  casi(r.caja.ancho, 140 * 2 / 3); casi(r.caja.alto, 210 * 2 / 3);
  casi(r.proporcionCaja, r.proporcionPagina);   // la caja conserva la proporción de la página
  casi(r.areaPct, 100 * 4 / 9, 1e-6);
});

test('áurea: la caja ocupa 1/φ y el exterior es φ veces el interior', () => {
  const r = P.calcular({ formato: 'a5', canon: 'aurea' });
  casi(r.caja.ancho, 148 / P.PHI, 1e-6); casi(r.caja.alto, 210 / P.PHI, 1e-6);
  casi(r.margenes.exterior / r.margenes.interior, P.PHI, 1e-9);
  casi(r.margenes.inferior / r.margenes.superior, P.PHI, 1e-9);
  casi(r.proporcionCaja, r.proporcionPagina, 1e-9);
});

test('medidas a mano, con coma y sin formato; canon desconocido cae en Van de Graaf', () => {
  const r = P.calcular({ formato: 'otro', ancho: '15,5', alto: '23', canon: 'x' });
  assert.equal(r.error, undefined);
  assert.equal(r.ancho, 155); assert.equal(r.alto, 230);   // a mano se carga en cm
  assert.equal(r.canon, 'vdg');
  assert.equal(P.calcular({ formato: 'otro', ancho: '', alto: '' }).error, 'Cargá el ancho y el alto de la página.');
  assert.equal(P.calcular().error, 'Cargá el ancho y el alto de la página.');
});

test('renglones: los que entran en la caja y la caja recortada a renglones enteros', () => {
  const r = P.calcular({ formato: '14x21', canon: 'vdg', corpo: '11', interlinea: '15' });
  assert.equal(r.lineas, Math.floor(140 / (15 * P.PT)));
  casi(r.altoAjustado + r.sobra, r.caja.alto, 1e-9);
  assert.ok(r.sobra >= 0 && r.sobra < r.renglon);
  assert.ok(r.caracteresRenglon > 20);
  const s = P.calcular({ formato: '14x21', canon: 'vdg' });
  assert.equal(s.lineas, 0); assert.equal(s.sobra, 0); assert.equal(s.caracteresRenglon, 0);
});

test('doble página: verso en espejo y seis diagonales', () => {
  const d = P.doble(P.calcular({ formato: '14x21', canon: 'vdg' }));
  assert.equal(d.ancho, 280); assert.equal(d.alto, 210);
  casi(d.verso.caja.x, 280 / 9); casi(d.recto.caja.x, 140 + 140 / 9);
  assert.equal(d.diagonales.length, 6);
});

test('catálogos: formatos con alto ≥ ancho, canon por id', () => {
  P.FORMATOS.forEach(f => assert.ok(f.alto >= f.ancho && P.formatoPorId(f.id) === f));
  assert.equal(P.formatoPorId('zzz'), undefined);
  assert.equal(P.canonPorId('aurea').id, 'aurea');
  assert.equal(P.r1(1.26), 1.3);
  assert.equal(P.calcular(P.EJEMPLO).error, undefined);
});
