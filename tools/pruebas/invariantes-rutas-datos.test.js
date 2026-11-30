'use strict';
// Invariantes del enrutador de app.js (dirección ↔ pantalla) y de los datos publicados (cruces entre archivos que probar.py no mira).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { correr, raiz } = require('./extraer.js');
const { propiedad, g } = require('./propiedad.js');

const leerJson = (...p) => JSON.parse(fs.readFileSync(path.join(raiz, ...p), 'utf8'));
const SITIO = leerJson('marco', 'sitio.json');
const MARCO = { pantallas: SITIO.pantallas, tabs: SITIO.tabs, tabs_ocultas: SITIO.tabs_ocultas, simuladores: SITIO.simuladores };

// =====================================================================
// Enrutador: rutaActual() y desdeRuta() son inversas
// =====================================================================
const vVacio = () => ({ tab: 'inicio', sim: '', nov: '', faq: '', lec: '', pos: false, bib: 'libros', perIdi: 'es', res: { materia: '', apunte: '', sec: '' }, bus: { q: '' }, doc: '', docRuta: '' });
// correr() copia los globales a su propio contexto: V y location se cambian en el lugar, nunca se reemplazan.
const ctx = { MARCO, V: vVacio(), URLSearchParams, location: { hash: '' } };
const ponerV = o => { for (const k of Object.keys(ctx.V)) delete ctx.V[k]; return Object.assign(ctx.V, o); };
const R = correr('app.js', ['RE_ID', 'tabsDe', 'TABS', 'TODAS_TABS', 'SIMULADORES', 'urlTab', 'rutaActual', 'desdeHash', 'desdeRuta', 'esRutaApp'], ctx);
const partir = ruta => { const m = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(ruta); return [m[1], m[2] || '', m[3] || '']; };
const ir = ruta => { ponerV(vVacio()); const [p, q, h] = partir(ruta); R.desdeRuta(p, q, h); if (ctx.V.tab === 'doc') ctx.V.docRuta = p + q;   // lo hace arrancar() con location
  return ctx.V; };

test('rutas: cada pantalla de marco/sitio.json se abre en su dirección y la dirección vuelve igual (exhaustivo)', () => {
  const urls = Object.entries(SITIO.pantallas).filter(([, p]) => p.url).map(([id, p]) => [id, p.url]);
  assert.ok(urls.length > 20);
  for (const [id, url] of urls) {
    const V = ir(url);
    assert.equal(R.rutaActual(), url, `${id}: ${url} → ${V.tab} → ${R.rutaActual()}`);
    assert.ok(R.esRutaApp(url) || V.tab === 'doc', url);
  }
  for (const s of SITIO.simuladores) { const u = '/simuladores/' + s.id + '.html'; ir(u); assert.equal(ctx.V.sim, s.id); assert.equal(R.rutaActual(), u); }
});

// Estados de la vista a los que se llega tocando la app.
const ident = g.texto('abcdefghijklmnopqrstuvwxyz0123456789-._', 1, 12);
const textoBusqueda = g.texto(['a', 'ñ', ' ', '&', '?', '#', '/', '%', '+', '=', 'é', '"', '<', '😀'], 0, 30);
const TABS_IDS = R.TODAS_TABS.map(t => t[0]);
const vistaGen = g.objeto({ tab: g.elegir(TABS_IDS.concat(['resumenes', 'simuladores', 'lecturas', 'buscar', 'biblioteca', 'novedades', 'preguntas'])),
  sim: g.unoDe(g.constante(''), g.elegir(SITIO.simuladores.map(s => s.id))), nov: g.elegir(['', 'pedidos']), faq: g.elegir(['', 'sin']),
  lec: ident, pos: g.booleano(), bib: g.elegir(['libros', 'per']), perIdi: g.elegir(['es', 'en', 'pt', 'de', 'fr']),
  materia: g.unoDe(g.constante(''), ident), apunte: g.unoDe(g.constante(''), ident), sec: g.unoDe(g.constante(''), ident), q: textoBusqueda });
const armarV = x => Object.assign(vVacio(), { tab: x.tab, sim: x.tab === 'simuladores' ? x.sim : '', nov: x.tab === 'novedades' ? x.nov : '', faq: x.tab === 'preguntas' ? x.faq : '',
  lec: x.tab === 'lecturas' ? x.lec : '', pos: x.tab === 'lecturas' && x.pos, bib: x.tab === 'biblioteca' ? x.bib : 'libros', perIdi: x.tab === 'biblioteca' && x.bib === 'per' ? x.perIdi : 'es',
  res: x.tab === 'resumenes' ? { materia: x.materia, apunte: x.materia && x.apunte, sec: x.materia && x.apunte && x.sec } : { materia: '', apunte: '', sec: '' },
  bus: { q: x.tab === 'buscar' ? x.q : '' } });
const lo = V => ({ tab: V.tab, sim: V.sim, nov: V.nov, faq: V.faq, lec: V.lec, pos: V.pos, bib: V.bib, perIdi: V.bib === 'per' ? V.perIdi : '', res: { materia: V.res.materia || '', apunte: V.res.apunte || '', sec: V.res.sec || '' }, q: V.bus.q.trim() });

test('rutas: de cualquier pantalla, la dirección que muestra la barra vuelve a abrir la misma pantalla', () => {
  propiedad(vistaGen, x => {
    if (x.tab === 'lecturas' && !x.lec) return;
    ponerV(armarV(x));
    if (/^s-/.test(ctx.V.res.sec)) return;   // ver el todo de abajo
    const antes = lo(ctx.V), ruta = R.rutaActual();
    ir(ruta);
    assert.deepEqual(lo(ctx.V), antes, ruta);
    assert.equal(R.rutaActual(), ruta);
    assert.ok(R.esRutaApp(partir(ruta)[0]), 'esRutaApp no reconoce ' + ruta);
  }, { n: 3000 });
});

// Contraejemplo: la sección de un apunte va en el # sin prefijo, pero al leer la dirección se le saca un «s-» inicial (el formato viejo).
// Una sección cuyo id empieza con «s-» (p. ej. «s-1») vuelve como «1».
test('rutas: la sección de un apunte vuelve igual aunque su id empiece con «s-»', { todo: 'rutaActual() escribe #s-1 para la sección «s-1» y desdeRuta() le saca el «s-»: vuelve «1» y el link a esa sección abre el apunte arriba. Hoy ningún título da un id así (ver el control de abajo)' }, () => {
  ponerV(armarV({ tab: 'resumenes', materia: '0911', apunte: 'e1-clases', sec: 's-1', q: '' }));
  const ruta = R.rutaActual();
  ir(ruta);
  assert.equal(ctx.V.res.sec, 's-1');
});
test('rutas: ningún título de sección de los apuntes da un id que empiece con «s-» (exhaustivo sobre resumenes/*.json)', () => {
  // El id de cada sección sale de slug() del h2/h3 (seccionar() en app.js): un título como «S y P» daría «s-y-p».
  const { slug } = correr('app.js', ['sinEtiquetas', 'slug']);
  const dir = path.join(raiz, 'resumenes'), malos = [];
  let n = 0;
  for (const m of fs.readdirSync(dir)) {
    const d = path.join(dir, m);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d).filter(x => x.endsWith('.json'))) {
      const a = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
      if (typeof a.cuerpo !== 'string') continue;
      for (const h of a.cuerpo.matchAll(/<h([23])>([\s\S]*?)<\/h\1>/g)) { n++; const id = slug(h[2]); if (/^s-/.test(id)) malos.push(`${m}/${f}#${id}`); }
    }
  }
  assert.ok(n > 500, 'pocos títulos: ' + n);
  assert.deepEqual(malos, []);
});

test('rutas: los # viejos (#herramientas/…, #escandallo, #pedidos, #biblioteca/per/en) llevan a la misma pantalla que su dirección nueva', () => {
  const hash = g.mapear(g.tupla(g.elegir(TABS_IDS.concat(['herramientas', 'escandallo', 'pedidos', 'simuladores', 'resumenes', 'biblioteca', 'lecturas'])),
    g.elegir(['', 'per', 'pedidos', 'sin-responder', 'poster', ...SITIO.simuladores.map(s => s.id), '0911', 'x y']), g.elegir(['', 'en', 'poster', 'e1-clases'])),
    ([a, b, c]) => '#' + [a, b, c].filter(Boolean).join('/'));
  propiedad(hash, h => {
    ponerV(vVacio()); ctx.location.hash = h;
    if (!R.desdeHash()) return;
    if (ctx.V.tab === 'lecturas' && !ctx.V.lec) return;   // #lecturas sin libro: va a la pantalla de lecturas, sin libro
    const antes = lo(ctx.V), ruta = R.rutaActual();
    ir(ruta);
    assert.deepEqual(lo(ctx.V), antes, `${h} → ${ruta}`);
  }, { n: 2000 });
});

test('rutas: desdeRuta() no tira con ninguna dirección y siempre deja una pestaña conocida (o «doc»)', () => {
  const basura = g.texto(['/', 'r', 'simuladores', '.html', 'index.html', '?', 'q=', '#', 'a', '..', '%', '__proto__', 'lecturas', 'poster'], 0, 10);
  propiedad(g.tupla(basura, basura, basura), ([p, q, h]) => {
    ponerV(vVacio());
    assert.doesNotThrow(() => R.desdeRuta('/' + p, q, h));
    assert.ok(TABS_IDS.includes(ctx.V.tab) || ['doc', 'resumenes', 'simuladores', 'lecturas'].includes(ctx.V.tab), ctx.V.tab);
    assert.ok(ctx.V.bus.q.length <= 100);
  }, { n: 3000 });
});

// =====================================================================
// Datos publicados: cruces entre archivos (exhaustivos)
// =====================================================================
const PLAN = leerJson('datos', 'edicion.json');
const IDS_PLAN = PLAN.materias.flatMap(m => [m.id, ...(m.opciones || []).map(o => o.id)]);
const { RE_ID } = correr('app.js', ['RE_ID']);
const INDICE = leerJson('datos', 'indice.json');

test('datos: los ids del plan (materias y opciones) son únicos y pasan RE_ID, así normalizar() no descarta lo que se cargue en ellos', () => {
  assert.equal(new Set(IDS_PLAN).size, IDS_PLAN.length);
  IDS_PLAN.forEach(id => assert.match(id, RE_ID, id));
  // Cada grupo del plan existe, y cada materia tiene uno.
  const grupos = new Set(PLAN.grupos.map(x => x.id));
  PLAN.materias.forEach(m => assert.ok(grupos.has(m.grupo), m.id + ': grupo ' + m.grupo));
  // Las electivas con opciones guardan la elegida en `opcion`, que también pasa RE_ID.
  PLAN.materias.filter(m => m.opciones).forEach(m => assert.ok(m.electiva, m.id + ' tiene opciones pero no es electiva'));
});

test('datos: cada mesa publicada apunta a una materia del plan (o a ninguna), con fecha real y hora HH:MM', () => {
  const real = s => { const [y, m, d] = s.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d)); return /^\d{4}-\d\d-\d\d$/.test(s) && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };
  for (const t of INDICE.mesas) {
    const tn = leerJson('datos', t.archivo);
    assert.equal(tn.id, t.id);
    for (const x of tn.mesas) {
      assert.ok(x.materia === '' || IDS_PLAN.includes(x.materia), `${t.id}: materia ${x.materia}`);
      assert.ok(real(x.fecha), `${t.id}: fecha ${x.fecha}`);
      assert.ok(x.hora === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(x.hora), `${t.id}: hora ${x.hora}`);
      assert.ok(x.nombre.trim().length > 0);
    }
  }
});

test('datos: cada comisión de la oferta y de idiomas es de una materia conocida y tiene bloques que Horarios entiende', () => {
  const archivos = INDICE.ofertas.map(o => o.archivo).concat((INDICE.idiomas || []).map(o => o.archivo));
  assert.ok(archivos.length >= 1);
  for (const f of archivos) {
    const of = leerJson('datos', f), extras = new Set((of.extras || []).map(e => e.id));
    const ids = of.comisiones.map(c => c.id);
    assert.equal(new Set(ids).size, ids.length, f + ': comisiones repetidas');
    for (const c of of.comisiones) {
      assert.ok(IDS_PLAN.includes(c.materia) || extras.has(c.materia), `${f}: ${c.id} de ${c.materia}`);
      // normalizar() guarda la elegida recortada a 120 caracteres: un id más largo se perdería al recargar.
      assert.ok(c.id.length <= 120 && RE_ID.test(c.id), `${f}: id ${c.id}`);
      assert.ok(c.bloques.length > 0, `${f}: ${c.id} sin horario`);
      for (const b of c.bloques) {
        assert.ok(Number.isInteger(b.dia) && b.dia >= 1 && b.dia <= 6, `${c.id}: día ${b.dia}`);
        assert.match(b.desde, /^([01]\d|2[0-3]):[0-5]\d$/); assert.match(b.hasta, /^([01]\d|2[0-3]):[0-5]\d$/);
        assert.ok(b.desde < b.hasta, `${c.id}: ${b.desde}–${b.hasta}`);
      }
      // Una comisión no se pisa a sí misma (si no, resumen() inventa huecos: ver invariantes-modulos).
      c.bloques.forEach((x, i) => c.bloques.forEach((y, k) => assert.ok(i >= k || x.dia !== y.dia || x.hasta <= y.desde || y.hasta <= x.desde, `${c.id} se pisa a sí misma`)));
    }
  }
});

test('datos: el calendario tiene feriados del año, ordenados y sin repetir, y períodos y eventos que no terminan antes de empezar', () => {
  for (const c of INDICE.calendarios) {
    const cal = leerJson('datos', c.archivo);
    const fs_ = cal.feriados.map(f => f.fecha);
    assert.deepEqual(fs_, fs_.slice().sort());
    assert.equal(new Set(fs_).size, fs_.length);
    fs_.forEach(f => assert.ok(f.startsWith(String(cal.anio)), f));
    for (const x of cal.periodos.concat(cal.eventos)) assert.ok(!x.hasta || x.desde <= x.hasta, `${x.t || x.id}: ${x.desde}–${x.hasta}`);
    // Los cuatrimestres no se pisan entre sí.
    const P = cal.periodos.slice().sort((a, b) => (a.desde < b.desde ? -1 : 1));
    for (let i = 1; i < P.length; i++) assert.ok(P[i - 1].hasta < P[i].desde, P[i - 1].id + ' y ' + P[i].id);
  }
});

test('datos: cada novedad que nombra materias nombra materias del plan, y la más nueva tiene la fecha más nueva', () => {
  const N = leerJson('datos', 'novedades.json').novedades;
  for (const x of N) (x.materias || []).forEach(id => assert.ok(IDS_PLAN.includes(id), `v${x.v}: ${id}`));
  // colofonInicio() toma la fecha más nueva de todas, no la de la primera: la primera tiene que ser la más nueva.
  assert.equal(N[0].fecha, N.map(x => x.fecha).sort().pop());
});
