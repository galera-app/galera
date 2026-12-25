'use strict';
// Regresiones de datos: arreglos que se hicieron en datos/*.json, resumenes/ o en los datos fijos de un script (mapa, leyes).
// Cada prueba recorre todos los registros (no un caso) y lleva la versión del arreglo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { raiz } = require('./cargar.js');
const { correr, leer, PANTALLAS } = require('./extraer.js');

const json = (...p) => JSON.parse(fs.readFileSync(path.join(raiz, ...p), 'utf8'));
const PLAN = json('datos', 'edicion.json');
const TODAS = PLAN.materias.flatMap(m => [m, ...(m.opciones || [])]);
const materia = id => TODAS.find(m => m.id === id);
const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- v48: el grafo del glosario unía términos por palabras comunes ----------
test('v48: cada relación «menciona» del glosario es real: la definición nombra al otro término (o su alias o sigla)', () => {
  const G = json('datos', 'glosario.json');
  const malas = [];
  for (const [a, b, tipo] of G.relaciones) {
    assert.ok(G.terminos[a] && G.terminos[b], `relación a un término inexistente: ${a} → ${b}`);
    assert.ok(tipo === 'm' || tipo === 'v', 'tipo desconocido: ' + tipo);
    assert.notEqual(a, b, 'un término relacionado consigo mismo');
    if (tipo !== 'm') continue;
    const def = sinTildes(G.terminos[a].acepciones.map(x => x.def).join(' '));
    const nombres = [G.terminos[b].t, ...(G.terminos[b].alias || []), G.terminos[b].sigla].filter(Boolean).map(sinTildes);
    // Palabra entera (con plural), no un pedazo de otra: «valor» no está en «valoración».
    if (!nombres.some(n => new RegExp(`(^|[^\\p{L}\\d])${escRe(n)}(s|es)?(?![\\p{L}\\d])`, 'u').test(def))) malas.push(`${G.terminos[a].t} → ${G.terminos[b].t}`);
  }
  assert.deepEqual(malas, []);
});

test('v48: no hay relaciones repetidas en el glosario', () => {
  const G = json('datos', 'glosario.json');
  const vistas = G.relaciones.map(([a, b]) => a + '>' + b);
  assert.equal(new Set(vistas).size, vistas.length);
});

// ---------- v53: el mapa del Directorio no mostraba el número de Salta ni el de Tierra del Fuego ----------
test('v53: cada provincia del mapa tiene trazo y centro (donde va el número) dentro del dibujo, y están las 24', () => {
  const M = vm.runInNewContext(leer('mapa-ar.js') + '\nMAPA_AR', {});
  const [x0, y0, w, h] = M.vb;
  const provs = Object.keys(M.prov);
  assert.equal(provs.length, 24, 'tienen que ser 23 provincias y la Ciudad');
  for (const p of ['Salta', 'Tierra del Fuego']) assert.ok(provs.includes(p), p);
  const malas = [];
  for (const p of provs) {
    const c = M.cen[p];
    if (!/^M[\d\s.,MmLlHhVvCcSsQqTtAaZz-]+$/.test(M.prov[p])) malas.push(`${p}: trazo`);
    if (!Array.isArray(c) || c.length !== 2 || !c.every(Number.isFinite)) { malas.push(`${p}: sin centro`); continue; }
    // El número se dibuja en y + 5 (directorioMapa): tiene que entrar en el viewBox.
    if (c[0] < x0 || c[0] > x0 + w || c[1] < y0 || c[1] + 5 > y0 + h) malas.push(`${p}: centro fuera del mapa ${c}`);
  }
  assert.deepEqual(malas, []);
  assert.deepEqual(Object.keys(M.cen).sort(), provs.slice().sort(), 'centros de provincias que no están en el mapa');
});

test('v53: toda provincia que usa el Directorio está en el mapa (si no, su número no aparece)', () => {
  const M = vm.runInNewContext(leer('mapa-ar.js') + '\nMAPA_AR', {});
  const D = json('datos', 'directorio.json');
  const fuera = [...new Set(D.actores.map(a => a.provincia).filter(Boolean))].filter(p => !M.prov[p]);
  assert.deepEqual(fuera, []);
});

// ---------- v5, v9: régimen de aprobación de las materias ----------
test('v5, v9: régimen de las materias arregladas (promoción o final) y aviso donde cambia según el año', () => {
  assert.equal(materia('0913').regimen, 'Promoción directa', 'Teoría de los Medios (v5)');
  assert.equal(materia('0918').regimen, 'Promoción directa', 'Marketing (v5)');
  assert.equal(materia('0922').regimen, 'Final obligatorio', 'Publicaciones Periódicas (v5)');
  assert.equal(materia('0914').regimen, 'Final obligatorio', 'Edición Editorial (v9)');
  assert.equal(materia('0909').regimen, 'Promoción directa', 'Administración (v9)');
  for (const id of ['0914', '0909']) assert.match(materia(id).regimen_nota || '', /\d{4}/, `${id}: falta el aviso de que el régimen cambia según el año (v9)`);
});

test('v5, v9: todo régimen del plan es uno de los dos conocidos (las pasantías y las de otras carreras no lo traen)', () => {
  const malas = TODAS.filter(m => 'regimen' in m && !['Promoción directa', 'Final obligatorio'].includes(m.regimen)).map(m => `${m.id}: ${m.regimen}`);
  assert.deepEqual(malas, []);
});

// ---------- v11, v84: «Para el los parciales» y el nombre de 0922 en Resúmenes ----------
test('v11: el examen de cada materia de Resúmenes se lee bien después de «Para» (un solo artículo)', () => {
  const R = json('resumenes', 'indice.json');
  const malas = R.materias.filter(m => !/^(el|la|los|las) \S/.test(m.examen || '') || /^(el|la|los|las) (el|la|los|las)\b/.test(m.examen)).map(m => `${m.id}: «Para ${m.examen}»`);
  assert.deepEqual(malas, []);
});

test('v11: «el los» no aparece en ningún texto del sitio', () => {
  const archivos = [...PANTALLAS, 'compartir.js', ...fs.readdirSync(path.join(raiz, 'datos')).filter(f => f.endsWith('.json')).map(f => 'datos/' + f), 'resumenes/indice.json'];
  const con = archivos.filter(f => /(^|[^\p{L}])[Ee]l los(?![\p{L}])/u.test(fs.readFileSync(path.join(raiz, f), 'utf8')));
  assert.deepEqual(con, []);
});

test('v84: Edición de Publicaciones Periódicas (0922) en Resúmenes: su nombre y «Para el final»', () => {
  const m = json('resumenes', 'indice.json').materias.find(x => x.id === '0922');
  assert.ok(m, '0922 no está en Resúmenes');
  assert.equal(m.nombre, materia('0922').nombre);
  assert.equal(m.examen, 'el final');
});

test('v84: el nombre de cada materia de Resúmenes coincide con el del plan', () => {
  const R = json('resumenes', 'indice.json');
  const distintas = R.materias.filter(m => materia(m.id) && !(m.nombre === materia(m.id).nombre || m.nombre.startsWith(materia(m.id).nombre + ' ('))).map(m => `${m.id}: «${m.nombre}» / plan «${materia(m.id).nombre}»`);
  assert.deepEqual(distintas, []);
});

// ---------- v10: el resumen de verbos daba «abolir» como defectivo ----------
test('v10: el resumen de verbos no da «abolir» como defectivo y completa soler, predecir y deber de', () => {
  const t = sinTildes(JSON.stringify(json('resumenes', '0911', 'pv-verbos-reglas-y-trampas.json')).replace(/<[^>]*>/g, ' '));
  for (const m of t.matchAll(/abolir/g)) {
    const cerca = t.slice(m.index, m.index + 220);
    assert.match(cerca, /regular/, 'cada mención de abolir tiene que decir que hoy es regular: ' + cerca.slice(0, 120));
  }
  for (const v of ['soler', 'predecir', 'deber de']) assert.ok(t.includes(v), 'falta ' + v);
});

// ---------- v129, v137: enlaces que se rompieron (programas de Letras e InfoLEG) ----------
test('v129: los programas de las cátedras de Letras apuntan a la copia de Galera', () => {
  const L = json('datos', 'lecturas.json');
  const malas = [];
  for (const m of L.mapas) for (const c of m.catedras || []) {
    if (c.programa_url && !/^https:\/\/descargas\.galera\.com\.ar\/programas\/letras\/\d{4}\/[\w.-]+\.pdf$/.test(c.programa_url)) malas.push(`${m.id} ${c.letra}: ${c.programa_url}`);
  }
  assert.deepEqual(malas, []);
  assert.ok(L.mapas.some(m => (m.catedras || []).some(c => c.programa_url)), 'no hay ningún programa: la prueba no prueba nada');
});

test('v137: las leyes del visualizador abren en argentina.gob.ar (InfoLEG ya no responde)', () => {
  const { Leyes } = correr('leyes.js', ['Leyes']);
  const conLink = Leyes.NORMAS.filter(n => n.infoleg);
  assert.ok(conLink.length >= 5);
  const malas = JSON.parse(JSON.stringify(conLink.map(n => Leyes.link(n)))).filter(u => !/^https:\/\/www\.argentina\.gob\.ar\/normativa\/nacional\/\d+$/.test(u));
  assert.deepEqual(malas, []);
  assert.doesNotMatch(leer('leyes.js'), /https?:\/\/(servicios\.|www\.)?infoleg\.gob\.ar/);
});

// ---------- v172: el plan público decía «ya están» al lado de «Planeado» ----------
test('v172: en el plan público, nada planeado o en curso dice que ya está hecho', () => {
  const P = json('datos', 'plan.json');
  const items = P.etapas.flatMap(e => e.items.map(i => Object.assign({ etapa: e.id }, i)));
  assert.ok(items.length > 10);
  const ids = items.map(i => i.id);
  assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
  const estados = new Set(items.map(i => i.estado));
  for (const s of estados) assert.ok(['planeado', 'en curso', 'listo'].includes(s), 'estado desconocido: ' + s);
  const malos = items.filter(i => i.estado !== 'listo' && /\bya (est[aá]n?|sali[oó]|se puede|funciona)\b/i.test(i.t + ' ' + (i.d || ''))).map(i => i.id);
  assert.deepEqual(malos, []);
});

// ---------- mantenimiento de enero 2027: el índice ordenaba los turnos de examen por nombre de archivo ----------
// La app pide los dos últimos turnos del índice. Por orden alfabético, «2027-diciembre» quedaba antes que «2027-septiembre»,
// y en diciembre de 2027 Galera habría mostrado julio y septiembre en lugar del turno vigente.
test('turnos de examen: la app toma los dos más nuevos por año y mes, en cualquier orden del índice', () => {
  const { ordenTurno } = correr('app.js', ['MESES_TURNO', 'ordenTurno']);
  const ids = ['2027-diciembre', '2026-septiembre', '2027-julio', '2026-diciembre', '2027-febrero', '2027-septiembre'];
  const orden = [...ids].sort((a, b) => ordenTurno(a) - ordenTurno(b));
  assert.deepEqual(orden, ['2026-septiembre', '2026-diciembre', '2027-febrero', '2027-julio', '2027-septiembre', '2027-diciembre']);
  assert.equal(ordenTurno('2027-setiembre'), ordenTurno('2027-septiembre'));
  assert.ok(ordenTurno('2027-raro') < ordenTurno('2027-enero'), 'un mes desconocido va primero del año');
});

test('turnos de examen: datos/indice.json los guarda en orden de año y mes (como los ordena cursada_datos.py)', () => {
  const { ordenTurno } = correr('app.js', ['MESES_TURNO', 'ordenTurno']);
  const M = json('datos', 'indice.json').mesas.map(m => m.id);
  assert.deepEqual(M, [...M].sort((a, b) => ordenTurno(a) - ordenTurno(b)));
  assert.ok(M.every(id => ordenTurno(id) % 100 > 0), 'cada turno tiene un mes reconocible: ' + M.join(', '));
  const py = fs.readFileSync(path.join(raiz, '.github', 'scripts', 'cursada_datos.py'), 'utf8');
  assert.match(py, /indice\["mesas"\]\.sort\(key=orden_turno\)/, 'el script vuelve a ordenar por nombre de archivo');
});
