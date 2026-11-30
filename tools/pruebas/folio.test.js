'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../../asistente/folio.js');
const raiz = path.join(__dirname, '..', '..');

test('la grilla es de 16 × 16 y usa solo K, W, B y vacío', () => {
  assert.equal(F.GRILLA.length, 16);
  F.GRILLA.forEach(f => { assert.equal(f.length, 16); assert.match(f, /^[KWB.]+$/); });
});

test('colores de marca: azul de Galera, blanco y negro tinta (nada del lima de Ficha)', () => {
  assert.deepEqual(F.COLOR, { K: '#14171A', W: '#FFFFFF', B: '#0671E0' });
  assert.ok(!JSON.stringify(F.capas()).toLowerCase().includes('c6ff00'));
});

test('las capas cubren cada píxel una sola vez', () => {
  const c = F.capas();
  const celdas = new Map();
  [].concat(c.cuerpo, c.pupilas, c.pata).forEach(r => { for (let i = 0; i < r.w; i++) { const k = (r.x + i) + ',' + r.y; celdas.set(k, (celdas.get(k) || 0) + 1); } });
  const esperados = F.GRILLA.join('').replace(/\./g, '').length + c.pupilas.length;   // la pupila lleva el negro del lente debajo
  assert.equal([...celdas.values()].reduce((a, b) => a + b, 0), esperados);
  assert.equal(c.pupilas.length, 2);
  assert.equal(c.pata.length, 2);
  F.GRILLA.forEach((f, y) => [...f].forEach((ch, x) => { if (ch !== '.') assert.ok(celdas.has(x + ',' + y), 'falta ' + x + ',' + y); }));
});

test('las imágenes de img/ están al día con la grilla', () => {
  const { ARCHIVOS } = require('../../tools/folio_svg.js');
  for (const [f, fn] of Object.entries(ARCHIVOS)) {
    assert.ok(Buffer.from(fn()).equals(fs.readFileSync(path.join(raiz, 'img', f))), f + ' desactualizado: corré node tools/folio_svg.js');
  }
});

test('favicon.png: 32 × 32, fondo blanco y solo los tres colores de Folio', () => {
  const png = fs.readFileSync(path.join(raiz, 'img', 'favicon-32.png'));
  assert.equal(png.readUInt32BE(16), 32); assert.equal(png.readUInt32BE(20), 32);
  const svg = fs.readFileSync(path.join(raiz, 'img', 'favicon.svg'), 'utf8');
  const colores = new Set(svg.match(/#[0-9A-Fa-f]{6}/g).map(c => c.toUpperCase()));
  assert.deepEqual([...colores].sort(), ['#0671E0', '#14171A', '#FFFFFF']);
});

test('las variantes que se repiten (saluda, no-sabe, contento) animan sin parar y la quieta no lleva estilo', () => {
  for (const f of ['folio-saluda.svg', 'folio-no-sabe.svg', 'folio-contento.svg']) {
    const s = fs.readFileSync(path.join(raiz, 'img', f), 'utf8');
    assert.match(s, /infinite/); assert.match(s, /class="folio folio--/);
  }
  assert.ok(!/<style>/.test(fs.readFileSync(path.join(raiz, 'img', 'folio-quieto.svg'), 'utf8')));
});

test('la animación respeta prefers-reduced-motion y no deja scripts ni estilos en línea', () => {
  const css = fs.readFileSync(path.join(raiz, 'asistente', 'folio.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion: reduce/);
  const svg = fs.readFileSync(path.join(raiz, 'img', 'folio.svg'), 'utf8');
  assert.ok(!/<script|onload=|style="/.test(svg));
});

test('nodo() arma un svg con las tres capas y el estado pedido', () => {
  const creados = [];
  const doc = { createElementNS: (ns, tag) => { const e = { tag, attrs: {}, hijos: [], setAttribute(k, v) { this.attrs[k] = String(v); }, appendChild(h) { this.hijos.push(h); } }; creados.push(e); return e; } };
  const s = F.nodo(doc, { estado: 'saluda' });
  assert.equal(s.attrs.class, 'folio folio--saluda');
  assert.equal(s.attrs.viewBox, '0 -2 16 18');
  const g = s.hijos[0];
  assert.deepEqual(g.hijos.map(h => h.attrs.class), ['folio__cuerpo', 'folio__pupilas', 'folio__pata']);
  assert.match(F.nodo(doc, { estatico: true }).attrs.class, /folio--quieto/);
});
