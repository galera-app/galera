'use strict';
// Invariantes implícitos de app.js, como propiedades sobre muchos casos generados (propiedad.js) o, donde el dominio es finito,
// recorriéndolo entero (el código fuente, los datos reales). Las funciones se recortan por nombre (extraer.js): si una se muda
// o cambia de nombre, la prueba falla fuerte. Un invariante que no se cumple queda como `todo` con el caso mínimo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { correr, leer, raiz } = require('./extraer.js');
const { propiedad, g } = require('./propiedad.js');
const { cargar } = require('./cargar.js');

const PLAN = JSON.parse(fs.readFileSync(path.join(raiz, 'datos', 'edicion.json'), 'utf8'));
const j = x => JSON.parse(JSON.stringify(x));

// =====================================================================
// 1. arg(), ja(), esc() y urlSegura(): lo que va dentro de un atributo
// =====================================================================
// Invariante de seguridad: un dato, sea cual sea, no puede cerrar el atributo ni abrir una etiqueta, y el despachador (JSON.parse
// del atributo ya decodificado por el navegador) recupera exactamente el mismo dato.
const U = correr('app.js', ['esc', 'urlSegura', 'arg', 'ja']);
// Lo que hace el navegador con el valor de un atributo entre comillas dobles (esc() solo emite estas cinco entidades).
const decodificar = s => s.replace(/&(quot|#39|lt|gt|amp);/g, (_, e) => ({ quot: '"', '#39': "'", lt: '<', gt: '>', amp: '&' }[e]));
const seguro = s => !/["'<>]/.test(s) && !/&(?!(quot|#39|lt|gt|amp);)/.test(s);
// Texto hostil: comillas, entidades ya escritas, cierre de script, barras, saltos, unicode raro (sustitutos sueltos, BOM, RTL, NUL).
const TROZOS = ['"', "'", '<', '>', '&', '&quot;', '&amp;', '&#39;', '</script>', '<!--', '\\', '\\"', '`', '${x}', '\n', '\r', '\t', '\u0000',
  '\u2028', '\u2029', '\ufeff', '\u202e', '\ud800', '\udfff', '😀', 'ñ', 'á', ' ', 'a', '0', ']', '[', ',', '{', '}', ':', 'javascript:', 'http://'];
const hostil = g.texto(TROZOS, 0, 14);
const valorJson = g.unoDe(hostil, g.entero(-1e9, 1e9), g.decimal(-1e3, 1e3, 3), g.elegir([true, false, null, 0, -0, '', [], {}]),
  g.lista(hostil, 0, 4), g.mapear(g.lista(g.tupla(hostil, hostil), 0, 3), ps => Object.fromEntries(ps)));

test('arg(): con cualquier texto, el atributo no se rompe y vuelve el mismo texto', () => {
  propiedad(g.unoDe(hostil, g.cualquiera(2)), s => {
    const a = U.arg(s);
    assert.ok(seguro(a), 'quedó un carácter que corta el atributo: ' + a);
    assert.equal(JSON.parse(decodificar(a)), String(s == null ? '' : s));
  }, { n: 3000 });
});

test('ja(): conserva el tipo de cualquier valor JSON y tampoco rompe el atributo', () => {
  propiedad(valorJson, v => {
    const a = U.ja(v);
    assert.ok(seguro(a), a);
    assert.deepEqual(JSON.parse(decodificar(a)), j(v));
  }, { n: 3000 });
});

test('data-*-a armado con arg() y ja(): el despachador recupera la lista de argumentos tal cual', () => {
  propiedad(g.tupla(hostil, valorJson, hostil), ([a, b, c]) => {
    const atributo = `[${U.arg(a)},${U.ja(b)},&quot;fijo&quot;,{&quot;v&quot;:1},${U.arg(c)}]`;
    assert.ok(!atributo.includes('"'));
    assert.deepEqual(JSON.parse(decodificar(atributo)), [a, j(b), 'fijo', { v: 1 }, c]);
  }, { n: 2000 });
});

test('esc(): el texto escapado no abre etiquetas y el navegador lo lee igual', () => {
  propiedad(g.unoDe(hostil, g.cualquiera(1)), s => {
    const e = U.esc(s);
    assert.ok(seguro(e));
    assert.equal(decodificar(e), String(s == null ? '' : s));
  }, { n: 2000 });
});

test('urlSegura(): solo deja pasar http(s); lo demás es «#» (javascript:, data:, rutas raras)', () => {
  const url = g.unoDe(hostil, g.mapear(g.tupla(g.elegir(['http://', 'https://', 'HTTPS://', 'javascript:', ' javascript:', 'data:text/html,', '//', 'http:/', 'jav&#x09;ascript:', '']), hostil), ([a, b]) => a + b));
  propiedad(url, u => {
    const r = U.urlSegura(u);
    assert.ok(seguro(r), r);
    const d = decodificar(r);
    assert.ok(d === '#' || /^https?:\/\//i.test(d), d);
    if (d !== '#') assert.equal(d, u);
  }, { n: 3000 });
});

// ---------- el código fuente: todo data-*-a con datos pasa por arg()/ja() ----------
// Exhaustivo sobre el código: cada ${…} dentro de un atributo data-<evento>-a="…" de cualquier JS de la raíz.
const JS = fs.readdirSync(raiz).filter(f => f.endsWith('.js') && !['marco.js', 'sw.js'].includes(f)).sort();
const EVENTOS = 'clic|cambio|entra|foco|tecla|envia|abre|falla';
function atributosDeDatos(t) {
  const out = [];
  const re = new RegExp(`data-(?:${EVENTOS})-a="`, 'g');
  let m;
  while ((m = re.exec(t))) {
    let i = m.index + m[0].length, valor = '';
    const exprs = [];
    while (i < t.length && t[i] !== '"') {
      if (t[i] === '$' && t[i + 1] === '{') {
        let prof = 1, k = i + 2;
        while (k < t.length && prof) { if (t[k] === '{') prof++; else if (t[k] === '}') prof--; k++; }
        exprs.push(t.slice(i + 2, k - 1).trim()); valor += '0'; i = k; continue;
      }
      valor += t[i]; i++;
    }
    out.push({ en: t.slice(0, m.index).split('\n').length, valor, exprs });
  }
  return out;
}
// Las únicas excepciones: cuentas con un número de página (no son datos de afuera).
const ARITMETICA_PERMITIDA = new Set(['pag - 1', 'pag + 1']);
const llamadaCompleta = e => { const m = /^(arg|ja)\(/.exec(e); if (!m || !e.endsWith(')')) return false; let p = 0; for (let i = m[0].length - 1; i < e.length; i++) { if (e[i] === '(') p++; else if (e[i] === ')') { p--; if (p === 0 && i < e.length - 1) return false; } } return p === 0; };

test('código: cada dato dentro de un data-*-a va como ${arg(x)} o ${ja(x)}, y el atributo es un arreglo JSON', () => {
  let n = 0;
  const malos = [];
  for (const f of JS) {
    for (const a of atributosDeDatos(leer(f))) {
      n++;
      for (const e of a.exprs) if (!llamadaCompleta(e) && !ARITMETICA_PERMITIDA.has(e)) malos.push(`${f}:${a.en}: \${${e}}`);
      // Con cada dato reemplazado por un valor JSON cualquiera, lo fijo del atributo tiene que armar un arreglo: si no, el
      // despachador traga el error de JSON.parse y llama a la acción sin argumentos.
      // dAcc() arma el atributo entero con ja(lista): ahí el valor es una sola expresión, que ya es la lista.
      if (a.valor === '0' && a.exprs.length === 1 && /^ja\(/.test(a.exprs[0])) continue;
      let v; try { v = JSON.parse(decodificar(a.valor)); } catch (e) { malos.push(`${f}:${a.en}: no es JSON: ${a.valor}`); continue; }
      if (!Array.isArray(v)) malos.push(`${f}:${a.en}: no es un arreglo: ${a.valor}`);
    }
  }
  assert.ok(n > 200, 'encontré pocos atributos: ¿cambió la forma de escribirlos? ' + n);
  assert.deepEqual(malos, []);
});

// Hoy ninguna página ni plantilla trae uno (todos salen de JS); si aparece, tiene que ser un arreglo JSON.
test('páginas y plantillas: cada data-*-a escrito a mano es un arreglo JSON válido', () => {
  const archivos = [];
  (function recorrer(d) {
    for (const x of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git', 'vendor', 'tools', '.claude'].includes(x.name)) continue;
      const p = path.join(d, x.name);
      if (x.isDirectory()) recorrer(p); else if (/\.(html|tpl)$/.test(x.name)) archivos.push(p);
    }
  })(raiz);
  const malos = [];
  let n = 0;
  for (const p of archivos) {
    for (const m of fs.readFileSync(p, 'utf8').matchAll(new RegExp(`data-(?:${EVENTOS})-a="([^"]*)"`, 'g'))) {
      n++;
      try { if (!Array.isArray(JSON.parse(decodificar(m[1])))) malos.push(path.relative(raiz, p) + ': ' + m[1]); } catch (e) { malos.push(path.relative(raiz, p) + ': ' + m[1]); }
    }
  }
  assert.ok(archivos.length > 50, 'encontré pocas páginas: ' + archivos.length);
  assert.deepEqual(malos, []);
});

// ---------- ACC: lo registrado y lo usado son el mismo conjunto ----------
// controlar_acciones.py ya exige usado ⊆ registrado; acá además lo inverso (ninguna acción registrada quedó muerta).
test('ACC: cada acción registrada se usa en algún data-<evento> o dAcc(), y cada una usada está registrada', () => {
  const registradas = new Set();
  const usadas = new Set();
  const fuentes = JS.map(f => leer(f));
  for (const t of fuentes) {
    for (const m of t.matchAll(/([A-Za-z_$][\w$]*): \(\.\.\.a\) => /g)) registradas.add(m[1]);
    for (const b of t.matchAll(/Object\.assign\(ACC, \{\n([\s\S]*?)\n\s*\}\);/g)) {
      for (const m of b[1].matchAll(/^\s{2,4}([A-Za-z_$][\w$]*): \(/gm)) registradas.add(m[1]);
      for (const m of b[1].matchAll(/^\s{2,4}([A-Za-z_$][\w$]*): [^\n]*=>/gm)) registradas.add(m[1]);
    }
  }
  const otras = [path.join(raiz, 'tools', 'armar.py'), ...fs.readdirSync(path.join(raiz, 'marco')).map(f => path.join(raiz, 'marco', f))];
  (function recorrer(d) {
    for (const x of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git', 'vendor', '.claude'].includes(x.name)) continue;
      const p = path.join(d, x.name);
      if (x.isDirectory()) { if (p !== path.join(raiz, 'tools')) recorrer(p); } else if (x.name.endsWith('.html')) otras.push(p);
    }
  })(raiz);
  for (const t of fuentes.concat(otras.filter(p => fs.statSync(p).isFile()).map(p => fs.readFileSync(p, 'utf8')))) {
    for (const m of t.matchAll(new RegExp(`data-(?:${EVENTOS})="([A-Za-z_$][\\w$]*)"`, 'g'))) usadas.add(m[1]);
    for (const m of t.matchAll(/dAcc\('([A-Za-z_$][\w$]*)'/g)) usadas.add(m[1]);
  }
  // Las que se arman con una variable (data-clic="${f}", gloEnlaces(L, 'acción')): se nombran entre comillas en la llamada.
  const todo = fuentes.join('\n');
  const muertas = [...registradas].filter(n => !usadas.has(n) && !new RegExp(`['"\`]${n.replace(/\$/g, '\\$')}['"\`]`).test(todo));
  assert.ok(registradas.size > 200, 'registradas: ' + registradas.size);
  assert.deepEqual(muertas, [], 'acciones registradas que nada usa');
  assert.deepEqual([...usadas].filter(n => !registradas.has(n)), [], 'acciones usadas sin registrar');
});

// =====================================================================
// 2. Notas y promedios
// =====================================================================
// promedios() lee D.plan y E.materias de su alcance: se le da un contexto propio y se cambia E entre casos.
const ctxP = { D: { plan: PLAN }, E: { materias: {} } };
const P = correr('app.js', ['num', 'promedios', 'fmtProm'], ctxP);
const promDe = materias => { ctxP.E.materias = materias; return P.promedios(); };
const PROMEDIABLES = PLAN.materias.filter(m => m.grupo !== 'idiomas');
const IDIOMAS = PLAN.materias.filter(m => m.grupo === 'idiomas');
assert.ok(IDIOMAS.length >= 4 && PROMEDIABLES.length >= 15);

// Notas como las deja cargar setNota(): de 4 a 10, enteras o con hasta dos decimales con coma; aplazos de 1 a 3.
const notaValida = g.mapear(g.tupla(g.entero(4, 10), g.elegir([0, 0, 0, 0, 50, 25, 75, 33])), ([e, c]) => (e === 10 || !c ? String(e) : e + ',' + String(c).padStart(2, '0')));
const aplazos = g.lista(g.elegir(['1', '2', '3']), 0, 3);
const fichaMateria = g.objeto({ estado: g.elegir(['pendiente', 'cursando', 'regular', 'aprobada', 'aprobada', 'aprobada']), nota: g.unoDe(notaValida, notaValida, g.constante('')), aplazos });
const materiasDelPlan = g.mapear(g.lista(g.tupla(g.elegir(PLAN.materias.map(m => m.id)), fichaMateria), 0, 25), ps => Object.fromEntries(ps));
const numero = s => Number(String(s).replace(',', '.'));

test('promedio: cada promedio está entre la nota más baja y la más alta que lo forman, y cuenta las notas que dice', () => {
  propiedad(materiasDelPlan, M => {
    const r = promDe(j(M));
    const notas = (con, conAp) => PROMEDIABLES.filter(m => con || m.grupo !== 'cbc').flatMap(m => {
      const e = M[m.id]; if (!e) return [];
      return (e.estado === 'aprobada' && e.nota ? [numero(e.nota)] : []).concat(conAp ? e.aplazos.map(Number) : []);
    });
    for (const [k, con, ap] of [['sinCbc', 0, 1], ['conCbc', 1, 1], ['sinCbcSinAplazos', 0, 0], ['conCbcSinAplazos', 1, 0]]) {
      const L = notas(con, ap);
      if (!L.length) { assert.equal(r[k], null, k); continue; }
      assert.ok(r[k] >= Math.min(...L) - 1e-9 && r[k] <= Math.max(...L) + 1e-9, `${k} = ${r[k]} fuera de [${Math.min(...L)}, ${Math.max(...L)}]`);
    }
    assert.equal(r.nSinCbc, notas(0, 1).length);
    assert.equal(r.nConCbc, notas(1, 1).length);
    assert.equal(r.aplazos, PROMEDIABLES.reduce((s, m) => s + ((M[m.id] || {}).aplazos || []).length, 0));
  }, { n: 1500 });
});

test('promedio: con notas de 4 a 10 y aplazos de 1 a 3, sin aplazos queda entre 4 y 10 y nunca por debajo del que los cuenta', () => {
  propiedad(materiasDelPlan, M => {
    const r = promDe(j(M));
    for (const [sin, con] of [['sinCbcSinAplazos', 'sinCbc'], ['conCbcSinAplazos', 'conCbc']]) {
      if (r[sin] != null) assert.ok(r[sin] >= 4 && r[sin] <= 10, `${sin} = ${r[sin]}`);
      if (r[con] != null) assert.ok(r[con] >= 1 && r[con] <= 10, `${con} = ${r[con]}`);
      if (r[sin] != null && r[con] != null) assert.ok(r[sin] >= r[con] - 1e-9, `${sin} ${r[sin]} < ${con} ${r[con]}`);
    }
  }, { n: 1500 });
});

test('promedio: los idiomas no promedian (cambiar su estado, nota o aplazos no mueve ningún número)', () => {
  const idiomas = g.mapear(g.lista(g.tupla(g.elegir(IDIOMAS.map(m => m.id)), fichaMateria), 1, 4), ps => Object.fromEntries(ps));
  propiedad(g.tupla(materiasDelPlan, idiomas), ([M, I]) => {
    const sinIdiomas = j(M);
    IDIOMAS.forEach(m => { delete sinIdiomas[m.id]; });
    assert.deepEqual(promDe(Object.assign(j(sinIdiomas), j(I))), promDe(sinIdiomas));
  }, { n: 1000 });
});

test('promedio: lo que no está en el plan (seminarios sueltos, ids viejos) tampoco cuenta', () => {
  propiedad(g.tupla(materiasDelPlan, g.lista(g.tupla(g.elegir(['sem-x', 'otra', '0999', 'tal', 'frances', 'tesina']), fichaMateria), 1, 4)), ([M, extra]) => {
    const con = Object.assign(Object.fromEntries(extra), j(M));
    assert.deepEqual(promDe(con), promDe(j(M)));
  }, { n: 600 });
});

// Contraejemplo (redondeo): fmtProm usa toFixed(2) sobre la media en coma flotante; cuando la media exacta termina en 5 en el
// tercer decimal y no es representable en binario, se redondea para abajo. Ej.: 8,66 + 4 + 4 + 4,68 = 21,34 → 5,335 → «5,33».
// Con notas enteras pasa recién con 40 notas (aprobadas más aplazos); con medios puntos, desde 20.
const redondeoExacto = centesimos => { const S = centesimos.reduce((a, b) => a + b, 0), n = centesimos.length; const q = Math.floor((2 * S + n) / (2 * n)); return (q / 100).toFixed(2).replace('.', ','); };
const listaCentesimos = g.lista(g.entero(400, 1000), 1, 8);
test('promedio: se muestra redondeado a dos decimales, mitad hacia arriba, como la media exacta', { todo: 'fmtProm(promedio) redondea la media en coma flotante: 8,66 · 4 · 4 · 4,68 da «5,33» (exacto 5,335 → 5,34); con 40 notas enteras, 167/40 = 4,175 da «4,17»' }, () => {
  propiedad(listaCentesimos, cs => {
    const M = {};
    cs.forEach((c, i) => { M[PROMEDIABLES[i].id] = { estado: 'aprobada', nota: (c / 100).toFixed(2).replace('.', ','), aplazos: [] }; });
    assert.equal(P.fmtProm(promDe(M).conCbc), redondeoExacto(cs));
  }, { n: 2000 });
});
test('promedio: con pocas notas enteras (hasta 39) el redondeo de fmtProm coincide con el exacto (exhaustivo)', () => {
  for (let n = 1; n < 40; n++) for (let S = 4 * n; S <= 10 * n; S++) assert.equal(P.fmtProm(S / n), redondeoExacto(Array.from({ length: n }, (_, i) => (i < S % n ? 1 : 0) * 100 + Math.floor(S / n) * 100)), `${S}/${n}`);
});

// ---------- setNota(): lo que guarda tiene que sobrevivir a la recarga ----------
const NORM = ['CLAVE', 'ESTADOS', 'uid', 'MECENAS_GRABADOS', 'juegoVacio', 'extrasVacio', 'estadoVacio', 'RE_ID', 'TIPOS', 'RE_MESA', 'MODOS_ESC',
  'CAMPOS_PAPEL', 'CAMPOS_ESC', 'txt', 'lista', 'normalizar'];
const modulos = () => ({ Ejemplar: cargar('ejemplar'), Papel: cargar('papel'), Paginacion: cargar('paginacion'), Cronograma: cargar('cronograma'), Arcade: cargar('arcade') });
const N = correr('app.js', NORM, modulos());
function conSetNota() {
  const ctx = { V: { errNota: null }, E: { materias: {} }, guardar() {}, render() {} };
  const f = correr('app.js', ['mat', 'setNota'], ctx);
  return (id, v) => { ctx.V.errNota = null; ctx.E.materias = {}; f.setNota(id, v); return { error: ctx.V.errNota, m: ctx.E.materias[id] }; };
}
const setNota = conSetNota();
// Lo que entra en el campo (maxlength="5", inputmode="decimal"): cifras, coma, punto y algún carácter que se escapa del teclado.
const tipeo = g.texto(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '9', '7', ',', ',', '.', ' ', '+', '-', 'e'], 0, 5);

test('setNota: acepta exactamente las notas de 4 a 10 y deja la materia aprobada; de 1 a 3 ofrece cargarlo como aplazo', () => {
  propiedad(g.unoDe(notaValida, g.mapear(g.entero(1, 3), String), tipeo), v => {
    const { error, m } = setNota('0911', v);
    const x = Number(String(v).trim().replace(',', '.'));
    if (String(v).trim() === '') { assert.equal(error, null); assert.equal(m.nota, ''); return; }
    if (x >= 4 && x <= 10) { assert.equal(error, null, v); assert.equal(m.estado, 'aprobada'); assert.equal(numero(m.nota), x); return; }
    assert.ok(error, 'aceptó ' + JSON.stringify(v));
    if (/^\s*[123]\s*$/.test(v)) assert.equal(error.aplazo, String(v).trim());
  }, { n: 3000 });
});

test('setNota: toda nota aceptada sobrevive a guardar y recargar (es un punto fijo de normalizar)', { todo: 'setNota acepta «+6», «8.», «7,125» o «1e1» (Number las lee entre 4 y 10) pero normalizar() solo guarda /^\\d{1,2}(,\\d{1,2})?$/: al recargar, la nota se borra en silencio y la materia queda aprobada sin nota' }, () => {
  propiedad(tipeo, v => {
    const { error, m } = setNota('0911', v);
    if (error) return;
    const n = N.normalizar({ v: 1, materias: { '0911': j(m) } });
    assert.equal(n.materias['0911'].nota, m.nota, `«${v}» se guardó como «${m.nota}» y al recargar quedó «${n.materias['0911'].nota}»`);
  }, { n: 3000 });
});
test('setNota: las notas bien escritas (entera o con una o dos cifras decimales) sí sobreviven a recargar', () => {
  propiedad(notaValida, v => {
    const { error, m } = setNota('0911', v);
    assert.equal(error, null);
    assert.equal(N.normalizar({ v: 1, materias: { '0911': j(m) } }).materias['0911'].nota, v);
  }, { n: 500 });
});

// Contraejemplo (importar): normalizar() acepta cualquier nota de 1 o 2 cifras con 0 a 2 decimales («0», «3», «99», «0,5») y
// promedios() las suma tal cual. Solo llega con una copia o un link de traspaso editados a mano (la pantalla no deja cargarlas).
test('importar: después de normalizar, el promedio sin aplazos queda entre 4 y 10', { todo: 'normalizar() deja pasar notas fuera de 4 a 10 («99», «3», «0,5») en una aprobada; promedios() las cuenta (una sola aprobada con «99» da promedio 99)' }, () => {
  const notaCualquiera = g.mapear(g.tupla(g.entero(0, 99), g.elegir(['', ',5', ',25'])), ([e, d]) => e + d);
  propiedad(g.lista(g.tupla(g.elegir(PROMEDIABLES.map(m => m.id)), notaCualquiera), 1, 5), ps => {
    const n = N.normalizar({ v: 1, materias: Object.fromEntries(ps.map(([id, nota]) => [id, { estado: 'aprobada', nota }])) });
    const r = promDe(j(n.materias));
    if (r.conCbcSinAplazos != null) assert.ok(r.conCbcSinAplazos >= 4 && r.conCbcSinAplazos <= 10, String(r.conCbcSinAplazos));
  }, { n: 500 });
});

// Contraejemplo (fechas): RE_FECHA solo mira la forma, así que «2026-02-31» o «2026-13-45» entran como fecha de aprobación.
// La pantalla las muestra corridas (fecha() de JS desborda al mes siguiente). Llegan solo con una copia editada a mano.
test('importar: toda fecha que normalizar() guarda es una fecha real del calendario', { todo: 'normalizar() acepta «2026-02-31» y «2026-13-45» en aprobada, copia, modif y en los exámenes (RE_FECHA = /^\\d{4}-\\d\\d-\\d\\d$/)' }, () => {
  const f = g.mapear(g.tupla(g.entero(2020, 2027), g.entero(1, 13), g.entero(1, 31)), ([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  const real = s => { const [y, m, d] = s.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };
  propiedad(f, s => {
    const n = N.normalizar({ v: 1, copia: s, materias: { '0911': { estado: 'aprobada', aprobada: s } } });
    for (const x of [n.copia, n.materias['0911'].aprobada]) if (x) assert.ok(real(x), x);
  }, { n: 400 });
});

// =====================================================================
// 3. «Qué vas a rendir»: la clave de cada mesa publicada se puede guardar
// =====================================================================
// mesas.js arma la clave turno|materia|nombre|fecha|hora y alternarMesa() solo la guarda si pasa RE_MESA (lo mismo que exige
// normalizar() al recargar). Si una mesa publicada da una clave que no pasa, el tilde no hace nada.
const RE_MESA = correr('app.js', ['RE_MESA']).RE_MESA;
const M = correr('mesas.js', ['nombreMesa', 'claveMesa']);
const MESAS = JSON.parse(fs.readFileSync(path.join(raiz, 'datos', 'indice.json'), 'utf8')).mesas
  .map(x => JSON.parse(fs.readFileSync(path.join(raiz, 'datos', x.archivo), 'utf8')));

test('mesas publicadas (todas, exhaustivo): cada una da una clave que pasa RE_MESA y no se repite dentro del turno', () => {
  let n = 0;
  for (const tn of MESAS) {
    const claves = tn.mesas.map(x => M.claveMesa(tn, x));
    claves.forEach(k => { n++; assert.match(k, RE_MESA, k); });
    // Dos mesas con la misma clave se tildan juntas: no es un error de la app, pero conviene saberlo.
    assert.equal(new Set(claves).size, claves.length, tn.id + ': claves repetidas');
  }
  assert.ok(n > 20);
});

const IDS_PLAN = PLAN.materias.flatMap(m => [m.id, ...(m.opciones || []).map(o => o.id)]);
const mesaPlausible = g.objeto({ materia: g.unoDe(g.elegir(IDS_PLAN), g.constante('')),
  nombre: g.texto(['Edición', ' ', 'de', 'Libros', 'ñ', '|', '(', ')', ':', 'Seminario', '«', '»', 'a', 'é'], 1, 40),
  catedra: g.unoDe(g.constante(undefined), g.texto(['Pérez', ' ', 'y', 'Gómez', '/'], 1, 6)),
  fecha: g.mapear(g.tupla(g.entero(2026, 2028), g.entero(1, 12), g.entero(1, 28)), ([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`),
  hora: g.elegir(['', '09:00', '18:30']) });
test('mesas: cualquier mesa con datos de la forma publicada (nombre de hasta 120 caracteres) da una clave válida', () => {
  propiedad(g.tupla(g.elegir(['2026-diciembre', '2027-febrero', '2027-marzo']), mesaPlausible), ([id, x]) => {
    if ((M.nombreMesa(x)).length > 160) return;
    assert.match(M.claveMesa({ id }, x), RE_MESA);
  }, { n: 2000 });
});
test('mesas: una mesa de nombre largo (seminario con cátedra, más de 160 caracteres) también se puede elegir', { todo: 'RE_MESA corta el nombre en 160 caracteres: un seminario largo (en la oferta ya hay uno de 152) con «(cátedra …)» da una clave que alternarMesa() descarta sin aviso' }, () => {
  const x = { materia: '', nombre: 'Libros de ficción y no ficción infantiles y juveniles (en edad escolar) prohibidos en la dictadura cívico militar. Prácticas de lectura y de edición', catedra: 'Pérez', fecha: '2026-12-10', hora: '10:00' };
  assert.match(M.claveMesa({ id: '2026-diciembre' }, x), RE_MESA);
});

test('mesas: tildar y destildar la misma mesa deja E.rendir como estaba (y nunca pasa de 200 ni repite)', () => {
  const ctx = { E: { rendir: [] }, RE_MESA, guardar() {}, render() {} };
  const A = correr('mesas.js', ['alternarMesa'], ctx);
  const claves = g.lista(g.elegir(['2026-diciembre|0911|Corrección|2026-12-10|09:00', '2026-diciembre||Alemán|2026-11-30|10:00', 'mal|clave', '2026-diciembre|x|y|2026-12-01|']), 0, 12);
  propiedad(g.tupla(claves, g.elegir(['2026-diciembre|0902|Introducción|2026-12-02|18:00', '2026-diciembre||Inglés|2026-12-03|'])), ([inicio, k]) => {
    ctx.E.rendir = []; inicio.forEach(x => A.alternarMesa(x));
    const antes = j(ctx.E.rendir);
    assert.equal(new Set(antes).size, antes.length);
    assert.ok(antes.every(x => RE_MESA.test(x)));
    A.alternarMesa(k); assert.ok(ctx.E.rendir.includes(k));
    A.alternarMesa(k); assert.deepEqual(ctx.E.rendir, antes);
  }, { n: 500 });
});
