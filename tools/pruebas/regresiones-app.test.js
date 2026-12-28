'use strict';
// Regresiones de lo que dibuja o decide app.js (y compartir.js), con las funciones recortadas por nombre (extraer.js) y corridas aisladas.
// Cada prueba lleva la versión o el commit del arreglo. Las marcadas `todo` documentan un bug que sigue vivo: no fallan el comando.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { cargar, raiz } = require('./cargar.js');
const { recortar, recortarPantalla, correr, leer, PANTALLAS } = require('./extraer.js');
const { propiedad, g } = require('./propiedad.js');

const APP = leer('app.js');
const datos = f => JSON.parse(fs.readFileSync(path.join(raiz, 'datos', f), 'utf8'));
const SITIO = JSON.parse(fs.readFileSync(path.join(raiz, 'marco', 'sitio.json'), 'utf8'));
const PLAN = datos('edicion.json');
const EMOJI = /\p{Extended_Pictographic}/u;
const sinEtiquetas = s => s.replace(/<[^>]*>/g, ' ');

// ---------- 0bdeaf0: la portada sin ícono escribía d="undefined" ----------
test('0bdeaf0: cada entrada del índice de la portada (menú de cada perfil) tiene ícono y bajada', () => {
  const { ICONO_INICIO, BAJADAS } = correr('app.js', ['ICONO_INICIO', 'BAJADAS']);
  const faltan = [];
  for (const per of Object.keys(SITIO.menu)) {
    // vInicio() lista todos los grupos del menú salvo «Galera».
    for (const [grupo, ids] of SITIO.menu[per]) {
      if (grupo === 'Galera') continue;
      for (const id of ids) {
        if (!/^M[\d\s.,MmLlHhVvCcSsQqTtAaZz-]+$/.test(ICONO_INICIO[id] || '')) faltan.push(`${per}: ícono de ${id}`);
        if (typeof (BAJADAS[per] || {})[id] !== 'string' || !BAJADAS[per][id].trim()) faltan.push(`${per}: bajada de ${id}`);
      }
    }
  }
  assert.deepEqual(faltan, []);
});

// ---------- 76be108: el color de cada materia en «Mi semana» dependía del orden de las comisiones ----------
test('76be108: coloresSemana da colores distintos y no depende del orden en que se eligieron las materias', () => {
  const pigs = datos('pigmentos.json').pigmentos, lisos = pigs.filter(p => p.plano);
  const { coloresSemana } = correr('compartir.js', ['coloresSemana'], { D: { plan: PLAN } });
  const ids = [...new Set(PLAN.materias.flatMap(m => [m.id, ...(m.opciones || []).map(o => o.id)])), 'propia-1', 'propia-2'];
  const propio = id => { const m = PLAN.materias.find(x => x.id === id || (x.opciones || []).some(o => o.id === id)); return m ? m.pigmento : null; };
  // Una semana: hasta tantas materias como colores lisos (más ya no pueden ser todos distintos), en cualquier orden.
  const semana = g.mapear(g.lista(g.elegir(ids), 1, lisos.length), xs => [...new Set(xs)]);
  propiedad(g.tupla(semana, g.entero(0, 1e9)), ([sel, s]) => {
    const otra = sel.slice().sort((a, b) => ((a.charCodeAt(0) * s) % 97) - ((b.charCodeAt(0) * s) % 97) || (a < b ? -1 : 1)).reverse();
    const c1 = { ...coloresSemana(sel, pigs) }, c2 = { ...coloresSemana(otra, pigs) };
    assert.deepEqual(Object.keys(c1).sort(), sel.slice().sort());
    assert.equal(new Set(Object.values(c1)).size, sel.length, 'dos materias de la semana con el mismo color');
    Object.values(c1).forEach(h => assert.ok(lisos.some(p => p.hex === h), 'color fuera de los lisos: ' + h));
    // Una materia cuyo pigmento propio no comparte con otra de la semana lo conserva, sea cual sea el orden.
    for (const id of sel) {
      const p = propio(id), hex = (lisos.find(x => x.nombre === p) || {}).hex;
      if (hex && sel.filter(o => propio(o) === p).length === 1) {
        assert.equal(c1[id], hex, `${id} perdió su pigmento (${p})`);
        assert.equal(c2[id], hex, `${id} perdió su pigmento (${p}) con otro orden`);
      }
    }
  }, { n: 500 });
});

// ---------- v18: aprobadas sin nota ----------
test('v18: Mi carrera avisa cuántas aprobadas no tienen nota (salvo idiomas) y lleva a cargar la primera', () => {
  const E = { materias: {} };
  const f = correr('app.js', ['esc', 'arg', 'num', 'faltanNotas'], { D: { plan: PLAN }, V: { demo: false }, E });
  const nota = g.elegir(['', '7', '8,5', '0', 'x', '10', null]);
  const ids = PLAN.materias.map(m => m.id);
  propiedad(g.lista(g.tupla(g.elegir(ids), g.elegir(['aprobada', 'aprobada', 'regular', 'pendiente']), nota), 0, 15), filas => {
    E.materias = {};
    for (const [id, estado, n] of filas) E.materias[id] = { estado, nota: n };
    const sin = PLAN.materias.filter(m => m.grupo !== 'idiomas' && (E.materias[m.id] || {}).estado === 'aprobada' && !(Number(String(E.materias[m.id].nota || '').replace(',', '.')) > 0));
    const html = f.faltanNotas();
    if (!sin.length) return assert.equal(html, '');
    assert.match(sinEtiquetas(html), sin.length === 1 ? /Falta 1 nota/ : new RegExp(`Faltan ${sin.length} notas`));
    assert.ok(html.includes(`data-clic="abrirMateria"`) && html.includes(f.arg(sin[0].id)), 'el botón no lleva a la primera materia sin nota');
  }, { n: 400 });
});

// ---------- v56: largo máximo en los campos y mail revisado antes de mandar ----------
test('v56: el mail de la suscripción y del buzón se revisa: nada de espacios, < > ni más de 120 caracteres', () => {
  const { mailValido } = correr('app.js', ['RE_MAIL', 'mailValido']);
  const parte = (min, max) => g.texto('abcxyz019._-+', min, max);
  // Los bien formados pasan.
  propiedad(g.tupla(parte(1, 20), parte(1, 20), g.texto('abcdefgh', 2, 6)), ([u, d, tld]) => {
    assert.equal(mailValido(`${u}@${d}.${tld}`), true, `${u}@${d}.${tld}`);
  }, { n: 400 });
  // Con un carácter prohibido en cualquier lugar, o demasiado largos, no.
  propiedad(g.tupla(parte(1, 10), parte(1, 10), g.elegir([' ', '<', '>', '"', ',', ';', '(', ')', '\\', '\n', '@']), g.entero(0, 2)), ([u, d, mal, donde]) => {
    const partes = [u, d, 'com']; partes[donde] = partes[donde] + mal;
    const m = `${partes[0]}@${partes[1]}.${partes[2]}`;
    assert.equal(mailValido(m), false, JSON.stringify(m));
  }, { n: 400 });
  propiedad(g.entero(121, 400), n => { assert.equal(mailValido('a'.repeat(n - 10) + '@ejemplo.ar'), false); }, { n: 50 });
  for (const v of [null, undefined, 42, {}, [], '']) assert.equal(mailValido(v), false, String(v));
});

test('v56: lo que se manda al buzón se recorta a 2.000 caracteres, venga como venga', async () => {
  let enviado;
  const fetch = async (url, o) => { enviado = JSON.parse(o.body); return { json: async () => ({ ok: true }) }; };
  const { postBuzonDatos } = correr('app.js', ['BUZON', 'postBuzonDatos'], { fetch, V: { tab: 'inicio' } });
  const textos = [];
  propiedad(g.unoDe(g.texto('ab ñ<>', 0, 50), g.mapear(g.entero(1990, 6000), n => 'x'.repeat(n)), g.cualquiera(1)), t => { textos.push(t); }, { n: 80 });
  for (const t of textos) {
    await postBuzonDatos({ texto: t, contacto: '' });
    assert.equal(typeof enviado.texto, 'string');
    assert.ok(enviado.texto.length <= 2000, 'mandó ' + enviado.texto.length);
    assert.equal(enviado.sitio, 'cursada');
  }
});

test('v56: los campos de texto del formulario de sugerencias y de la suscripción tienen largo máximo', () => {
  const sinTope = [];
  for (const fn of ['idea', 'avisame']) {
    const cuerpo = recortarPantalla(fn);
    for (const m of cuerpo.matchAll(/<(input|textarea)\b[^>]*>/g)) if (!/maxlength=/.test(m[0]) && !/tabindex="-1"|type="(checkbox|radio)"/.test(m[0])) sinTope.push(`${fn}: ${m[0].slice(0, 80)}`);
  }
  assert.deepEqual(sinTope, []);
});

test('v56: todos los campos de texto de app.js (y de las pantallas que salieron de él) tienen largo máximo', () => {
  const sinTope = [...PANTALLAS.map(leer).join('\n').matchAll(/<(input|textarea)\b[^>]*>/g)].map(m => m[0])
    .filter(t => !/maxlength=/.test(t) && !/tabindex="-1"|readonly|type="(checkbox|radio|file|range|date|time|number|search|hidden)"/.test(t));
  assert.deepEqual(sinTope.map(t => t.slice(0, 70)), []);
});

// ---------- v111 / v112: sin emojis en los avisos ni en los botones del grafo y del directorio ----------
// Argumentos de cada llamada a aviso(…) (el texto del aviso), con los paréntesis balanceados.
function llamadas(fuente, nombre) {
  const out = [];
  for (const m of fuente.matchAll(new RegExp(`(?<![\\w.$])${nombre}\\(`, 'g'))) {
    if (/function\s*$/.test(fuente.slice(Math.max(0, m.index - 10), m.index))) continue;
    let i = m.index + m[0].length, prof = 1, q = null;
    while (i < fuente.length && prof) { const c = fuente[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === '"' || c === "'" || c === '`') q = c; else if (c === '(') prof++; else if (c === ')') prof--; i++; }
    out.push(fuente.slice(m.index + m[0].length, i - 1));
  }
  return out;
}

test('v112: ningún aviso de app.js lleva emojis', () => {
  const con = [...PANTALLAS, 'compartir.js', 'arcade-ui.js'].flatMap(f => llamadas(leer(f), 'aviso').filter(a => EMOJI.test(a)).map(a => `${f}: aviso(${a.slice(0, 60)})`));
  assert.deepEqual(con, []);
});

test('v112: las novedades no llevan emojis', () => {
  const con = datos('novedades.json').novedades.filter(n => EMOJI.test(JSON.stringify(n))).map(n => n.v);
  assert.deepEqual(con, []);
});

test('v111: sin emojis ni símbolos sueltos en los botones del grafo del glosario y del directorio', () => {
  const malos = [];
  for (const fn of ['gloEnlaces', 'glosarioLista', 'gloGrafoHtml', 'vGlosario', 'vDirectorio', 'directorioMapa']) {
    const cuerpo = recortarPantalla(fn);
    for (const m of cuerpo.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)) {
      const texto = sinEtiquetas(m[1]).replace(/\$\{[^}]*\}/g, '');
      if (EMOJI.test(texto) || /[←-⇿☀-➿⬀-⯿]/.test(texto)) malos.push(`${fn}: ${texto.trim().slice(0, 40)}`);
    }
  }
  assert.deepEqual(malos, []);
});

// ---------- v154: la cabecera de escritorio se corría al cargar ----------
test('v154: los botones de la cabecera vienen visibles en el HTML (sin hidden) y el del tema trae su ícono', () => {
  const tpl = fs.readFileSync(path.join(raiz, 'marco', 'app-cabecera.tpl'), 'utf8');
  const botones = [...tpl.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(m => m[0]);
  assert.ok(botones.length >= 3);
  assert.deepEqual(botones.filter(b => /\shidden(?=[\s>=])/.test(b.slice(0, b.indexOf('>') + 1))).map(b => b.slice(0, 80)), []);
  assert.ok(botones.some(b => /data-clic="avisame"/.test(b)), 'el botón «Avisame» tiene que estar en la plantilla');
  const tema = botones.find(b => /id="tema"/.test(b));
  assert.ok(tema && /<svg[\s\S]*<path d="[^"]+"/.test(tema), 'el botón del tema viene vacío');
});

// ---------- v188: «Cómo se sostiene» dejó de pedir el rango de Claude ----------
test('v188: ningún script pide sostener-claude.json (ya no se genera)', () => {
  const js = fs.readdirSync(raiz).filter(f => f.endsWith('.js'));
  assert.deepEqual(js.filter(f => leer(f).includes('sostener-claude')), []);
  assert.equal(fs.existsSync(path.join(raiz, 'datos', 'sostener-claude.json')), false);
});

// ---------- comparador de escandallo: TypeError conocido (PRUEBAS.md, recorridos.py NO_TOCAR) ----------
test('recorridos (NO_TOCAR): el comparador de títulos se dibuja con cualquier lista de títulos, vacía incluida', () => {
  const Escandallo = globalThis.Escandallo;
  const E = { comparador: null };
  const f = correr('simuladores-ui.js', ['n2', '$$', 'pasosMano', 'conTus', 'cmpS', 'ay', 'exp', 'cmpResultado', 'cmpPasos'],
    { Escandallo, E, V: { ayuda: {} }, AYUDA: {}, nombreAy: k => k, arg: v => JSON.stringify(String(v)) }, recortar(APP, 'esc'));
  const cifra = g.elegir(['', '0', '1500', '18.000', '4,6', '-3', 'x']);
  const titulo = g.objeto({ t: g.elegir(['', 'Uno', 'Dos']), pvp: cifra, desc: cifra, inu: cifra, cdu: cifra, q: cifra });
  propiedad(g.objeto({ ce: cifra, ganancia: cifra, titulos: g.lista(titulo, 0, 4) }), c => {
    E.comparador = c;
    assert.doesNotThrow(() => f.cmpResultado(), 'cmpResultado');
    assert.doesNotThrow(() => f.cmpPasos(), 'cmpPasos');
  }, { n: 300 });
});

test('el comparador de títulos se dibuja con el ejemplo y con dos o más títulos completos', () => {
  const Escandallo = globalThis.Escandallo;
  const E = { comparador: null };
  const f = correr('simuladores-ui.js', ['n2', '$$', 'pasosMano', 'conTus', 'cmpS', 'ay', 'exp', 'cmpResultado', 'cmpPasos'],
    { Escandallo, E, V: { ayuda: {} }, AYUDA: {}, nombreAy: k => k, arg: v => JSON.stringify(String(v)) }, recortar(APP, 'esc'));
  assert.match(f.cmpPasos(), /Cómo se hace a mano/);
  const cifra = g.mapear(g.entero(1, 99999), String);
  const titulo = g.objeto({ t: g.elegir(['Uno', 'Dos', 'Tres']), pvp: cifra, desc: g.mapear(g.entero(0, 60), String), inu: g.constante(''), cdu: cifra, q: cifra });
  propiedad(g.objeto({ ce: cifra, ganancia: cifra, titulos: g.lista(titulo, 2, 6) }), c => {
    E.comparador = c;
    assert.doesNotThrow(() => f.cmpResultado());
    assert.doesNotThrow(() => f.cmpPasos());
  }, { n: 200 });
});

// ---------- v180: una aprobada sin ejemplar (el sorteo falló por la red) ----------
test('v180: en el álbum, una aprobada sin ejemplar se cuenta como aprobada pero no inventa un ejemplar', () => {
  const E = { materias: {} };
  const { itemsAlbum } = correr('compartir.js', ['itemsAlbum'], { D: { plan: PLAN }, E, nombreDe: m => m.nombre, inicial: s => s.charAt(0) });
  const ids = PLAN.materias.map(m => m.id);
  const ej = g.unoDe(g.constante(undefined), g.constante(null), g.objeto({ p: g.elegir(['ocre', 'sepia']), f: g.elegir(['monje', 'imprenta']), n: g.constante(0), r: g.constante(0) }));
  propiedad(g.lista(g.tupla(g.elegir(ids), g.elegir(['aprobada', 'aprobada', 'regular', 'pendiente', 'cursando']), ej), 0, 20), filas => {
    E.materias = {};
    for (const [id, estado, x] of filas) E.materias[id] = x === undefined ? { estado } : { estado, ejemplar: x };
    const items = JSON.parse(JSON.stringify(itemsAlbum()));
    assert.deepEqual(items.map(i => i.id), ids, 'van todas las materias del plan, en orden');
    for (const it of items) {
      const e = E.materias[it.id] || {};
      assert.equal(it.aprobada, e.estado === 'aprobada', it.id);
      if (e.estado !== 'aprobada') assert.equal(it.ej, null, `${it.id}: una no aprobada no muestra ejemplar`);
      else assert.deepEqual(it.ej, e.ejemplar || null, `${it.id}: el ejemplar es el guardado o ninguno`);
    }
  }, { n: 300 });
});

// ---------- v219: tablero de la bibliografía (/textos/) ----------
test('v219: datos/textos.json y la cobertura de resumenes/indice.json cuentan lo mismo, materia por materia', () => {
  const T = datos('textos.json').materias, C = JSON.parse(fs.readFileSync(path.join(raiz, 'resumenes', 'indice.json'), 'utf8')).cobertura;
  const n = (m, e) => m.textos.filter(x => x[2] === e).length;
  assert.deepEqual(T.map(m => [m.id, m.textos.length, n(m, 'r'), n(m, 'p'), n(m, 'f')]), C.map(c => [c.id, c.total, c.resumidos, c.en_proceso, c.faltan.length]));
});
test('v219: el tablero filtra por estado y sin tildes, pone primero los que faltan y «Tengo este texto» manda la cita que se tocó', () => {
  const V = { tx: { q: '', mat: '', est: '' } }, mails = [];
  const m = { id: 'x', nombre: 'X', textos: [['U1', 'Áviles, uno', 'r'], ['U1', 'Eco, dos', 'p'], ['U2', 'Aviles, tres', 'f']] };
  const { textosDe, txMandar } = correr('textos-ui.js', ['textosDe', 'txMandar'], { V, D: { textos: { materias: [m] } }, sinTildes: s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), mailTexto: (...a) => mails.push(a) });
  assert.deepEqual(Array.from(textosDe(m), x => x[1]), [2, 1, 0]);
  V.tx.q = 'avilés'; assert.deepEqual(Array.from(textosDe(m), x => x[1]), [2, 0]);
  V.tx.est = 'r'; assert.deepEqual(Array.from(textosDe(m), x => x[1]), [0]);
  txMandar(0, 2); txMandar(0, 9);
  assert.deepEqual(mails, [['x', 'X', 'U2', 'Aviles, tres']]);
});
