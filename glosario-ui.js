// Galera: pantalla del Glosario (/glosario/): lista por letra, filtros por materia y grafo de términos.
// Va en el grupo «grafo» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// Va después de grafo.js. En app.js quedan cargarGlosario, sinTildes y azIndice (los comparten otras pantallas). Al nivel superior solo hay declaraciones.
'use strict';
function glosarioFiltrado() { // índices de D.glosario.terminos
  const G = D.glosario, q = sinTildes(V.glo.q).trim(), r = [];
  G.terminos.forEach((x, i) => {
    if ((!V.glo.mat || x.materias.indexOf(V.glo.mat) >= 0)
      && (!q || sinTildes([x.t, x.sigla || '', (x.alias || []).join(' '), x.acepciones.map(a => a.def).join(' ')].join(' ')).indexOf(q) >= 0)) r.push(i);
  });
  return r;
}
const gloNombre = id => (D.glosario.materias.find(m => m.id === id) || {}).corto || id;
const gloChips = ids => ids.map(id => `<span class="gl-chip" title="${esc((D.glosario.materias.find(m => m.id === id) || {}).nombre || '')}">${esc(gloNombre(id))}</span>`).join(' ');
const gloVec = () => D.glosario._v || (D.glosario._v = Grafo.vecinos(D.glosario));
const gloDisp = () => D.glosario._g || (D.glosario._g = Grafo.armar(D.glosario));
const gloEnlaces = (L, f) => L.map(j => `<button class="gl-enlace" type="button" data-clic="${f}" data-clic-a="[${ja(j)}]">${esc(D.glosario.terminos[j].t)}</button>`).join(', ');
// Lista del glosario (lienzo Glosario): una sección por letra, con la inicial en gótica y cada término con su definición en Literata.
function glosarioLista() {
  const G = D.glosario, L = glosarioFiltrado(), v = gloVec();
  if (!L.length) return '<p class="gl-vacio">No hay términos con ese filtro.</p>';
  const grupos = [];
  L.forEach(i => { const ini = inicialGlo(G.terminos[i].t); let g = grupos[grupos.length - 1]; if (!g || g.ini !== ini) grupos.push(g = { ini, L: [] }); g.L.push(i); });
  const fila = i => {
    const x = G.terminos[i], rel = Grafo.juntos(v, i), multi = x.acepciones.length > 1;
    return `<article class="gl-termino" id="glo-t-${i}" tabindex="-1"><h3 class="gl-t4">${esc(x.t)}${x.sigla ? ` <span class="gl-tenue">(${esc(x.sigla)})</span>` : ''}</h3>
      <p class="glo-tags">${gloChips(x.materias)}</p>
      ${multi ? `<p class="gl-chico">Significa algo distinto según la materia:</p>` : ''}
      ${x.acepciones.map((a, k) => `<p class="gl-lit">${multi ? `<span class="glo-ac">${k + 1}. ${gloChips(a.materias)}</span> ` : ''}${esc(a.def)}</p>`).join('')}
      <p class="gl-chico gl-rel">${rel.length ? `<span class="gl-tenue">Relacionado con:</span> ${gloEnlaces(rel, 'gloIr')} · ` : ''}<button class="gl-enlace" type="button" data-clic="gloVer" data-clic-a="[${ja(i)}]">Ver en el grafo</button></p></article>`;
  };
  return `<p class="gl-cuenta" aria-live="polite">${L.length} de ${G.terminos.length} términos</p>`
    + grupos.map(g => `<section class="gl-letra" id="glo-${esc(g.ini)}"><h2 class="gl-letra-h" aria-label="Letra ${esc(g.ini)}">${esc(g.ini)}</h2>${g.L.map(fila).join('')}</section>`).join('');
}
const inicialGlo = t => { const c = sinTildes(t).replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
// «Ir a la letra» del Glosario: las letras con términos (según lo que se está viendo) son enlaces.
function gloAz() {
  const hay = new Set(glosarioFiltrado().map(i => inicialGlo(D.glosario.terminos[i].t)));
  return azIndice(hay, (l, c) => `<a class="${c}" href="#glo-${l}">${l}</a>`);
}
// Grafo: los términos son nodos y se unen cuando la definición de uno nombra al otro (datos/glosario.json, «relaciones»; lo arma glosario.py).
// La disposición sale de grafo.js; el zoom y el arrastre son los del mapa del Ecosistema (ecoSetVB y los eventos de svg.eco).
function gloGrafoHtml() {
  const G = D.glosario, g = gloDisp(), v = gloVec(), s = V.glo.sel, ok = new Set(glosarioFiltrado()), filtrando = ok.size < G.terminos.length;
  const ady = new Set(s >= 0 ? Grafo.juntos(v, s) : []), [fx, fy, W, H] = g.caja, vb = V.glo.vb || g.caja;
  const lineas = (G.relaciones || []).map(([a, b, t]) => {
    const foco = s >= 0 && (a === s || b === s), apaga = (s >= 0 && !foco) || (filtrando && !(ok.has(a) && ok.has(b)));
    return `<line class="gl-ar${t === 'v' ? ' v' : ''}${foco ? ' foco' : ''}${apaga ? ' apaga' : ''}" x1="${g.nodos[a].x}" y1="${g.nodos[a].y}" x2="${g.nodos[b].x}" y2="${g.nodos[b].y}"/>`;
  }).join('');
  const nodos = g.nodos.map((n, i) => {
    const r = +(4.5 + 1.7 * Math.sqrt(n.g)).toFixed(1), apaga = (s >= 0 && i !== s && !ady.has(i)) || (filtrando && !ok.has(i));
    const grande = i === s || ady.has(i) || n.g >= 4 || (filtrando && ok.size <= 25 && ok.has(i));
    return `<g class="gl-n c${n.m + 1}${i === s ? ' sel' : ''}${apaga ? ' apaga' : ''}" data-clic="gloElegir" data-clic-a="[${ja(i)}]"><circle class="gl-hit" cx="${n.x}" cy="${n.y}" r="${r + 7}"/><circle class="gl-p" cx="${n.x}" cy="${n.y}" r="${r}"/><text class="gl-t ${grande ? 'mayor' : 'menor'}" x="${n.x + r + 3}" y="${n.y + 4}">${esc(G.terminos[i].t)}</text></g>`;
  }).join('');
  const ley = G.materias.map((m, k) => `<span class="eco-ley"><svg width="12" height="12" aria-hidden="true" class="eco glo-sw"><circle cx="6" cy="6" r="5.5" class="gl-p c${k + 1}"/></svg>${esc(m.corto)}</span>`).join('');
  let panel;
  if (s < 0) panel = `<div class="gl-tarjeta gl-m16"><p class="meta">Cada punto es un término y cada línea une dos términos cuando la definición de uno nombra al otro. Cuanto más conectado, más grande. Tocá un punto para ver su definición y con qué se conecta.</p>
    <p class="meta gl-tenue">Las relaciones salen del texto de las definiciones: no es un mapa conceptual exhaustivo, sirve para encontrar caminos entre materias. Los términos sin líneas están en la lista.</p></div>`;
  else {
    const x = G.terminos[s], sale = v[s].sale.toSorted((a, b) => a - b), entra = v[s].entra.toSorted((a, b) => a - b);
    panel = `<div class="gl-tarjeta gl-m16" aria-live="polite"><h3 class="gl-t3">${esc(x.t)}${x.sigla ? ` <span class="gl-tenue">(${esc(x.sigla)})</span>` : ''}</h3><p class="glo-tags">${gloChips(x.materias)}</p>
      ${x.acepciones.map(a => `<p class="meta">${x.acepciones.length > 1 ? `<span class="glo-ac">${gloChips(a.materias)}</span> ` : ''}${esc(a.def)}</p>`).join('')}
      ${sale.length ? `<p class="meta"><span class="gl-tenue">Su definición nombra a:</span> ${gloEnlaces(sale, 'gloElegir')}</p>` : ''}
      ${entra.length ? `<p class="meta"><span class="gl-tenue">Lo nombran:</span> ${gloEnlaces(entra, 'gloElegir')}</p>` : ''}
      ${!sale.length && !entra.length ? '<p class="meta gl-tenue">Ninguna definición lo nombra y él no nombra a otro término.</p>' : ''}
      <div class="gl-barra"><button class="gl-btn gl-btn--sec" type="button" data-clic="gloIr" data-clic-a="[${ja(s)}]">Ver en la lista</button><button class="gl-btn gl-btn--ter" type="button" data-clic="gloElegir" data-clic-a="[${ja(s)}]">Quitar la selección</button></div></div>`;
  }
  return `<div class="eco-scroll"><div class="eco-zoom" role="group" aria-label="Zoom del grafo">
      <button class="gl-btn gl-btn--sec" type="button" data-clic="ecoZoom" data-clic-a="[1.4]">Acercar</button><button class="gl-btn gl-btn--sec" type="button" data-clic="ecoZoom" data-clic-a="[0.7142857142857143]">Alejar</button><button class="gl-btn gl-btn--sec" type="button" data-clic="ecoAjustar">Ver todo</button></div>
    <svg class="eco glo-g ${vb[2] < W - 1 ? 'zoom' : ''}" viewBox="${vb.map(n => +n.toFixed(1)).join(' ')}" data-k="glo" data-z="${vb[2] < W * 0.45 ? 2 : vb[2] < W - 1 ? 1 : 0}" data-fx="${fx}" data-fy="${fy}" data-fw="${W}" data-fh="${H}" aria-hidden="true">${lineas}${nodos}</svg></div>
    <p class="gl-chico gl-m16">Acercá con «Acercar» o pellizcando para ver más nombres; arrastrá para moverte («Ver todo» vuelve a la vista completa). La lista tiene lo mismo: cada término trae su «Relacionado con».</p>
    <div class="eco-leyendas">${ley}</div>${panel}`;
}
function glosarioCuerpo() { return V.glo.vista === 'grafo' ? gloGrafoHtml() : glosarioLista(); }
function gloElegir(i) { if (ecoArrastro) { ecoArrastro = false; return; } V.glo.sel = V.glo.sel === i ? -1 : i; render(); }
function gloVista(vista) { V.glo.vista = vista; V.glo.vb = null; render(); }
function gloVer(i) { V.glo.vista = 'grafo'; V.glo.sel = i; V.glo.vb = null; V.glo.q = ''; V.glo.mat = ''; render(); window.scrollTo(0, 0); }
function gloIr(i) { // salta a un término en la lista (saca los filtros para que esté)
  V.glo.vista = 'lista'; V.glo.q = ''; V.glo.mat = ''; render();
  const el = document.getElementById('glo-t-' + i); if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); }
}
function vGlosario() {
  if (!D.glosario) { cargarGlosario(); return '<div class="gl-v"><p class="gl-vacio" role="status">Cargando el glosario…</p></div>'; }
  const G = D.glosario;
  if (!G.terminos.length) return '<div class="gl-v"><p class="gl-vacio" role="alert">No se pudo cargar el glosario. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>';
  const mats = [{ id: '', corto: 'Todas' }].concat(G.materias), grafo = V.glo.vista === 'grafo';
  const filtro = `<div class="gl-barra gl-barra--b"><div class="gl-filtros" role="group" aria-label="Filtrar por materia">${mats.map(m => `<button type="button" aria-pressed="${V.glo.mat === m.id}" data-f="glo-${esc(m.id)}" title="${esc(m.nombre || '')}" data-clic="vAsig" data-clic-a="[&quot;glo.mat&quot;,${arg(m.id)}]">${esc(m.corto)}</button>`).join('')}</div></div>`;
  return `<div class="gl-v gl-glo"><div class="gl-cab"><h1 class="gl-display sin-cap">Glosario de edición</h1><span class="gl-crece"></span>
      ${grafo ? `<button class="gl-btn gl-btn--sec" type="button" data-f="glo-vista-lista" data-clic="gloVista" data-clic-a="[&quot;lista&quot;]">Volver a la lista</button>` : `<button class="gl-btn gl-btn--sec" type="button" data-f="glo-vista-grafo" data-clic="gloVista" data-clic-a="[&quot;grafo&quot;]">Ver el grafo de conceptos</button>`}</div>
    <p class="gl-baja">Los términos clave de cada materia, para buscar rápido. Si una palabra se usa en más de una materia, aparece con la etiqueta de cada una; si significa algo distinto en cada una, se separan las acepciones. Armado a partir de mis apuntes.</p>
    <div class="gl-glo-pag"><aside class="gl-glo-lado" aria-label="Índice">
      <label class="gl-busca" for="glo-q"><span class="gl-rotulo">Buscar un término</span><input id="glo-q" maxlength="100" type="search" autocomplete="off" placeholder="Un término o parte de su definición" value="${esc(V.glo.q)}" data-entra="gloBuscar" data-entra-a="[{&quot;v&quot;:1}]"></label>
      ${grafo ? '' : `<p class="gl-rotulo gl-m16">Ir a la letra</p><div class="gl-azs" id="glo-az">${gloAz()}</div>`}</aside>
    <section class="gl-glo-main" aria-label="Definiciones">${filtro}<div id="glo-lista">${glosarioCuerpo()}</div></section></div></div>`;
}

