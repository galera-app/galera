'use strict';
// Regresiones del lector de números (num.js), como propiedades: cada prueba lleva la versión del arreglo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Num, raiz } = require('./cargar.js');
const { propiedad, g } = require('./propiedad.js');

const cifras = (min, max) => g.texto('0123456789', min, max);
// Agrupa un entero con puntos de miles, como se escribe en Argentina.
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

test('v26: en la paginación (y en todos los simuladores) 4.6 y 4,6 valen lo mismo', () => {
  // Un decimal cuya parte decimal NO tiene tres cifras no es ambiguo: con punto o con coma da el mismo número.
  propiedad(g.tupla(g.entero(0, 99999), g.unoDe(cifras(1, 2), cifras(4, 6)), g.booleano()), ([ent, dec, neg]) => {
    const s = (neg ? '-' : '') + ent + '.' + dec, c = (neg ? '-' : '') + ent + ',' + dec;
    assert.equal(Num.parse(s), Num.parse(c), `${s} contra ${c}`);
    assert.equal(Num.parse(s), Number(s));
  }, { n: 1000 });
});

test('v170: «0.» seguido de tres cifras es un decimal, no miles (0.125 vale 0,125)', () => {
  propiedad(g.tupla(cifras(3, 3), g.booleano()), ([dec, neg]) => {
    const s = (neg ? '-' : '') + '0.' + dec;
    assert.equal(Num.parse(s), Number(s), s);
    assert.ok(Math.abs(Num.parse(s)) < 1, s);
  }, { n: 500 });
  // Y lo mismo si el primer grupo arranca con cero aunque tenga más cifras (no es una forma de escribir miles).
  propiedad(g.tupla(g.entero(0, 99), cifras(3, 3)), ([a, dec]) => {
    const s = '0' + a + '.' + dec;
    assert.equal(Num.parse(s), Number(s), s);
  }, { n: 300 });
});

test('v170: los miles siguen siendo miles (1.250, 18.000, 1.000.000), con o sin coma decimal', () => {
  propiedad(g.tupla(g.entero(1000, 999999999), g.unoDe(g.constante(''), cifras(1, 2)), g.booleano()), ([n, dec, neg]) => {
    const s = (neg ? '-' : '') + miles(n) + (dec ? ',' + dec : '');
    const esperado = (neg ? -1 : 1) * Number(n + (dec ? '.' + dec : ''));
    assert.equal(Num.parse(s), esperado, s);
    // con $, %, espacios: igual
    assert.equal(Num.parse('$ ' + s + ' %'), esperado, s);
  }, { n: 1000 });
});

test('v170: Num.parse nunca da NaN ni Infinity, entre lo que entre', () => {
  propiedad(g.unoDe(g.cualquiera(2), g.texto('0123456789.,-$% e', 0, 14)), v => {
    const r = Num.parse(v);
    assert.ok(Number.isFinite(r), `parse(${JSON.stringify(v)}) = ${r}`);
  }, { n: 2000 });
});

// El planificador descargable trae su propia copia de Num (es un archivo suelto que se baja): tiene que leer igual que num.js.
test('v170: la copia de Num del planificador descargable lee igual que num.js', () => {
  const html = fs.readFileSync(path.join(raiz, 'libro', 'planificador-de-libros.html'), 'utf8');
  const i = html.indexOf('const Num = (() => {');
  assert.ok(i > 0, 'no encontré la copia de Num en libro/planificador-de-libros.html');
  const fin = html.indexOf('})();', i) + 5;
  const copia = vm.runInNewContext(html.slice(i, fin) + '\nNum', {});
  propiedad(g.unoDe(g.texto('0123456789.,', 1, 12), g.texto('0123456789.,-$% ', 0, 14), g.cualquiera(1)), v => {
    const a = copia.parse(v), b = Num.parse(v);
    assert.ok(Object.is(a, b), `parse(${JSON.stringify(v)}): descargable ${a}, num.js ${b}`);
  }, { n: 3000 });
});
