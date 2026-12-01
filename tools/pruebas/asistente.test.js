'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../../asistente/nucleo.js');
const leer = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'datos', f), 'utf8'));
const datos = {
  edicion: leer('edicion.json'), oferta: leer('oferta-2026-2c.json'), idiomas: leer('idiomas-2026-2c.json'),
  calendario: leer('calendario-2026.json'), preguntas: leer('preguntas.json'), glosario: leer('glosario.json'),
  cuentas: leer('cuentas-ig.json'), mesas: [leer('mesas-2026-diciembre.json')],
};
const HOY = '2026-11-30';

test('norm: sin tildes, sin signos, en minúsculas', () => {
  assert.equal(A.norm('¿Cuándo RINDO Corrección?'), 'cuando rindo correccion');
  assert.equal(A.norm(null), '');
});

test('buscarMateria: por nombre, por sigla y por una palabra propia larga', () => {
  assert.equal(A.buscarMateria('mesas de Corrección de Estilo', datos).id, '0911');
  assert.equal(A.buscarMateria('horarios de FPI', datos).id, '0905');
  assert.equal(A.buscarMateria('cuándo se cursa marketing', datos).id, '0918');
  assert.equal(A.buscarMateria('hola', datos), null);
  assert.equal(A.buscarMateria('qué es el seminario', datos), null);   // electiva: demasiado genérica
});

test('mesas: de la materia, solo próximas y ordenadas', () => {
  const r = A.responder('¿Cuándo rindo Administración de la Empresa Editorial?', datos, HOY);
  assert.equal(r.intencion, 'mesas');
  assert.ok(r.filas.length > 0);
  assert.ok(r.links.some(l => /filo\.uba\.ar/.test(l.url)));
  const r2 = A.responder('mesas de administración de la empresa editorial', datos, '2030-01-01');
  assert.match(r2.texto, /ya pasaron/);
});

test('mesas: una materia sin mesas no inventa', () => {
  const r = A.responder('mesas de marketing editorial', datos, HOY);
  assert.equal(r.intencion, 'mesas');
  assert.ok(r.filas.length === 0 || r.filas.every(f => /\d/.test(f)));
});

test('horarios: lista las comisiones de la oferta', () => {
  const r = A.responder('horarios de Administración de la Empresa Editorial', datos, HOY);
  assert.equal(r.intencion, 'horarios');
  assert.ok(r.filas.length > 0);
  assert.match(r.filas[0], /\d\d:\d\d/);
});

test('feriados: próximos y por mes', () => {
  const r = A.responder('¿cuál es el próximo feriado?', datos, '2026-11-01');
  assert.equal(r.intencion, 'feriados');
  assert.ok(r.filas.length > 0);
  const d = A.responder('feriados de diciembre', datos, HOY);
  assert.ok(d.filas.every(f => /diciembre/.test(f)));
});

test('programa: da el link oficial', () => {
  const r = A.responder('programa de Corrección de Estilo', datos, HOY);
  assert.equal(r.intencion, 'programa');
  assert.ok(r.links.length > 0 && r.links[0].url.startsWith('https://'));
});

test('instagram: sin cuenta cargada lo dice y no inventa; no pasa por mesas', () => {
  const r = A.responder('instagram de Corrección de Estilo', datos, HOY);
  assert.equal(r.intencion, 'instagram');
  assert.match(r.texto, /No tengo una cuenta/);
  const g = A.responder('instagram de Galera', datos, HOY);
  assert.ok(g.links.some(l => /galeraedicion/.test(l.url)));
});

test('glosario y preguntas frecuentes', () => {
  const g = A.responder('¿qué es la adecuación?', datos, HOY);
  assert.equal(g.intencion, 'glosario');
  const p = A.responder('qué materias conviene cursar primero', datos, HOY);
  assert.equal(p.intencion, 'preguntas');
});

test('lo que no sabe: manda a la búsqueda del sitio y sin respuesta falsa', () => {
  const r = A.responder('receta de empanadas tucumanas', datos, HOY);
  assert.equal(r.intencion, 'nada');
  assert.ok(r.links[0].url.startsWith('/buscar/?q='));
  assert.equal(A.responder('', datos, HOY).intencion, 'vacio');
});

test('contexto para el respaldo LLM: acotado y solo texto', () => {
  const r = A.responder('mesas de administración de la empresa editorial', datos, HOY);
  assert.ok(Array.isArray(r.contexto) && r.contexto.length > 0 && r.contexto.length <= 5);
  assert.ok(r.contexto.every(s => typeof s === 'string' && s.length <= 700));
});

test('links: solo rutas del sitio o https', () => {
  const r = A.responder('mesas de administración de la empresa editorial', datos, HOY);
  assert.ok(r.links.every(l => /^\/(?!\/)|^https:\/\//.test(l.url)));
});

test('una pregunta larguísima no rompe', () => {
  assert.doesNotThrow(() => A.responder('mesas '.repeat(5000), datos, HOY));
});

test('cargarDatos: arma los mismos datos desde el índice y tolera que falte cuentas-ig.json', async () => {
  const pedidos = [];
  const json = async f => { pedidos.push(f); if (f === 'cuentas-ig.json') throw new Error('sin cuentas'); return leer(f); };
  const d = await A.cargarDatos(json);
  assert.ok(pedidos.includes('indice.json') && pedidos.includes('preguntas.json'));
  assert.deepEqual(d.cuentas, { cuentas: [] });
  assert.equal(d.mesas.length, 1);
  assert.equal(A.responder('programa de Corrección de Estilo', d, HOY).intencion, 'programa');
});

test('FolioBusca: responde solo con confianza y no repite las preguntas frecuentes ni el «no sé»', async () => {
  globalThis.window = { Asistente: A };
  globalThis.fetch = async u => ({ ok: true, json: async () => leer(String(u).replace('/datos/', '')) });
  delete require.cache[require.resolve('../../asistente/folio-busca.js')];
  require('../../asistente/folio-busca.js');
  const F = globalThis.window.FolioBusca;
  const si = await F.responder('horarios de Corrección de Estilo');
  assert.equal(si.intencion, 'horarios');
  assert.equal(await F.responder('receta de empanadas'), null);
  assert.equal(await F.responder('qué materias conviene cursar primero'), null);
  delete globalThis.window; delete globalThis.fetch;
});

test('«¿En qué aula se rendía francés hoy?»: entiende «rendía» y «hoy», y da el aula de las mesas de ese día', () => {
  const r = A.responder('¿En qué aula se rendía francés hoy?', datos, '2026-11-30');
  assert.equal(r.intencion, 'mesas');
  assert.match(r.texto, /hoy \(30 de noviembre\)/);
  assert.ok(r.filas.length >= 1 && r.filas.every(f => /aula 126/.test(f) && /Franc/.test(f) && /^Lunes 30 de noviembre/.test(f)), r.filas.join(' | '));
});

test('«hoy» y «mañana» filtran por fecha; si ese día no hay, lo dice y muestra las próximas', () => {
  const m = A.responder('mesas de inglés mañana', datos, '2026-11-30');
  assert.match(m.texto, /mañana \(1 de diciembre\)/);
  assert.ok(m.filas.every(f => /^Martes 1 de diciembre/.test(f)));
  const sin = A.responder('mesas de francés mañana', datos, '2026-11-30');
  assert.match(sin.texto, /No encuentro mesas mañana\. Las próximas son:/);
  const v = A.responder('mesas de francés hoy', datos, '2026-12-20');
  assert.match(v.texto, /ya pasaron|No encuentro mesas/);
});

test('horarios de un idioma: sale de los cursos de Lenguas Modernas', () => {
  const r = A.responder('horarios de francés', datos, '2026-11-30');
  assert.equal(r.intencion, 'horarios');
  assert.ok(r.filas.length > 0 && r.filas.every(f => /Franc/.test(f)), r.filas.join(' | '));
});

test('las formas de «rendir» (rendía, rindo, rendiste) disparan las mesas', () => {
  for (const q of ['cuándo rendías Administración de la Empresa Editorial', 'cuándo rindo Administración de la Empresa Editorial', 'dónde rendiste francés']) {
    assert.equal(A.responder(q, datos, '2026-11-30').intencion, 'mesas', q);
  }
});
