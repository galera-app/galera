'use strict';
// Validador de ISBN y EAN (isbn.js). Reglas: ISO 2108 y el Manual del usuario del ISBN (Agencia Internacional, 7.ª ed.).
// Los ISBN de libros son reales y se pueden verificar en cualquier catálogo (Open Library, la CAL, la BNE).
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../../isbn.js');
const R = require('../../isbn-rangos.js');

const LIBROS = [
  // [como se escribe, con guiones, ISBN-10, ISBN-13, zona]
  ['9789877382570', '978-987-738-257-0', '9877382571', '9789877382570', 'Argentina'],        // Cortázar, Rayuela (Alfaguara, 2016)
  ['950042309X', '950-04-2309-X', '950042309X', '9789500423090', 'Argentina'],              // Borges, El Aleph (Emecé, 2009)
  ['978-950-04-2844-6', '978-950-04-2844-6', '950042844X', '9789500428446', 'Argentina'],    // Borges, Ficciones (Emecé, 2006)
  ['9789500728249', '978-950-07-2824-9', '9500728249', '9789500728249', 'Argentina'],        // García Márquez, Cien años de soledad (Sudamericana, 2010)
  ['950251307X', '950-25-1307-X', '950251307X', '9789502513072', 'Argentina'],              // Cien años de soledad (CEAL, 1985)
  ['9789875666481', '978-987-566-648-1', '9875666483', '9789875666481', 'Argentina'],        // Borges, El Aleph (Debolsillo, 2011)
  ['84-376-0457-5', '84-376-0457-5', '8437604575', '9788437604572', 'España'],               // Cortázar, Rayuela (Cátedra, 1984)
  ['9786070714863', '978-607-07-1486-3', '6070714865', '9786070714863', 'México'],           // Cien años de soledad (Diana, 2012)
  ['9683906044', '968-39-0604-4', '9683906044', '9789683906045', 'México'],                  // Borges, Ficciones (Alianza, México, 1991)
  ['0-306-40615-2', '0-306-40615-2', '0306406152', '9780306406157', 'Zona de habla inglesa'],  // el ejemplo clásico (Plenum, 1981)
  ['0-13-110362-8', '0-13-110362-8', '0131103628', '9780131103627', 'Zona de habla inglesa'],  // Kernighan y Ritchie, The C Programming Language
  ['978-3-16-148410-0', '978-3-16-148410-0', '316148410X', '9783161484100', 'Zona de habla alemana'],
];

test('libros reales: válidos, con guiones, conversión 10 ↔ 13 y zona', () => {
  for (const [e, g, i10, i13, zona] of LIBROS) {
    const r = I.analizar(e);
    assert.equal(r.valido, true, e);
    assert.equal(r.guiones, g, e);
    assert.equal(r.isbn10, i10, e);
    assert.equal(r.isbn13, i13, e);
    assert.equal(r.partes.zona, zona, e);
    assert.equal(r.tipo, I.limpiar(e).length === 10 ? 'isbn10' : 'isbn13', e);
  }
});

test('ISBN-10: pesos 10…2, mód 11, X cuando da 10 y 0 cuando da 11', () => {
  const c = I.control10('950042309');
  assert.deepEqual(c.pasos.map(p => p.peso), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  assert.equal(c.suma, 9 * 10 + 5 * 9 + 0 + 0 + 4 * 6 + 2 * 5 + 3 * 4 + 0 + 9 * 2);
  assert.equal(c.resto, c.suma % 11);
  assert.equal(c.control, 'X');
  assert.equal(I.control10('030640615').control, '2');
  assert.equal(I.control10('000000000').control, '0');      // resto 0 → 11 − 0 = 11 → 0
  // la suma con el control (peso 1) da múltiplo de 11
  for (const [, , i10] of LIBROS) {
    const v = [...i10].reduce((s, d, i) => s + (10 - i) * (d === 'X' ? 10 : +d), 0);
    assert.equal(v % 11, 0, i10);
  }
});

test('ISBN-13 / EAN-13: pesos 1 y 3 alternados, mód 10, 0 cuando da 10', () => {
  const c = I.control13('978987738257');
  assert.deepEqual(c.pasos.map(p => p.peso), [1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3]);
  assert.equal(c.suma, 150);
  assert.equal(c.control, '0');
  assert.equal(I.control13('978030640615').control, '7');
  assert.equal(I.control13('400638133393').control, '1');    // un EAN-13 cualquiera
});

test('control mal: dice cuál sería el correcto y no inventa el resto', () => {
  const r = I.analizar('978-950-07-2824-8');
  assert.equal(r.valido, false);
  assert.equal(r.dado, '8');
  assert.equal(r.correcto, '9');
  assert.equal(r.guiones, '978-950-07-2824-8');
  assert.equal(r.isbn13g, '978-950-07-2824-9');
  assert.equal(r.isbn10, '9500728249');
  assert.match(r.notas.join(' '), /tendría que ser 9/);
  const d = I.analizar('9500423091');
  assert.equal(d.valido, false);
  assert.equal(d.correcto, 'X');
  assert.equal(d.partes.control, '1');
  assert.equal(d.isbn10g, '950-04-2309-X');
  assert.equal(d.isbn13g, '978-950-04-2309-0');
});

test('979: sin ISBN-10; 979-0 es ISMN', () => {
  const r = I.analizar('979-10-90636-07-1');
  assert.equal(r.tipo, 'isbn13');
  assert.equal(r.isbn10, '');
  assert.equal(r.partes.zona, 'Francia');
  assert.equal(r.guiones, '979-10-90636-07-1');
  assert.match(r.notas[0], /979 no tienen ISBN-10/);
  const m = I.analizar('9790' + '00000000' + I.control13('979000000000').control);
  assert.match(m.notas[0], /ISMN/);
  assert.equal(I.a10('9791090636071'), null);
});

test('EAN-13 que no son libros: ISSN (977) y productos', () => {
  const r = I.analizar('9770028083002');   // Nature, ISSN 0028-0836
  assert.equal(r.tipo, 'ean13');
  assert.equal(r.valido, true);
  assert.match(r.notas[0], /ISSN 0028-0836/);
  assert.equal(I.controlIssn('0317847'), '1');           // ISSN 0317-8471 (ejemplo de la norma ISO 3297)
  assert.equal(I.controlIssn('0000006'), 'X');           // 6 × 2 = 12, resto 1: 11 − 1 = 10 → X
  const p = I.analizar('4006381333931');
  assert.equal(p.tipo, 'ean13');
  assert.equal(p.valido, true);
  assert.match(p.notas[0], /no un ISBN/);
  assert.equal(p.partes, null);
  const mal = I.analizar('4006381333932');
  assert.equal(mal.valido, false);
  assert.match(mal.notas[1], /tendría que ser 1/);
});

test('errores de entrada', () => {
  assert.match(I.analizar('').error, /No hay dígitos/);
  assert.match(I.analizar('978-950-07-282').error, /Tiene 11 dígitos/);
  assert.match(I.analizar('9').error, /Tiene 1 dígito:/);
  assert.match(I.analizar('95004230X9').error, /La X solo puede ir al final/);
  assert.match(I.analizar('978950072824X').error, /solo dígitos/);
  assert.match(I.analizar('978-950-A7-2824-9').error, /caracteres que no van en un ISBN: A/);
  assert.equal(I.analizar('950042309x').valido, true);   // x minúscula
});

test('limpiar y extraer: rótulos, separadores y varios números', () => {
  assert.equal(I.limpiar('ISBN-13: 978–950 07.2824-9'), '9789500728249');
  assert.equal(I.limpiar('ISBN 950-04-2309-x'), '950042309X');
  assert.equal(I.limpiar('EAN 9770028083002'), '9770028083002');
  assert.deepEqual(I.extraer('ISBN 978 950 07 2824 9\n950042309X, 84-376-0457-5; 9786070714863 9789875666481\n\n'),
    ['ISBN 978 950 07 2824 9', '950042309X', '84-376-0457-5', '9786070714863', '9789875666481']);
  assert.deepEqual(I.extraer(''), []);
  assert.deepEqual(I.extraer('123'), ['123']);
  const r = I.revisar(Array(60).fill('9789500728249').join('\n'));
  assert.equal(r.items.length, I.MAX);
  assert.equal(r.total, 60);
});

test('generador: 9 dígitos → ISBN-10; 12 → ISBN-13 o EAN-13', () => {
  const a = I.generar('950-04-2309');
  assert.equal(a.tipo, 'isbn10');
  assert.equal(a.completo, '950042309X');
  assert.equal(a.isbn13, '9789500423090');
  assert.equal(a.guiones, '950-04-2309-X');
  const b = I.generar('978 987 738 257');
  assert.equal(b.tipo, 'isbn13');
  assert.equal(b.completo, '9789877382570');
  assert.equal(b.isbn10, '9877382571');
  assert.equal(b.guiones, '978-987-738-257-0');
  const c = I.generar('979109063607');
  assert.equal(c.isbn10, '');
  const d = I.generar('400638133393');
  assert.equal(d.tipo, 'ean13');
  assert.equal(d.completo, '4006381333931');
  assert.equal(d.guiones, '');
  assert.match(I.generar('95004').error, /Tiene 5 dígitos/);
  assert.match(I.generar('9').error, /Tiene 1 dígito:/);
  assert.match(I.generar('95004230A').error, /solo dígitos/);
  assert.equal(I.generar('').error, '');
});

test('rangos: grupos de Argentina y de habla hispana, huecos y rangos sin asignar', () => {
  for (const [g, z] of [['950', 'Argentina'], ['987', 'Argentina'], ['631', 'Argentina'], ['84', 'España'], ['607', 'México'], ['968', 'México'],
    ['970', 'México'], ['956', 'Chile'], ['9974', 'Uruguay'], ['958', 'Colombia'], ['612', 'Perú'], ['9972', 'Perú'], ['980', 'Venezuela'],
    ['9978', 'Ecuador'], ['99905', 'Bolivia'], ['99953', 'Paraguay'], ['959', 'Cuba']]) assert.equal(I.zona(g), z, g);
  assert.match(R.fecha, /^\d{4}-\d{2}-\d{2}$/);
  // 978-631 (Argentina, desde 2024): editoriales de 2, 3, 4 y 5 dígitos según el rango
  assert.equal(I.separar('9786310012343').guiones, '978-631-00-1234-3');
  assert.equal(I.separar('9786313501234').guiones, '978-631-350-123-4');
  // un rango sin asignar dentro del grupo
  assert.match(I.separar('9786311500004').problema, /todavía no asignó para Argentina/);
  // un grupo sin asignar
  assert.match(I.separar('9786999999999').problema, /no está asignado/);
  // un prefijo que no es de libros
  assert.match(I.separar('4006381333931').problema, /no es de libros/);
  // 978-968 tiene un hueco al principio (lo rellena isbn_rangos.py con largo 0)
  assert.match(I.separar('9789680012345').problema, /todavía no asignó/);
  // todas las reglas van contiguas y terminan en 9999999
  for (const [k, v] of Object.entries({ ...R.prefijos, ...Object.fromEntries(Object.entries(R.grupos).map(([k, g]) => [k, g[1]])) })) {
    const fines = v.split(' ').map(r => +r.split(':')[0]);
    assert.equal(fines[fines.length - 1], 9999999, k);
    assert.deepEqual([...fines].sort((a, b) => a - b), fines, k);
  }
});

test('el rótulo «ISBN 10/13» no se come los dígitos de un ISBN del grupo 1, y una palabra suelta no cuenta como número', () => {
  assert.equal(I.analizar('ISBN 1338099132').limpio, '1338099132');
  assert.equal(I.analizar('ISBN-13: 978-3-16-148410-0').valido, true);
  assert.deepEqual(I.revisar('Rayuela 9789877382570').items.map(r => r.limpio), ['9789877382570']);
});
