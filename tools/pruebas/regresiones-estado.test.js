'use strict';
// Regresiones del estado de cursada.v1 (normalizar() de app.js), como propiedades sobre muchos estados generados.
// Complementa estados.test.js (seis estados de ejemplo fijos): acá los estados salen de un generador con semilla.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { cargar, raiz } = require('./cargar.js');
const { recortar, correr, leer } = require('./extraer.js');
const { propiedad, g } = require('./propiedad.js');

const APP = leer('app.js');
// Lo que normalizar() necesita de app.js: constantes, ayudantes y la función, recortados por nombre.
const PIEZAS = ['CLAVE', 'ESTADOS', 'uid', 'MECENAS_GRABADOS', 'juegoVacio', 'extrasVacio', 'estadoVacio', 'RE_ID', 'TIPOS', 'RE_MESA', 'MODOS_ESC',
  'CAMPOS_PAPEL', 'CAMPOS_ESC', 'txt', 'lista', 'normalizar', 'cargarEstado'];
const modulos = () => ({ Ejemplar: cargar('ejemplar'), Papel: cargar('papel'), Paginacion: cargar('paginacion'), Cronograma: cargar('cronograma'), Arcade: cargar('arcade') });
const contexto = (conModulos, globales = {}) => correr('app.js', PIEZAS, Object.assign(conModulos ? modulos() : {}, globales));
const CON = contexto(true), SIN = contexto(false);
const j = x => JSON.parse(JSON.stringify(x));
const norm = (N, raw) => j(N.normalizar(j(raw)));
const PLAN = JSON.parse(fs.readFileSync(path.join(raiz, 'datos', 'edicion.json'), 'utf8'));
const IDS = PLAN.materias.flatMap(m => [m.id, ...(m.opciones || []).map(o => o.id)]);
const GRABADOS = CON.MECENAS_GRABADOS;

// ---------- generador de estados plausibles (con basura mezclada) ----------
const fecha = g.mapear(g.tupla(g.entero(2019, 2027), g.entero(1, 12), g.entero(1, 28)), ([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
const fechaOBasura = g.unoDe(fecha, fecha, g.elegir(['', '2026-13-45x', '15/11/2026', null, 20261115, '2026-1-1']));
const nota = g.unoDe(g.elegir(['4', '7', '10', '8,5', '6,25', '9,5']), g.elegir(['', '11,333', 'diez', '7.5', '-1', '100', null, ' 8']));
const estado = g.elegir(['pendiente', 'cursando', 'regular', 'aprobada', 'aprobada', 'otro', '', null]);
const examen = g.objeto({ id: g.elegir(['x1', 'x2', 'mal id', '']), tipo: g.elegir(['Parcial', 'Final', 'Recuperatorio', '', 'Otro']), fecha: fechaOBasura,
  hora: g.elegir(['10:00', '18:30', '25', '']), detalle: g.texto('abc <>"\'', 0, 10), nota: g.elegir(['', '8', '10'])});
const materia = g.objeto({ estado, nota, aprobada: fechaOBasura, cuando: g.texto('abc 2026', 0, 8), detalle: g.texto('xyz', 0, 5),
  aplazos: g.lista(g.elegir(['1', '2', '3', 4, 'x']), 0, 3), examenes: g.lista(g.unoDe(examen, g.cualquiera(1)), 0, 3) });
const idMateria = g.unoDe(g.elegir(IDS), g.elegir(IDS), g.elegir(['otra-materia', 'id con espacios', '__proto__', 'constructor', 'x'.repeat(61), '']));
const materias = g.mapear(g.lista(g.tupla(idMateria, g.unoDe(materia, materia, materia, g.cualquiera(1))), 0, 10), pares => {
  const o = {}; for (const [k, v] of pares) Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true }); return o;
});
const mecenas = g.unoDe(g.constante(null), g.objeto({ n: g.elegir(['1', '2', '3', 1, '4', '']), fig: g.elegir(['a', 'b', 'c']), f: fechaOBasura,
  g: g.elegir([undefined, 'imprenta', 'monje', 'no-existe', ''])}), g.cualquiera(1));
const extras = g.objeto({ mail: fechaOBasura, cafe: fechaOBasura, resumen: fechaOBasura, respuesta: fechaOBasura, mecenas, otro: g.cualquiera(1) });
const estadoPlausible = g.objeto({ v: g.constante(1), perfil: g.elegir(['', 'estudiante', 'profesional', 'otro']), materias,
  extras: g.unoDe(extras, extras, g.cualquiera(1)), copia: fechaOBasura, modif: fechaOBasura, invitacion: g.elegir(['', 'vista', 'clic', 'cualquiera']),
  descarga: g.elegir(['', 'A4', 'A5', 'epub', 'pdf']), rendir: g.lista(g.elegir(['2026-dic|0911|Corrección de Estilo|2026-12-10|09:00', 'mal|clave', 3]), 0, 3),
  juego: g.unoDe(g.constante(undefined), g.objeto({ on: g.booleano(), aprob: g.lista(g.elegir(IDS), 0, 4), ultimo: g.elegir(['', '0911/e1-clases', 'mal']) })),
  basura: g.cualquiera(2) });

// Los exámenes sin id válido reciben uno nuevo al azar (uid): para comparar dos normalizaciones del mismo crudo, se igualan.
function quitarUidsDe(a, b) {
  const c = j(b);
  for (const id of Object.keys(c.materias)) (c.materias[id].examenes || []).forEach((x, i) => { const y = ((a.materias[id] || {}).examenes || [])[i]; if (y) x.id = y.id; });
  return c;
}

// ---------- v3 (PR #9): lo guardado se perdía al recargar ----------
// El estado se leía antes de que existieran las constantes que usa normalizar(): tiraba un ReferenceError (zona muerta temporal),
// cargarEstado() lo tragaba y arrancaba vacío, y el primer cambio pisaba lo guardado. Propiedad: toda const/let/class de nivel
// superior que normalizar() alcance (directa o por las funciones que llama) está declarada antes de `let E = cargarEstado()`.
test('v3 (PR #9): todo lo que usa normalizar() está declarado antes de leer el estado guardado', () => {
  const carga = APP.search(/^let E = cargarEstado\(\);/m);
  assert.ok(carga > 0, 'no encontré «let E = cargarEstado();» en app.js');
  // Declaraciones de nivel superior: nombre → [posición, tipo]. Incluye las varias de un mismo const (const A = …, B = …).
  const decl = Object.create(null);
  for (const m of APP.matchAll(/^(const|let|var|function|class|async function)\s+([\w$]+)/gm)) {
    decl[m[2]] = [m.index, m[1]];
    if (m[1] === 'const' || m[1] === 'let') {
      // Solo las comas de profundidad 0: se sacan cadenas y regex, y después los paréntesis, corchetes y llaves de adentro hacia afuera.
      let sent = recortar(APP.slice(m.index), m[2]).replace(/\\./g, '').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`|\/[^/\n]+\/[gimsuy]*/g, '0');
      for (let antes = ''; antes !== sent;) { antes = sent; sent = sent.replace(/\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/g, '0'); }
      for (const k of sent.matchAll(/,\s*([A-Z_][\w$]*)\s*=(?!=|>)/g)) if (!decl[k[1]]) decl[k[1]] = [m.index, m[1], m[2]];
    }
  }
  // Clausura: desde cargarEstado(), cada identificador que sea una declaración de nivel superior; se siguen las funciones.
  const vistos = new Set(), cola = ['cargarEstado'];
  while (cola.length) {
    const n = cola.shift();
    if (vistos.has(n) || !decl[n]) continue;
    vistos.add(n);
    // Identificadores de verdad: sin cadenas, sin regex, sin accesos a propiedades (.x) ni claves de objeto ({ x: … }).
    const cuerpo = recortar(APP.slice(decl[n][0]), decl[n][2] || n).replace(/\\./g, '')
      .replace(/'[^'\n]*'|"[^"\n]*"|\/[^/\n*][^/\n]*\/[gimsuy]*(?=[.,;)\s])/g, '0').replace(/\.\s*[\w$]+/g, '').replace(/([{,]\s*)[\w$]+\s*:/g, '$1');
    // Lo que el cuerpo declara para sí (variables locales y parámetros) tapa a lo de nivel superior con el mismo nombre.
    const locales = new Set();
    for (const d of cuerpo.slice(cuerpo.indexOf(n) + n.length).matchAll(/(?:const|let|var|function)\s+([\w$]+)|([\w$]+)\s*=>|\(([^()]*)\)\s*=>|(?:const|let|var)\s*[[{]([^\]}]*)[\]}]/g))
      for (const x of (d[1] || d[2] || d[3] || d[4] || '').match(/[A-Za-z_$][\w$]*/g) || []) locales.add(x);
    const params = (cuerpo.match(/^[^(=]*\(([^)]*)\)/) || [])[1] || '';
    for (const x of params.match(/[A-Za-z_$][\w$]*/g) || []) locales.add(x);
    for (const t of new Set(cuerpo.match(/[A-Za-z_$][\w$]*/g))) if (decl[t] && !vistos.has(t) && !locales.has(t)) cola.push(t);
  }
  const tarde = [...vistos].filter(n => decl[n][1] !== 'function' && decl[n][1] !== 'async function' && decl[n][0] > carga);
  assert.deepEqual(tarde, [], 'se declaran después de leer el estado (normalizar() tiraría y se perdería lo guardado): ' + tarde.join(', '));
  // Que la clausura sea real: tiene que haber llegado a las constantes de siempre.
  for (const n of ['normalizar', 'estadoVacio', 'RE_ID', 'ESTADOS', 'MECENAS_GRABADOS', 'CLAVE']) assert.ok(vistos.has(n), 'la clausura no llegó a ' + n);
});

test('v3 (PR #9): cargarEstado() devuelve lo guardado en localStorage, no un estado vacío', () => {
  propiedad(estadoPlausible, raw => {
    const guardado = JSON.stringify(Object.assign(j(raw), { v: 1 }));
    const N = contexto(true, { localStorage: { getItem: k => (k === 'cursada.v1' ? guardado : null) } });
    const e = j(N.cargarEstado());
    assert.deepEqual(e, quitarUidsDe(e, norm(N, JSON.parse(guardado))));
  }, { n: 150 });
});

// ---------- propiedades generales de normalizar() ----------
test('normalizar(): no tira con ninguna entrada, con o sin los módulos, y lo que devuelve sobrevive a JSON', () => {
  propiedad(g.unoDe(g.cualquiera(4), estadoPlausible), raw => {
    for (const N of [CON, SIN]) {
      let n; assert.doesNotThrow(() => { n = N.normalizar(raw); });
      assert.equal(n.v, 1);
      assert.deepEqual(j(j(n)), j(n));
    }
  }, { n: 800 });
});

test('normalizar(): es idempotente y exportar → importar devuelve lo mismo', () => {
  propiedad(estadoPlausible, raw => {
    for (const N of [CON, SIN]) {
      const a = norm(N, raw);
      assert.deepEqual(norm(N, a), a, 'normalizar(normalizar(x)) ≠ normalizar(x)');
      assert.deepEqual(norm(N, JSON.parse(JSON.stringify(a, null, 1))), a, 'exportar → importar');
    }
  }, { n: 500 });
});

test('normalizar(): no pierde ninguna materia, estado ni nota válidos, y no inventa ninguna', () => {
  const RE_ID = /^(?!__proto__$|constructor$|prototype$)[\w.-]{1,60}$/;
  propiedad(estadoPlausible, raw => {
    const n = norm(CON, raw), M = raw.materias;
    for (const id of Object.keys(M)) {
      const m = M[id], valida = RE_ID.test(id) && m && typeof m === 'object';
      assert.equal(Object.prototype.hasOwnProperty.call(n.materias, id), !!valida, `materia ${JSON.stringify(id)}`);
      if (!valida || Array.isArray(m)) continue;
      if (['pendiente', 'cursando', 'regular', 'aprobada'].includes(m.estado)) assert.equal(n.materias[id].estado, m.estado);
      if (typeof m.nota === 'string' && /^\d{1,2}(,\d{1,2})?$/.test(m.nota)) assert.equal(n.materias[id].nota, m.nota);
      if (typeof m.aprobada === 'string' && /^\d{4}-\d\d-\d\d$/.test(m.aprobada)) assert.equal(n.materias[id].aprobada, m.aprobada);
    }
    assert.equal(({}).estado, undefined, 'se contaminó Object.prototype');
  }, { n: 600 });
});

// ---------- v174 / v175: tarjetas por ayudar a Galera (E.extras) ----------
test('v174: E.extras solo guarda fechas válidas y un mecenas bien formado; lo demás se descarta', () => {
  propiedad(estadoPlausible, raw => {
    const x = norm(CON, raw).extras;
    assert.deepEqual(Object.keys(x).sort(), ['cafe', 'mail', 'mecenas', 'respuesta', 'resumen']);
    for (const k of ['mail', 'cafe', 'resumen', 'respuesta']) {
      const v = raw.extras && typeof raw.extras === 'object' ? raw.extras[k] : undefined;
      assert.equal(x[k], typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '', k);
    }
    if (x.mecenas) {
      assert.match(x.mecenas.n, /^[123]$/);
      assert.ok(['a', 'b'].includes(x.mecenas.fig));
      assert.match(x.mecenas.f, /^\d{4}-\d\d-\d\d$/);
      assert.deepEqual(Object.keys(x.mecenas).sort(), ['f', 'fig', 'g', 'n']);
    }
  }, { n: 600 });
});

test('v175: el grabado de la lámina del mecenas es uno de los conocidos y sale siempre el mismo para la misma tarjeta', () => {
  const tarjeta = g.objeto({ n: g.elegir(['1', '2', '3']), fig: g.elegir(['a', 'b']), f: fecha, g: g.elegir([undefined, 'no-existe', ...GRABADOS]) });
  propiedad(tarjeta, mx => {
    const a = norm(CON, { extras: { mecenas: mx } }).extras.mecenas, b = norm(SIN, { extras: { mecenas: mx } }).extras.mecenas;
    assert.ok(GRABADOS.includes(a.g), a.g);
    if (GRABADOS.includes(mx.g)) assert.equal(a.g, mx.g, 'una tarjeta con grabado lo conserva');
    assert.deepEqual(a, b, 'el grabado derivado no depende de nada más que la tarjeta');
    assert.deepEqual(norm(CON, { extras: { mecenas: a } }).extras.mecenas, a);
  }, { n: 400 });
});
