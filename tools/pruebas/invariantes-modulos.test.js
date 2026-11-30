'use strict';
// Invariantes implícitos de los módulos sin DOM (horarios, num, papel, escandallo, cronograma, traspaso), como propiedades sobre
// muchos casos generados. Las pruebas de cada módulo (<módulo>.test.js) fijan ejemplos; estas fijan lo que vale para todos.
const test = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('./cargar.js');
const { propiedad, g, azar } = require('./propiedad.js');

const H = cargar('horarios');
const Num = cargar('num');
const Papel = cargar('papel');
const Esc = cargar('escandallo');
const Cron = cargar('cronograma');
const T = cargar('traspaso');

const cerca = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const j = x => JSON.parse(JSON.stringify(x));

// =====================================================================
// Horarios
// =====================================================================
const hora = g.mapear(g.entero(7 * 4, 23 * 4), q => H.hhmm(q * 15));          // cuartos de hora de 07:00 a 23:00
const bloque = g.mapear(g.tupla(g.entero(1, 6), g.entero(7 * 4, 22 * 4), g.entero(1, 16)), ([dia, a, d]) => ({ dia, desde: H.hhmm(a * 15), hasta: H.hhmm(Math.min(a + d, 23 * 4) * 15) }));
let nCom = 0;
const comision = (materia, tipo) => g.mapear(g.lista(bloque, 1, 3), bloques => ({ id: 'c' + (nCom++), materia, tipo, nombre: '', bloques }));
const comisiones = g.mapear(g.lista(g.tupla(g.elegir(['M1', 'M2', 'M3', 'M4']), g.elegir(['Teórico', 'Práctico']), g.lista(bloque, 1, 3)), 0, 9),
  L => L.map(([materia, tipo, bloques], i) => ({ id: 'c' + i, materia, tipo, nombre: '', bloques })));
const solapa = (a, b) => Math.max(0, Math.min(H.min(a.hasta), H.min(b.hasta)) - Math.max(H.min(a.desde), H.min(b.desde)));

test('horarios: min y hhmm son inversas en todo el día (exhaustivo)', () => {
  for (let m = 0; m < 24 * 60; m++) { assert.equal(H.min(H.hhmm(m)), m); assert.match(H.hhmm(m), /^\d\d:\d\d$/); }
});

test('horarios: sePisan es simétrica y equivale a que el tramo común dure más de cero', () => {
  propiedad(g.tupla(bloque, bloque), ([a, b]) => {
    assert.equal(H.sePisan(a, b), H.sePisan(b, a));
    assert.equal(H.sePisan(a, b), a.dia === b.dia && solapa(a, b) > 0);
    assert.equal(H.sePisan(a, a), true);
  }, { n: 3000 });
});

test('horarios: choques lista exactamente los pares de bloques de comisiones distintas que se pisan, con el tramo común', () => {
  propiedad(comisiones, cs => {
    const r = H.choques(cs);
    let esperado = 0;
    for (let i = 0; i < cs.length; i++) for (let k = i + 1; k < cs.length; k++) for (const x of cs[i].bloques) for (const y of cs[k].bloques) if (H.sePisan(x, y)) esperado++;
    assert.equal(r.length, esperado);
    for (const c of r) {
      assert.notEqual(c.a, c.b);
      assert.ok(c.desde < c.hasta, `${c.desde}–${c.hasta}`);
      assert.ok([c.a, c.b].every(k => k.bloques.some(b => b.dia === c.dia && b.desde <= c.desde && c.hasta <= b.hasta)), 'el choque cae fuera de los bloques');
    }
  }, { n: 1500 });
});

test('horarios: resumen suma las horas de clase, cuenta los días con clase y nunca da huecos negativos', () => {
  propiedad(g.tupla(comisiones, g.lista(bloque, 0, 3)), ([cs, bl]) => {
    const r = H.resumen(cs, bl);
    const bs = cs.flatMap(c => c.bloques);
    assert.equal(r.clase, bs.reduce((s, b) => s + H.min(b.hasta) - H.min(b.desde), 0));
    assert.deepEqual(r.dias, [...new Set(bs.map(b => b.dia))].sort((a, b) => a - b));
    assert.ok(r.huecos >= 0 && r.enBloqueo >= 0);
    if (bs.length) { assert.ok(r.entrada <= r.salida); assert.equal(r.entrada, H.hhmm(Math.min(...bs.map(b => H.min(b.desde))))); }
  }, { n: 1500 });
});

// Sin bloques que se pisen, lo que va de la entrada a la salida de cada día es clase o hueco: nada más.
const sinSolapar = cs => { const bs = cs.flatMap(c => c.bloques); return bs.every((x, i) => bs.every((y, k) => i === k || !H.sePisan(x, y))); };
test('horarios: sin choques, en cada día clase + huecos = de la primera entrada a la última salida', () => {
  propiedad(comisiones, cs => {
    if (!sinSolapar(cs)) return;
    const bs = cs.flatMap(c => c.bloques);
    const r = H.resumen(cs, []);
    const tramo = [...new Set(bs.map(b => b.dia))].reduce((s, d) => { const L = bs.filter(b => b.dia === d); return s + Math.max(...L.map(b => H.min(b.hasta))) - Math.min(...L.map(b => H.min(b.desde))); }, 0);
    assert.equal(r.clase + r.huecos, tramo);
  }, { n: 2000 });
});
// Contraejemplo: con bloques que se pisan (una combinación con choques, o una comisión que se pisa a sí misma), resumen() cuenta
// como hueco el rato entre el fin de una clase corta y la siguiente aunque otra clase más larga lo cubra.
test('horarios: los huecos nunca cuentan un rato en que hay clase', { todo: 'resumen() mide el hueco contra el bloque anterior, no contra la salida más tardía: lunes 08–14, 09–10 y 12–13 da 120 min de hueco (10–12) dentro de la clase de 08 a 14. Solo pasa con choques, que sugerir() ya castiga' }, () => {
  const c = (id, ...bloques) => ({ id, materia: id, tipo: 'Teórico', nombre: '', bloques });
  const r = H.resumen([c('A', { dia: 1, desde: '08:00', hasta: '14:00' }), c('B', { dia: 1, desde: '09:00', hasta: '10:00' }), c('C', { dia: 1, desde: '12:00', hasta: '13:00' })], []);
  assert.equal(r.huecos, 0);
});

test('horarios: resumen() no depende del orden de las comisiones si no hay bloques que se pisen', () => {
  propiedad(g.tupla(comisiones, g.lista(bloque, 0, 2)), ([cs, bl]) => {
    if (!sinSolapar(cs)) return;
    assert.deepEqual(H.resumen(cs.slice().reverse(), bl), H.resumen(cs, bl));
  }, { n: 1500 });
});
test('horarios: resumen() no depende del orden de las comisiones, aunque haya choques', { todo: 'con dos bloques que empiezan a la misma hora (martes 13:30–17:00 y 13:30–17:15, más 17:30–17:45), el hueco da 30 o 15 min según cuál venga primero; sugerir() puede ordenar distinto dos combinaciones con choques iguales' }, () => {
  const c = (id, ...bloques) => ({ id, materia: id, tipo: 'Teórico', nombre: '', bloques });
  const L = [c('A', { dia: 2, desde: '13:30', hasta: '17:00' }), c('B', { dia: 2, desde: '13:30', hasta: '17:15' }), c('C', { dia: 2, desde: '17:30', hasta: '17:45' })];
  assert.deepEqual(H.resumen(L.slice().reverse(), []), H.resumen(L, []));
});

// sugerir(): fuerza bruta en casos chicos (menos de 20.000 combinaciones, así que no se recorta).
function todasLasCombinaciones(G) {
  const out = [];
  (function rec(i, sel) { if (i === G.length) { out.push(sel.slice()); return; } for (const c of G[i].opciones) { sel.push(c); rec(i + 1, sel); sel.pop(); } })(0, []);
  return out;
}
const puntaje = (sel, pref) => { const ch = H.choques(sel), r = H.resumen(sel, pref.bloqueos); return ch.length * 100000 + r.enBloqueo * 50 + r.dias.length * 120 + r.huecos + (pref.sinSabado && r.dias.includes(6) ? 5000 : 0); };
const prefs = g.objeto({ bloqueos: g.lista(bloque, 0, 2), sinSabado: g.booleano() });
test('horarios: sugerir() da una comisión por grupo, ordenadas de mejor a peor, y la primera es la mejor posible', () => {
  propiedad(g.tupla(comisiones, prefs), ([cs, pref]) => {
    const materias = [...new Set(cs.map(c => c.materia))];
    const r = H.sugerir(materias, cs, pref, 5);
    const G = H.grupos(materias, cs);
    if (!G.length) { assert.deepEqual(r.combinaciones, []); return; }
    const todas = todasLasCombinaciones(G);
    assert.equal(r.total, todas.length);
    assert.equal(r.recortado, false);
    assert.ok(r.combinaciones.length >= 1 && r.combinaciones.length <= 5);
    for (const x of r.combinaciones) {
      assert.equal(x.comisiones.length, G.length);
      G.forEach(gr => assert.equal(x.comisiones.filter(c => c.materia === gr.materia && c.tipo === gr.tipo).length, 1));
      assert.equal(x.puntaje, puntaje(x.comisiones, pref));
    }
    for (let i = 1; i < r.combinaciones.length; i++) assert.ok(r.combinaciones[i - 1].puntaje <= r.combinaciones[i].puntaje);
    const libres = todas.filter(s => !H.choques(s).length);
    assert.equal(r.sinChoques, libres.length > 0);
    // La primera: la de menor puntaje entre las que no chocan. (Si todas chocan, el puntaje depende del orden de las comisiones:
    // ver el todo de los huecos más abajo; ahí no se compara con la fuerza bruta.)
    if (libres.length) assert.equal(r.combinaciones[0].puntaje, Math.min(...libres.map(s => puntaje(s, pref))));
    if (r.sinChoques) r.combinaciones.forEach(x => assert.equal(x.choques.length, 0));
  }, { n: 400 });
});

test('horarios: una comisión fija se respeta en todas las combinaciones sugeridas', () => {
  propiedad(g.tupla(comisiones, g.entero(0, 8)), ([cs, k]) => {
    if (!cs.length) return;
    const f = cs[k % cs.length];
    const r = H.sugerir([...new Set(cs.map(c => c.materia))], cs, { fijas: { [f.materia + '|' + f.tipo]: f.id } }, 5);
    r.combinaciones.forEach(x => assert.ok(x.comisiones.includes(f)));
  }, { n: 400 });
});

// clases(): primera y última fecha de cada bloque dentro del período, en su día de la semana.
const fechaIso = g.mapear(g.tupla(g.entero(2025, 2028), g.entero(1, 12), g.entero(1, 28)), ([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
const diaSem = s => new Date(s + 'T00:00:00Z').getUTCDay();
const masDias = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
test('horarios: clases() da la primera y la última clase en el día del bloque, dentro del período, sin dejar una semana afuera', () => {
  propiedad(g.tupla(fechaIso, g.entero(0, 140), g.lista(bloque, 1, 4), g.lista(g.entero(0, 140), 0, 6)), ([desde, largo, bloques, fer]) => {
    const hasta = masDias(desde, largo), feriados = fer.map(k => masDias(desde, k));
    const r = H.clases([{ id: 'x', bloques }], { desde, hasta }, feriados);
    for (const b of bloques) {
      const x = r.find(c => c.b === b);
      // ¿hay algún día del bloque dentro del período?
      const hay = Array.from({ length: largo + 1 }, (_, k) => masDias(desde, k)).some(s => diaSem(s) === b.dia);
      assert.equal(!!x, hay);
      if (!x) continue;
      assert.equal(diaSem(x.primera), b.dia); assert.equal(diaSem(x.ultima), b.dia);
      assert.ok(desde <= x.primera && x.primera < masDias(desde, 7) && x.primera <= x.ultima && x.ultima <= hasta && masDias(x.ultima, 7) > hasta);
      assert.deepEqual(x.sin, feriados.filter(f => f >= x.primera && f <= x.ultima && diaSem(f) === b.dia).sort());
    }
  }, { n: 800 });
});

// ics(): líneas de hasta 75 bytes; desplegadas, el texto de cada campo vuelve igual (con los escapes de RFC 5545 deshechos).
const TEXTO_ICS = ['a', 'ñ', 'é', '😀', ',', ';', '\\', '\n', '\r\n', ':', ' ', 'Edición', 'x'.repeat(30), '€', '\u0301'];
const deshacer = s => s.replace(/\\(n|N|\\|;|,)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
test('ics: ninguna línea pasa de 75 bytes, todas terminan en CRLF y desplegadas devuelven cada texto tal cual', () => {
  propiedad(g.lista(g.objeto({ t: g.texto(TEXTO_ICS, 0, 12), lugar: g.texto(TEXTO_ICS, 0, 6), nota: g.texto(TEXTO_ICS, 0, 20), fecha: fechaIso, desde: g.elegir(['', '09:00', '18:30']) }), 0, 4), evs => {
    const txt = H.ics(evs.map((e, i) => Object.assign({ uid: 'u' + i }, e)), '2026-11-30');
    assert.ok(txt.endsWith('\r\n'));
    const fisicas = txt.slice(0, -2).split('\r\n');
    fisicas.forEach(l => assert.ok(Buffer.byteLength(l, 'utf8') <= 75, `${Buffer.byteLength(l)} bytes: ${l}`));
    assert.ok(!/[\r\n]/.test(fisicas.join('')), 'un salto suelto dentro de una línea');
    const logicas = txt.slice(0, -2).replace(/\r\n /g, '').split('\r\n');
    assert.equal(logicas.filter(l => l === 'BEGIN:VEVENT').length, evs.length);
    const campos = k => logicas.filter(l => l.startsWith(k + ':')).map(l => deshacer(l.slice(k.length + 1)));
    const norm = s => s.replace(/\r\n?/g, '\n');
    assert.deepEqual(campos('SUMMARY'), evs.map(e => norm(e.t)));
    assert.deepEqual(campos('LOCATION'), evs.filter(e => e.lugar).map(e => norm(e.lugar)));
    assert.deepEqual(campos('DESCRIPTION'), evs.filter(e => e.nota).map(e => norm(e.nota)));
  }, { n: 1500 });
});

// =====================================================================
// Num.parse
// =====================================================================
// Escrito como en la Argentina (puntos de miles, coma decimal), Num.parse devuelve el número.
const conMiles = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const formatoAR = (x, dec, miles) => { const [e, d] = Math.abs(x).toFixed(dec).split('.'); return (x < 0 ? '-' : '') + (miles ? conMiles(e) : e) + (d ? ',' + d : ''); };
test('Num.parse: lee cualquier número escrito a la argentina, con o sin puntos de miles, con o sin $ y espacios', () => {
  propiedad(g.tupla(g.entero(-1e9, 1e9), g.entero(0, 3), g.booleano(), g.elegir(['', '$ ', ' ', '$'])), ([c, dec, miles, pre]) => {
    const x = c / 10 ** dec;
    assert.ok(cerca(Num.parse(pre + formatoAR(x, dec, miles)), x, 1e-12), pre + formatoAR(x, dec, miles));
  }, { n: 4000 });
});
test('Num.parse: el formato de máquina (punto decimal) se lee igual, salvo justo tres decimales con parte entera de 1 a 999', () => {
  propiedad(g.tupla(g.entero(-1e7, 1e7), g.entero(0, 6)), ([c, dec]) => {
    const s = (c / 10 ** dec).toFixed(dec);
    if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) { assert.equal(Num.parse(s), Number(s.replace('.', ''))); return; }   // «1.250» son miles, a propósito
    assert.ok(cerca(Num.parse(s), Number(s), 1e-12), s);
  }, { n: 4000 });
});
test('Num.parse: siempre devuelve un número finito, y es idempotente sobre su propio resultado escrito a la argentina', () => {
  propiedad(g.unoDe(g.cualquiera(1), g.texto('0123456789.,-$% e', 0, 14)), v => {
    const x = Num.parse(v);
    assert.ok(typeof x === 'number' && Number.isFinite(x), String(x));
    if (Math.abs(x) < 1e15) assert.ok(cerca(Num.parse(formatoAR(x, 10, true)), x, 1e-9), `${x} → ${formatoAR(x, 10, true)}`);
  }, { n: 4000 });
});

// =====================================================================
// Papel
// =====================================================================
const trabajo = g.objeto({ tipo: g.elegir(['interior', 'interior', 'tapa']), ancho: g.decimal(8, 30, 1), alto: g.decimal(10, 40, 1), paginas: g.entero(1, 900),
  solapa: g.entero(0, 10), lomo: g.decimal(0, 5, 1), tirada: g.entero(1, 20000), demasia: g.entero(0, 20), gramaje: g.entero(40, 350), precioKg: g.entero(100, 5000),
  formato: g.elegir(Papel.FORMATOS.map(f => f.id).concat([''])), fa: g.entero(30, 120), fb: g.entero(30, 120), cortes: g.elegir([1, 2, 4]),
  hojasPaquete: g.elegir([500, 250, 100, '']), calle: g.decimal(0, 2, 1), lateral: g.decimal(0, 2, 1), pinza: g.decimal(0, 3, 1), cola: g.decimal(0, 3, 1), forzar: g.elegir(['', '', '', 8, 16, 12]) });
const comoTexto = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'number' ? String(v).replace('.', ',') : v]));

test('papel: el papel que se compra alcanza para todos los ejemplares (con la demasía) y las cuentas cierran', () => {
  propiedad(trabajo, d => {
    const r = Papel.calcular(comoTexto(d));
    if (r.incompleto || r.noEntra) return;
    const necesarias = r.tipo === 'interior' ? r.ejemplares * r.finales : r.ejemplares;   // páginas (o tapas) que hay que imprimir
    assert.ok(r.pliegos * r.cortes * r.porImpresion >= necesarias - 1e-6, 'no alcanza el papel');
    assert.ok(r.hojas >= r.pliegos && r.hojas - r.pliegos < r.hojasPaq, 'paquetes de más o de menos');
    assert.ok(r.ejemplares >= r.tirada && r.ejemplares < r.tirada * (1 + r.dem / 100) + 1);
    assert.ok(cerca(r.kg, r.hojas * r.kgResma / 500) && cerca(r.costo, r.kg * r.precioKg));
    if (r.tipo === 'interior') { assert.equal(r.finales % 8, 0); assert.ok(r.finales >= r.paginas && r.finales - r.paginas < 8); }
    if (!(Number(d.forzar) > 0)) assert.ok(r.desperdicio >= -1e-9 && r.desperdicio < 1, 'desperdicio ' + r.desperdicio);
  }, { n: 3000 });
});

// Contraejemplo: «forzar» fija las páginas por pliego aunque la doble página no entre en el pliego de impresión; entonces no avisa
// noEntra y da kilos y costo de un pliego en el que no se imprime nada (desperdicio 100 %).
test('papel: si la doble página no entra en el pliego, avisa noEntra también con «forzar»', { todo: 'con forzar = 12, 23 × 18 cm en 58 × 92 cortado en cuartos (29 × 46): encajan 0 piezas, pero calcular() da porImpresion 12, pliegos y costo, sin noEntra' }, () => {
  propiedad(trabajo, d => {
    const r = Papel.calcular(comoTexto(d));
    if (r.incompleto || r.tipo !== 'interior') return;
    if (r.imp.encajan === 0) assert.ok(r.noEntra, 'dio un costo sin que entre ninguna doble página');
  }, { n: 3000 });
});

test('papel: más ejemplares, más páginas o más demasía nunca bajan el costo', () => {
  propiedad(g.tupla(trabajo, g.elegir(['tirada', 'paginas', 'demasia']), g.entero(1, 500)), ([d, k, mas]) => {
    const a = Papel.calcular(comoTexto(d)), b = Papel.calcular(comoTexto(Object.assign({}, d, { [k]: d[k] + mas })));
    if (a.incompleto || a.noEntra || b.noEntra) return;
    assert.ok(b.costo >= a.costo - 1e-6, `${k} +${mas}: ${a.costo} → ${b.costo}`);
  }, { n: 2000 });
});

test('papel: entran() nunca pone piezas que ocupen más que el pliego útil, y las dobles por cara son potencia de 2', () => {
  propiedad(trabajo, d => {
    const r = Papel.calcular(comoTexto(d));
    if (r.incompleto) return;
    const i = r.imp;
    if (i.piezas) {
      assert.ok(i.nx * i.pw + (i.nx - 1) * r.m.calle <= i.U + 1e-6 && i.ny * i.ph + (i.ny - 1) * r.m.calle <= i.V + 1e-6, 'se pasa del pliego útil');
      assert.ok(i.piezas * i.pw * i.ph <= i.impresion.a * i.impresion.b + 1e-6);
    }
    if (r.tipo === 'interior' && !(Number(String(d.forzar)) > 0)) assert.ok(i.usadas === 0 || (i.usadas & (i.usadas - 1)) === 0, 'usadas ' + i.usadas);
  }, { n: 3000 });
});

test('papel: los cuadernillos más el resto suman las páginas del libro (y cada uno tiene al menos 8)', () => {
  propiedad(g.tupla(g.entero(1, 120), g.elegir([4, 8, 16, 32, 64, 128, 12, 24])), ([k, por]) => {
    const pags = k * 8, c = Papel.cuadernillos(pags, por);
    assert.equal(c.lista.reduce((s, x) => s + x.paginas * x.cantidad, 0) + c.resto, pags);
    c.lista.forEach(x => assert.ok(x.paginas >= 8 && x.cantidad > 0));
    if (por >= 8 && (por & (por - 1)) === 0) assert.equal(c.resto, 0, `${pags} páginas con pliegos de ${por}`);
  }, { n: 2000 });
});

test('papel: comparar() ordena del más barato al más caro, marca solo el primero y deja al final los que no entran', () => {
  propiedad(trabajo, d => {
    const L = Papel.comparar(comoTexto(d));
    const ok = L.filter(x => !x.noEntra);
    assert.deepEqual(L.map(x => x.noEntra), ok.map(() => false).concat(L.filter(x => x.noEntra).map(() => true)));
    for (let i = 1; i < ok.length; i++) assert.ok(ok[i - 1].costo <= ok[i].costo);
    assert.equal(L.filter(x => x.mejor).length, ok.length ? 1 : 0);
  }, { n: 1000 });
});

// =====================================================================
// Escandallo
// =====================================================================
const cifra = (a, b, dec = 2) => g.mapear(g.decimal(a, b, dec), x => String(x).replace('.', ','));
const datosEsc = g.objeto({ modo: g.elegir(['cpu', 'cpt', 'demanda']), pvp: cifra(0, 50000), tirada: cifra(0, 20000, 0), cpu: cifra(0, 10000), descuento: cifra(0, 70),
  preproduccion: cifra(0, 1e6), industrial: cifra(0, 1e7), paginas: cifra(0, 800, 0), porPliego: cifra(0, 16, 0), precioPliego: cifra(0, 500), tapasPorPliego: cifra(0, 4, 0),
  precioTapa: cifra(0, 1000), encuadernado: cifra(0, 1000), invendibles: cifra(0, 20), derechos: cifra(0, 15), incobrables: cifra(0, 5), comisiones: cifra(0, 10),
  flete: cifra(0, 10), publicidad: cifra(0, 10), ce: cifra(0, 1e7), usarCanales: g.booleano(),
  canales: g.lista(g.objeto({ t: g.texto('ab ', 0, 5), desc: cifra(0, 70), part: cifra(0, 100), plazo: cifra(0, 120, 0) }), 0, 4) });

test('escandallo: las identidades contables se cumplen con cualquier dato (INU, MCU, CGT y los puntos de equilibrio)', () => {
  propiedad(datosEsc, d => {
    const r = Esc.calcular(d);
    for (const v of [r.cpu, r.inu, r.cdu, r.mcu, r.cdt, r.cgt, r.totalGastos]) assert.ok(Number.isFinite(v), JSON.stringify(r));
    assert.ok(cerca(r.inu, r.pvp - r.descuento));
    assert.ok(cerca(r.mcu, r.inu - r.cdu) && cerca(r.cdu, r.cpu + r.totalGastos));
    assert.ok(cerca(r.cgt, r.cdt + r.ce) && cerca(r.cdt, r.cdu * r.tirada));
    if (r.pe.estructura != null) { assert.ok(r.mcu > 0); assert.ok(cerca(r.pe.estructura * r.mcu, r.ce)); }
    if (r.pe.absorcion != null) assert.ok(cerca(r.pe.absorcion, r.pe.edicion + r.ce / r.inu));
    if (r.canales) assert.ok(cerca(r.descPct, r.canales.filas.reduce((s, c) => s + c.desc * c.part / 100, 0)));
  }, { n: 3000 });
});

test('escandallo: subir el PVP (lo demás igual) nunca baja el MCU, si el descuento y los gastos sobre el precio no se comen todo el precio', () => {
  propiedad(g.tupla(datosEsc, g.entero(1, 10000)), ([d, mas]) => {
    const a = Esc.calcular(d), p = k => Num.parse(d[k]) / 100;
    // Por cada peso de PVP, el MCU cambia en (1 − descuento) × (1 − gastos sobre el INU) − derechos: si eso es negativo
    // (canales con participaciones que suman más de 100 %, por ejemplo), subir el precio baja el margen y no es un error.
    if ((1 - a.descPct / 100) * (1 - p('incobrables') - p('comisiones') - p('flete') - p('publicidad')) - p('derechos') < 0) return;
    const b = Esc.calcular(Object.assign({}, d, { pvp: String(Num.parse(d.pvp) + mas) }));
    assert.ok(b.mcu >= a.mcu - 1e-6, `${a.mcu} → ${b.mcu}`);
  }, { n: 2000 });
});

const titulos = g.lista(g.objeto({ t: g.texto('ABC', 0, 2), pvp: cifra(0, 5000), desc: cifra(0, 60), inu: g.unoDe(g.constante(''), cifra(0, 5000)), cdu: cifra(0, 3000), q: cifra(0, 5000, 0) }), 0, 8);
test('comparador de títulos: participaciones que suman 1, ING = CDT + MCG, y siempre hay un título A y uno B', () => {
  propiedad(titulos, L => {
    const r = Esc.comparar(L, {});
    assert.ok(cerca(r.ing, r.cdt + r.mcg, 1e-9));
    if (!r.titulos.length) return;
    if (r.ing) assert.ok(cerca(r.titulos.reduce((s, x) => s + x.partIng, 0), 1, 1e-9));
    if (r.mcg) assert.ok(cerca(r.titulos.reduce((s, x) => s + x.partMcg, 0), 1, 1e-9));
    assert.ok(r.titulos.some(x => x.alto), 'ningún título llega al MCT promedio');
    if (r.ing > 0) assert.ok(r.titulos.some(x => x.rentable && x.int > 0), 'ningún título llega al MCT% promedio');
    r.titulos.forEach(x => assert.equal(x.cuadrante, (x.alto ? 'A' : 'C') + (x.rentable ? 'B' : 'D')));
    if (r.pe) {
      for (const k of ['edicion', 'absorcion']) {
        const p = r.pe[k];
        assert.ok(cerca(p.porTitulo.reduce((s, x) => s + x.dinero, 0), p.dinero, 1e-9) && cerca(p.porTitulo.reduce((s, x) => s + x.libros, 0), p.libros, 1e-9));
      }
    }
  }, { n: 3000 });
});

// =====================================================================
// Cronograma
// =====================================================================
// Redes al azar sin ciclos: cada tarea solo depende de las anteriores (con cualquier tipo de relación y retardo).
const red = g.mapear(g.lista(g.tupla(g.entero(0, 20), g.lista(g.tupla(g.entero(0, 30), g.elegir(['FS', 'FS', 'SS', 'FF', 'SF']), g.entero(-5, 5)), 0, 3), g.booleano(), g.tupla(g.entero(0, 10), g.entero(0, 15), g.entero(0, 25))), 0, 9),
  L => L.map(([d, pre, na, [a, m, b]], i) => ({ id: 'T' + (i + 1), t: 'Tarea ' + (i + 1), d: String(d), a: String(a), m: String(m), b: String(Math.max(a, m, b)), na: na && i % 4 === 3 ? 1 : 0,
    pre: i === 0 ? [] : [...new Map(pre.map(([k, tipo, lag]) => { const id = 'T' + (1 + (k % i)); return [id + tipo, tipo === 'FS' && !lag ? id : { id, tipo, lag }]; })).values()] })));
const minEs = (r, p, d) => r.tipo === 'FS' ? p.ef + r.lag : r.tipo === 'SS' ? p.es + r.lag : r.tipo === 'FF' ? p.ef + r.lag - d : p.es + r.lag - d;

test('cronograma: cada tarea respeta todas sus relaciones, empieza en 0 o después, y el total es el fin más tardío', () => {
  propiedad(g.tupla(red, g.elegir(['gantt', 'roy', 'pert'])), ([ts, metodo]) => {
    const r = Cron.calcular(ts, metodo);
    assert.ok(!r.error, r.error);
    const por = new Map(r.tareas.map(v => [v.id, v]));
    for (const v of r.tareas) {
      assert.ok(v.es >= 0 && cerca(v.ef, v.es + v.dur) && v.ef <= r.total + 1e-9);
      for (const q of v.rels) assert.ok(v.es >= minEs(q, por.get(q.id), v.dur) - 1e-9, `${v.id} no respeta ${q.tipo} ${q.id}`);
    }
    assert.ok(cerca(r.total, Math.max(0, ...r.tareas.map(v => v.ef))));
  }, { n: 2000 });
});

test('cronograma: con relaciones fin → comienzo sin retardos negativos, holguras de cero en adelante, libre ≤ total, y hay ruta crítica', () => {
  const soloFS = g.mapear(red, ts => ts.map(x => Object.assign({}, x, { pre: x.pre.map(p => (typeof p === 'string' ? p : { id: p.id, tipo: 'FS', lag: Math.abs(p.lag) })) })));
  propiedad(g.tupla(soloFS, g.elegir(['gantt', 'pert'])), ([ts, metodo]) => {
    const r = Cron.calcular(ts, metodo);
    for (const v of r.tareas) { assert.ok(v.hol >= -1e-9, `${v.id} hol ${v.hol}`); assert.ok(v.hl >= -1e-9 && v.hl <= v.hol + 1e-9, `${v.id} hl ${v.hl} hol ${v.hol}`); }
    if (ts.length) { assert.ok(r.criticas.length > 0); assert.ok(r.ruta.length > 0 && r.ruta.every(id => r.criticas.includes(id))); }
  }, { n: 2000 });
});

test('cronograma: ordenar() da error si y solo si hay un ciclo (y nunca tira)', () => {
  const conCiclos = g.mapear(g.lista(g.lista(g.entero(0, 5), 0, 3), 1, 6), L => L.map((ps, i) => ({ id: 'T' + i, t: 'T' + i, d: '1', pre: [...new Set(ps.filter(k => k < L.length && k !== i).map(k => 'T' + k))] })));
  propiedad(conCiclos, ts => {
    const visitando = new Set(), listo = new Set(), por = new Map(ts.map(x => [x.id, x]));
    const ciclo = id => { if (listo.has(id)) return false; if (visitando.has(id)) return true; visitando.add(id); const c = por.get(id).pre.some(ciclo); visitando.delete(id); listo.add(id); return c; };
    const hay = ts.some(x => ciclo(x.id));
    const o = Cron.ordenar(ts);
    assert.equal(!!o.error, hay);
    if (!hay) { const pos = new Map(o.orden.map((id, i) => [id, i])); ts.forEach(x => x.pre.forEach(p => assert.ok(pos.get(p) < pos.get(x.id)))); }
  }, { n: 2000 });
});

test('cronograma: sanear() aguanta cualquier cosa, es idempotente y lo que deja se puede calcular o da un error claro', () => {
  const crudo = g.unoDe(g.cualquiera(3), g.mapear(red, ts => ts.map(x => Object.assign({}, x, { id: x.id + (x.id.length % 2 ? ' ' : '') })), red));
  propiedad(crudo, raw => {
    let s; assert.doesNotThrow(() => { s = Cron.sanear(raw); });
    assert.deepEqual(Cron.sanear(j(s)), s, 'sanear(sanear(x)) ≠ sanear(x)');
    assert.equal(new Set(s.map(x => x.id)).size, s.length);
    let r; assert.doesNotThrow(() => { r = Cron.calcular(s, 'roy'); });
    assert.ok(r.error ? typeof r.error === 'string' : Number.isFinite(r.total));
  }, { n: 2000 });
});

const feriadosDe = g.mapear(g.lista(g.entero(0, 60), 0, 8), ks => ks.map(k => masDias('2026-11-02', k)));
const habil = (s, F) => { const d = diaSem(s); return d !== 0 && d !== 6 && !F.includes(s); };
test('cronograma: sumar y restar días hábiles son inversas, caen en día hábil y habilesEntre los cuenta', () => {
  propiedad(g.tupla(g.mapear(g.entero(0, 40), k => masDias('2026-11-02', k)), g.entero(0, 25), feriadosDe), ([desde, n, F]) => {
    const a = Cron.sumarHabiles(desde, 0, F), b = Cron.sumarHabiles(desde, n, F);
    assert.ok(habil(a, F) && habil(b, F) && a >= desde && b >= a);
    assert.equal(Cron.restarHabiles(b, n, F), a);
    assert.equal(Cron.habilesEntre(a, b, F), n);
    assert.equal(Cron.habilesEntre(b, a, F), n ? -n : 0);
  }, { n: 2000 });
});

// =====================================================================
// Traspaso por link
// =====================================================================
test('traspaso: base64 de ida y vuelta para cualquier secuencia de bytes', () => {
  propiedad(g.lista(g.entero(0, 255), 0, 200), bs => {
    const b = Uint8Array.from(bs), s = T.aB64(b);
    assert.match(s, /^[A-Za-z0-9_-]*$/);
    assert.equal(s.length, Math.ceil(bs.length * 4 / 3));
    assert.deepEqual(Array.from(T.deB64(s)), bs);
  }, { n: 2000 });
});

test('traspaso: empaquetar → desempaquetar devuelve lo mismo que paraEnviar, con cualquier texto (sustitutos sueltos incluidos)', async () => {
  const r = azar(0x7a5);
  const raro = () => { let s = ''; const n = r.entero(0, 30); for (let i = 0; i < n; i++) s += r.moneda(0.1) ? r.elegir(['\ud800', '\udfff', '😀', '\u0000', '"', '\\', '</script>']) : String.fromCharCode(r.entero(32, 0xfff0)); return s; };
  for (let i = 0; i < 150; i++) {
    const materias = {};
    for (let k = r.entero(0, 6); k > 0; k--) materias['m' + r.entero(0, 99)] = { estado: 'aprobada', nota: '8', detalle: raro(), apuntes: raro().repeat(r.entero(1, 20)) };
    const E = { v: 1, materias, copia: '2026-11-30', modif: '2026-11-30', practica: { 'a/b/1': [1, 0, '2026-11-01'] }, texto: raro() };
    for (const liviano of [false, true]) {
      const txt = await T.empaquetar(E, liviano);
      assert.match(txt, /^a[A-Za-z0-9_-]*$/);
      assert.deepEqual(await T.desempaquetar(txt), j(T.paraEnviar(E, liviano)), 'caso ' + i);
    }
  }
});

test('traspaso: un link cortado o alterado nunca se acepta como otro estado de Galera sin avisar', async () => {
  const E = { v: 1, materias: { '0911': { estado: 'aprobada', nota: '9' } }, practica: {} };
  const txt = await T.empaquetar(E);
  const r = azar(0x51);
  for (let i = 0; i < 400; i++) {
    let t;
    const k = r.entero(1, txt.length - 1);
    if (r.moneda()) t = txt.slice(0, k);
    else { const c = r.elegir([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_']); t = txt.slice(0, k) + c + txt.slice(k + 1); }
    if (t === txt) continue;
    let e = null;
    try { e = await T.desempaquetar(t); } catch (err) { continue; }   // lo esperable: falla con un error
    // Si por casualidad descomprime, tiene que seguir siendo un estado de Galera (lo demás lo limpia normalizar()).
    assert.equal(e.v, 1); assert.equal(typeof e.materias, 'object');
  }
});
