#!/usr/bin/env node
// Genera las imágenes de Folio en img/. Fuente única: asistente/folio.js (la grilla) y asistente/folio.css (la animación).
//   folio.svg          animado en reposo (rebote y parpadeo), con su propio estilo para verse como <img>
//   folio-saluda.svg   saluda sin parar          folio-no-sabe.svg  niega sin parar          folio-contento.svg  salta sin parar
//   folio-hola.svg y folio-celebra.svg   saludan o saltan una vez y siguen en reposo (las usa la app)
//   folio-quieto.svg   sin animación
//   folio-niega.svg    niega una vez y sigue en reposo     folio-perfil.png   640 × 640 sobre blanco, para foto de perfil
//   favicon.svg y favicon-32.png   Folio de 16 × 16 sobre un cuadrado blanco (el contorno negro se pierde en pestañas oscuras)
// Uso: node tools/folio_svg.js
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const raiz = path.join(__dirname, '..');
const Folio = require(path.join(raiz, 'asistente', 'folio.js'));
const css = fs.readFileSync(path.join(raiz, 'asistente', 'folio.css'), 'utf8')
  .split('\n').filter(l => !l.startsWith('.folio {') && !l.startsWith('.folio--quieto') && !l.startsWith('/*')).join('\n');

const rects = lista => lista.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.fill}"/>`).join('');
const capasSvg = c => `<g class="folio__todo"><g class="folio__cuerpo">${rects(c.cuerpo)}</g><g class="folio__pupilas">${rects(c.pupilas)}</g><g class="folio__pata">${rects(c.pata)}</g></g>`;

// estado: '' reposo; con `bucle` las animaciones de una sola vez (saluda, no-sabe, contento) se repiten
function svg(animado, estado, bucle) {
  const c = Folio.capas();
  const estilo = animado ? `<style>${bucle ? css.replace(/steps\(1, end\) [12];/g, 'steps(1, end) infinite;') : css}</style>` : '';
  const clase = 'folio' + (estado ? ' folio--' + estado : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 16 18" width="256" height="288" shape-rendering="crispEdges" class="${clase}" role="img" aria-label="Folio, el ratón de biblioteca de Galera">${estilo}${capasSvg(c)}</svg>\n`;
}

// Favicon: cuadrado blanco de 16 × 16 con Folio encima (cuerpo y pupilas; la pata sale del dibujo, así que va también)
function faviconSvg() {
  const c = Folio.capas();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges"><rect width="16" height="16" fill="#FFFFFF"/>${rects(c.cuerpo)}${rects(c.pupilas)}${rects(c.pata)}</svg>\n`;
}

// PNG sin dependencias: 16 × 16 ampliado 2× a 32 × 32, RGB
function crc32(b) { let c, t = crc32.t; if (!t) { t = crc32.t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } } c = 0xFFFFFFFF; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function trozo(tipo, datos) { const l = Buffer.alloc(4); l.writeUInt32BE(datos.length); const td = Buffer.concat([Buffer.from(tipo), datos]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function faviconPng(escala) {
  const n = 16 * escala, px = [];
  const color = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const cel = Array.from({ length: 16 }, () => Array(16).fill('#FFFFFF'));
  const c = Folio.capas();
  [].concat(c.cuerpo, c.pupilas, c.pata).forEach(r => { for (let i = 0; i < r.w; i++) cel[r.y][r.x + i] = r.fill; });
  for (let y = 0; y < n; y++) { px.push(0); for (let x = 0; x < n; x++) px.push(...color(cel[Math.floor(y / escala)][Math.floor(x / escala)])); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(Buffer.from(px), { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

const ARCHIVOS = {
  'folio.svg': () => svg(true, '', false),
  'folio-saluda.svg': () => svg(true, 'saluda', true),
  'folio-no-sabe.svg': () => svg(true, 'no-sabe', true),
  'folio-contento.svg': () => svg(true, 'contento', true),
  'folio-hola.svg': () => svg(true, 'saluda', false),         // saluda una vez y sigue en reposo
  'folio-celebra.svg': () => svg(true, 'contento', false),    // dos saltitos y sigue en reposo
  'folio-niega.svg': () => svg(true, 'no-sabe', false),       // niega una vez y sigue en reposo (la 404)
  'folio-quieto.svg': () => svg(false, '', false),
  'favicon.svg': faviconSvg,
  'favicon-32.png': () => faviconPng(2),
  'folio-perfil.png': () => faviconPng(40),                 // 640 × 640, fondo blanco: foto de perfil (WhatsApp)
};
module.exports = { ARCHIVOS };
if (require.main === module) {
  for (const [f, fn] of Object.entries(ARCHIVOS)) fs.writeFileSync(path.join(raiz, 'img', f), fn());
  console.log('img/: ' + Object.keys(ARCHIVOS).join(', '));
}
