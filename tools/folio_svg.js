#!/usr/bin/env node
// Genera img/folio.svg (animado: rebote y parpadeo, con su propio estilo para verse como <img>) e img/folio-quieto.svg (sin animación).
// Fuente única: asistente/folio.js (la grilla) y asistente/folio.css (la animación). Uso: node tools/folio_svg.js
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const Folio = require(path.join(raiz, 'asistente', 'folio.js'));
const css = fs.readFileSync(path.join(raiz, 'asistente', 'folio.css'), 'utf8')
  .split('\n').filter(l => !l.startsWith('.folio {') && !l.startsWith('.folio--quieto') && !l.startsWith('/*')).join('\n');

function rects(lista) { return lista.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.fill}"/>`).join(''); }
function svg(animado) {
  const c = Folio.capas();
  const estilo = animado ? `<style>${css}</style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 16 18" width="256" height="288" shape-rendering="crispEdges" class="folio" role="img" aria-label="Folio, el ratón de biblioteca de Galera">${estilo}` +
    `<g class="folio__todo"><g class="folio__cuerpo">${rects(c.cuerpo)}</g><g class="folio__pupilas">${rects(c.pupilas)}</g><g class="folio__pata">${rects(c.pata)}</g></g></svg>\n`;
}
fs.writeFileSync(path.join(raiz, 'img', 'folio.svg'), svg(true));
fs.writeFileSync(path.join(raiz, 'img', 'folio-quieto.svg'), svg(false));
console.log('img/folio.svg e img/folio-quieto.svg');
