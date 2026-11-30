// Folio, el ratón de biblioteca (criatura de Ficha), con los colores de Galera: azul, blanco y negro.
// Grilla de 16 × 16 copiada de Ficha.github.io (assets/press/criaturas/folio-raton.svg); solo cambió el verde lima por el azul de Galera.
// Sin DOM propio: `capas()` es puro (lo prueba tools/pruebas/folio.test.js) y `nodo(document)` arma el <svg> con clases que anima folio.css.
// La animación vive en CSS externo (la CSP no admite estilos en línea); `tools/folio_svg.js` genera además img/folio.svg, con su propio estilo.
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module !== 'undefined' && module.exports) module.exports = m; else raiz.Folio = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COLOR = { K: '#14171A', W: '#FFFFFF', B: '#0671E0' };
  const GRILLA = [
    '.KKK........KKK.', 'KWBBK......KBBWK', 'KWBBKKKKKKKKBBWK', '.KKWWWWWWWWWWKK.',
    '..KWWWWWWWWWWK..', '..KWKKKWWKKKWK..', '..KWKBKKKKBKWK..', '..KWKKKWWKKKWK..',
    'KK.KWWWKKWWWK.KK', '...KKWWWWWWKK...', '..KWWWWWWWWWWK.K', '..KWWKWWWWKWWKK.',
    'KKKKKKKKKKKKKKKK', 'KBBBBBBBBBBBBBBK', 'KWWWWWWWWWWWWWKK', 'KKKKKKKKKKKKKKKK',
  ];
  const PUPILAS = [[5, 6], [10, 6]];   // el punto azul de cada lente
  const PATA = [[14, 8], [15, 8]];     // la pata derecha: la que saluda

  // Agrupa los píxeles en capas que se animan por separado: cuerpo, pupilas y pata. Une corridas horizontales del mismo color.
  function capas() {
    const es = (lista, x, y) => lista.some(p => p[0] === x && p[1] === y);
    const out = { cuerpo: [], pupilas: [], pata: [] };
    GRILLA.forEach((fila, y) => {
      let x = 0;
      while (x < 16) {
        const c = fila[x];
        if (c === '.') { x++; continue; }
        if (es(PUPILAS, x, y)) { out.cuerpo.push({ x, y, w: 1, fill: COLOR.K }); out.pupilas.push({ x, y, w: 1, fill: COLOR.B }); x++; continue; }
        if (es(PATA, x, y)) { out.pata.push({ x, y, w: 1, fill: COLOR[c] }); x++; continue; }
        let x2 = x;
        while (x2 < 16 && fila[x2] === c && !es(PUPILAS, x2, y) && !es(PATA, x2, y)) x2++;
        out.cuerpo.push({ x, y, w: x2 - x, fill: COLOR[c] });
        x = x2;
      }
    });
    return out;
  }

  const NS = 'http://www.w3.org/2000/svg';
  // estado: '' (reposo), 'saluda', 'piensa', 'no-sabe', 'contento'. estatico: sin animación (avatares chicos).
  function nodo(doc, opciones) {
    const o = opciones || {};
    const svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 -2 16 18');   // dos píxeles de aire arriba: el rebote no recorta las orejas
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'folio' + (o.estatico ? ' folio--quieto' : '') + (o.estado ? ' folio--' + o.estado : ''));
    const c = capas();
    const grupo = (clase, lista) => {
      const g = doc.createElementNS(NS, 'g'); g.setAttribute('class', clase);
      lista.forEach(r => { const e = doc.createElementNS(NS, 'rect'); e.setAttribute('x', r.x); e.setAttribute('y', r.y); e.setAttribute('width', r.w); e.setAttribute('height', 1); e.setAttribute('fill', r.fill); g.appendChild(e); });
      return g;
    };
    const todo = doc.createElementNS(NS, 'g'); todo.setAttribute('class', 'folio__todo');
    todo.appendChild(grupo('folio__cuerpo', c.cuerpo));
    todo.appendChild(grupo('folio__pupilas', c.pupilas));
    todo.appendChild(grupo('folio__pata', c.pata));
    svg.appendChild(todo);
    return svg;
  }
  return { COLOR, GRILLA, PUPILAS, PATA, capas, nodo };
});
