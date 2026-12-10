'use strict';
// Silabeo y tildación (silabas.js): ejemplos de la Ortografía de la lengua española (RAE y ASALE, 2010), cap. I §§ 4 y 3.4.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../silabas.js');

const sep = p => S.analizar(p).separada;

test('separación: una consonante va con la vocal siguiente; dos se separan salvo los grupos', () => {
  const casos = {
    casa: 'ca-sa', instante: 'ins-tan-te', obstruir: 'obs-truir', abstracto: 'abs-trac-to', inglés: 'in-glés', atleta: 'a-tle-ta',
    perro: 'pe-rro', calle: 'ca-lle', coche: 'co-che', examen: 'e-xa-men', exhalar: 'ex-ha-lar', deshacer: 'des-ha-cer',
    subrayar: 'sub-ra-yar', abrogar: 'ab-ro-gar', abrir: 'a-brir', transporte: 'trans-por-te', psicología: 'psi-co-lo-gí-a',
    kriptón: 'krip-tón', aplauso: 'a-plau-so', diptongo: 'dip-ton-go',
  };
  for (const [p, s] of Object.entries(casos)) assert.equal(sep(p), s, p);
});

test('diptongos, triptongos e hiatos (con h intercalada, u muda, ü e y final)', () => {
  const casos = {
    ciudad: 'ciu-dad', cuidado: 'cui-da-do', huevo: 'hue-vo', hielo: 'hie-lo', ahumado: 'ahu-ma-do', prohibir: 'prohi-bir',
    rehusar: 'rehu-sar', prohíbe: 'pro-hí-be', búho: 'bú-ho', alcohol: 'al-co-hol', chiita: 'chi-i-ta', leer: 'le-er', aéreo: 'a-é-re-o',
    poeta: 'po-e-ta', país: 'pa-ís', guion: 'guion', guía: 'guí-a', quien: 'quien', pingüino: 'pin-güi-no', agüero: 'a-güe-ro',
    vihuela: 'vi-hue-la', rompehielos: 'rom-pe-hie-los', ahuecar: 'a-hue-car', paranoia: 'pa-ra-noi-a', Paraguay: 'Pa-ra-guay', acentuáis: 'a-cen-tuáis', buey: 'buey', virrey: 'vi-rrey', reyes: 're-yes', y: 'y',
  };
  for (const [p, s] of Object.entries(casos)) assert.equal(sep(p), s, p);
  const r = S.analizar('acentuáis');
  assert.deepEqual([r.diptongos, r.triptongos, r.hiatos], [[], ['uái'], []]);
  assert.deepEqual(S.analizar('aéreo').hiatos, ['a-é', 'e-o']);
  assert.deepEqual(S.analizar('ahumado').diptongos, ['au']);
});

test('tildación: agudas, llanas, esdrújulas y sobresdrújulas', () => {
  const casos = [
    ['canción', 'aguda', 'bien'], ['reloj', 'aguda', 'bien'], ['robots', 'aguda', 'bien'], ['estoy', 'aguda', 'bien'],
    ['árbol', 'llana', 'bien'], ['joven', 'llana', 'bien'], ['bíceps', 'llana', 'bien'], ['cómics', 'llana', 'bien'],
    ['murciélago', 'esdrújula', 'bien'], ['dígamelo', 'sobresdrújula', 'bien'], ['casa', 'llana', 'bien'],
    ['jóven', 'llana', 'sobra'], ['exámen', 'llana', 'sobra'], ['relój', 'aguda', 'sobra'], ['heróico', 'llana', 'sobra'],
    ['pié', 'monosílabo', 'sobra'], ['fué', 'monosílabo', 'sobra'], ['guión', 'monosílabo', 'sobra'], ['ó', 'monosílabo', 'sobra'],
    ['cántó', 'llana', 'mal'], ['cúidate', 'esdrújula', 'mal'],
  ];
  for (const [p, clase, estado] of casos) {
    const r = S.analizar(p);
    assert.equal(r.clase, clase, p);
    assert.equal(r.estado, estado, `${p}: ${r.regla}`);
  }
  assert.equal(S.analizar('jóven').correcta, 'joven');
  assert.equal(S.analizar('cúidate').correcta, 'cuídate');   // en ui la tilde va en la segunda
  assert.equal(S.analizar('Exámen').correcta, 'Examen');      // conserva las mayúsculas
  assert.match(S.analizar('cántó').regla, /una tilde como mucho/);
});

test('hiato con cerrada tónica: lleva tilde aunque la regla general diga que no', () => {
  for (const p of ['país', 'Raúl', 'búho', 'reúne', 'prohíbe', 'oír', 'leído', 'maíz', 'aún']) {
    const r = S.analizar(p);
    assert.equal(r.estado, 'bien', p);
    assert.match(r.regla, /hiato/, p);
  }
});

test('lo que falta: palabras que siempre llevan tilde y las terminadas en -ción', () => {
  for (const [p, c] of [['cancion', 'canción'], ['tambien', 'también'], ['Despues', 'Después'], ['pais', 'país'], ['decision', 'decisión'], ['arbol', 'árbol']]) {
    const r = S.analizar(p);
    assert.equal(r.estado, 'falta', p);
    assert.equal(r.correcta, c, p);
  }
  assert.equal(S.analizar('canciones').estado, 'bien');
});

test('tildes diacríticas y optativas', () => {
  assert.equal(S.analizar('tú').estado, 'bien');
  assert.equal(S.analizar('tu').estado, 'diacritica');
  assert.match(S.analizar('el').regla, /«él» lleva tilde cuando es pronombre/);
  assert.equal(S.analizar('cómo').estado, 'bien');
  assert.match(S.analizar('cómo').regla, /interrogativo/);
  assert.equal(S.analizar('sólo').estado, 'optativa');
  assert.equal(S.analizar('éste').correcta, 'este');
  assert.equal(S.DIACRITICAS.length > 20, true);
});

test('adverbios en -mente: conservan la tilde del adjetivo', () => {
  const r = S.analizar('rápidamente');
  assert.equal(r.clase, 'adverbio en -mente');
  assert.equal(r.separada, 'rá-pi-da-men-te');
  assert.equal(r.estado, 'bien');
  assert.equal(r.silabas.find(s => s.secundaria).texto, 'men');
  assert.equal(S.analizar('fácilmente').estado, 'bien');
  assert.equal(S.analizar('alimente').clase, 'llana');   // verbo, no adverbio
  assert.equal(S.analizar('comúnmente').separada, 'co-mún-men-te');
});

test('acentuar: cómo se escribe según dónde cae el acento', () => {
  const op = (p, n) => S.acentuar(p, n).correcta;
  assert.deepEqual([0, 1, 2].map(n => op('termino', n)), ['término', 'termino', 'terminó']);
  assert.deepEqual([0, 1].map(n => op('pais', n)), ['pais', 'país']);
  assert.deepEqual([0, 1, 2, 3].map(n => op('continuo', n)), ['cóntinuo', 'continuo', 'continúo', 'continuó']);
  assert.equal(op('cuidate', 0), 'cuídate');   // elegir la u de ui deja la tilde en la i
  assert.equal(op('rio', 0), 'río');
  assert.equal(op('rapidamente', 0), 'rápidamente');
  assert.equal(S.acentuar('termino', 2).estado, 'falta');
  assert.equal(S.acentuar('termino', 1).estado, 'bien');
  assert.equal(S.acentuar('término', 1).estado, 'sobra');
  assert.match(S.acentuar('tu', 0).regla, /«tú» lleva tilde/);
  assert.equal(S.acentuar('termino', 9).separada, 'ter-mi-no');   // vocal que no existe: la lee como está
  assert.equal(S.acentuar('123', 0).estado, 'no');
});

test('entradas raras y textos', () => {
  assert.equal(S.analizar('').estado, 'no');
  assert.equal(S.analizar('B2B').estado, 'no');
  assert.equal(S.analizar('pst').estado, 'no');
  assert.equal(S.analizar('psst').regla, 'No tiene vocales: no se puede separar en sílabas.');
  const t = S.texto('El jóven fué a buscar el exámen.');
  assert.deepEqual(t.map(r => r.estado), ['diacritica', 'sobra', 'sobra', 'bien', 'bien', 'diacritica', 'sobra']);
  assert.deepEqual(S.texto('  '), []);
  assert.match(S.analizar('atleta').notas.join(' '), /at-le-ta/);
  assert.equal(S.separar('xyz').silabas.length, 1);   // la y ante consonante o final es vocal
  assert.equal(S.separar('psst'), null);
});

test('interrogativos y exclamativos: después de ¿ o ¡ llevan tilde', () => {
  const t = S.texto('¿Que dijo? ¡Cuanto llueve! Dijo que vendría. ¿Y donde? ¿Quien vino?');
  const por = Object.fromEntries(t.map(r => [r.palabra, r]));
  assert.equal(por.Que.estado, 'diacritica');   // ¡Que te vaya bien!: puede ser conjunción
  assert.match(por.Que.regla, /casi siempre/);
  assert.equal(por.Cuanto.correcta, 'Cuánto');
  assert.equal(por.Quien.estado, 'falta');
  assert.equal(por.que.estado, 'diacritica');   // relativo: no se puede saber, solo avisa
  assert.equal(por.donde.estado, 'diacritica'); // «¿Y donde?»: no va pegado al signo
});

test('sin falsas alarmas: palabras que existen con y sin tilde, y y final tras consonante', () => {
  const t = S.texto('Comí una papa. Ella publica y critica el numero de pagina; animo, linea, sera, ultimo, practico, caracteres.');
  assert.deepEqual(t.filter(r => r.estado === 'falta').map(r => r.palabra), []);
  assert.equal(S.analizar('whisky').separada, 'whis-ky');
  assert.equal(S.analizar('rugby').separada, 'rug-by');
  assert.equal(S.analizar('yo').separada, 'yo');
});
