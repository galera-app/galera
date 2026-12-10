'use strict';
// Corte de palabras a fin de renglón (corte.js): ejemplos de la Ortografía de la lengua española (RAE y ASALE, 2010), cap. II, § 4,
// tal como los da el Diccionario panhispánico de dudas (2.ª ed., «guion», § 2).
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../corte.js');

const ok = (p, izq) => { const e = C.evaluar(p, izq.length); assert.equal(e.estado, 'bien', `${izq}-/${p.slice(izq.length)}: ${e.regla}`); return e; };
const mal = (p, izq, regla) => { const e = C.evaluar(p, izq.length); assert.equal(e.estado, 'mal', `${izq}-/${p.slice(izq.length)} debería estar mal`); if (regla) assert.equal(e.regla, regla, izq); return e; };
const cortes = p => C.palabra(p).cortes.filter(c => c.estado === 'bien').map(c => c.izq + '/' + c.der);

test('2.1: el guion va en una frontera de sílaba', () => {
  assert.deepEqual(cortes('teléfono'), ['te-/léfono', 'telé-/fono', 'teléfo-/no']);
  mal('teléfono', 'tel', 'silaba');
  mal('teléfono', 'telef', 'silaba');
});

test('2.2: dos o más vocales seguidas no se separan (diptongo, triptongo o hiato)', () => {
  mal('causa', 'ca', 'vocales');
  ok('causa', 'cau');
  mal('comeríais', 'comerí', 'vocales');
  ok('comeríais', 'come');
  mal('aéreo', 'aére', 'vocales');
  ok('aéreo', 'aé');
  mal('poeta', 'po', 'vocales');
  mal('país', 'pa');
  assert.deepEqual(cortes('leía'), []);
});

test('2.3: no se deja sola la vocal inicial; con h delante, sí', () => {
  mal('amistad', 'a', 'vocalSola');
  ok('amistad', 'amis');
  mal('amable', 'a', 'vocalSola');
  assert.deepEqual(cortes('amable'), ['ama-/ble']);
  ok('herederos', 'he');
  mal('Uruguay', 'U', 'vocalSola');
});

test('2.4: la x ante vocal va con ella; ante consonante, con la anterior', () => {
  ok('boxeo', 'bo');
  mal('boxeo', 'box', 'x');
  ok('Aleixandre', 'Alei');
  ok('extraño', 'ex');
  ok('exceso', 'ex');
});

test('2.5: la h entre vocales no cuenta; precedida de consonante, va con la vocal que sigue', () => {
  ok('adhesivo', 'adhe');
  ok('adhesivo', 'ad');   // ad-hesivo, in-humano, al-haraca (DPD, «guion», 2.5)
  ok('inhibirse', 'in');
  ok('alharaca', 'al');
  ok('inhibirse', 'inhi');
  ok('cohibir', 'cohi');
  mal('cohibir', 'co');
  ok('prohíben', 'prohí');
  mal('prohíben', 'pro');
  ok('vihuela', 'vihue');
  mal('vihuela', 'vi');
  mal('ahistórico', 'a');
  ok('ahistórico', 'ahis');
  ok('deshidratado', 'des');   // división morfológica
  ok('cohabitación', 'co');
  ok('rompehielos', 'rompe');
  ok('brahmanismo', 'brah');
  mal('desinhibición', 'desi', 'anomalo');
  mal('clorhidrato', 'clo', 'anomalo');
});

test('2.6: ch, ll y rr no se separan; los grupos tampoco; tl, según la pronunciación', () => {
  mal('calle', 'cal', 'digrafo');
  mal('perro', 'per', 'digrafo');
  mal('penacho', 'penac', 'digrafo');
  ok('penacho', 'pena');
  mal('declarar', 'dec', 'grupo');
  ok('declarar', 'de');
  ok('redoblar', 'redo');
  ok('incumplir', 'incum');
  ok('contrariado', 'con');
  ok('subrayar', 'sub');
  ok('sublunar', 'sub');
  ok('postromántico', 'post');
  ok('adrenal', 'ad');
  ok('atleta', 'at').regla === 'tl' || assert.fail('at-leta: tl');
  ok('atleta', 'atle');
  ok('trasatlántico', 'trasat');
  ok('trasatlántico', 'trasa');
  ok('instar', 'ins');
  ok('perspicaz', 'pers');
  ok('istmo', 'ist');
  ok('corcho', 'cor');
  ok('conglomerado', 'con');
  ok('desplazar', 'des');
  ok('constreñir', 'cons');
  ok('abstracto', 'abs');
  ok('adscribir', 'ads');
  ok('tungsteno', 'tungs');
});

test('2.7: prefijos y compuestos admiten la división morfológica', () => {
  for (const [p, a, b] of [['malinterpretar', 'ma', 'mal'], ['radioisótopo', 'radioi', 'radio'], ['desamparo', 'de', 'des'], ['reintegrar', 'rein', 're'], ['nosotros', 'no', 'nos']]) {
    ok(p, a); assert.equal(ok(p, b).base, 'morfologia', b);
  }
  ok('hispanoamericano', 'hispano');
  ok('contraespionaje', 'contra');
  ok('reimplantar', 're');
  // ciber-, hiper-, inter-, super- ante r: en el prefijo, no antes de la rr
  ok('hiperrealismo', 'hiper');
  mal('hiperrealismo', 'hipe', 'rr');
  ok('superrápido', 'super');
  mal('superrápido', 'supe', 'rr');
  ok('interracial', 'inter');
  ok('ciberrevolución', 'ciber');
  ok('infrarrojo', 'infra');
  ok('vicerrector', 'vice');
  ok('neognóstico', 'neo');
  ok('parapsicología', 'para');
  // no valen: la base no es palabra o el prefijo no se reconoce
  mal('inerme', 'in');
  mal('peliagudo', 'peli');
  // simplificaciones: solo la frontera de sílaba
  ok('seminternado', 'semin');
  ok('restructurar', 'res');
  ok('drogadicto', 'droga');
  ok('radiactividad', 'radiac');
  // un prefijo vivo con base desconocida: dudosa, con la nota
  const d = C.evaluar('deshonesto', 3);
  assert.equal(d.estado, 'dudosa');
  assert.match(d.nota, /honesto/);
});

test('2.8 a 2.14: extranjeras, abreviaturas, siglas, guion repetido y números', () => {
  const w = C.palabra('Washington');
  assert.equal(w.clase, 'extranjera');
  assert.ok(w.cortes.every(c => c.recs.includes('extranjera')));
  ok('trotskista', 'trots');
  for (const p of ['apdo.', 'teléf.']) assert.equal(C.palabra(p).clase, 'abreviatura');
  for (const p of ['URJC', 'IRPF', 'NASA']) { const r = C.palabra(p); assert.equal(r.clase, 'sigla'); assert.deepEqual(r.cortes, []); }
  ok('Unesco', 'Unes');
  ok('ovni', 'ov');
  const g = C.evaluar('teórico-práctico', 8);
  assert.deepEqual([g.estado, g.izq, g.der, g.repite], ['bien', 'teórico-', '-práctico', true]);
  const cs = C.evaluar('Calvo-Sotelo', 6);
  assert.deepEqual([cs.izq, cs.der, cs.repite], ['Calvo-', 'Sotelo', false]);
  assert.ok(C.evaluar('contencioso-administrativo', 16).recs.includes('enGuion'));
  assert.equal(C.evaluar('teórico-práctico', 7).estado, 'mal');
  assert.equal(C.evaluar('teórico-práctico', 1).estado, 'mal');
  for (const p of ['XXIII', '1325', 'sub-21']) assert.equal(C.palabra(p).clase, 'numero');
  assert.equal(C.evaluar('XXIII', 2).estado, 'mal');
  assert.equal(C.palabra('').clase, 'nada');
  assert.equal(C.palabra('¿?').clase, 'nada');
});

test('2.15 y Martínez de Sousa: recomendaciones, no errores', () => {
  assert.ok(C.evaluar('Chicago', 3).recs.includes('malsonante'));
  assert.ok(C.evaluar('Gobierno', 6).recs.includes('ambigua'));
  assert.ok(C.evaluar('casa', 2).recs.includes('corta'));
  assert.ok(C.evaluar('espacio', 2, { minimo: 3 }).recs.includes('pocas'));
  assert.deepEqual(C.evaluar('espacio', 2).recs, []);
  assert.equal(C.evaluar('extraño', 5).recs.length, 0);   // la ñ no es n: «ño» no es «no»
});

test('componer: justifica sin cortes mal hechos y sin pasarse del ancho', () => {
  const r = C.componer(C.EJEMPLOS.texto, 32);
  assert.equal(r.mal, 0);
  assert.ok(r.cortes > 0);
  assert.equal(r.pasadas, 0);
  r.lineas.filter(l => !l.blanco && !l.ultima).forEach(l => assert.equal(l.texto.length, 32, l.texto));
  assert.ok(r.lineas.filter(l => l.corte).every(l => l.texto.endsWith('-')));
  // el texto se recompone igual, sin los guiones de corte
  const junto = r.lineas.map((l, i) => l.texto.replace(/\s+/g, ' ').trim()).join('\n').replace(/-\n-/g, '-').replace(/-\n/g, '').replace(/\n/g, ' ');
  assert.equal(junto, C.EJEMPLOS.texto);
  // el ingenuo corta donde se acaba el renglón, aunque esté mal; sin cortes, los espacios crecen
  const ing = C.componer(C.EJEMPLOS.texto, 32, { modo: 'ingenuo' }), sin = C.componer(C.EJEMPLOS.texto, 32, { modo: 'sin' });
  assert.ok(ing.mal > 0);
  assert.equal(sin.cortes, 0);
  assert.ok(sin.hueco > r.hueco);
  assert.equal(C.componer('x', 3).ancho, 10);
  assert.equal(C.componer('', 40).lineas.length, 0);
});

test('componer: el compuesto se corta en el guion y lo repite; no corta la última palabra del párrafo', () => {
  const r = C.componer('Un análisis teórico-práctico de la cuestión.\n\nOtro párrafo.', 26);
  const l = r.lineas.find(x => x.corte && x.corte.palabra === 'teórico-práctico');
  assert.ok(l && l.texto.endsWith('teórico-'));
  assert.ok(r.lineas[r.lineas.indexOf(l) + 1].texto.startsWith('-práctico'));
  assert.ok(r.lineas.some(x => x.blanco));
  const u = C.componer('Esta es una prueba con una palabra larguísima', 43);
  assert.ok(!u.lineas.some(x => x.corte && x.corte.palabra === 'larguísima'));
  // una palabra más larga que el renglón se corta igual (o se pasa, si no se puede)
  const largo = C.componer('electroencefalografista', 12);
  assert.ok(largo.cortes > 0);
  assert.equal(C.componer('NASAURJCIRPF', 10).pasadas, 1);
  // que que-/ría: se evita el corte que deja dos sílabas iguales
  const q = C.componer('Me dijo que quería ir al cine con sus amigas.', 17);
  assert.ok(!q.lineas.some(x => x.corte && x.corte.izq === 'que-'));
  // más de tres renglones seguidos con guion: se avisa
  const muchos = C.componer('anticonstitucionalmente '.repeat(6), 12);
  assert.ok(muchos.avisos.includes('seguidos'));
  assert.ok(C.componer('Una línea bastante larga para el ancho, y.', 40).avisos.includes('ultimaLinea'));
});

test('revisar: encuentra los cortes mal hechos', () => {
  const r = C.revisar(C.EJEMPLOS.revisar);
  const por = c => r.items.find(x => x.corte === c);
  assert.equal(por('síla-/ba').estado, 'bien');
  assert.equal(por('a-/mistad').regla, 'vocalSola');
  assert.equal(por('amis-/tad').estado, 'bien');
  assert.equal(por('ca-/usa').regla, 'vocales');
  assert.equal(por('teórico-/-práctico').regla, 'guion');
  assert.match(por('franco-/alemán').nota, /repetirlo/);
  assert.equal(por('NA-/SA').regla, 'sigla');
  assert.ok(por('Gobier-/no').recs.includes('ambigua'));
  assert.deepEqual(por('ca-/usa').posibles, ['cau-/sa']);
  assert.equal(r.mal, 4);
  const p = C.revisar('Lo dijo Calvo-\nSotelo en el Congreso, y se sumó otra pala-\nbra.\n\nFin.');
  assert.equal(p.items[0].regla, 'guion');
  assert.ok(p.items[1].recs.includes('ultimaPalabra'));
  assert.deepEqual(p.avisos, ['ultimaLinea']);
  assert.equal(C.revisar('').items.length, 0);
  assert.equal(C.revisar('un guion - suelto\ny otro').items.length, 0);
  const s = C.revisar('a-\nb-\nc-\nd-\ne-\nfin');
  assert.ok(s.items[4].recs.includes('seguidos'));
});
