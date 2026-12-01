'use strict';
// Service worker (sw.js) en un contexto aislado: caches, fetch y los eventos de install/fetch simulados en memoria.
// Regresiones del paso 27 (d2c3533, arreglos de la revisión): redirecciones en el núcleo, ?v= viejo sin red y guardar con red lenta.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { leer } = require('./extraer.js');
const { propiedad, g } = require('./propiedad.js');

const ORIGEN = 'https://galera.com.ar';

// Respuesta mínima: ok, status, redirected, clone().
const respuesta = (cuerpo, o = {}) => ({ cuerpo, ok: (o.status || 200) < 400, status: o.status || 200, redirected: !!o.redirected, clone() { return respuesta(cuerpo, o); } });

// Caché en memoria con match(…, { ignoreSearch }).
function almacen() {
  const cajas = new Map();
  const abrir = nombre => {
    if (!cajas.has(nombre)) cajas.set(nombre, new Map());
    const m = cajas.get(nombre);
    const clave = r => { const u = new URL(typeof r === 'string' ? r : r.url, ORIGEN); return u.pathname + u.search; };
    return {
      put: async (r, res) => { m.set(clave(r), res); },
      match: async (r, o) => {
        const k = clave(r);
        if (m.has(k)) return m.get(k);
        if (o && o.ignoreSearch) { const sin = k.split('?')[0]; for (const [kk, v] of m) if (kk.split('?')[0] === sin) return v; }
        return undefined;
      },
    };
  };
  return { cajas, api: { open: async n => abrir(n), keys: async () => [...cajas.keys()], delete: async n => cajas.delete(n) } };
}

// Carga sw.js con un núcleo y una espera propios (la de verdad es 4 s) y devuelve lo necesario para disparar eventos.
function cargarSw({ nucleo = [], huella = 'h1', espera = 20, red }) {
  const fuente = leer('sw.js')
    .replace(/^const NUCLEO = \[\];.*$/m, `const NUCLEO = ${JSON.stringify(nucleo)};`)
    .replace(/^const HUELLA = 'dev';.*$/m, `const HUELLA = '${huella}';`)
    .replace(/ESPERA = 4000/, `ESPERA = ${espera}`);
  assert.ok(fuente.includes(`const NUCLEO = ${JSON.stringify(nucleo)}`) && fuente.includes(`ESPERA = ${espera}`), 'cambiaron las líneas que escribe armar.py en sw.js');
  const oyentes = {}, cache = almacen(), pedidos = [];
  class Request { constructor(url, o = {}) { this.url = new URL(url, ORIGEN).href; this.cache = o.cache; this.method = 'GET'; this.mode = o.mode || 'cors'; } }
  const ctx = {
    self: { addEventListener: (t, f) => { oyentes[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} } },
    location: new URL(ORIGEN + '/sw.js'), caches: cache.api, URL, Request, Promise, setTimeout, clearTimeout, console,
    Response: { error: () => ({ error: true, ok: false, status: 0 }) },
    fetch: async r => { const url = typeof r === 'string' ? new URL(r, ORIGEN).href : r.url; pedidos.push(url); return red(url); },
  };
  vm.runInNewContext(fuente, ctx, { filename: 'sw.js' });
  const evento = request => {
    const esperas = []; let resp;
    const e = { request, waitUntil: p => esperas.push(p), respondWith: p => { resp = p; } };
    return { e, esperas, resp: () => resp };
  };
  return {
    cache, pedidos, Request,
    instalar: async () => { const ev = evento(null); oyentes.install(ev.e); await Promise.all(ev.esperas); },
    pedir: (url, mode) => { const r = new Request(url, { mode }); const ev = evento(r); oyentes.fetch(ev.e); return ev; },
  };
}

test('d2c3533 (paso 27): si una ruta del núcleo redirige, la instalación falla entera (no se guarda la redirección)', async () => {
  const rutas = ['/', '/carrera/', '/horarios/', '/calendario/', '/app.js?v=1', '/datos/indice.json', '/estilos.css?v=2', '/img/folio-hola.svg'];
  const casos = [];
  propiedad(g.lista(g.elegir(['ok', 'ok', 'ok', 'redirige', 'error']), rutas.length, rutas.length), xs => { casos.push(xs); }, { n: 60 });
  for (const estados of casos) {
    const sw = cargarSw({ nucleo: rutas, red: url => { const i = rutas.indexOf(new URL(url).pathname + new URL(url).search); const s = estados[i];
      return respuesta(url, s === 'redirige' ? { redirected: true } : s === 'error' ? { status: 404 } : {}); } });
    const todoBien = estados.every(s => s === 'ok');
    let fallo = null;
    try { await sw.instalar(); } catch (e) { fallo = e; }
    assert.equal(!fallo, todoBien, `estados ${estados.join(',')}: ${fallo ? 'falló' : 'instaló'}`);
    if (todoBien) {
      const nuc = sw.cache.cajas.get('galera-nucleo-h1');
      assert.deepEqual([...nuc.keys()].sort(), rutas.slice().sort());
    }
  }
});

test('d2c3533 (paso 27): una pestaña vieja sin red recibe de la misma ruta la copia del núcleo actual aunque el ?v= sea otro', async () => {
  const casos = [];
  propiedad(g.tupla(g.elegir(['/app.js', '/estilos.css', '/compartir.js', '/num.js']), g.entero(1, 99999), g.entero(1, 99999)), x => { casos.push(x); }, { n: 40 });
  for (const [ruta, nueva, vieja] of casos) {
    if (nueva === vieja) continue;
    const nucleo = [`${ruta}?v=${nueva}`];
    let conRed = true;
    const sw = cargarSw({ nucleo, red: url => { if (!conRed) throw new TypeError('sin red'); return respuesta('nuevo:' + url); } });
    await sw.instalar();
    conRed = false;
    const ev = sw.pedir(`${ORIGEN}${ruta}?v=${vieja}`);
    const res = await ev.resp();
    assert.ok(!res.error, `${ruta}?v=${vieja} sin red dio error en vez de la copia del núcleo`);
    assert.equal(res.cuerpo, `nuevo:${ORIGEN}${ruta}?v=${nueva}`);
    // Y una ruta que no está en el núcleo, sin red y sin copia: error, no otra cosa.
    const otra = await sw.pedir(`${ORIGEN}/otro-archivo.js?v=${vieja}`).resp();
    assert.equal(otra.error, true);
  }
});

test('d2c3533 (paso 27): con red lenta se sirve la copia a tiempo y lo que llega después igual se guarda', async () => {
  for (const ruta of ['/novedades/', '/datos/novedades.json', '/resumenes/indice.json']) {
    let soltar;
    const llega = new Promise(r => { soltar = r; });
    let lento = false;
    const sw = cargarSw({ nucleo: [], espera: 10, red: async url => { if (lento) await llega; return respuesta((lento ? 'nuevo:' : 'viejo:') + url); } });
    // Primera visita, con red: queda la copia vieja en lo visitado.
    const ev1 = sw.pedir(ORIGEN + ruta, ruta.endsWith('/') ? 'navigate' : 'cors');
    assert.equal((await ev1.resp()).cuerpo, 'viejo:' + ORIGEN + ruta);
    await Promise.all(ev1.esperas);
    // Segunda, con la red colgada: a los 10 ms sale la copia; waitUntil ya se llamó (en forma sincrónica) y sostiene el guardado.
    lento = true;
    const ev2 = sw.pedir(ORIGEN + ruta, ruta.endsWith('/') ? 'navigate' : 'cors');
    assert.equal(ev2.esperas.length, 1, 'waitUntil se tiene que llamar dentro del evento, no cuando llega la red');
    assert.equal((await ev2.resp()).cuerpo, 'viejo:' + ORIGEN + ruta, 'no sirvió la copia a tiempo');
    soltar();
    await Promise.all(ev2.esperas);
    const guardado = await (await sw.cache.api.open('galera-sw-2')).match(ORIGEN + ruta);
    assert.equal(guardado.cuerpo, 'nuevo:' + ORIGEN + ruta, 'lo que llegó tarde no se guardó');
  }
});
