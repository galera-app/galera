// Galera: pantallas de los simuladores (escandallo y comparador, papel, paginación, proporción, cronograma, formatos, leyes,
// contratos, tarifario y ecosistema), sus ayudas «?» y los retos. Las cuentas están en cada módulo (escandallo.js, papel.js…).
// Va en el grupo «sim» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir un simulador, después de las cuentas.
// Comparte el ámbito global con app.js (esc, arg, E, V, guardar, render…): al nivel superior solo hay declaraciones y las
// ayudas de AYUDA, así puede correr antes o después de app.js (el prerender lo corre antes).
'use strict';
// Retos de los simuladores (retos.js): la condición la verifica el propio simulador, y hay más de una solución.
function vRetos(sim) {
  const L = Retos.POR_SIM[sim] || [];
  if (!L.length || !juegoOn()) return '';
  const est = E[Retos.CLAVE_EST[sim]], hechos = L.filter(r => E.juego.retos[r.id]).length;
  return `<details class="tarjeta reto" ${V.retos ? 'open' : ''} data-abre="vFijar" data-abre-a="[&quot;retos&quot;,{&quot;o&quot;:1}]"><summary><b><span aria-hidden="true">🎯</span> Retos opcionales</b> <span class="chip" id="retos-n">${hechos} de ${L.length} resueltos</span></summary>
    <p class="chico tenue">Situaciones para practicar lo que enseña la cátedra, sin tiempo ni puntaje y con más de una solución. «Preparar el reto» carga el caso en este simulador y reemplaza lo que tengas cargado acá.</p>
    ${L.map(r => `<div class="reto-it"><p class="u-m0"><b>${esc(r.t)}</b> <span class="chip ok" data-reto-ok="${r.id}" ${E.juego.retos[r.id] ? '' : 'hidden'}>✓ resuelto</span></p>
      <p class="chico u-margin-4px-0">${esc(r.enun)}</p><p class="u-mb6 chico tenue" data-reto="${r.id}">${esc(est ? r.ahora(est) : '')}</p>
      <button class="btn sec ch" data-clic="prepararReto" data-clic-a="[${arg(sim)},${arg(r.id)}]">Preparar el reto</button></div>`).join('')}</details>`;
}
function prepararReto(sim, id) {
  const r = (Retos.POR_SIM[sim] || []).find(x => x.id === id);
  if (!r) return;
  E[Retos.CLAVE_EST[sim]] = r.prep(); V.retos = true; guardar(); render(); aviso('Reto cargado: ' + r.t);
}
function retosRefrescar() {
  if (!juegoOn() || V.tab !== 'simuladores') return;
  const L = Retos.POR_SIM[V.sim] || [], est = E[Retos.CLAVE_EST[V.sim]];
  L.forEach(r => {
    const t = document.querySelector(`[data-reto="${r.id}"]`), c = document.querySelector(`[data-reto-ok="${r.id}"]`);
    if (t) t.textContent = est ? r.ahora(est) : '';
    if (!E.juego.retos[r.id] && est && r.ok(est)) { E.juego.retos[r.id] = hoy(); hito('Resolviste el reto «' + r.t + '»'); guardar(true); }
    if (c) c.hidden = !E.juego.retos[r.id];
  });
  const n = $('#retos-n'); if (n) n.textContent = L.filter(r => E.juego.retos[r.id]).length + ' de ' + L.length + ' resueltos';
}
function ecoElegir(id) {
  if (ecoArrastro) { ecoArrastro = false; return; }
  const e = ecoS();
  if (e.prac) { // práctica: se responde tocando el nodo
    if (e.prac.resp) return;
    e.prac.resp = id; if (id === e.prac.cola[e.prac.i]) e.prac.ok++;
    render(); return;
  }
  e.sel = e.sel === id ? '' : id; e.paso = -1; render();
}
function ecoCat(c) { const e = ecoS(); e.cat = e.cat === c ? '' : c; render(); }
function ecoPaso(d) { const e = ecoS(), n = Ecosistema.RECORRIDO.length; e.sel = ''; e.prac = null; e.paso = d === 0 ? -1 : Math.max(0, Math.min(n - 1, (e.paso < 0 ? (d > 0 ? 0 : 0) : e.paso + d))); render(); }
function ecoPractica(on) {
  const e = ecoS(); e.sel = ''; e.paso = -1;
  e.prac = on ? { cola: Ecosistema.cola(Date.now() % 100000).slice(0, 10), i: 0, ok: 0, resp: null, fin: false } : null; render();
}
function ecoSig() { const p = ecoS().prac; if (p.i + 1 >= p.cola.length) p.fin = true; else { p.i++; p.resp = null; } render(); }
function ecoTecla(ev, id) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ecoElegir(id); } }
function vEcosistema() {
  const E_ = Ecosistema, e = ecoS(), vert = window.innerWidth < 720;
  ecoVert = vert;
  const px = a => vert ? a.m[0] : a.x, py = a => vert ? a.m[1] : a.y;
  const prac = e.prac, paso = !prac && e.paso >= 0 ? E_.RECORRIDO[e.paso] : null;
  const cat = id => E_.CATEGORIAS.find(c => c.id === id);
  const sel = !prac && !paso && e.sel ? E_.por(e.sel) : null;
  const vec = sel ? E_.vecinos(sel.id) : [];
  const vecIds = new Set(vec.map(v => v.con));
  const activos = paso ? new Set(paso.ids) : null;
  const luz = a => { // true = destacado, false = atenuado
    if (prac) return true;
    if (sel) return a.id === sel.id || vecIds.has(a.id);
    if (activos) return activos.has(a.id);
    return !e.cat || a.cat === e.cat;
  };
  const arista = r => {
    const A = E_.por(r.a), B = E_.por(r.b);
    if (sel) return r.a === sel.id || r.b === sel.id;
    if (activos) return activos.has(r.a) && activos.has(r.b);
    return !e.cat || (A.cat === e.cat && B.cat === e.cat);
  };
  const rad = a => (a.r || 24) * (vert ? .85 : 1);
  const lineas = E_.RELACIONES.map(r => {
    const A = E_.por(r.a), B = E_.por(r.b), on = arista(r) && !prac;
    const dx = px(B) - px(A), dy = py(B) - py(A), L = Math.hypot(dx, dy) || 1;
    const x1 = px(A) + dx / L * rad(A), y1 = py(A) + dy / L * rad(A), x2 = px(B) - dx / L * (rad(B) + (r.dir ? 5 : 0)), y2 = py(B) - dy / L * (rad(B) + (r.dir ? 5 : 0));
    const foco = (sel || activos) && on;
    return `<line class="eco-ar ${r.tipo} ${foco ? 'foco' : ''} ${(sel || activos || e.cat) && !on ? 'apaga' : ''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" ${r.dir && r.tipo === 'cadena' ? 'marker-end="url(#eco-flecha)"' : ''}/>`;
  }).join('');
  const etiquetas = '';
  const nodos = E_.ACTORES.map(a => {
    const c = cat(a.cat), oculto = prac && !(prac.resp), ok = prac && prac.resp && a.id === prac.cola[prac.i], mal = prac && prac.resp === a.id && !ok;
    const partes = a.t.length > 15 && a.t.includes(' ') ? [a.t.slice(0, a.t.lastIndexOf(' ', 15) > 0 ? a.t.lastIndexOf(' ', 15) : a.t.indexOf(' ')), a.t.slice((a.t.lastIndexOf(' ', 15) > 0 ? a.t.lastIndexOf(' ', 15) : a.t.indexOf(' ')) + 1)] : [a.t];
    return `<g class="eco-n c${c.n} ${luz(a) ? '' : 'apaga'} ${sel && sel.id === a.id ? 'sel' : ''} ${ok ? 'bien' : ''} ${mal ? 'mal' : ''}" tabindex="0" role="button" data-f="eco-${a.id}"
        aria-label="${esc(prac ? 'Actor sin nombre, categoría ' + c.t : a.t + ', ' + c.t)}" data-clic="ecoElegir" data-clic-a="[${arg(a.id)}]" data-tecla="ecoTecla" data-tecla-a="[{&quot;e&quot;:1},${arg(a.id)}]">
      <circle cx="${px(a)}" cy="${py(a)}" r="${rad(a)}"/><text class="eco-ico" x="${px(a)}" y="${py(a) + (a.r ? 9 : 7)}" text-anchor="middle" data-est="font-size:${(a.r ? 26 : 20) * (vert ? .85 : 1)}px">${a.ico}</text>
      ${prac && !prac.resp ? '' : `<text class="eco-t" text-anchor="middle" x="${px(a)}" y="${py(a) + rad(a) + 15}">${partes.map((p, i) => `<tspan x="${px(a)}" dy="${i ? 14 : 0}">${esc(p)}</tspan>`).join('')}</text>`}
    </g>`;
  }).join('');
  const P = E_.PAD, FW = (vert ? E_.WM : E_.W) + 2 * P, FH = (vert ? E_.HM : E_.H) + 2 * P;
  if (e.vbVert !== vert) { e.vb = null; e.vbVert = vert; }
  const vb = e.vb || [-P, -P, FW, FH];
  const lienzo = `<div class="eco-scroll"><div class="eco-zoom" role="group" aria-label="Zoom del mapa">
      <button class="btn lin ch" data-clic="ecoZoom" data-clic-a="[1.4]" aria-label="Acercar">＋</button><button class="btn lin ch" data-clic="ecoZoom" data-clic-a="[0.7142857142857143]" aria-label="Alejar">－</button><button class="btn lin ch" data-clic="ecoAjustar" aria-label="Ver todo el mapa">⤢</button></div>
    <svg class="eco ${vert ? 'vert' : ''} ${vb[2] < FW - 1 ? 'zoom' : ''}" viewBox="${vb.map(n => +n.toFixed(1)).join(' ')}" data-fx="${-P}" data-fy="${-P}" data-fw="${FW}" data-fh="${FH}" role="group" aria-label="Mapa de los actores del ecosistema del libro. Los mismos actores están en la lista de abajo.">
    <defs><marker id="eco-flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="eco-punta"/></marker></defs>
    ${lineas}${etiquetas}${nodos}</svg></div>
    <p class="gl-chico gl-m16">Acercá con ＋ o pellizcando; arrastrá para moverte (⤢ vuelve a ver todo).</p>`;
  const leyenda = Object.entries(E_.TIPOS).map(([k, t]) => `<span class="eco-ley"><svg width="34" height="8" aria-hidden="true"><line class="eco-ar ${k} foco" x1="1" y1="4" x2="33" y2="4"/></svg>${esc(t.t)}</span>`).join('');
  const filtros = `<div class="eligen u-margin-8px-0" role="group" aria-label="Resaltar una categoría" >${['', ...E_.CATEGORIAS.map(c => c.id)].map(c => `<button class="btn ${e.cat === c ? '' : 'lin'} ch" aria-pressed="${e.cat === c}" data-f="eco-cat-${c || 'todas'}" data-clic="ecoCat" data-clic-a="[${arg(c)}]">${c ? esc(cat(c).t) : 'Todas'}</button>`).join('')}</div>`;
  // Panel inferior según el modo
  let panel = '';
  if (prac) {
    const id = prac.cola[prac.i], a = E_.por(id), n = prac.cola.length;
    if (prac.fin) panel = `<div class="tarjeta"><h3 class="u-mt0">Terminaste: ${prac.ok} de ${n}</h3><p class="chico tenue">Repasá los actores que fallaste mirando sus vínculos en el mapa.</p>
      <div class="botones"><button class="btn" data-clic="ecoPractica" data-clic-a="[true]">Otra ronda</button><button class="btn lin" data-clic="ecoPractica" data-clic-a="[false]">Salir de la práctica</button></div></div>`;
    else panel = `<div class="tarjeta practica"><p class="u-mb6 chico tenue">Pregunta ${prac.i + 1} de ${n} · aciertos: ${prac.ok}</p>
      <p class="enunciado">¿Quién es? <b>${esc(a.pista)}</b></p>
      ${prac.resp ? `<p class="chico devolucion ${prac.resp === id ? 'ok' : 'no'}" role="status"><b>${prac.resp === id ? '✓ ¡Bien!' : '✗ Era: ' + esc(a.t)}</b> ${esc(a.d)}</p>
        <div class="botones"><button class="btn" data-f="eco-sig" data-clic="ecoSig">${prac.i + 1 < n ? 'Siguiente' : 'Ver cómo me fue'}</button></div>` : '<p class="chico tenue">Tocá el actor en el mapa (o en la lista de abajo).</p>'}
      <div class="botones"><button class="btn lin ch" data-clic="ecoPractica" data-clic-a="[false]">Salir de la práctica</button></div></div>`;
  } else if (paso) {
    const n = E_.RECORRIDO.length;
    panel = `<div class="tarjeta"><p class="u-mb4 chico tenue">Paso ${e.paso + 1} de ${n}</p><h3 class="u-mb6">${esc(paso.t)}</h3><p class="u-margin-0-0-10px">${esc(paso.txt)}</p>
      <p class="chico">${paso.ids.map(i => `<button class="enlace" data-clic="ecoElegir" data-clic-a="[${arg(i)}]">${E_.por(i).ico} ${esc(E_.por(i).t)}</button>`).join(' · ')}</p>
      <div class="botones"><button class="btn lin ch" data-clic="ecoPaso" data-clic-a="[-1]" ${e.paso === 0 ? 'disabled' : ''}>← Anterior</button><button class="btn ch" data-f="eco-paso-sig" data-clic="ecoPaso" data-clic-a="[1]" ${e.paso === n - 1 ? 'disabled' : ''}>Siguiente →</button>
      <button class="btn lin ch" data-clic="ecoPaso" data-clic-a="[0]">Salir del recorrido</button></div></div>`;
  } else if (sel) {
    const c = cat(sel.cat), porTipo = Object.keys(E_.TIPOS).map(k => ({ k, L: vec.filter(v => v.tipo === k) })).filter(x => x.L.length);
    panel = `<div class="tarjeta"><div class="fila"><span class="chip tin">${esc(c.t)}</span><span class="crece"></span><span class="chico tenue">Temario: unidad ${esc(sel.u)}</span></div>
      <h3 class="u-my6">${sel.ico} ${esc(sel.t)}</h3><p>${esc(sel.d)}</p>
      <h4 class="u-margin-12px-0-4px">Se relaciona con</h4>
      ${porTipo.map(x => `<p class="chico tenue u-margin-8px-0-2px">${esc(E_.TIPOS[x.k].t)}</p><ul class="eco-vinc">${x.L.map(v => `<li><button class="enlace" data-clic="ecoElegir" data-clic-a="[${arg(v.con)}]">${esc(E_.por(v.con).t)}</button> <span class="tenue">${esc(E_.frase(sel.id, v).replace(E_.por(v.con).t + ': ', '').replace(/^[→←] [^:]+: /, ''))}${v.dir ? (v.sale ? ' (→)' : ' (←)') : ''}</span></li>`).join('')}</ul>`).join('')}
      <div class="botones"><button class="btn lin ch" data-clic="ecoElegir" data-clic-a="[${arg(sel.id)}]">Quitar la selección</button></div></div>`;
  } else {
    panel = `<div class="tarjeta"><p class="u-mt0">Un libro no es solo una cadena (autor → editor → distribuidor → librero → lector): lo rodean <b>actores</b>, <b>prácticas</b> e <b>instituciones</b> que forman un <b>ecosistema</b>. Tocá un actor para ver con quién se vincula y qué tipo de vínculo es.</p>
      <p class="chico tenue u-margin-bottom-0">Según Rivera Mir («Ecosistema») y el temario de Introducción a la Actividad Editorial. La <b>bibliodiversidad</b> (la riqueza editorial como bien común) se defiende frente a la monopolización y la homogeneización. Es un esquema para estudiar: cada mercado tiene sus variantes.</p></div>`;
  }
  const botones = prac ? '' : `<div class="botones u-margin-bottom-8px"><button class="btn ch" data-f="eco-recorrido" data-clic="ecoPaso" data-clic-a="[1]">▶ Seguir el recorrido de un libro</button><button class="btn sec ch" data-f="eco-practica" data-clic="ecoPractica" data-clic-a="[true]">🎯 Practicar: ¿quién es?</button></div>`;
  const lista = `<details class="tarjeta" ${V.ecoLista ? 'open' : ''} data-abre="vFijar" data-abre-a="[&quot;ecoLista&quot;,{&quot;o&quot;:1}]"><summary><b>Todos los actores, en lista</b></summary>${E_.CATEGORIAS.map(c => `<p class="chico tenue u-margin-10px-0-4px">${esc(c.t)}</p>
      <div class="eligen">${E_.ACTORES.filter(a => a.cat === c.id).map(a => `<button class="btn lin ch" data-clic="ecoElegir" data-clic-a="[${arg(a.id)}]">${a.ico} ${esc(prac && !prac.resp ? '¿?' : a.t)}</button>`).join('')}</div>`).join('')}</details>`;
  return `<p class="u-mt0 chico tenue">Los actores del mundo editorial como nodos de un grafo. Es un mapa de estudio: no guarda nada.</p>${botones}${prac ? '' : filtros}${lienzo}
    <p class="chico eco-leyendas">${leyenda}</p>${panel}${lista}`;
}
// =====================================================================
// ESCANDALLO: simulador (las cuentas están en escandallo.js)
// =====================================================================
// =====================================================================
// FORMATOS DE PAPEL (FPI): serie A, pliegos y libros a escala; las medidas están en formatos.js. Estado solo de la sesión (V.fmt).
// =====================================================================
const fmtS = () => (V.fmt = V.fmt || { g: { a: true, p: false, l: false }, sel: 'a4', base: 'a3', pasos: 1 });
const fmtGrupoDe = f => (f.grupo === 'c' ? 'p' : f.grupo);
const fmtVisibles = () => { const s = fmtS(); return Formatos.TODOS.filter(f => s.g[fmtGrupoDe(f)]); };
const fmtN = (v, d) => n2(v, d == null ? 1 : d);
const fmtDv = d => { const r = Math.round(d * 10) / 10; return (r > 0 ? '+' : '') + fmtN(r === 0 ? 0 : r, 1) + ' %'; };
const fmtMed = f => `${fmtN(f.ancho)} × ${fmtN(f.alto)} mm`;
const fmtCm = f => `${fmtN(f.ancho / 10)} × ${fmtN(f.alto / 10)} cm`;
const fmtNombre = f => ({ a: '', p: 'Pliego ', c: 'Cartulina ', l: 'Libro ' }[f.grupo] || '') + f.t;
function fmtGrupo(id, on) { const s = fmtS(); s.g[id] = on; if (!fmtVisibles().length) s.g.a = true; if (!fmtVisibles().some(f => f.id === s.sel)) s.sel = fmtVisibles()[0].id; render(); }
function fmtSel(id) { fmtS().sel = id; render(); }
function fmtSelA(id) { const s = fmtS(); s.g.a = true; s.sel = id; render(); }
function fmtBase(id) { const s = fmtS(); s.base = id; s.pasos = 1; render(); }
function fmtPaso(d) { const s = fmtS(); s.pasos = Math.max(0, Math.min(4, s.pasos + d)); render(); }
// La serie A como mosaico: cada hoja es la mitad de la anterior y todas juntas llenan (casi) dos A0.
function mosaicoA(sel) {
  const m = Formatos.mosaico(), tam = m.alto / 30;
  const t = m.tiles.map(k => {
    const f = Formatos.SERIE_A[k.n], menor = Math.min(k.w, k.h), on = sel.id === k.id;
    const nombre = menor > m.alto / 24 ? `<text class="fmt-t ga ${on ? 'sel' : ''}" x="${k.x + k.w / 2}" y="${k.y + k.h / 2 + (menor > m.alto / 9 ? 0 : tam * 0.3)}" text-anchor="middle" font-size="${Math.min(tam * (k.n === 0 ? 3.2 : 2.4), menor / 3)}" font-weight="700">A${k.n}</text>` : '';
    const dims = menor > m.alto / 9 ? `<text class="fmt-t" x="${k.x + k.w / 2}" y="${k.y + k.h / 2 + Math.min(tam * 1.9, menor / 4)}" text-anchor="middle" font-size="${Math.min(tam * 0.95, menor / 7)}">${f.ancho} × ${f.alto}</text>` : '';
    return `<rect class="fmt-r ga ${on ? 'sel' : ''}" x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" data-clic="fmtSelA" data-clic-a="[${arg(k.id)}]"><title>A${k.n}: ${f.ancho} × ${f.alto} mm</title></rect>${nombre}${dims}`;
  }).join('');
  const r = m.resto;
  const resto = `<rect class="fmt-resto" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"><title>Lo que queda (otro A10)</title></rect>`;
  return `<p class="u-mt0 chico tenue">Dos A0 apaisados (1 m² cada uno). A0 ocupa una mitad y la otra se corta por el lado largo en A1 + el resto, y el resto en A2 + el resto, y así hasta A10: cada hoja es la mitad de la anterior. Tocá una hoja para ver su ficha.</p>
    <div class="fmt-dscroll"><svg class="fmt fmt-mos u-max-width-760px" viewBox="-6 -6 ${m.ancho + 12} ${m.alto + 12}" role="group" aria-label="Serie A de A0 a A10 como mosaico: cada hoja es la mitad de la anterior" >${t}${resto}</svg></div>
    <p class="chico tenue u-margin-bottom-0">A0 (1 m²) + A1 (½ m²) + A2 (¼ m²) + … se acercan a 2 m². Medidas en mm, las oficiales de la norma.</p>`;
}
function vFormatos() {
  const s = fmtS(), F = Formatos, vis = fmtVisibles(), sel = F.porId(s.sel) || vis[0];
  const grupo = (id, t) => `<label class="elige ${s.g[id] ? 'on' : ''}"><input type="checkbox" ${s.g[id] ? 'checked' : ''} data-cambio="fmtGrupo" data-cambio-a="[${arg(id)},{&quot;c&quot;:1}]"><span>${t}</span></label>`;
  // --- Diagrama: todos los formatos pegados en la misma esquina, a la misma escala ---
  const W = Math.max(...vis.map(f => f.ancho)), H = Math.max(...vis.map(f => f.alto)), pad = H * 0.03, fs = H / 36;
  const orden = vis.toSorted((a, b) => b.ancho * b.alto - a.ancho * a.alto);
  let ultimoY = -1e9;
  const rects = orden.map(f => `<rect class="fmt-r g${f.grupo} ${f.id === sel.id ? 'sel' : ''}" x="0" y="0" width="${f.ancho}" height="${f.alto}" data-clic="fmtSel" data-clic-a="[${arg(f.id)}]"><title>${esc(fmtNombre(f))}: ${esc(fmtMed(f))}</title></rect>`).join('');
  const etiquetas = vis.toSorted((a, b) => b.alto - a.alto).map(f => {
    const y = f.alto - fs * 0.35, dentro = f.ancho > fs * 2.2, elegida = f.id === sel.id;
    if (!elegida && (ultimoY - y < fs * 1.15 || !dentro)) return '';
    if (!elegida) ultimoY = y;
    return `<text class="fmt-t g${f.grupo} ${elegida ? 'sel' : ''}" x="${fs * 0.4}" y="${y}" font-size="${fs}">${esc(f.t)}</text>`;
  }).join('');
  const svg = `<svg class="fmt" viewBox="${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}" role="group" aria-label="Formatos de papel a escala, apoyados en la misma esquina. Los mismos formatos están en la lista de abajo." data-est="max-width:${Math.max(180, Math.round(520 * (W + pad * 2) / (H + pad * 2)))}px">${rects}${etiquetas}</svg>`;
  const chips = F.GRUPOS.filter(g => vis.some(f => f.grupo === g.id)).map(g => `<div class="fmt-grupo"><span class="chico tenue">${esc(g.t)}</span><div class="fila">${vis.filter(f => f.grupo === g.id).map(f =>
    `<button class="btn ch ${f.id === sel.id ? '' : 'sec'}" aria-pressed="${f.id === sel.id}" data-clic="fmtSel" data-clic-a="[${arg(f.id)}]">${esc(f.t)}</button>`).join('')}</div></div>`).join('');
  // --- Ficha del formato elegido ---
  const r = F.relacion(sel), dv = F.desvio(sel);
  const filas = [['Medida', `${fmtMed(sel)} (${fmtCm(sel)})`], ['Lado largo ÷ lado corto', `${fmtN(r, 3)}`], ['Respecto de √2 (1,414)', `${fmtDv(dv)}`], ['Superficie', `${fmtN(F.area(sel), sel.ancho * sel.alto >= 1e5 ? 3 : 4)} m²`]];
  if (sel.grupo === 'a') {
    if (sel.n < 10) { const m = F.SERIE_A[sel.n + 1]; filas.push(['Doblado a la mitad', `${m.t} (${fmtMed(m)})`]); }
    if (sel.n > 0) filas.push(['Entran en un A0', `${n2(F.entran(0, sel.n), 0)}`]);
  }
  const ficha = `<div class="tarjeta"><h3>${esc(fmtNombre(sel))}</h3><dl class="fmt-ficha">${filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${sel.uso ? `<p class="u-mt8 chico">${esc(sel.uso)}</p>` : ''}</div>`;
  // --- Tabla de relaciones de aspecto, con la marca de √2 ---
  const tmin = 1, tmax = 1.8, pos = v => ((v - tmin) / (tmax - tmin) * 100).toFixed(1);
  const tabla = `<div class="fmt-tabla" role="table" aria-label="Relación de aspecto de cada formato"><div class="fmt-th" role="row"><span role="columnheader">Formato</span><span role="columnheader" class="num">Largo ÷ corto</span><span role="columnheader" class="num">Desvío</span><span role="columnheader">1,0 · √2 · 1,8</span></div>` +
    vis.map(f => { const rr = F.relacion(f), d = F.desvio(f), ok = Math.abs(d) < 0.5; return `<button class="fmt-fila ${f.id === sel.id ? 'sel' : ''}" role="row" data-clic="fmtSel" data-clic-a="[${arg(f.id)}]"><span role="cell">${esc(fmtNombre(f))}</span><span role="cell" class="num">${fmtN(rr, 3)}</span><span role="cell" class="num ${ok ? 'ok' : ''}">${fmtDv(d)}</span>
      <span role="cell" class="fmt-pista" aria-hidden="true"><i class="fmt-raiz" data-est="left:${pos(F.RAIZ2)}%"></i><i class="fmt-pto g${f.grupo} ${ok ? 'ok' : ''}" data-est="left:${pos(Math.min(tmax, rr))}%"></i></span></button>`; }).join('') + '</div>';
  // --- Demostración: doblar a la mitad ---
  const base = F.BASES.find(b => b.id === s.base) || F.BASES[0], cad = F.cadena(base, s.pasos), serie = base.id === 'a3';
  const rel = c => Math.max(c.ancho, c.alto) / Math.min(c.ancho, c.alto);
  const gap = cad[0].ancho * 0.12, total = cad.reduce((t, c) => t + c.ancho + gap, -gap), dh = cad[0].alto, dfs = dh / 14;
  let x = 0;
  const piezas = cad.map((c, i) => {
    const rr = rel(c), ok = Math.abs(rr / F.RAIZ2 - 1) < 0.005, ult = i === cad.length - 1, x0 = x;
    x += c.ancho + gap;
    return `<rect class="fmt-r gd ${ok ? 'ok' : 'mal'}" x="${x0}" y="0" width="${c.ancho}" height="${c.alto}"/>` +
      (ult && s.pasos < 4 ? `<line class="fmt-pliegue" x1="${x0}" y1="${c.alto / 2}" x2="${x0 + c.ancho}" y2="${c.alto / 2}"/>` : '') +
      `<text class="fmt-t ${ok ? 'ok' : 'mal'}" x="${x0 + c.ancho / 2}" y="${c.alto + dfs * 1.5}" font-size="${dfs}" text-anchor="middle">${fmtN(rr, 3)}</text>` +
      `<text class="fmt-t" x="${x0 + c.ancho / 2}" y="${c.alto + dfs * 2.9}" font-size="${dfs * 0.8}" text-anchor="middle">${fmtN(c.ancho)} × ${fmtN(c.alto)}</text>`;
  }).join('');
  const demo = `<svg class="fmt fmt-demo" viewBox="${-dh * 0.03} ${-dh * 0.04} ${total + dh * 0.06} ${dh + dfs * 3.6}" role="img" aria-label="Un ${esc(base.t)} doblado a la mitad ${s.pasos} ${s.pasos === 1 ? 'vez' : 'veces'}, con la relación de aspecto de cada mitad" data-est="max-width:${Math.max(160, Math.round(460 * (total + dh * 0.06) / (dh + dfs * 3.6)))}px">${piezas}</svg>`;
  const bases = F.BASES.map(b => `<button class="btn ch ${b.id === base.id ? '' : 'sec'}" aria-pressed="${b.id === base.id}" data-clic="fmtBase" data-clic-a="[${arg(b.id)}]">${esc(b.t)}</button>`).join('');
  const rels = cad.map(rel);
  const veredicto = serie ? 'Cada mitad es una réplica a escala del papel que se dobló: el largo ÷ corto no cambia.' : `Cada doblez cambia la forma: la relación salta entre ${fmtN(Math.min(...rels), 3)} y ${fmtN(Math.max(...rels), 3)}, así que las mitades no son semejantes al original.`;
  return `<p class="u-mt0 chico tenue">Los formatos de papel que aparecen en Fundamentos de la Producción de Impresos, dibujados a la misma escala y apoyados en una esquina: la serie A normalizada (IRAM/ISO), los pliegos de compra y los formatos de libro de la cátedra. Tocá uno para ver su medida y su relación de aspecto.</p>
    <div class="u-mb10 eligen">${grupo('a', '📐 Serie A')}${grupo('p', '📄 Pliegos')}${grupo('l', '📖 Libros')}</div>
    <div class="fmt-cols"><div class="tarjeta fmt-dib">${svg}</div><div>${ficha}</div></div>
    <div class="fmt-chips">${chips}</div>
    <div class="titulo-sec"><h2>La serie A, hoja por hoja</h2></div>
    <div class="tarjeta">${mosaicoA(sel)}</div>
    <div class="titulo-sec"><h2>¿Por qué la serie A mantiene su forma?</h2></div>
    <div class="tarjeta"><p class="u-mt0">En la serie A normalizada (IRAM/ISO; la norma internacional es la ISO 216) el lado largo es √2 ≈ 1,414 veces el corto. Con esa proporción, <b>al doblar una hoja a la mitad por el lado largo queda otra hoja de la misma forma</b>: A3 → A4 → A5… Por eso A0 (1 m²) se bipartiza sucesivamente y todos los formatos son semejantes entre sí, y un original en A4 se puede ampliar o reducir a A3 o A5 sin recortar ni dejar márgenes de sobra.</p>
      <p>La cuenta: si el largo ÷ corto es <i>x</i>, al doblar queda un rectángulo cuyo lado largo es el corto de antes y cuyo lado corto es la mitad del largo: su relación es 2 ÷ <i>x</i>. Para que sea igual que <i>x</i> hace falta que <i>x</i> = 2 ÷ <i>x</i>, es decir <i>x</i>² = 2 y <i>x</i> = √2.</p>
      <p class="chico tenue u-margin-bottom-0">Las medidas oficiales se redondean al milímetro hacia abajo (A5 mide 148 × 210 y no 148,5 × 210), así que la relación de cada formato es 1,414 solo aproximadamente.</p></div>
    <div class="tarjeta"><h3>Probalo: doblá a la mitad</h3>
      <div class="fila u-margin-bottom-8px"><span class="chico tenue">Partí de</span>${bases}</div>
      <div class="fmt-dscroll">${demo}</div>
      <div class="fila u-margin-8px-0"><button class="btn sec ch" data-clic="fmtPaso" data-clic-a="[-1]" ${s.pasos <= 0 ? 'disabled' : ''}>− Desdoblar</button><button class="btn ch" data-clic="fmtPaso" data-clic-a="[1]" ${s.pasos >= 4 ? 'disabled' : ''}>Doblar a la mitad</button><span class="chico tenue">Dobleces: ${s.pasos}. Debajo de cada hoja: largo ÷ corto y medidas en mm.</span></div>
      <p class="u-m0 chico">${veredicto}</p></div>
    <div class="titulo-sec"><h2>Relación de aspecto de cada formato</h2></div>
    <p class="u-mt0 chico tenue">Largo ÷ corto de cada formato y cuánto se aparta de √2. Los de la serie A dan 1,414; los libros y los pliegos de compra no siguen esa proporción, y por eso al bipartirlos cambia la forma.</p>
    ${tabla}`;
}

// =====================================================================
// LEYES (DEA): jerarquía de normas y traductor jurídico. Datos en leyes.js (borrador a revisar). Estado solo de la sesión (V.ley).
// =====================================================================
const leyS = () => (V.ley = V.ley || { vista: 'piramide', sel: 'l11723', q: '' });
function leyVista(v) { leyS().vista = v; render(); }
function leySel(id) { const s = leyS(); s.sel = id; s.vista = 'piramide'; render(); }
function leyTerminos() {
  const L = Leyes.buscar(leyS().q);
  if (!L.length) return '<p class="vacio">No hay términos con ese filtro.</p>';
  return `<p class="u-mb8 chico tenue">${L.length} término${L.length === 1 ? '' : 's'}</p>` + L.map(x => { const n = Leyes.normaPorId(x.norma);
    return `<article class="tarjeta glo"><h3 class="u-mb4">${esc(x.t)}</h3><p class="glo-def">${esc(x.simple)}</p>
      <p class="chico u-margin-4px-0-0"><b>En una editorial:</b> ${esc(x.ej)}</p>
      ${n ? `<p class="u-mt6 chico tenue">Aparece en: <button class="enlace" type="button" data-clic="leySel" data-clic-a="[${arg(n.id)}]">${esc(n.t)}</button></p>` : ''}</article>`; }).join('');
}
function vLeyes() {
  const s = leyS(), L = Leyes, sel = L.normaPorId(s.sel) || L.NORMAS[0];
  const pestana = (k, t) => `<button class="btn ch ${s.vista === k ? '' : 'lin'}" aria-pressed="${s.vista === k}" data-clic="leyVista" data-clic-a="[${arg(k)}]">${t}</button>`;
  const aviso = `<p class="chico tenue u-margin-0-0-10px">⚠️ Borrador: lo estoy revisando con mi cátedra. Son fichas y definiciones propias, no el texto de la ley, y <b>no son asesoramiento legal</b>: para un caso real, consultá el texto oficial y a un profesional.</p>`;
  const cab = `${aviso}<div class="u-mb10 eligen" role="group" aria-label="Qué ver">${pestana('piramide', '🔺 Jerarquía de normas')}${pestana('terminos', '🗣️ Traductor jurídico')}</div>`;
  if (s.vista === 'terminos') return cab + `<p class="u-mt0 chico tenue">Palabras del derecho editorial dichas en castellano común, con un ejemplo de editorial. Buscá un término o parte de lo que dice.</p>
    <label class="solo-lector" for="ley-q">Buscar un término</label>
    <input id="ley-q" type="search" autocomplete="off" placeholder="Buscar un término, por ejemplo «derecho moral»" value="${esc(s.q)}" class="u-width-100_margin-bottom-12px" data-entra="leyBuscar" data-entra-a="[{&quot;v&quot;:1}]">
    <div id="ley-lista">${leyTerminos()}</div>`;
  const bandas = L.NIVELES.map(nv => { const ancho = 46 + (nv.n - 1) * 13.5;
    return `<div class="ley-banda n${nv.n}" data-est="width:${ancho}%"><b class="ley-bt">${esc(nv.t)}</b>
      <div class="fila ley-chips">${L.NORMAS.filter(n => n.nivel === nv.n).map(n => `<button class="btn ch ${n.id === sel.id ? '' : 'sec'}" aria-pressed="${n.id === sel.id}" data-clic="leySel" data-clic-a="[${arg(n.id)}]">${esc(n.t.split(' · ')[0])}</button>`).join('')}</div></div>`; }).join('');
  const nv = L.nivel(sel.nivel), dep = L.normaPorId(sel.depende), deps = L.dependientes(sel.id);
  const lista = (arr, vacio) => arr.length ? arr.map(n => `<button class="enlace" type="button" data-clic="leySel" data-clic-a="[${arg(n.id)}]">${esc(n.t.split(' · ')[0])}</button>`).join(', ') : vacio;
  const filas = [['Qué regula', sel.regula], ['A quién le sirve', sel.sirve], ['Año', sel.anio]];
  if (sel.arts) filas.push(['Artículos clave', sel.arts]);
  const ficha = `<div class="tarjeta"><span class="chip tin">${esc(nv.t)}</span><h3 class="u-margin-6px-0-4px">${esc(sel.t)}</h3>
    <dl class="fmt-ficha">${filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="u-font-weight-400">${esc(v)}</dd>`).join('')}</dl>
    <p class="chico u-margin-10px-0-0"><b>Tiene que respetar a:</b> ${lista(L.debeRespetar(sel.id), 'nadie: está en la cima.')}</p>
    ${dep ? `<p class="chico u-margin-4px-0-0"><b>Se apoya en:</b> ${lista([dep], '')}</p>` : ''}
    ${deps.length ? `<p class="chico u-margin-4px-0-0"><b>Se apoyan en ella:</b> ${lista(deps, '')}</p>` : ''}
    <p class="chico u-margin-4px-0-0"><b>Está por encima de:</b> ${lista(L.queMandaSobre(sel.id), 'ninguna: es la más específica.')}</p>
    ${sel.nota ? `<p class="u-mt6 chico tenue">${esc(sel.nota)}</p>` : ''}
    <p class="acciones u-margin-10px-0-0"><a class="btn sec" href="${urlSegura(L.link(sel))}" target="_blank" rel="noopener">Leer la norma oficial en InfoLEG ↗</a></p></div>`;
  return cab + `<p class="u-mt0 chico tenue">Las normas que se ven en Derechos Editoriales y del Autor, ordenadas por jerarquía: una norma de abajo no puede contradecir a las de arriba. Tocá una para ver su ficha.</p>
    <div class="ley-cols"><div class="tarjeta ley-pir" role="group" aria-label="Pirámide de normas, de la Constitución arriba a las disposiciones abajo">${bandas}</div><div>${ficha}</div></div>
    <p class="chico tenue u-margin-top-12px">Hay normas que todavía no figuran porque no confirmé su link oficial (el Acuerdo ADPIC, la Ley 22.195, entre otras). Si te falta alguna, avisame con «Contame qué falta».</p>`;
}

// =====================================================================
// CONTRATOS: redactor de contratos del libro. Textos y reglas en contratos.js (sin DOM, con pruebas); pantalla y eventos en redactor.js.
// Estado solo en memoria: nada se guarda ni se envía.
// =====================================================================
function vContratos() { return Redactor.vista(); }

// =====================================================================
// TARIFARIO (perfil profesional): datos/tarifas.json. Cada fuente trae quién la publica, rubro, unidad, edición, fecha en que se abrió el original (consultado),
// vigencia y, cuando se pudo abrir el original, los valores tal como figuran (valores[]: c concepto, v texto, u unidad, min/max y cid para comparar).
// Lo que no se verificó va a «huecos». Filtros de la sesión: V.tar (rubro), V.tarU (unidad), V.tarV (solo vigentes), V.tarC (comparador).
// =====================================================================
async function cargarTarifas() {
  if (D.tarifas || cargarTarifas.va) return;
  cargarTarifas.va = true;
  try { D.tarifas = await json('tarifas.json'); } catch (e) { D.tarifas = { fuentes: [], rubros: [], error: true }; }
  if (V.sim === 'tarifario') render();
}
function tarRubro(id) { V.tar = id; render(); }
function tarUnidad(u) { V.tarU = u; render(); }
function tarVigentes() { V.tarV = !V.tarV; render(); }
function tarComparar(c) { V.tarC = c; render(); }
const tarFecha = s => s ? String(s).split('-').reverse().join('/') : '';
const tarEdicion = e => e === 's/f' ? 'sin fecha' : e.length === 7 ? MESES_LARGOS[+e.slice(5) - 1] + ' de ' + e.slice(0, 4) : e;
function vTarifario() {
  if (!D.tarifas) { cargarTarifas(); return '<p class="cargando">Cargando los tarifarios…</p>'; }
  const T = D.tarifas;
  if (T.error) return '<p class="vacio">No pude cargar esto. Puede ser la conexión. <button class="btn sec" type="button" data-clic="recargar">Probar de nuevo</button></p>';
  const sel = V.tar || '', selU = V.tarU || '', soloVig = !!V.tarV, UN = T.unidades || {};
  const pestana = (k, t) => `<button class="btn ch ${sel === k ? '' : 'lin'}" aria-pressed="${sel === k}" data-clic="tarRubro" data-clic-a="[${arg(k)}]">${esc(t)}</button>`;
  const vigente = f => (f.vigencia || 'vigente') === 'vigente';
  const delRubro = f => !sel || f.rubro === sel || (f.rubros_extra || []).indexOf(sel) >= 0;
  const valoresDe = f => (f.valores || []).filter(x => !selU || x.u === selU);
  const lista = T.fuentes.filter(f => delRubro(f) && (!soloVig || vigente(f)) && (!selU || valoresDe(f).length));
  const unidades = [...new Set(T.fuentes.filter(delRubro).flatMap(f => (f.valores || []).map(x => x.u)))].filter(u => UN[u]);
  const chip = f => { const v = f.vigencia || 'vigente'; return v === 'vigente' ? `<span class="chip ok">Edición ${esc(tarEdicion(f.edicion))}</span>` : `<span class="chip ojo">${v === 'desactualizado' ? 'Desactualizado' : 'A confirmar'} · ${esc(tarEdicion(f.edicion))}</span>`; };
  const tabla = f => { const vs = valoresDe(f); return vs.length ? `<details class="u-margin-0-0-10px"><summary><b>Valores copiados de la fuente (${vs.length})</b></summary>
      <div class="tabla-scroll" tabindex="0" role="region" aria-label="${esc('Valores de ' + f.quien + ', se desplaza hacia los costados')}"><table class="tabla"><thead><tr><th>Concepto</th><th>Valor</th><th>Unidad</th></tr></thead><tbody>${vs.map(x => `<tr><td>${esc(x.c)}${x.n ? `<br><span class="chico tenue">${esc(x.n)}</span>` : ''}</td><td><b>${esc(x.v)}</b>${x.m && x.m !== f.moneda ? ` <span class="chico tenue">(${esc(x.m)})</span>` : ''}</td><td class="chico">${esc(UN[x.u] || x.u)}</td></tr>`).join('')}</tbody></table></div></details>` : '<p class="u-mb6 chico tenue">Los valores no se copiaron: se leen en la fuente.</p>'; };
  // Comparador: los renglones con el mismo «cid» de todas las fuentes, ordenados de menor a mayor.
  const comp = T.comparables || {}, selC = V.tarC || '';
  const filasC = selC ? T.fuentes.flatMap(f => (f.valores || []).filter(x => x.cid === selC && x.min != null).map(x => ({ f, x }))).filter(r => !soloVig || vigente(r.f)).sort((a, b) => a.x.min - b.x.min) : [];
  const edis = [...new Set(filasC.map(r => r.f.edicion))];
  const comparador = Object.keys(comp).length ? `<div class="titulo-sec"><h2>Comparador</h2></div><div class="tarjeta u-margin-bottom-8px">
      <label class="c" for="tar-comp">Qué comparar</label>
      <select id="tar-comp" data-cambio="tarComparar" data-cambio-a="[{&quot;v&quot;:1}]"><option value="">Elegí un concepto</option>${Object.keys(comp).map(k => `<option value="${esc(k)}" ${selC === k ? 'selected' : ''}>${esc(comp[k].t)}</option>`).join('')}</select>
      ${selC ? (filasC.length ? `<div class="tabla-scroll" tabindex="0" role="region" aria-label="Comparación, se desplaza hacia los costados"><table class="tabla"><thead><tr><th>Quién</th><th>Edición</th><th>Valor</th><th>Fuente</th></tr></thead><tbody>${filasC.map(r => `<tr><td>${esc(r.f.quien)}<br><span class="chico tenue">${esc(r.x.c)}</span></td><td class="chico">${esc(tarEdicion(r.f.edicion))}${vigente(r.f) ? '' : ' <span class="chip ojo">' + esc(r.f.vigencia) + '</span>'}</td><td><b>${esc(r.x.v)}</b></td><td class="chico"><a href="${urlSegura(r.f.url)}" target="_blank" rel="noopener">Abrir ↗</a><br><span class="tenue">abierto el ${esc(tarFecha(r.f.consultado))}</span></td></tr>`).join('')}</tbody></table></div>
        <p class="chico tenue">${edis.length > 1 ? '⚠️ Son ediciones de distintos meses: con la inflación no se pueden comparar de frente. ' : ''}Cada fuente define distinto a quién le cobra y qué incluye; leé el alcance en su ficha antes de usar una cifra.</p>` : '<p class="chico tenue">No hay fuentes con ese concepto para el filtro elegido.</p>') : ''}
    </div>` : '';
  return `<p class="u-mb10" role="note"><b>Orientativo.</b> Estos valores los publican asociaciones, colegios y universidades como referencia: no son obligatorios, no son precios de mercado ni asesoramiento. Cada uno muestra su edición y el día en que lo abrimos; si la edición es vieja, pedí la actual a la fuente.</p>
    <p class="chico tenue u-margin-0-0-10px">${esc(T.nota.split(" consultado:")[0])}</p>
    <div class="u-mb10 eligen" role="group" aria-label="Rubro">${pestana('', 'Todos')}${T.rubros.map(r => pestana(r.id, r.t)).join('')}</div>
    <div class="acciones u-mb10">${unidades.length ? `<label class="c" for="tar-uni">Unidad</label><select id="tar-uni" data-cambio="tarUnidad" data-cambio-a="[{&quot;v&quot;:1}]"><option value="">Todas las unidades</option>${unidades.map(u => `<option value="${esc(u)}" ${selU === u ? 'selected' : ''}>${esc(UN[u])}</option>`).join('')}</select>` : ''}
      <button class="btn ch ${soloVig ? '' : 'lin'}" aria-pressed="${soloVig}" data-clic="tarVigentes">Solo vigentes</button></div>
    ${lista.length ? lista.map(f => `<article class="tarjeta u-margin-bottom-8px">
      <h3 class="u-mb4">${esc(f.quien)}</h3>
      <p class="u-mb6">${esc(f.que)}</p>
      <p class="u-mb4 chico"><b>Unidad:</b> ${esc(f.unidad)}</p>
      <p class="u-mb4 chico"><b>Alcance:</b> ${esc(f.alcance)}</p>
      <p class="u-mb6 chico">${chip(f)} <span class="chip">${esc(f.pais)} · ${esc(f.moneda)}</span> <span class="chip">Se actualiza: ${esc(f.actualiza)}</span> <span class="chip">Abierto el ${esc(tarFecha(f.consultado))}</span></p>
      ${(f.vigencia || 'vigente') !== 'vigente' || (f.estado && !/^vigente/i.test(f.estado)) ? `<p class="u-mb6 chico tenue">⚠️ ${esc(f.estado)}</p>` : ''}
      ${tabla(f)}
      <a class="btn sec" href="${urlSegura(f.url)}" target="_blank" rel="noopener">${(f.valores || []).length ? 'Abrir el original ↗' : 'Ver los valores en la fuente ↗'}</a>
      ${f.controlado ? `<span class="chico tenue u-margin-left-8px">✓ Link revisado el ${esc(tarFecha(f.controlado))}</span>` : ''}
    </article>`).join('') : '<p class="vacio">No hay tarifarios publicados para este filtro.</p>'}
    ${comparador}
    ${!sel && (T.huecos || []).length ? `<div class="titulo-sec"><h2>Lo que no se encontró</h2></div><div class="tarjeta"><ul class="u-margin-0_padding-left-18px">${T.huecos.map(h => `<li class="chico">${esc(h)}</li>`).join('')}</ul></div>` : ''}
    <p class="chico tenue">Los valores son orientativos y no obligatorios. Si conocés otro tarifario público, contámelo con «Contame qué falta».</p>`;
}

// Los simuladores, por materia (el orden de la pestaña sale de acá).
// Explicaciones mínimas de cada concepto, según la cátedra de Administración de la Empresa Editorial.
const AYUDA = {
  pvp: 'Precio de venta al público. Lo fija el editor entre un piso (que cubra los costos) y un techo (lo que el mercado está dispuesto a pagar). El escandallo arranca acá.',
  tirada: 'Cantidad de ejemplares que se imprimen. El costo producto total se divide por la tirada para obtener el CPU.',
  modo: 'Cómo sabés lo que cuesta cada ejemplar: si ya tenés el CPU, si tenés los totales de una impresión offset o si es impresión por demanda.',
  cpu: 'Costo producto unitario: lo que cuesta producir cada ejemplar. CPU = CPT ÷ tirada.',
  preproduccion: 'Costos fijos del título, que no dependen de la tirada: corrección, diseño de tapa, traducción, armado de interiores, prólogo.',
  industrial: 'Costos variables, que dependen de la cantidad de ejemplares: imprenta, encuadernación, retractilado, fajas.',
  cpt: 'Costo producto total: preproducción + industriales. Son los costos directos de producir el título.',
  demanda: 'En la impresión por demanda se presupuesta cada ejemplar: interior (en pliegos A3) + tapa + encuadernado.',
  paginas: 'Cantidad de páginas del libro. Se divide por las páginas que entran en un pliego para saber cuántos pliegos lleva el interior.',
  porPliego: 'Cuántas páginas entran en un pliego A3: 8 en formato 14 × 21 cm; 4 en 15 × 22 cm o A4.',
  precioPliego: 'Lo que cuesta imprimir un pliego A3 del interior.',
  tapasPorPliego: 'Cuántas tapas entran en un pliego A3: 2 en 14 × 21 cm; 1 si llevan solapas, o en 15 × 22 cm y A4.',
  precioTapa: 'Lo que cuesta un pliego A3 de tapa (a color, en ilustración de 350 g). El costo de cada tapa depende de cuántas entran.',
  encuadernado: 'Precio fijo por ejemplar.',
  descuento: 'Lo que se queda la librería o el distribuidor por vender el libro: un porcentaje del PVP.',
  canales: 'Si vendés por varios canales, el descuento promedio ponderado es la suma, canal por canal, de descuento × participación ÷ 100.',
  plazo: 'Días que pasan entre que el canal vende el libro y la editorial lo cobra. Se pondera igual que el descuento.',
  inu: 'Ingreso neto unitario: lo que le llega a la editorial por cada libro. INU = PVP − descuento comercial.',
  invendibles: 'Previsión por libros que no se van a vender, por obsoletos o deteriorados. Se calcula sobre el CPU.',
  derechos: 'Lo que cobra el autor por cada ejemplar vendido, por lo general entre 8 y 15 % del PVP. Las obras de dominio público no pagan.',
  incobrables: 'Previsión por libros vendidos y facturados que nunca se cobran. Se calcula sobre el INU.',
  comisiones: 'Lo que cobran los vendedores por cada venta, además del sueldo. Se calcula sobre el INU.',
  flete: 'Flete o depósito contratado para este título (si son propios, van en el costo de estructura). Se calcula sobre el INU.',
  publicidad: 'Campaña de este título en particular (la publicidad institucional va en estructura). Se calcula sobre el INU.',
  gastos: 'Gastos comerciales: costos directos que aparecen al distribuir y vender el libro. Si el libro no se vendiera, no existirían.',
  cdu: 'Costo directo unitario: CPU + gastos comerciales. Lo que cuesta, en total, cada ejemplar.',
  mcu: 'Margen de contribución unitario: lo que queda del INU después de pagar el libro. MCU = INU − CDU. Con eso se paga la estructura.',
  mcuPct: 'MCU ÷ INU: qué parte de lo que entra por cada libro queda como margen. Con menos de 25 o 30 %, por lo general no conviene publicar.',
  cdt: 'Costo directo total: CDU × tirada.',
  ce: 'Costo de estructura: sueldos, alquiler, servicios… lo que no se puede atribuir a un título. Poné la parte que tiene que cubrir este libro (por ejemplo, la de un mes).',
  cgt: 'Costo global total: CDT + CE. Todos los costos de editar el libro.',
  marginal: 'Lo que cuesta producir un ejemplar más: es igual al CDU. Sube el CDT, pero no el costo de estructura.',
  peEstructura: 'Punto de equilibrio: cuántos libros hay que vender para que el margen pague la estructura. CE ÷ MCU.',
  peEdicion: 'Cuántos libros hay que vender para recuperar lo que costó la edición. CDT ÷ INU.',
  peAbsorcion: 'Cuántos libros hay que vender para cubrir todo, edición y estructura. (CE + CDT) ÷ INU.',
  cmpMct: 'Margen de contribución total: MCU × Q. Lo que aporta el título, en pesos, para pagar la estructura y dejar ganancia. Dice si el título se vende.',
  cmpMctPct: 'MCT% = MCT ÷ INT (es igual al MCU%). Cuánto de lo que ingresa por el título queda como margen. Dice si el título es rentable.',
  cmpIng: 'Ingreso neto total (INT) de cada título = INU × Q. El ingreso neto global (ING) es la suma de todos.',
  cmpMcg: 'Margen de contribución global: la suma de los MCT de todos los títulos. Es lo que la editorial tiene para pagar su estructura (CE) y ganar.',
  cmpProm: 'Los dos promedios que dividen el cuadro: MCTp = MCG ÷ cantidad de títulos y MCT%p = MCG ÷ ING. Un título es A si su MCT está por encima del promedio (C si no) y B si su MCT% lo está (D si no).',
  cmpPe: 'Punto de equilibrio para varios títulos, suponiendo que se mantiene la mezcla de ventas estimada: el ingreso neto necesario (CE + ganancia) se divide por el MCT%p, y se reparte entre los títulos según su peso en el ING.'
};
const escS = () => (E.escandallo = E.escandallo || JSON.parse(JSON.stringify(Escandallo.EJEMPLO)));
// "?" al lado de cada concepto: muestra u oculta su explicación (data-ay une el botón con su texto).
// El nombre accesible dice de qué concepto es la ayuda (si no se pasa t, sale de la primera frase de la explicación).
const nombreAy = (k, t) => String(t || (AYUDA[k] || '').split(/[:.]/)[0]).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);
const ay = (k, t) => `<button type="button" class="ayuda-q" aria-expanded="${V.ayuda[k] ? 'true' : 'false'}" aria-label="Qué es: ${esc(nombreAy(k, t))}" data-f="ay-${k}" data-clic="verAyuda" data-clic-a="[${arg(k)}]">?</button>`;
const exp = k => `<span class="explica" data-ay="${k}" ${V.ayuda[k] ? '' : 'hidden'}>${esc(AYUDA[k])}</span>`;
function verAyuda(k) {
  V.ayuda[k] = !V.ayuda[k];
  document.querySelectorAll(`[data-ay="${CSS.escape(k)}"]`).forEach(el => { el.hidden = !V.ayuda[k]; });
  document.querySelectorAll(`[data-f="ay-${CSS.escape(k)}"]`).forEach(el => el.setAttribute('aria-expanded', V.ayuda[k] ? 'true' : 'false'));
}
const campoEsc = (k, t, suf, ph) => `<div class="campo-esc"><label class="c" for="esc-${k}">${t} ${ay(k, t)}</label>${exp(k)}
  <div class="con-unidad">${suf === '$' ? '<span>$</span>' : ''}<input id="esc-${k}" maxlength="20" inputmode="decimal" autocomplete="off" value="${esc(escS()[k] || '')}" placeholder="${esc(ph || '')}" data-entra="setEsc" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]">${suf && suf !== '$' ? `<span>${suf}</span>` : ''}</div></div>`;
const $$ = v => { const r = Math.round(v * 100) / 100, d = Number.isInteger(r) ? 0 : 2; return (r < 0 ? '−$ ' : '$ ') + Math.abs(r).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }); };
const n2 = (v, d) => v.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d });

function vEscandalloUno() {
  const s = escS();
  const modo = (id, t) => `<label class="elige ${s.modo === id ? 'on' : ''}"><input type="radio" name="esc-modo" data-f="modo-${id}" ${s.modo === id ? 'checked' : ''} data-cambio="setEsc" data-cambio-a="[&quot;modo&quot;,${arg(id)},true]"><span>${t}</span></label>`;
  return `<p class="u-mt0 chico tenue">El escandallo dice si el precio de un libro es viable: del PVP se descuenta lo que se queda el canal y lo que cuesta el libro, y lo que sobra (el margen de contribución) tiene que pagar la estructura de la editorial. Tocá <b>?</b> al lado de cada concepto para ver qué es. Basado en la cátedra de Administración de la Empresa Editorial; tus cifras se guardan en este navegador.</p>
    <div class="u-mb10 fila"><button class="btn sec ch" data-clic="ejemploEsc">Cargar el ejemplo de la clase</button><button class="btn lin ch" data-clic="vaciarEsc">Vaciar</button></div>
    <div class="esc">
    <div class="esc-datos">
      <div class="tarjeta"><h3>1. El libro</h3><div class="dos">${campoEsc('pvp', 'Precio de venta al público (PVP)', '$')}${campoEsc('tirada', 'Tirada', 'ejemplares')}</div></div>
      <div class="tarjeta"><h3>2. Lo que cuesta cada ejemplar ${ay('modo')}</h3>${exp('modo')}
        <div class="eligen u-margin-top-8px">${modo('cpu', 'Ya sé el CPU')}${modo('offset', 'Offset: tengo los costos totales')}${modo('demanda', 'Impresión por demanda')}</div>
        ${s.modo === 'cpu' ? campoEsc('cpu', 'Costo producto unitario (CPU)', '$')
          : s.modo === 'offset' ? `<div class="dos">${campoEsc('preproduccion', 'Costos de preproducción (totales)', '$')}${campoEsc('industrial', 'Costos industriales (totales)', '$')}</div>`
          : `<p class="u-mt8 chico tenue">${esc(AYUDA.demanda)}</p><div class="dos">${campoEsc('paginas', 'Páginas del libro', 'págs.')}${campoEsc('porPliego', 'Páginas por pliego A3', 'págs.', '8')}
            ${campoEsc('precioPliego', 'Precio del pliego A3 (interior)', '$')}${campoEsc('tapasPorPliego', 'Tapas por pliego A3', 'tapas', '2')}
            ${campoEsc('precioTapa', 'Precio del pliego A3 (tapa)', '$')}${campoEsc('encuadernado', 'Encuadernado por ejemplar', '$')}</div>`}</div>
      <div class="tarjeta"><h3>3. Lo que se queda el canal</h3>
        <label class="chico"><input type="checkbox" data-f="usar-canales" class="u-min-height-0" ${s.usarCanales ? 'checked' : ''} data-cambio="setEsc" data-cambio-a="[&quot;usarCanales&quot;,{&quot;c&quot;:1},true]"> Vendo por varios canales (promedio ponderado) ${ay('canales')}</label>${exp('canales')}
        ${s.usarCanales ? vCanales(s) : campoEsc('descuento', 'Descuento comercial', '% del PVP')}</div>
      <div class="tarjeta"><h3>4. Gastos comerciales ${ay('gastos')}</h3>${exp('gastos')}<div class="dos">
        ${campoEsc('invendibles', 'Invendibles', '% del CPU')}${campoEsc('derechos', 'Derechos de autor', '% del PVP')}
        ${campoEsc('incobrables', 'Incobrables', '% del INU')}${campoEsc('comisiones', 'Comisión de vendedores', '% del INU')}
        ${campoEsc('flete', 'Flete y depósito', '% del INU')}${campoEsc('publicidad', 'Publicidad y marketing', '% del INU')}</div></div>
      <div class="tarjeta"><h3>5. La estructura (opcional)</h3>${campoEsc('ce', 'Costo de estructura que tiene que cubrir este libro', '$')}
        <p class="u-mt6 chico tenue">Con este dato calculo el costo global y los puntos de equilibrio.</p></div>
    </div>
    <div class="esc-res" id="esc-res" aria-live="polite">${escResultado()}</div></div>
    <div id="esc-pasos">${escPasos()}</div>`;
}
// ---------- Comparador de títulos ----------
const cmpS = () => (E.comparador = E.comparador || JSON.parse(JSON.stringify(Escandallo.EJEMPLO_COMPARADOR)));
function vComparador() {
  const c = cmpS();
  const cel = (i, k, t, ph) => `<td><input maxlength="${k === 't' ? 40 : 20}" data-f="cmp${i}${k}" ${k === 't' ? '' : 'inputmode="decimal"'} aria-label="${t} del título ${i + 1}" value="${esc(c.titulos[i][k])}" placeholder="${esc(ph || '')}" data-entra="setCmp" data-entra-a="[${ja(i)},${arg(k)},{&quot;v&quot;:1}]"></td>`;
  const filas = c.titulos.map((t, i) => `<tr>${cel(i, 't', 'Nombre', 'Título')}${cel(i, 'pvp', 'PVP')}${cel(i, 'desc', 'Descuento')}${cel(i, 'inu', 'INU')}${cel(i, 'cdu', 'CDU')}${cel(i, 'q', 'Ventas estimadas')}
    <td><button class="btn lin ch" aria-label="Quitar el título ${i + 1}" data-clic="quitarCmp" data-clic-a="[${ja(i)}]">✕</button></td></tr>`).join('');
  return `<p class="u-mt0 chico tenue">Compará varios títulos para decidir qué hacer con cada uno: cuál dejar como está, a cuál bajarle los costos, en cuál invertir más en marketing y cuál discontinuar. Cargá para cada uno el <b>INU</b> (o el PVP y el descuento), el <b>CDU</b> y las <b>ventas estimadas</b>; el INU y el CDU salen del escandallo de cada libro. Método de Maradei (<i>Administración editorial: herramientas útiles</i>, cap. 5). Tus cifras se guardan en este navegador.</p>
    <div class="u-mb10 fila"><button class="btn sec ch" data-clic="ejemploCmp">Cargar el ejemplo del libro</button><button class="btn sec ch" data-clic="traerCmp">Traer el libro del simulador</button><button class="btn lin ch" data-clic="vaciarCmp">Vaciar</button></div>
    <div class="tarjeta"><h3>Los títulos</h3><div class="tabla-scroll"><table class="tabla canales"><thead><tr><th>Título</th><th>PVP $</th><th>Desc. %</th><th>INU $</th><th>CDU $</th><th>Ventas (Q)</th><th><span class="solo-lector">Quitar</span></th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="u-mt6 chico tenue">Si cargás el INU, se usa ese; si no, se calcula como PVP − descuento. <button class="btn lin ch" data-clic="sumarCmp">＋ Título</button></p>
      <div class="dos">${campoCmp('ce', 'Costo de estructura (CE) para el punto de equilibrio', '$')}${campoCmp('ganancia', 'Ganancia buscada', '$')}</div></div>
    <div id="cmp-res" aria-live="polite">${cmpResultado()}</div>
    <div id="cmp-pasos">${cmpPasos()}</div>`;
}
const campoCmp = (k, t, suf) => `<div class="campo-esc"><label class="c" for="cmp-${k}">${t}</label><div class="con-unidad"><span>${suf}</span><input id="cmp-${k}" maxlength="20" inputmode="decimal" autocomplete="off" value="${esc(cmpS()[k] || '')}" data-entra="setCmpG" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]"></div></div>`;
function cmpResultado() {
  const c = cmpS(), r = Escandallo.comparar(c.titulos, c);
  if (r.titulos.length < 2 || r.ing <= 0) return '<div class="tarjeta"><p class="vacio u-padding-10px">Cargá al menos dos títulos con INU, CDU y ventas.</p></div>';
  const pc = (v, d) => n2(v * 100, d == null ? 1 : d) + ' %', lib = v => n2(Math.ceil(v - 1e-9), 0);
  const dato = (b, t, k) => `<div class="dato"><b>${b}</b><span>${t} ${ay(k, t)}</span>${exp(k)}</div>`;
  const grupos = ['AB', 'AD', 'CB', 'CD'].map(q => {
    const L = r.titulos.filter(x => x.cuadrante === q), a = Escandallo.ACCIONES[q];
    return `<div class="tarjeta" data-est="border-left:5px solid var(--${a.tono})"><div class="fila"><b class="crece">${a.accion}</b><span class="chip ${a.tono}">${q}</span></div>
      <p class="chico u-margin-4px-0">${L.length ? L.map(x => `<b>${esc(x.t)}</b>`).join(', ') : '<span class="tenue">Ninguno</span>'}</p><p class="u-m0 chico tenue">${a.texto}</p></div>`;
  }).join('');
  let pe = '';
  if (r.pe && (Escandallo.n(c.ce) > 0 || Escandallo.n(c.ganancia) > 0)) {
    const P = r.pe, tb = z => `<tr><th scope="row">Título</th>${r.titulos.map(x => `<th>${esc(x.t)}</th>`).join('')}<th>Total</th></tr>
      <tr><th scope="row">Libros</th>${z.porTitulo.map(x => `<td>${lib(x.libros)}</td>`).join('')}<td><b>${lib(z.libros)}</b></td></tr>
      <tr><th scope="row">Ingreso neto</th>${z.porTitulo.map(x => `<td>${$$(x.dinero)}</td>`).join('')}<td><b>${$$(z.dinero)}</b></td></tr>`;
    const bloque = (t, z, nota) => `<h4 class="u-margin-14px-0-4px">${t}</h4><p class="u-mb4 chico tenue">${nota}${z.factor > 1 ? ' <span class="chip mal">más que las ventas estimadas</span>' : ''}</p><div class="tabla-scroll"><table class="tabla">${tb(z)}</table></div>`;
    pe = `<div class="tarjeta"><h3>Puntos de equilibrio de los ${r.titulos.length} títulos ${ay('cmpPe')}</h3>${exp('cmpPe')}
      <p class="u-m0 chico tenue">Se mantiene la mezcla de ventas estimada. Ingreso neto promedio por libro: ${$$(P.inuPromedio)} · margen por libro: ${$$(P.mcuPromedio)}.</p>
      ${P.costeoDirecto ? bloque('Costeo directo: pagar la estructura y la ganancia', P.costeoDirecto, `(CE + ganancia) ÷ MCT%p = ${$$(P.necesario)} ÷ ${pc(r.mctPctP, 2)}`)
        : '<p class="chico alerta">El margen global es cero o negativo: ningún volumen paga la estructura.</p>'}
      ${bloque('Solo recuperar la edición', P.edicion, `Costo directo total de los títulos: ${$$(P.cdt)}`)}
      ${bloque('Costeo por absorción: estructura, edición y ganancia', P.absorcion, `CE + CDT + ganancia = ${$$(Escandallo.n(c.ce) + P.cdt + Escandallo.n(c.ganancia))} (con las tiradas ya impresas)`)}
      <h4 class="u-margin-14px-0-4px">Distribución del ingreso (con las ventas estimadas)</h4>
      <p class="u-m0 chico">Ingreso neto global ${$$(P.distribucion.ing)} = costo directo ${$$(P.distribucion.cdt)} + estructura ${$$(P.distribucion.ce)} + <b>${P.distribucion.resultado >= 0 ? 'ganancia' : 'pérdida'} ${$$(Math.abs(P.distribucion.resultado))}</b>.</p></div>`;
  }
  return `<div class="tarjeta"><h3>El panorama</h3><div class="resumen">
      ${dato($$(r.ing), 'Ingreso neto global (ING)', 'cmpIng')}${dato($$(r.mcg), 'Margen de contribución global (MCG)', 'cmpMcg')}
      ${dato(pc(r.mctPctP), 'MCT%p (promedio)', 'cmpProm')}${dato($$(r.mctP), 'MCTp (promedio por título)', 'cmpProm')}</div></div>
    <div class="titulo-sec"><h2>Qué hacer con cada título</h2></div><div class="esc-grupos">${grupos}</div>
    <div class="tarjeta"><h3>Los números de cada título</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Título</th><th>Q</th><th>INU</th><th>MCU</th><th>INT ${ay('cmpIng')}</th><th>MCT ${ay('cmpMct')}</th><th>MCT% ${ay('cmpMctPct')}</th><th>% del ING</th><th>% del MCG</th><th>Cuadrante</th></tr></thead><tbody>
      ${r.titulos.map(x => `<tr><td><b>${esc(x.t)}</b></td><td>${n2(x.q, 0)}</td><td>${$$(x.inu)}</td><td>${$$(x.mcu)}</td><td>${$$(x.int)}</td><td>${$$(x.mct)}</td><td>${pc(x.mctPct)}</td><td>${pc(x.partIng)}</td><td>${pc(x.partMcg, 2)}</td><td><span class="chip ${x.tono}">${x.cuadrante}</span></td></tr>`).join('')}
      <tr><td><b>Total</b></td><td>${n2(r.qTot, 0)}</td><td></td><td></td><td><b>${$$(r.ing)}</b></td><td><b>${$$(r.mcg)}</b></td><td><b>${pc(r.mctPctP)}</b></td><td>100 %</td><td>100 %</td><td></td></tr></tbody></table></div>
      <p class="u-mt8 chico tenue">A: MCT por encima del promedio (${$$(r.mctP)}) · C: por debajo · B: MCT% por encima del promedio (${pc(r.mctPctP)}) · D: por debajo. ${ay('cmpProm')}</p>${exp('cmpProm')}</div>
    ${pe}`;
}
// «Cómo se hace a mano»: el método general, paso a paso, y debajo de cada paso la cuenta con las cifras cargadas (si las hay).
const pasosMano = (intro, L) => `<div class="titulo-sec"><h2>✍️ Cómo se hace a mano</h2></div><div class="tarjeta pasos">
  <p class="u-mt0 chico tenue">${intro}</p><ol>${L.map(x => `<li>${x.replace(/\$ (?=\d)/g, () => '$ ')}</li>`).join('')}</ol></div>`;   // el signo $ no se separa de su número al cortar la línea
const conTus = (ok, t) => ok ? `<br><span class="tenue">Con tus números:</span> ${t}` : '';
function cmpPasos() {
  const c = cmpS(), r = Escandallo.comparar(c.titulos, c), ok = r.titulos.length >= 2 && r.ing > 0, x = r.titulos[0] || { t: '', inu: 0, cdu: 0, mcu: 0, q: 0, int: 0, mct: 0, mctPct: 0 };
  const pc = (v, d) => n2(v * 100, d == null ? 1 : d) + ' %', N = Escandallo.n, ce = N(c.ce), gan = N(c.ganancia), P = r.pe;
  const L = [
    `<b>Juntá tres datos por título:</b> el ingreso neto unitario (INU), el costo directo unitario (CDU) y las ventas estimadas (Q). El INU y el CDU salen del escandallo de cada libro; si el enunciado da el PVP y el descuento, INU = PVP × (1 − descuento ÷ 100).`,
    `<b>Calculá cada título por separado:</b> MCU = INU − CDU · ingreso neto total INT = INU × Q · margen total MCT = MCU × Q · MCT% = MCT ÷ INT. Conviene armar una tabla con una fila por título y una columna por cuenta.` +
      conTus(ok, `${esc(x.t)}: MCU = ${$$(x.inu)} − ${$$(x.cdu)} = ${$$(x.mcu)} · INT = ${$$(x.inu)} × ${n2(x.q, 0)} = ${$$(x.int)} · MCT = ${$$(x.mcu)} × ${n2(x.q, 0)} = ${$$(x.mct)} · MCT% = ${$$(x.mct)} ÷ ${$$(x.int)} = <b>${pc(x.mctPct)}</b>. Lo mismo con los demás (están en la tabla de arriba).`),
    `<b>Sumá la columna del INT y la del MCT:</b> el ingreso neto global ING = suma de los INT, y el margen de contribución global MCG = suma de los MCT.` +
      conTus(ok, `ING = ${r.titulos.map(t => $$(t.int)).join(' + ')} = <b>${$$(r.ing)}</b> · MCG = ${r.titulos.map(t => $$(t.mct)).join(' + ')} = <b>${$$(r.mcg)}</b>`),
    `<b>Sacá los dos promedios que dividen el cuadro:</b> MCTp = MCG ÷ cantidad de títulos, y MCT%p = MCG ÷ ING. Ojo: el MCT%p no es el promedio de los MCT% de cada título, porque pesa más el que más factura.` +
      conTus(ok, `MCTp = ${$$(r.mcg)} ÷ ${r.titulos.length} = <b>${$$(r.mctP)}</b> · MCT%p = ${$$(r.mcg)} ÷ ${$$(r.ing)} = <b>${pc(r.mctPctP)}</b>`),
    `<b>Ubicá cada título en el cuadro:</b> es A si su MCT es igual o mayor que el MCTp (se vende) y C si es menor; es B si su MCT% es igual o mayor que el MCT%p (es rentable) y D si es menor. AB: dejarlo como está · AD: bajar costos o subir el precio · CB: más marketing y ventas · CD: discontinuarlo.` +
      conTus(ok, r.titulos.map(t => `${esc(t.t)} → ${t.alto ? 'A' : 'C'} y ${t.rentable ? 'B' : 'D'}: <b>${t.cuadrante}</b>`).join(' · ')),
    `<b>Punto de equilibrio de todo el catálogo (si te dan el CE o una ganancia):</b> se supone que se mantiene la mezcla de ventas. El ingreso neto necesario es (CE + ganancia) ÷ MCT%p. Dividilo por el ING y te da un factor: los libros de cada título son Q × factor (y su ingreso, INT × factor). Redondeá los libros hacia arriba. Para solo recuperar la edición, el factor es CDT ÷ ING (CDT = suma de CDU × Q); por absorción, (CE + CDT + ganancia) ÷ ING.` +
      conTus(ok && P && P.costeoDirecto && (ce > 0 || gan > 0), P && P.costeoDirecto ? `(${$$(ce)} + ${$$(gan)}) ÷ ${pc(r.mctPctP, 2)} = ${$$(P.costeoDirecto.dinero)} · factor = ${$$(P.costeoDirecto.dinero)} ÷ ${$$(r.ing)} = ${n2(P.costeoDirecto.factor, 4)} · libros = ${n2(r.qTot, 0)} × ${n2(P.costeoDirecto.factor, 4)} = <b>${n2(Math.ceil(P.costeoDirecto.libros - 1e-9), 0)}</b> en total` : ''),
    `<b>Para cerrar, la distribución del ingreso:</b> resultado = MCG − CE, y tiene que cumplirse ING = CDT + CE + resultado. Si el resultado da negativo, es pérdida.` +
      conTus(ok && P && ce > 0, P ? `${$$(r.mcg)} − ${$$(ce)} = ${$$(P.distribucion.resultado)} · ${$$(P.distribucion.cdt)} + ${$$(ce)} + ${$$(P.distribucion.resultado)} = ${$$(r.ing)}` : '')
  ];
  return pasosMano(`El método de Maradei para cualquier ejercicio de comparación de títulos.${ok ? ' Debajo de cada paso, la cuenta con los títulos que cargaste.' : ' Cargá al menos dos títulos y vas a ver las cuentas con tus números.'}`, L);
}
let cmpT;
const guardarCmp = () => { clearTimeout(cmpT); cmpT = setTimeout(guardar, 300); };
const cmpRefrescar = () => { $('#cmp-res').innerHTML = cmpResultado(); $('#cmp-pasos').innerHTML = cmpPasos(); };
function setCmp(i, k, v) { const t = cmpS().titulos[i]; if (!t) return; t[k] = v; guardarCmp(); cmpRefrescar(); }
function setCmpG(k, v) { cmpS()[k] = v; guardarCmp(); cmpRefrescar(); }
const tituloVacio = () => ({ t: '', pvp: '', desc: '', inu: '', cdu: '', q: '' });
function sumarCmp() { const L = cmpS().titulos; if (L.length >= 20) return aviso('Hasta 20 títulos'); L.push(tituloVacio()); guardar(); render(); }
function quitarCmp(i) { cmpS().titulos.splice(i, 1); guardar(); render(); }
function ejemploCmp() { E.comparador = JSON.parse(JSON.stringify(Escandallo.EJEMPLO_COMPARADOR)); guardar(); render(); aviso('Ejemplo del libro cargado'); }
function vaciarCmp() { E.comparador = { ce: '', ganancia: '', titulos: [tituloVacio(), tituloVacio()] }; guardar(); render(); }
// Suma al comparador el libro que está en el simulador (su INU, su CDU y la tirada como ventas estimadas).
function traerCmp() {
  const r = Escandallo.calcular(escS());
  if (!r.inu || !r.tirada) return aviso('Completá el PVP y la tirada en el simulador');
  const L = cmpS().titulos;
  const f = v => String(Math.round(v * 100) / 100).replace('.', ','), t = { t: 'Libro del simulador', pvp: '', desc: '', inu: f(r.inu), cdu: f(r.cdu), q: String(r.tirada) };
  const vacio = L.findIndex(x => !x.inu && !x.cdu && !x.q);
  if (vacio >= 0) L[vacio] = t; else if (L.length >= 20) return aviso('Hasta 20 títulos'); else L.push(t);
  guardar(); render(); aviso('Libro del simulador agregado');
}

function vCanales(s) {
  return `<table class="tabla canales"><thead><tr><th>Canal</th><th>Descuento %</th><th>Participación %</th><th>Plazo de cobro (días) ${ay('plazo')}</th><th><span class="solo-lector">Quitar</span></th></tr></thead><tbody>
    ${s.canales.map((c, i) => `<tr><td><input maxlength="40" data-f="c${i}t" aria-label="Canal ${i + 1}" value="${esc(c.t)}" data-entra="setCanal" data-entra-a="[${ja(i)},&quot;t&quot;,{&quot;v&quot;:1}]"></td>
      ${['desc', 'part', 'plazo'].map(k => `<td><input maxlength="20" data-f="c${i}${k}" inputmode="decimal" aria-label="${{ desc: 'Descuento', part: 'Participación', plazo: 'Plazo de cobro' }[k]} del canal ${i + 1}" value="${esc(c[k])}" data-entra="setCanal" data-entra-a="[${ja(i)},${arg(k)},{&quot;v&quot;:1}]"></td>`).join('')}
      <td><button class="btn lin ch" aria-label="Quitar el canal ${i + 1}" data-clic="quitarCanal" data-clic-a="[${ja(i)}]">✕</button></td></tr>`).join('')}</tbody></table>
    ${exp('plazo')}<button class="btn lin ch u-margin-top-6px" data-clic="sumarCanal">＋ Canal</button>`;
}
function escResultado() {
  const s = escS(), r = Escandallo.calcular(s);
  if (!r.pvp || !r.tirada) return '<div class="tarjeta"><p class="vacio u-padding-10px">Completá al menos el PVP y la tirada.</p></div>';
  const fila = (k, t, v, cls) => `<tr class="${cls || ''}"><th scope="row">${t} ${k ? ay(k, t) : ''}${k ? exp(k) : ''}</th><td>${v}</td></tr>`;
  const g = r.gastos, ch = r.canales;
  const pct = Math.round(r.mcuPct * 10000) / 100, nivel = r.mcu <= 0 ? 'mal' : pct < 25 ? 'mal' : pct < 30 ? 'ojo' : 'ok';
  // Los umbrales de 25 y 30 % son el criterio de la cátedra de Administración de la Empresa Editorial, no una regla general.
  const veredicto = { ok: 'Viable: el margen supera el 30 % (criterio de la cátedra).', ojo: 'En el límite: el margen está entre 25 y 30 % (criterio de la cátedra).', mal: r.mcu <= 0 ? 'No cierra: el libro cuesta más de lo que ingresa.' : 'No conviene: el margen es menor que el 25 % (criterio de la cátedra).' }[nivel];
  const pe = (k, t, v) => `<div class="dato"><b>${v == null ? '—' : n2(Math.ceil(v - 1e-9), 0)}</b><span>${t} ${ay(k)}</span>${exp(k)}${v != null && v > r.tirada ? '<span class="chip mal">más que la tirada</span>' : ''}</div>`;
  return `<div class="tarjeta"><h3>El escandallo</h3>
    ${ch ? `<p class="chico ${Math.abs(ch.part - 100) > 0.001 ? 'alerta' : 'tenue'} u-margin-4px-0-8px">Descuento promedio ponderado: <b>${n2(ch.desc)} %</b> · plazo de cobro promedio: <b>${n2(ch.plazo, 1)} días</b>${Math.abs(ch.part - 100) > 0.001 ? ` · ⚠ las participaciones suman ${n2(ch.part)} %, no 100 %` : ''}</p>` : ''}
    ${r.dem ? `<p class="chico tenue u-margin-4px-0-8px">Por ejemplar: interior ${n2(r.dem.pliegos)} pliegos = ${$$(r.dem.interior)}, tapa ${$$(r.dem.tapa)} y encuadernado ${$$(r.dem.encuadernado)} → ${$$(r.dem.unitario)}.</p>` : ''}
    <table class="escandallo"><tbody>
      ${fila('pvp', 'PVP', $$(r.pvp))}
      ${fila('descuento', '− Descuento comercial (' + n2(r.descPct) + ' %)', $$(r.descuento))}
      ${fila('inu', '= Ingreso neto unitario (INU)', $$(r.inu), 'sub')}
      ${s.modo !== 'cpu' ? fila('cpt', 'Costo producto total (CPT)', $$(r.cpt), 'nota') : ''}
      ${fila('cpu', '− Costo producto unitario (CPU)', $$(r.cpu))}
      ${fila('invendibles', '− Invendibles', $$(g.invendibles))}${fila('derechos', '− Derechos de autor', $$(g.derechos))}
      ${fila('incobrables', '− Incobrables', $$(g.incobrables))}${fila('comisiones', '− Comisión de vendedores', $$(g.comisiones))}
      ${fila('flete', '− Flete y depósito', $$(g.flete))}${fila('publicidad', '− Publicidad y marketing', $$(g.publicidad))}
      ${fila('mcu', '= Margen de contribución unitario (MCU)', $$(r.mcu), 'total')}
      ${fila('mcuPct', 'MCU %', n2(r.mcuPct, 4) + ' <span class="tenue">(' + n2(pct) + ' %)</span>', 'total')}
    </tbody></table>
    <div class="veredicto ${nivel}"><div class="barra"><i data-est="width:${Math.max(0, Math.min(100, pct))}%"></i><span class="marca25"></span><span class="marca30"></span></div><b>${veredicto}</b></div></div>
    <div class="tarjeta"><h3>Costos</h3><div class="resumen">
      <div class="dato"><b>${$$(r.cdu)}</b><span>Costo directo unitario (CDU), <b class="por">por ejemplar</b> ${ay('cdu')}</span>${exp('cdu')}</div>
      <div class="dato"><b>${$$(r.totalGastos)}</b><span>Gastos comerciales, <b class="por">por ejemplar</b> ${ay('gastos')}</span>${exp('gastos')}</div>
      <div class="dato"><b>${$$(r.cdt)}</b><span>Costo directo total (CDT), <b class="por">toda la tirada</b> ${ay('cdt')}</span>${exp('cdt')}</div>
      ${r.ce ? `<div class="dato"><b>${$$(r.cgt)}</b><span>Costo global total (CGT), <b class="por">toda la tirada</b> ${ay('cgt')}</span>${exp('cgt')}</div>` : ''}
      <div class="dato"><b>${$$(r.marginal)}</b><span>Costo marginal, <b class="por">un ejemplar más</b> ${ay('marginal')}</span>${exp('marginal')}</div></div></div>
    <div class="tarjeta"><h3>Puntos de equilibrio <span class="chico tenue">(en ejemplares)</span></h3><div class="resumen">
      ${r.ce ? pe('peEstructura', 'para pagar la estructura', r.pe.estructura) : ''}${pe('peEdicion', 'para recuperar la edición', r.pe.edicion)}${r.ce ? pe('peAbsorcion', 'para cubrir todo', r.pe.absorcion) : ''}</div>
      ${r.ce ? '' : '<p class="u-mt8 chico tenue">Cargá el costo de estructura (paso 5) para ver los otros dos.</p>'}</div>
    ${nivel !== 'ok' ? `<div class="tarjeta"><h3>Cómo mejorar el margen</h3><ul class="chico u-margin-0_padding-left-20px">
      <li>Bajar costos rubro por rubro: sacar las solapas, un papel de menor gramaje, otro presupuesto de imprenta.</li>
      <li>Si los costos ya no bajan, subir el PVP hasta el techo que pone el mercado.</li>
      <li>Revisar los canales: los de mayor descuento comen el margen.</li>
      <li>Recién si no se puede mover ni el piso ni el techo, se descarta el libro por inviable.</li></ul></div>` : ''}`;
}
function escPasos() {
  const s = escS(), r = Escandallo.calcular(s), ok = r.pvp > 0 && r.tirada > 0, N = Escandallo.n, g = r.gastos;
  const p = k => n2(N(s[k])) + ' %', ej = v => n2(Math.ceil(v - 1e-9), 0), ch = r.canales;
  const cpu = s.modo === 'offset' ? `CPT = ${$$(r.pre)} + ${$$(r.ind)} = ${$$(r.cpt)} · CPU = ${$$(r.cpt)} ÷ ${n2(r.tirada, 0)} = <b>${$$(r.cpu)}</b>`
    : s.modo === 'demanda' && r.dem ? `pliegos = ${n2(N(s.paginas), 0)} ÷ ${n2(N(s.porPliego) || 8, 0)} = ${n2(r.dem.pliegos)} · interior = ${n2(r.dem.pliegos)} × ${$$(N(s.precioPliego))} = ${$$(r.dem.interior)} · tapa = ${$$(N(s.precioTapa))} ÷ ${n2(N(s.tapasPorPliego) || 1, 0)} = ${$$(r.dem.tapa)} · CPU = ${$$(r.dem.interior)} + ${$$(r.dem.tapa)} + ${$$(r.dem.encuadernado)} = <b>${$$(r.cpu)}</b>`
    : `el CPU es dato: <b>${$$(r.cpu)}</b>`;
  const gasto = (t, base, k) => `${t} ${$$(base)} × ${p(k)} = ${$$(g[k])}`;
  const L = [
    `<b>Ordená los datos.</b> Anotá el PVP, la tirada, el costo de producción, el descuento y cada gasto comercial junto con <b>su base</b>: los invendibles se calculan sobre el CPU, los derechos de autor sobre el PVP y el resto (incobrables, comisiones, flete, publicidad) sobre el INU. Confundir la base es el error más común.`,
    `<b>Descuento e ingreso neto unitario (INU):</b> descuento = PVP × descuento % ÷ 100, e INU = PVP − descuento. Si se vende por varios canales, antes sacá el descuento promedio ponderado: canal por canal, descuento × participación ÷ 100, y sumalos (las participaciones tienen que sumar 100 %).` +
      conTus(ok, (ch ? `descuento ponderado = ${ch.filas.map(c => `${n2(c.desc)} × ${n2(c.part)} ÷ 100`).join(' + ')} = ${n2(r.descPct)} % · ` : '') + `descuento = ${$$(r.pvp)} × ${n2(r.descPct)} % = ${$$(r.descuento)} · INU = ${$$(r.pvp)} − ${$$(r.descuento)} = <b>${$$(r.inu)}</b>`),
    `<b>Costo producto unitario (CPU):</b> si el enunciado lo da, usalo. Si da los costos totales de una impresión offset, CPT = preproducción + industriales y CPU = CPT ÷ tirada. Si es impresión por demanda: pliegos = páginas ÷ páginas por pliego; interior = pliegos × precio del pliego; tapa = precio del pliego de tapa ÷ tapas por pliego; CPU = interior + tapa + encuadernado.` + conTus(ok, cpu),
    `<b>Gastos comerciales, por ejemplar:</b> cada porcentaje por su base. Invendibles = CPU × %; derechos = PVP × %; incobrables, comisiones, flete y publicidad = INU × % cada uno. Después sumalos.` +
      conTus(ok, [gasto('invendibles', r.cpu, 'invendibles'), gasto('derechos', r.pvp, 'derechos'), gasto('incobrables', r.inu, 'incobrables'), gasto('comisiones', r.inu, 'comisiones'), gasto('flete', r.inu, 'flete'), gasto('publicidad', r.inu, 'publicidad')].join(' · ') + ` · total = <b>${$$(r.totalGastos)}</b>`),
    `<b>Costo directo unitario (CDU):</b> CDU = CPU + gastos comerciales.` + conTus(ok, `${$$(r.cpu)} + ${$$(r.totalGastos)} = <b>${$$(r.cdu)}</b>`),
    `<b>Margen de contribución unitario (MCU) y MCU %:</b> MCU = INU − CDU, y MCU % = MCU ÷ INU. Con el criterio de la cátedra, más de 30 % es viable, entre 25 y 30 % está en el límite y menos de 25 % no conviene.` +
      conTus(ok, `MCU = ${$$(r.inu)} − ${$$(r.cdu)} = <b>${$$(r.mcu)}</b> · MCU % = ${$$(r.mcu)} ÷ ${$$(r.inu)} = <b>${n2(r.mcuPct, 4)}</b> (${n2(r.mcuPct * 100)} %)`),
    `<b>Costos de toda la tirada:</b> costo directo total CDT = CDU × tirada. Si te dan el costo de estructura (CE), el costo global total es CGT = CDT + CE.` +
      conTus(ok, `CDT = ${$$(r.cdu)} × ${n2(r.tirada, 0)} = <b>${$$(r.cdt)}</b>` + (r.ce ? ` · CGT = ${$$(r.cdt)} + ${$$(r.ce)} = <b>${$$(r.cgt)}</b>` : '')),
    `<b>Puntos de equilibrio, en ejemplares</b> (siempre se redondea hacia arriba: no se vende medio libro). Para recuperar la edición: CDT ÷ INU. Para pagar la estructura: CE ÷ MCU (si el MCU es cero o negativo, no hay punto de equilibrio). Para cubrir todo: (CE + CDT) ÷ INU. Si el resultado supera la tirada, con esa tirada no se llega.` +
      conTus(ok, `edición = ${$$(r.cdt)} ÷ ${$$(r.inu)} = ${n2(r.pe.edicion || 0)} → <b>${ej(r.pe.edicion || 0)}</b>` + (r.ce ? ` · estructura = ${r.pe.estructura == null ? 'no hay (el MCU no es positivo)' : `${$$(r.ce)} ÷ ${$$(r.mcu)} = ${n2(r.pe.estructura)} → <b>${ej(r.pe.estructura)}</b>`} · todo = (${$$(r.ce)} + ${$$(r.cdt)}) ÷ ${$$(r.inu)} = ${n2(r.pe.absorcion || 0)} → <b>${ej(r.pe.absorcion || 0)}</b>` : ''))
  ];
  return pasosMano(`El método para resolver cualquier escandallo con lápiz y calculadora, según la cátedra de Administración de la Empresa Editorial.${ok ? ' Debajo de cada paso, la cuenta con las cifras que cargaste.' : ' Completá el PVP y la tirada y vas a ver las cuentas con tus números.'}`, L);
}
let escT;
const escRefrescar = () => { $('#esc-res').innerHTML = escResultado(); $('#esc-pasos').innerHTML = escPasos(); };
function setEsc(k, v, todo) {
  escS()[k] = v;
  clearTimeout(escT); escT = setTimeout(guardar, 300);
  if (todo) render(); else escRefrescar();
  retosRefrescar();
}
function setCanal(i, k, v) { const c = escS().canales[i]; if (!c) return; c[k] = v; clearTimeout(escT); escT = setTimeout(guardar, 300); escRefrescar(); retosRefrescar(); }
function sumarCanal() { const L = escS().canales; if (L.length >= 12) return aviso('Hasta 12 canales'); L.push({ t: '', desc: '', part: '', plazo: '' }); guardar(); render(); }
function quitarCanal(i) { escS().canales.splice(i, 1); guardar(); render(); }
function ejemploEsc() { E.escandallo = JSON.parse(JSON.stringify(Escandallo.EJEMPLO)); guardar(); render(); aviso('Ejemplo de la clase 2 cargado'); }
function vaciarEsc() {
  const s = escS();
  CAMPOS_ESC.forEach(k => { s[k] = ''; });
  s.canales = [{ t: 'Librerías', desc: '', part: '', plazo: '' }];
  guardar(); render();
}

// =====================================================================
// CÁLCULO DE PAPEL E IMPOSICIÓN (FPI): las cuentas están en papel.js
// =====================================================================
Object.assign(AYUDA, {
  papTipo: 'Interiores: el pliego se plega en cuadernillos y se imponen dobles páginas (las dos páginas enfrentadas). Tapa: se imprime abierta (solapa + tapa + lomo + tapa + solapa), una pose por ejemplar.',
  papAncho: 'Formato del libro cerrado, en centímetros. Ancho y alto de una página (la tapa tiene el mismo alto).',
  papPaginas: 'Páginas del interior, sin la tapa. Se llevan al múltiplo de 8 más cercano por exceso (las que sobran son páginas en blanco).',
  papSolapa: 'Ancho de cada solapa, en cm. Poné 0 si la tapa no lleva solapas.',
  papLomo: 'Ancho del lomo, en cm. Si no lo sabés, calculalo con el espesor de la hoja en el cálculo de interiores y traelo acá.',
  papTirada: 'Ejemplares que querés tener. La demasía se suma aparte.',
  papDemasia: 'Papel de más para pruebas, puesta a punto y descarte, en % de la tirada. La cátedra usa 10 % de referencia (5 % en el TP integrador). No es la demasía de sangrado de las calles.',
  papGramaje: 'Gramaje en g/m². El papel se calcula por superficie y se paga por peso: el gramaje conecta las dos cosas.',
  papPrecio: 'Precio del kilo de papel. Cada papel (obra, ilustración) tiene el suyo.',
  papPaquete: 'Cómo se vende el papel. El papel de interiores se compra por resma (500 hojas); la cartulina y el ilustración, en paquetes de 100, 150 o 250. Se redondea hacia arriba al paquete entero.',
  papFormato: 'Pliego de compra: el formato estándar que se le pide a la papelera. Elegí el que mejor aproveche la superficie (abajo se comparan todos).',
  papCortes: 'Pliego de impresión: a veces el de compra se corta a la mitad o en cuartos para usar una máquina más chica. El papel entra siempre por su lado ancho.',
  papCalle: 'Calles: espacio entre piezas, 1 cm de referencia; con imágenes al corte no baja de 6 mm (3 mm de sangrado por lado). Laterales: margen en los extremos del lado largo (1 a 1,5 cm). Pinza: franja por donde la máquina agarra el papel (2 a 3 cm). Cola: la franja del extremo opuesto (1,5 a 2 cm). Pinza y cola se descuentan del lado corto del pliego de impresión.',
  papForzar: 'Opcional. Si la imprenta te dijo cuántas páginas entran por pliego de impresión (8, 16, 32…), poné ese dato y se usa en lugar de la imposición calculada.',
  papEspesor: 'Opcional. Espesor de una hoja en micrones (lo da el proveedor). Con eso se aproxima el lomo: hojas × espesor. En cartoné, sumá el cartón.',
  papKgResma: 'Kilos por resma = ancho × alto × gramaje ÷ 20.000 (cm, g/m²; resma de 500 hojas). El 20.000 pasa de cm² a m² y de g a kg ya multiplicado por las 500 hojas.',
  papPliegos: 'Pliegos de compra = ejemplares con demasía × pliegos de impresión por libro ÷ cortes. Interiores: pliegos por libro = páginas ÷ páginas por pliego.',
  papDesperdicio: 'Superficie del pliego de impresión que no ocupan las piezas: calles, pinza, cola, laterales y lo que no entra.',
  papCuadernillos: 'Si las páginas no dan un múltiplo exacto del pliego, el libro mezcla cuadernillos de distinto tamaño (32, 16, 8). Los chicos se repiten en el pliego, por eso la cuenta es proporcional.'
});
const papS = () => (E.papel = E.papel || JSON.parse(JSON.stringify(Papel.EJEMPLO)));
const papAy = k => 'pap' + k[0].toUpperCase() + k.slice(1);
// ayK: la clave de la ayuda; false = sin botón "?" (para no repetir el mismo botón en la pantalla).
const campoPap = (k, t, suf, ph, ayK) => `<div class="campo-esc"><label class="c" for="pap-${k}">${t} ${ayK === false ? '' : ay(ayK || papAy(k))}</label>${ayK === false ? '' : exp(ayK || papAy(k))}
  <div class="con-unidad">${suf === '$' ? '<span>$</span>' : ''}<input id="pap-${k}" maxlength="20" inputmode="decimal" autocomplete="off" value="${esc(papS()[k] || '')}" placeholder="${esc(ph || '')}" data-entra="setPap" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]">${suf && suf !== '$' ? `<span>${suf}</span>` : ''}</div></div>`;
const selPap = (k, t, opts, ayK) => `<div class="campo-esc"><label class="c" for="pap-${k}">${t} ${ay(ayK)}</label>${exp(ayK)}
  <select id="pap-${k}" class="sel-pap" data-cambio="setPap" data-cambio-a="[${arg(k)},{&quot;v&quot;:1},true]">${opts.map(([v, x]) => `<option value="${esc(v)}" ${String(papS()[k]) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;

function vPapel() {
  const s = papS(), tapa = s.tipo === 'tapa';
  const tipo = (id, t) => `<label class="elige ${s.tipo === id ? 'on' : ''}"><input type="radio" name="pap-tipo" data-f="pap-tipo-${id}" ${s.tipo === id ? 'checked' : ''} data-cambio="setPap" data-cambio-a="[&quot;tipo&quot;,${arg(id)},true]"><span>${t}</span></label>`;
  return `<p class="u-mt0 chico tenue">Cuánto papel hay que comprar y cuánto cuesta: a partir del formato del libro, calcula cuántas piezas entran en cada pliego (con calles, pinza, cola y laterales), los pliegos, las resmas, los kilos y el costo. Tocá <b>?</b> al lado de cada dato para ver qué es. Basado en la guía de cálculo de papel de la cátedra de Fundamentos de la Producción de Impresos.</p>
    <div class="u-mb10 eligen">${tipo('interior', '📖 Interiores')}${tipo('tapa', '🗂️ Tapa')} ${ay('papTipo')}</div>${exp('papTipo')}
    <div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploPap">Cargar el ejemplo de la cátedra</button><button class="btn lin ch" data-clic="vaciarPap">Vaciar</button></div>
    <div class="esc"><div class="esc-datos">
      <div class="tarjeta"><h3>1. El libro</h3><div class="dos">${campoPap('ancho', 'Ancho cerrado', 'cm')}${campoPap('alto', 'Alto cerrado', 'cm', '', false)}
        ${tapa ? campoPap('solapa', 'Solapa (cada una)', 'cm', '0') + campoPap('lomo', 'Lomo', 'cm') : campoPap('paginas', 'Páginas del interior', 'págs.')}
        ${campoPap('tirada', 'Tirada', 'ejemplares')}${campoPap('demasia', 'Demasía', '% de la tirada', '10')}
        ${tapa ? '' : campoPap('espesor', 'Espesor de una hoja (opcional)', 'µm')}</div></div>
      <div class="tarjeta"><h3>2. El papel</h3><div class="dos">${campoPap('gramaje', 'Gramaje', 'g/m²')}${campoPap('precioKg', 'Precio del kilo', '$', '', 'papPrecio')}
        ${selPap('hojasPaquete', 'Se vende en', [['500', 'Resmas de 500 hojas'], ['250', 'Paquetes de 250'], ['150', 'Paquetes de 150'], ['100', 'Paquetes de 100']], 'papPaquete')}</div></div>
      <div class="tarjeta"><h3>3. El pliego</h3><div class="dos">${selPap('formato', 'Pliego de compra (cm)', Papel.FORMATOS.map(f => [f.id, f.t]).concat([['otro', 'Otro…']]), 'papFormato')}
        ${selPap('cortes', 'Pliego de impresión', Object.keys(Papel.CORTES).map(k => [k, Papel.CORTES[k]]), 'papCortes')}
        ${s.formato === 'otro' ? campoPap('fa', 'Medida del pliego: un lado', 'cm', '', false) + campoPap('fb', 'El otro lado', 'cm', '', false) : ''}</div></div>
      <div class="tarjeta"><h3>4. Calles, pinza y cola ${ay('papCalle')}</h3>${exp('papCalle')}<div class="dos">${campoPap('calle', 'Calles', 'cm', '1', false)}${campoPap('lateral', 'Laterales', 'cm', '1', false)}${campoPap('pinza', 'Pinza', 'cm', '3', false)}${campoPap('cola', 'Cola', 'cm', '2', false)}</div>
        ${tapa ? '' : campoPap('forzar', 'Páginas por pliego, si te lo dio la imprenta (opcional)', 'págs.')}
        <p class="u-mt6 chico tenue">Son medidas de referencia de la cátedra: confirmalas con la imprenta.</p></div>
    </div><div class="esc-res" id="pap-res" aria-live="polite">${papResultado()}</div></div>
    <div id="pap-cmp">${papComparacion()}</div>`;
}

// Dibujo del pliego de impresión: bandas de pinza y cola, laterales, y las piezas que entran.
function papDibujo(r) {
  const I = r.imp, L = I.largo, C = I.corto, m = r.m;
  const gw = I.nx * I.pw + Math.max(0, I.nx - 1) * m.calle, gh = I.ny * I.ph + Math.max(0, I.ny - 1) * m.calle;
  const x0 = m.lateral + (I.U - gw) / 2, y0 = m.pinza + (I.V - gh) / 2;
  let piezas = '';
  for (let i = 0; i < I.nx * I.ny; i++) {
    const cx = i % I.nx, cy = Math.floor(i / I.nx), x = x0 + cx * (I.pw + m.calle), y = y0 + cy * (I.ph + m.calle), usada = i < I.usadas;
    piezas += `<rect class="imp-pieza ${usada ? '' : 'sobra'}" x="${x}" y="${y}" width="${I.pw}" height="${I.ph}"/>`;
    if (usada && r.tipo === 'interior') piezas += I.rotada ? `<line class="imp-plie" x1="${x}" y1="${y + I.ph / 2}" x2="${x + I.pw}" y2="${y + I.ph / 2}"/>` : `<line class="imp-plie" x1="${x + I.pw / 2}" y1="${y}" x2="${x + I.pw / 2}" y2="${y + I.ph}"/>`;
  }
  const dim = `${n2(L, 1)} × ${n2(C, 1)} cm`;
  return `<svg class="imp" viewBox="-1 -1 ${L + 2} ${C + 2}" role="img" aria-label="Pliego de impresión de ${dim}: entran ${I.usadas} ${r.tipo === 'interior' ? 'dobles páginas' : 'tapas'} por cara">
    <rect class="imp-hoja" x="0" y="0" width="${L}" height="${C}"/>
    <rect class="imp-banda" x="0" y="0" width="${L}" height="${m.pinza}"/><rect class="imp-banda" x="0" y="${C - m.cola}" width="${L}" height="${m.cola}"/>
    <rect class="imp-banda lat" x="0" y="${m.pinza}" width="${m.lateral}" height="${C - m.pinza - m.cola}"/><rect class="imp-banda lat" x="${L - m.lateral}" y="${m.pinza}" width="${m.lateral}" height="${C - m.pinza - m.cola}"/>
    ${piezas}</svg>
    <p class="chico tenue u-margin-4px-0-0"><span class="imp-ref"></span> pinza y cola · <span class="imp-ref lat"></span> laterales · pliego de impresión de ${dim}${r.cortes > 1 ? ` (${r.cortes === 2 ? 'mitad' : 'cuarto'} del de compra)` : ''}</p>`;
}

function papResultado() {
  const s = papS(), r = Papel.calcular(s), tapa = r.tipo === 'tapa';
  if (r.incompleto) return `<div class="tarjeta"><p class="vacio u-padding-10px">Completá ${tapa ? 'el formato' : 'el formato, las páginas'}, la tirada, el gramaje y el pliego.</p></div>`;
  if (r.noEntra) return `<div class="tarjeta"><h3>No entra</h3>${papDibujo(r)}<p class="chico alerta">${tapa ? 'La tapa abierta' : 'Ni una doble página'} (${n2(r.pieza.w, 1)} × ${n2(r.pieza.h, 1)} cm) no entra en este pliego con esos márgenes. Probá otro formato, un corte menos o menos solapa.</p></div>`;
  const fila = (k, t, v, cls) => `<tr class="${cls || ''}"><th scope="row">${t} ${k ? ay(k, t) : ''}${k ? exp(k) : ''}</th><td>${v}</td></tr>`;
  const avisos = [];
  if (!tapa && r.sobra > 0) avisos.push(`Entran ${r.imp.encajan} dobles páginas por cara, pero el plegado exige una potencia de 2: se usan ${r.imp.usadas}.`);
  if (!tapa && r.blancas > 0) avisos.push(`${r.paginas} páginas no es múltiplo de 8: se agregan ${r.blancas} en blanco (${r.finales} en total).`);
  const cuad = !tapa && r.cuadernillos.lista.length && !r.cuadernillos.resto ? r.cuadernillos.lista.map(c => `${c.cantidad} de ${c.paginas}`).join(' + ') : '';
  const lomo = !tapa && Papel.n(s.espesor) > 0 ? Papel.lomo(r.finales, s.espesor) : 0;
  return `<div class="tarjeta"><h3>Imposición</h3>${papDibujo(r)}
    <p class="u-mt8"><b>${r.imp.usadas}</b> ${tapa ? (r.imp.usadas === 1 ? 'tapa' : 'tapas') : 'dobles páginas'} por cara${tapa ? '' : ` → <b>${r.porImpresion} páginas</b> por pliego de impresión`}${r.cortes > 1 ? ` · <b>${r.porCompra}</b> ${tapa ? 'tapas' : 'páginas'} por pliego de compra` : ''}.</p>
    <p class="chico tenue u-margin-2px-0-0">${tapa ? `Tapa abierta: ${n2(r.pieza.w, 1)} × ${n2(r.pieza.h, 1)} cm (solapa + tapa + lomo + tapa + solapa).` : `Doble página: ${n2(r.pieza.w, 1)} × ${n2(r.pieza.h, 1)} cm.`} Desperdicio de superficie: <b>${n2(r.desperdicio * 100, 1)} %</b> ${ay('papDesperdicio')}</p>${exp('papDesperdicio')}
    ${avisos.map(a => `<p class="u-mt6 chico alerta">⚠ ${esc(a)}</p>`).join('')}</div>
    <div class="tarjeta"><h3>El papel</h3><table class="escandallo"><tbody>
      ${fila('', 'Ejemplares con demasía (' + n2(r.dem) + ' %)', n2(r.ejemplares, 0))}
      ${tapa ? '' : fila('papCuadernillos', 'Pliegos de impresión por libro', n2(r.pliegosLibro, 3) + (cuad ? ` <span class="tenue">(${esc(cuad)} págs.)</span>` : ''))}
      ${fila('papPliegos', 'Pliegos de compra', n2(r.pliegos, 0), 'sub')}
      ${fila('', r.hojasPaq === 500 ? 'Resmas' : 'Paquetes de ' + r.hojasPaq, n2(r.paquetes, 0) + ` <span class="tenue">(${n2(r.hojas, 0)} hojas)</span>`)}
      ${fila('papKgResma', 'Kilos por resma de 500', n2(r.kgResma, 3) + ' kg')}
      ${fila('', 'Kilos totales', n2(r.kg, 2) + ' kg', 'sub')}
      ${r.precioKg ? fila('', 'Precio por resma · por hoja', $$(r.precioResma) + ' · ' + $$(r.precioHoja)) + fila('', 'Costo total del papel', $$(r.costo), 'total') + fila('', 'Por ejemplar (de la tirada pedida)', $$(r.costoEjemplar)) : ''}
    </tbody></table>${r.precioKg ? '' : '<p class="u-mt8 chico tenue">Cargá el precio del kilo para ver el costo.</p>'}</div>
    ${lomo ? `<div class="tarjeta"><h3>Lomo aproximado</h3><p class="u-m0"><b>${n2(lomo, 2)} cm</b> <span class="chico tenue">(${n2(r.finales / 2, 0)} hojas × ${esc(s.espesor)} µm)</span></p>
      <button class="btn lin ch u-margin-top-8px" data-clic="lomoATapa" data-clic-a="[${arg(lomo.toFixed(2).replace('.', ','))}]">Usarlo en la tapa</button></div>` : ''}${papPasos(r, s)}`;
}

// La misma cuenta, paso a paso y con los números de quien la hace (para poder repetirla a mano en el parcial).
function papPasos(r, s) {
  const tapa = r.tipo === 'tapa', I = r.imp, m = r.m, f = (v, d) => n2(v, d == null ? 2 : d), pie = I.pw, alt = I.ph;
  const L = [];
  L.push(tapa ? `<b>La tapa abierta:</b> solapa + tapa + lomo + tapa + solapa = ${f(Papel.n(s.solapa))} + ${f(r.ancho)} + ${f(Papel.n(s.lomo))} + ${f(r.ancho)} + ${f(Papel.n(s.solapa))} = <b>${f(r.pieza.w)} cm</b>, por ${f(r.alto)} cm de alto.`
    : `<b>La doble página</b> (las dos páginas enfrentadas): 2 × ${f(r.ancho)} = ${f(r.pieza.w)} cm de ancho por ${f(r.alto)} cm de alto.`);
  L.push(`<b>El pliego de impresión:</b> ${r.cortes === 1 ? 'el de compra entero' : r.cortes === 2 ? 'la mitad del de compra' : 'un cuarto del de compra'}, de ${f(I.largo, 1)} × ${f(I.corto, 1)} cm. El papel entra por su lado ancho: la pinza y la cola se restan del lado corto y los laterales, del largo.
    <br>Lado largo útil = ${f(I.largo, 1)} − 2 × ${f(m.lateral)} (laterales) = <b>${f(I.U, 1)} cm</b>
    <br>Lado corto útil = ${f(I.corto, 1)} − ${f(m.pinza)} (pinza) − ${f(m.cola)} (cola) = <b>${f(I.V, 1)} cm</b>`);
  L.push(`<b>Cuántas entran</b> (con ${f(m.calle)} cm de calle entre piezas), probando la pieza de ${f(pie)} × ${f(alt)} cm${I.rotada ? ' girada' : ''}:
    <br>A lo largo: (${f(I.U, 1)} + ${f(m.calle)}) ÷ (${f(pie)} + ${f(m.calle)}) = ${f((I.U + m.calle) / (pie + m.calle), 2)} → <b>${I.nx}</b>
    <br>A lo corto: (${f(I.V, 1)} + ${f(m.calle)}) ÷ (${f(alt)} + ${f(m.calle)}) = ${f((I.V + m.calle) / (alt + m.calle), 2)} → <b>${I.ny}</b>
    <br>${I.nx} × ${I.ny} = <b>${I.encajan}</b> ${tapa ? 'tapas' : 'dobles páginas'} por cara${!tapa && I.usadas !== I.encajan ? `. El plegado pide 1, 2, 4, 8, 16… dobles páginas: se usan <b>${I.usadas}</b>.` : '.'}`);
  if (tapa) L.push(`<b>Tapas por pliego de compra:</b> ${r.porImpresion} × ${r.cortes} = <b>${r.porCompra}</b>.`);
  else L.push(`<b>Páginas por pliego de impresión:</b> ${I.usadas} dobles páginas × 2 páginas × 2 caras = <b>${r.porImpresion}</b>.${Papel.n(s.forzar) > 0 ? ' (Usé el dato que cargaste de la imprenta.)' : ''}`);
  if (!tapa) {
    L.push(`<b>Páginas del libro:</b> ${f(r.paginas, 0)} ${r.blancas ? `→ el múltiplo de 8 más cercano por exceso es ${f(r.finales, 0)} (${r.blancas} en blanco)` : '(ya es múltiplo de 8)'}.
      <br>Pliegos de impresión por libro = ${f(r.finales, 0)} ÷ ${r.porImpresion} = <b>${f(r.pliegosLibro, 3)}</b>`);
  }
  L.push(`<b>Ejemplares con demasía:</b> ${f(r.tirada, 0)} × (1 + ${f(r.dem)} ÷ 100) = <b>${f(r.ejemplares, 0)}</b>.`);
  L.push(`<b>Pliegos de compra:</b> ${tapa ? `${f(r.ejemplares, 0)} ÷ ${r.porImpresion} tapas por pliego de impresión` : `${f(r.ejemplares, 0)} × ${f(r.pliegosLibro, 3)}`} = ${f(r.impresiones, 1)} pliegos de impresión${r.cortes > 1 ? ` ÷ ${r.cortes} cortes` : ''} = ${f(r.impresiones / r.cortes, 2)} → se redondea hacia arriba: <b>${f(r.pliegos, 0)}</b>.`);
  L.push(`<b>${r.hojasPaq === 500 ? 'Resmas' : 'Paquetes de ' + r.hojasPaq}:</b> ${f(r.pliegos, 0)} ÷ ${r.hojasPaq} = ${f(r.pliegos / r.hojasPaq, 2)} → <b>${f(r.paquetes, 0)}</b> (${f(r.hojas, 0)} hojas).`);
  L.push(`<b>Kilos por resma de 500 hojas:</b> (ancho × alto × gramaje) ÷ 20.000 = (${f(r.compra.b, 1)} × ${f(r.compra.a, 1)} × ${f(r.gramaje)}) ÷ 20.000 = <b>${f(r.kgResma, 3)} kg</b>.`);
  L.push(`<b>Kilos totales:</b> ${f(r.hojas, 0)} hojas × ${f(r.kgResma, 3)} ÷ 500 = <b>${f(r.kg, 2)} kg</b>.`);
  if (r.precioKg) L.push(`<b>Costo:</b> ${f(r.kg, 2)} kg × ${$$(r.precioKg)} = <b>${$$(r.costo)}</b>. Por ejemplar: ${$$(r.costo)} ÷ ${f(r.tirada, 0)} = ${$$(r.costoEjemplar)}.`);
  return `<details class="tarjeta pasos"><summary><b>✍️ Cómo se hace a mano</b></summary><p class="u-my6 chico tenue">La misma cuenta, paso a paso y con tus números.</p><ol>${L.map(x => `<li>${x}</li>`).join('')}</ol></details>`;
}

// Compara el mismo trabajo con cada formato de pliego de compra, del más barato al más caro.
function papComparacion() {
  const s = papS(), L = Papel.comparar(s);
  if (!L.length) return '';
  const tapa = s.tipo === 'tapa', precio = Papel.n(s.precioKg) > 0;
  return `<div class="tarjeta"><h3>Comparar formatos de pliego</h3>
    <p class="u-mb8 chico tenue">El mismo trabajo con cada formato de compra (pliego de impresión: ${esc(Papel.CORTES[s.cortes].toLowerCase())}). El más barato no siempre es el que parece más justo a ojo: cada formato pesa distinto por resma.</p>
    <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Pliego</th><th>${tapa ? 'Tapas' : 'Págs.'} por pliego</th><th>Kg por resma</th><th>Pliegos</th><th>Kilos</th>${precio ? '<th>Costo</th><th>Dif.</th>' : ''}<th>Desperd.</th></tr></thead><tbody>
    ${L.map(x => `<tr ${x.id === s.formato ? 'class="sel"' : ''}><td><b>${esc(x.t)}</b>${x.mejor ? ' <span class="chip ok">más barato</span>' : ''}${x.id === s.formato ? ' <span class="chip tin">el tuyo</span>' : ''}</td>
      ${x.noEntra ? `<td colspan="${precio ? 7 : 5}" class="tenue">no entra</td>` : `<td>${x.porCompra}</td><td>${n2(x.kgResma, 2)}</td><td>${n2(x.pliegos, 0)}</td><td>${n2(x.kg, 1)}</td>${precio ? `<td>${$$(x.costo)}</td><td>${x.mejor ? '—' : '+' + n2(x.difPct * 100, 1) + ' %'}</td>` : ''}<td>${n2(x.desperdicio * 100, 1)} %</td>`}</tr>`).join('')}
    </tbody></table></div></div>`;
}
let papT;
function setPap(k, v, todo) {
  papS()[k] = v;
  clearTimeout(papT); papT = setTimeout(guardar, 300);
  if (todo) render(); else { $('#pap-res').innerHTML = papResultado(); $('#pap-cmp').innerHTML = papComparacion(); }
}
function ejemploPap() { const t = papS().tipo; E.papel = JSON.parse(JSON.stringify(t === 'tapa' ? Papel.EJEMPLO_TAPA : Papel.EJEMPLO)); guardar(); render(); aviso('Ejemplo de la cátedra cargado'); }
function vaciarPap() {
  const s = papS();
  CAMPOS_PAPEL.forEach(k => { s[k] = ''; });
  s.formato = '58x92'; s.cortes = '1'; s.hojasPaquete = s.tipo === 'tapa' ? '250' : '500';
  Object.assign(s, { calle: '1', lateral: '1', pinza: '3', cola: '2' });
  guardar(); render();
}
function lomoATapa(v) { const s = papS(); s.lomo = v; s.tipo = 'tapa'; guardar(); render(); aviso('Lomo pasado a la tapa'); }

// =====================================================================
// ESQUEMA DE PAGINACIÓN (FPI): las cuentas están en paginacion.js
// =====================================================================
Object.assign(AYUDA, {
  pagTexto: 'Las páginas que ocupa el texto principal, sin preliminares ni finales. Si todavía no lo sabés, cargá abajo los caracteres de la obra y los que entran por página.',
  pagCar: 'Caracteres con espacios de toda la obra (el procesador de texto los cuenta). Páginas del texto = caracteres ÷ caracteres por página, redondeado hacia arriba (cálculo tipográfico).',
  pagCaps: 'En cuántos capítulos se divide el texto. Las páginas se reparten en partes iguales (las que sobran van a los primeros).',
  pagRecto: 'En muchos libros cada capítulo abre en página impar (recto): si el anterior termina en recto, el dorso queda en blanco y eso suma páginas.',
  pagPortadilla: 'Cada capítulo lleva una hoja con solo su título (en recto, con el dorso en blanco): dos páginas más por capítulo.',
  pagMultiplo: 'El pliego de impresión define el múltiplo: el total de páginas se lleva al múltiplo de 8, 16, 32 o 64. Las que faltan son páginas en blanco al final (se pueden cubrir con paratextos o publicidad).',
  pagIni: 'Recto es la página impar (a la derecha al abrir el libro); verso, la par (a la izquierda). Si una parte debe abrir en recto y la página que sigue es par, queda una en blanco.'
});
const ayudaPag = () => Paginacion.PARTES.forEach(p => { AYUDA['pg' + p.id] = p.ay; });   // se llama al abrir el simulador
const pagS = () => { const g = (E.paginacion = E.paginacion || { partes: {} }); g.partes = g.partes || {}; return g; };
const campoPag = (k, t, suf, ph, ayK) => `<div class="campo-esc"><label class="c" for="pag-${k}">${t} ${ayK === false ? '' : ay(ayK)}</label>${ayK === false ? '' : exp(ayK)}
  <div class="con-unidad"><input id="pag-${k}" maxlength="20" inputmode="numeric" autocomplete="off" value="${esc(pagS()[k] || '')}" placeholder="${esc(ph || '')}" data-entra="setPag" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]">${suf ? `<span>${suf}</span>` : ''}</div></div>`;
const pagTilde = (k, def) => pagS()[k] == null ? def : pagS()[k] === '1';
const tildePag = (k, t, ayK, def) => `<label class="elige ${pagTilde(k, def) ? 'on' : ''}"><input type="checkbox" data-f="pag-${k}" ${pagTilde(k, def) ? 'checked' : ''} data-cambio="setPagChk" data-cambio-a="[${arg(k)},{&quot;c&quot;:1}]"><span>${t}</span></label> ${ay(ayK)}${exp(ayK)}`;

function vPaginacion() {
  ayudaPag();
  const g = pagS(), P = Paginacion;
  const fila = p => {
    const e = P.estado(g, p), x = g.partes[p.id] || {};
    return `<tr class="${e.on ? '' : 'apagada'}"><td class="ctl"><input type="checkbox" data-f="pg-on-${p.id}" aria-label="Incluir: ${esc(p.t)}" ${e.on ? 'checked' : ''} data-cambio="setPagParte" data-cambio-a="[${arg(p.id)},&quot;on&quot;,{&quot;c&quot;:1}]"></td>
      <td><b>${esc(p.t)}</b> ${ay('pg' + p.id)}${exp('pg' + p.id)}</td>
      <td class="ctl">${p.fija ? '<span class="chico tenue">según el texto</span>' : `<input class="nota" inputmode="numeric" maxlength="6" data-f="pg-n-${p.id}" aria-label="Páginas de: ${esc(p.t)}" value="${esc(x.pags || '')}" placeholder="${p.pags}" data-entra="setPagParte" data-entra-a="[${arg(p.id)},&quot;pags&quot;,{&quot;v&quot;:1}]">`}</td>
      <td class="ctl"><select data-f="pg-i-${p.id}" aria-label="Dónde empieza: ${esc(p.t)}" data-cambio="setPagParte" data-cambio-a="[${arg(p.id)},&quot;ini&quot;,{&quot;v&quot;:1}]">${Object.keys(P.INI).map(k => `<option value="${k}" ${e.ini === k ? 'selected' : ''}>${P.INI[k]}</option>`).join('')}</select></td></tr>`;
  };
  const grupos = [['pre', 'Antes del texto (preliminares)'], ['cue', 'El texto'], ['fin', 'Después del texto']];
  return `<p class="u-mt0 chico tenue">Armá el esquema de paginación de un libro: tildá las partes que lleva, cargá cuántas páginas ocupa cada una y mirá en qué página cae, qué páginas quedan en blanco para que cada parte abra en recto y cuántas faltan para completar el pliego. Las páginas se cuentan desde la primera hoja impresa, sin las guardas ni la tapa.</p>
    <div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploPag">Cargar un ejemplo (novela de 200 págs.)</button><button class="btn sec ch" data-clic="tildarPag" data-clic-a="[true]">Tildar todas</button><button class="btn sec ch" data-clic="tildarPag" data-clic-a="[false]">Dejar las básicas</button><button class="btn lin ch" data-clic="vaciarPag">Vaciar</button></div>
    <div class="esc"><div class="esc-datos">
      <div class="tarjeta"><h3>1. El texto</h3><div class="dos">${campoPag('paginas', 'Páginas del texto', 'págs.', '', 'pagTexto')}${campoPag('capitulos', 'Capítulos', '', '1', 'pagCaps')}
        ${campoPag('caracteres', 'o caracteres de la obra', 'con espacios', '', 'pagCar')}${campoPag('porPagina', 'Caracteres por página', '', '', false)}</div>
        <div class="eligen u-margin-top-10px">${tildePag('capRecto', 'Cada capítulo abre en recto', 'pagRecto', true)}${tildePag('capPortada', 'Cada capítulo lleva portadilla', 'pagPortadilla', false)}</div>
        <div class="campo-esc"><label class="c" for="pag-multiplo">El total se lleva a un múltiplo de ${ay('pagMultiplo')}</label>${exp('pagMultiplo')}
          <select id="pag-multiplo" data-cambio="setPag" data-cambio-a="[&quot;multiplo&quot;,{&quot;v&quot;:1}]">${P.MULTIPLOS.map(m => `<option value="${m}" ${String(g.multiplo || '16') === String(m) ? 'selected' : ''}>${m} páginas</option>`).join('')}</select></div></div>
      <div class="tarjeta"><h3>2. Las partes del libro ${ay('pagIni')}</h3>${exp('pagIni')}
        <div class="tabla-scroll"><table class="tabla pag-partes"><thead><tr><th><span class="solo-lector">Incluir</span></th><th>Parte</th><th>Páginas</th><th>Empieza en</th></tr></thead><tbody>
        ${grupos.map(([gr, t]) => `<tr class="grupo-pag"><td colspan="4"><b>${t}</b></td></tr>${P.PARTES.filter(p => p.grupo === gr).map(fila).join('')}`).join('')}</tbody></table></div></div>
    </div><div class="esc-res" id="pag-res" aria-live="polite">${pagResultado()}</div></div>`;
}

function pagResultado() {
  const g = pagS(), P = Paginacion, r = P.armar(g), n0 = v => n2(v, 0), parte = id => P.PARTES.find(p => p.id === id);
  const on = id => P.estado(g, parte(id)).on;
  if (!r.total) return `<div class="tarjeta"><p class="vacio u-padding-10px">Tildá las partes del libro y cargá las páginas del texto.</p></div>`;
  const avisos = [];
  if (on('cuerpo') && !r.texto.pags) avisos.push('Falta el texto: cargá sus páginas (o los caracteres y los caracteres por página) para que cuente.');
  if (r.texto.desde === 'caracteres') avisos.push(`Las páginas del texto salen de los caracteres: ${n0(r.texto.pags)} págs.`);
  if (on('indice') && on('indicefin')) avisos.push('Tenés el índice al principio y al final: elegí uno.');
  const dato = (b, t) => `<div class="dato"><b>${b}</b><span>${t}</span></div>`;
  const cuad = r.cuadernillos.lista.map(c => `${n0(c.cantidad)} de ${c.paginas}`).join(' + ');
  const filas = r.tramos.map(t => `<tr><td><span class="pag-cuad g-${t.grupo}"></span> ${esc(t.t)}</td><td>${t.pags === 1 ? 'pág. ' + t.desde : 'págs. ' + t.desde + ' a ' + t.hasta}</td><td>${t.pags}</td><td>${t.desde % 2 ? 'recto' : 'verso'}</td></tr>`).join('');
  // Dobles: la 1 va sola a la derecha; después, pares enfrentadas (2-3, 4-5…). La última, sola si el total es par.
  const pag = x => { if (!x) return '<span class="pag-h vacia"></span>'; const p = x.id && parte(x.id); return `<span class="pag-h ${p ? 'g-' + p.grupo : 'blanca'}" title="${p ? esc(p.t) : 'En blanco'}">${x.n}</span>`; };
  const L = r.paginas, dobles = [[null, L[0]]];
  for (let i = 1; i < L.length; i += 2) dobles.push([L[i], L[i + 1] || null]);
  return `<div class="tarjeta"><h3>El libro</h3>
    <div class="pag-datos">${dato(n0(r.total), 'páginas en total')}${dato(n0(r.contenido), 'con contenido')}${dato(n0(r.blancasEntre + r.blancasFinal), 'en blanco')}${dato(n0(r.hojas), 'hojas')}</div>
    <p class="u-mt8 chico">Páginas ocupadas: <b>${n0(r.minimo)}</b> (${n0(r.contenido)} con contenido y ${n0(r.blancasEntre)} en blanco para abrir en recto o verso). Para llegar a un múltiplo de ${r.multiplo} se agregan <b>${n0(r.blancasFinal)}</b> al final${r.blancasFinal ? ' (se pueden usar para notas, catálogo o un texto más largo)' : ''}. Cuadernillos: <b>${esc(cuad)}</b> págs.</p>
    ${avisos.map(a => `<p class="u-mt6 chico alerta">⚠ ${esc(a)}</p>`).join('')}</div>
    <div class="tarjeta"><h3>Página por página</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Parte</th><th>Dónde</th><th>Págs.</th><th>Abre en</th></tr></thead><tbody>${filas}
      ${r.blancasEntre + r.blancasFinal ? `<tr class="tenue"><td><span class="pag-cuad blanca"></span> En blanco</td><td colspan="3">${n0(r.blancasEntre)} intercaladas + ${n0(r.blancasFinal)} al final</td></tr>` : ''}</tbody></table></div></div>
    <div class="tarjeta"><h3>Dobles páginas</h3><div class="pag-dobles" role="img" aria-label="Esquema del libro: ${n0(r.total)} páginas, de la primera a la última">${dobles.map(d => `<span class="pag-dbl">${pag(d[0])}${pag(d[1])}</span>`).join('')}</div>
      <p class="u-mt8 chico tenue"><span class="pag-cuad g-pre"></span> Preliminares · <span class="pag-cuad g-cue"></span> Texto · <span class="pag-cuad g-fin"></span> Finales · <span class="pag-cuad blanca"></span> En blanco. La página 1 queda sola, a la derecha; después se enfrentan 2-3, 4-5, y así.</p></div>`;
}
let pagT;
function pagRefrescar() { clearTimeout(pagT); pagT = setTimeout(guardar, 300); const r = $('#pag-res'); if (r) r.innerHTML = pagResultado(); retosRefrescar(); }
function setPag(k, v, todo) { pagS()[k] = v; pagRefrescar(); if (todo) render(); }
function setPagParte(id, k, v) { const g = pagS(); (g.partes[id] = g.partes[id] || {})[k] = v; pagRefrescar(); }
function ejemploPag() { E.paginacion = JSON.parse(JSON.stringify(Paginacion.EJEMPLO)); guardar(); render(); aviso('Ejemplo cargado'); }
function tildarPag(todas) {
  const g = pagS();
  Paginacion.PARTES.forEach(p => { g.partes[p.id] = Object.assign(g.partes[p.id] || {}, { on: p.fija || (todas ? p.id !== 'indicefin' : p.on) }); });
  guardar(); render();
}
function vaciarPag() { E.paginacion = null; guardar(); render(); }

// =====================================================================
// PROPORCIONADORA DE PÁGINA (FPI): caja tipográfica y márgenes con Van de Graaf o la proporción áurea; las cuentas están en proporcion.js. Estado solo de la sesión (V.prop).
// =====================================================================
Object.assign(AYUDA, {
  propFormato: 'El tamaño de la página cerrada (ancho × alto). Si el tuyo no está, elegí «Otro» y cargalo en centímetros.',
  propCanon: 'Un canon es una regla para repartir la página: cuánto margen va en cada lado y qué tamaño tiene la caja de texto. Van de Graaf usa nueve partes; la áurea, la proporción 1 : 1,618.',
  propTipo: 'El corpo es el tamaño de la letra y el interlineado, la distancia entre una línea y la siguiente, los dos en puntos. Con eso se cuentan los renglones que entran en la caja. Es opcional.',
  propDiag: 'Dibuja las diagonales de cada página y de la doble página: es la base de la construcción de Van de Graaf.'
});
const propS = () => (V.prop = V.prop || Object.assign({ diag: true }, Proporcion.EJEMPLO));
const propMm = v => n2(v, 1);
function vProporcion() {
  const s = propS(), P = Proporcion, c = P.canonPorId(s.canon);
  const campo = (k, t, suf, ph, ayK) => `<div class="campo-esc"><label class="c" for="prop-${k}">${t} ${ayK ? ay(ayK) : ''}</label>${ayK ? exp(ayK) : ''}
    <div class="con-unidad"><input id="prop-${k}" maxlength="8" inputmode="decimal" autocomplete="off" value="${esc(s[k] || '')}" placeholder="${esc(ph || '')}" data-entra="setProp" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]">${suf ? `<span>${suf}</span>` : ''}</div></div>`;
  return `<p class="u-mt0 chico tenue">Elegí el formato de la página y un canon: te da los cuatro márgenes, el tamaño de la caja de texto y cuántos renglones entran, y dibuja la doble página con la construcción. Sirve para armar la maqueta de un libro.</p>
    <div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploProp">Cargar el ejemplo (14 × 21, Van de Graaf)</button></div>
    <div class="esc"><div class="esc-datos">
      <div class="tarjeta"><h3>1. La página</h3>
        <div class="campo-esc"><label class="c" for="prop-formato">Formato ${ay('propFormato')}</label>${exp('propFormato')}
          <select id="prop-formato" data-cambio="setProp" data-cambio-a="[&quot;formato&quot;,{&quot;v&quot;:1},true]">${P.FORMATOS.map(f => `<option value="${f.id}" ${s.formato === f.id ? 'selected' : ''}>${esc(f.t)}</option>`).join('')}<option value="otro" ${s.formato === 'otro' ? 'selected' : ''}>Otro (en cm)</option></select></div>
        ${s.formato === 'otro' ? `<div class="dos">${campo('ancho', 'Ancho', 'cm', '14')}${campo('alto', 'Alto', 'cm', '21')}</div>` : ''}
        <div class="campo-esc"><label class="c" for="prop-canon">Canon ${ay('propCanon')}</label>${exp('propCanon')}
          <select id="prop-canon" data-cambio="setProp" data-cambio-a="[&quot;canon&quot;,{&quot;v&quot;:1},true]">${P.CANONES.map(k => `<option value="${k.id}" ${s.canon === k.id ? 'selected' : ''}>${esc(k.t)}</option>`).join('')}</select>
          <p class="u-mt6 chico tenue">${esc(c.ay)}</p></div></div>
      <div class="tarjeta"><h3>2. La letra (opcional) ${ay('propTipo')}</h3>${exp('propTipo')}
        <div class="dos">${campo('corpo', 'Corpo', 'pt', '11')}${campo('interlinea', 'Interlineado', 'pt', '15')}</div>
        <div class="eligen u-margin-top-10px"><label class="elige ${s.diag ? 'on' : ''}"><input type="checkbox" data-f="prop-diag" ${s.diag ? 'checked' : ''} data-cambio="setProp" data-cambio-a="[&quot;diag&quot;,{&quot;c&quot;:1},true]"><span>Mostrar las diagonales</span></label> ${ay('propDiag')}${exp('propDiag')}</div></div>
    </div><div class="esc-res" id="prop-res" aria-live="polite">${propResultado()}</div></div>`;
}
function propResultado() {
  const s = propS(), P = Proporcion, r = P.calcular(s);
  if (r.error) return `<div class="tarjeta"><p class="vacio u-padding-10px">${esc(r.error)}</p></div>`;
  const d = P.doble(r), m = r.margenes, pad = r.alto * 0.04;
  const caja = c => `<rect class="prop-caja" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`;
  const diag = s.diag ? d.diagonales.map(l => `<line class="prop-diag" x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}"/>`).join('') : '';
  const svg = `<svg class="prop" viewBox="${-pad} ${-pad} ${d.ancho + pad * 2} ${d.alto + pad * 2}" role="img" aria-label="Doble página de ${propMm(r.ancho)} por ${propMm(r.alto)} milímetros con la caja de texto: margen interior ${propMm(m.interior)}, superior ${propMm(m.superior)}, exterior ${propMm(m.exterior)} e inferior ${propMm(m.inferior)} milímetros">
    <rect class="prop-pag" x="0" y="0" width="${r.ancho}" height="${r.alto}"/><rect class="prop-pag" x="${r.ancho}" y="0" width="${r.ancho}" height="${r.alto}"/>${diag}${caja(d.verso.caja)}${caja(d.recto.caja)}</svg>`;
  const mm = v => `<b>${propMm(v)} mm</b> <span class="chico tenue">(${n2(v / 10, 2)} cm)</span>`;
  const renglones = r.lineas ? `<div class="tarjeta"><h3>Renglones</h3><p class="u-mt0"><b>${n2(r.lineas, 0)} renglones</b> por página con interlineado de ${n2(r.interlinea, 1)} pt (${n2(r.renglon, 2)} mm).</p>
    <p class="u-mt6 chico">Para que la caja termine en un renglón entero, su alto pasa de ${propMm(r.caja.alto)} a <b>${propMm(r.altoAjustado)} mm</b> (sobran ${n2(r.sobra, 2)} mm, que se pueden sumar al margen inferior).${r.caracteresRenglon ? ` Con corpo ${n2(r.corpo, 1)} entran unos <b>${n2(r.caracteresRenglon, 0)} caracteres</b> por renglón (cuenta aproximada).` : ''}</p></div>` : '';
  return `<div class="tarjeta"><h3>Los márgenes</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Margen</th><th>Medida</th></tr></thead><tbody>
      <tr><td>Interior (hacia el lomo)</td><td>${mm(m.interior)}</td></tr><tr><td>Superior</td><td>${mm(m.superior)}</td></tr>
      <tr><td>Exterior</td><td>${mm(m.exterior)}</td></tr><tr><td>Inferior</td><td>${mm(m.inferior)}</td></tr></tbody></table></div></div>
    <div class="tarjeta"><h3>La caja de texto</h3><p class="u-mt0">${mm(r.caja.ancho)} de ancho por ${mm(r.caja.alto)} de alto.</p>
      <p class="u-mt6 chico">Ocupa el ${n2(r.areaPct, 1)} % de la página. Proporción de la página ${n2(r.proporcionPagina, 3)} y de la caja ${n2(r.proporcionCaja, 3)}: ${Math.abs(r.proporcionPagina - r.proporcionCaja) < 0.001 ? 'son iguales, por eso la caja es semejante a la página.' : 'no son iguales.'}</p></div>
    ${renglones}
    <div class="tarjeta"><h3>La doble página</h3><div class="prop-dib">${svg}</div><p class="u-mt8 chico tenue">Verso a la izquierda y recto a la derecha: el margen interior queda junto al lomo.</p></div>`;
}
function setProp(k, v, todo) { propS()[k] = v; if (todo) render(); else { const r = $('#prop-res'); if (r) r.innerHTML = propResultado(); } }
function ejemploProp() { V.prop = Object.assign({ diag: true }, Proporcion.EJEMPLO); render(); aviso('Ejemplo cargado'); }

// =====================================================================
// ESCANSIÓN LATINA (Lengua y Cultura Latinas): versos latinos escandidos según la ficha de métrica de la cátedra (Iribarren y Ventura).
// El motor está en escansion.js (el mismo algoritmo que la skill «escansion-latina»). Estado solo de la sesión (V.escl).
// =====================================================================
Object.assign(AYUDA, {
  esclTexto: 'Un verso por renglón, en latín. Si sabés alguna cantidad, marcala: ā (larga) o ă (breve); la diéresis separa dos vocales (poëta). «v» y «j» en minúscula se leen como consonantes. Los botones agregan la vocal marcada o marcan la que está justo antes del cursor.',
  esclMetro: 'Si sabés el metro, elegilo: con un verso solo, detectarlo es una conjetura, sobre todo entre los yámbicos. En Catulo y Horacio el metro cambia de un poema a otro. Una estrofa reparte sus metros verso por verso.'
});
const esclS = () => (V.escl = V.escl || { texto: '', metro: '', ictus: true });
const ESCL_MARCAS = ['ā', 'ē', 'ī', 'ō', 'ū', 'ă', 'ĕ', 'ĭ', 'ŏ', 'ŭ', 'ë', 'ï'];
const ESCL_MAX = 40;
function vEscansion() {
  const s = esclS(), L = Escansion.LISTA;
  const opt = (id, t) => `<option value="${esc(id)}" ${s.metro === id ? 'selected' : ''}>${esc(t)}</option>`;
  return `<p class="u-mt0 chico tenue">Pegá versos latinos, uno por renglón, y elegí el metro o dejá que lo detecte: marca largas y breves, separa los pies, señala la cesura y explica cada fenómeno (sinalefa, hiato, sinícesis, diéresis). Sigue la ficha de métrica de Lengua y Cultura Latinas (FFyL, UBA).</p>
    <div class="fila escl-ejemplos u-margin-10px-0">${Escansion.EJEMPLOS.map(e => `<button class="btn sec ch" data-clic="ejemploEscl" data-clic-a="[${arg(e.id)}]">${esc(e.t)}</button>`).join('')}</div>
    <div class="tarjeta"><h3>Los versos</h3>
      <div class="campo-esc"><label class="c" for="escl-txt">Un verso por renglón ${ay('esclTexto')}</label>${exp('esclTexto')}
        <textarea id="escl-txt" class="escl-entrada" lang="la" rows="5" spellcheck="false" autocomplete="off" maxlength="6000" placeholder="Arma uirumque cano, Troiae qui primus ab oris" data-entra="setEscl" data-entra-a="[&quot;texto&quot;,{&quot;v&quot;:1}]">${esc(s.texto)}</textarea>
        <div class="fila escl-marcas" role="group" aria-label="Vocales marcadas">${ESCL_MARCAS.map(m => `<button type="button" class="btn sec ch" data-clic="marcaEscl" data-clic-a="[${arg(m)}]" aria-label="Escribir ${m}">${m}</button>`).join('')}</div></div>
      <div class="dos"><div class="campo-esc"><label class="c" for="escl-metro">Metro ${ay('esclMetro')}</label>${exp('esclMetro')}
        <select id="escl-metro" data-cambio="setEscl" data-cambio-a="[&quot;metro&quot;,{&quot;v&quot;:1}]">${opt('', 'Detectarlo')}
          <optgroup label="Versos">${L.metros.map(m => opt(m.id, m.nombre)).join('')}</optgroup>
          <optgroup label="Estrofas y dísticos">${L.estrofas.map(m => opt(m.id, m.nombre)).join('')}</optgroup></select></div>
        <div class="eligen escl-ictus"><label class="elige ${s.ictus ? 'on' : ''}"><input type="checkbox" ${s.ictus ? 'checked' : ''} data-cambio="setEscl" data-cambio-a="[&quot;ictus&quot;,{&quot;c&quot;:1}]"><span>Marcar el ictus (tilde)</span></label></div></div>
    </div>
    <div id="escl-res" aria-live="polite">${esclResultado()}</div>
    <div class="tarjeta"><h3>¿Usás Claude?</h3><p class="u-mt0">La misma escansión, como skill para Claude: le pasás los versos en el chat y los escande y explica en el orden de los «consejos prácticos» de la ficha, o te guía para que los escandas vos y corrige tu escansión.</p>
      <p class="chico">Para sumarla en claude.ai: prendé la ejecución de código (Settings › Capabilities), andá a Customize › Skills › + › Create skill › Upload a skill y subí el zip. Cada persona la sube en su cuenta.</p>
      <p class="u-m0"><a class="btn sec ch" href="/simuladores/escansion-latina.zip" download>Bajar la skill (zip)</a></p></div>`;
}
const esclLista = l => l.map(x => esc(x)).join(', ');
function esclVerso(v, n) {
  if (!v) return '';
  const cab = `<p class="escl-n">${n} · ${esc(v.nombre_metro)}</p>`;
  if (!v.encaja) return `<div class="tarjeta escl-v">${cab}<p class="escl-orig" lang="la">${esc(v.verso)}</p><p class="alerta u-m0">No encaja: ${esc(v.error)}</p></div>`;
  const fila = (t, x) => x ? `<dt>${t}</dt><dd>${x}</dd>` : '';
  const cesura = esc(v.cesura) + (v.cortes_posibles.length > 1 ? ` <span class="tenue">(fin de palabra en: ${esclLista(v.cortes_posibles)})</span>` : '');
  const malas = v.detalle.filter(d => d.conflicto).map(d => d.silaba);
  const detalle = `<details class="escl-det"><summary>Sílaba por sílaba</summary><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Sílaba</th><th>Cantidad</th><th>Por qué</th></tr></thead><tbody>${v.detalle.map(d =>
    `<tr${d.conflicto ? ' class="escl-mal"' : ''}><td lang="la">${esc(d.silaba)}</td><td>${esc(d.cantidad)}</td><td>${esc(d.motivo)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const alts = v.alternativas.length ? `<details class="escl-det"><summary>Otras lecturas posibles (${v.alternativas.length})</summary>${v.alternativas.map(a =>
    `<p class="escl-txt escl-alt" lang="la">${esc(a.texto)}</p><p class="escl-esq">${esc(a.esquema)}</p>`).join('')}</details>` : '';
  return `<div class="tarjeta escl-v">${cab}<p class="escl-txt" lang="la">${esc(v.escansion)}</p><p class="escl-esq" aria-label="Esquema">${esc(v.esquema)}</p>
    <dl class="escl-ficha">${fila('Pies', esc(v.pies.join(' · ')))}${fila('Cesura', cesura)}${fila('Sin fin de palabra en', esclLista(v.cesuras_ausentes))}${fila('Fenómenos', esc(v.fenomenos.join('; ')))}
      ${fila('Decididas por el metro', esclLista(v.por_el_metro))}${fila('Anceps sin determinar', esclLista(v.anceps_abiertas))}</dl>
    ${malas.length ? `<p class="alerta">El metro contradice cantidades seguras en ${esclLista(malas)}: revisá el texto o el metro.</p>` : ''}${detalle}${alts}</div>`;
}
function esclResultado() {
  const s = esclS();
  if (!s.texto.trim()) return '<div class="tarjeta"><p class="vacio u-padding-10px">Escribí o pegá versos latinos, o cargá uno de los ejemplos de la ficha.</p></div>';
  if (s.texto.split(/\r?\n/).filter(l => l.trim()).length > ESCL_MAX) return `<div class="tarjeta"><p class="vacio u-padding-10px">Hasta ${ESCL_MAX} versos por vez: partí el poema en tramos.</p></div>`;
  let r;
  try { r = Escansion.escandir(s.texto, s.metro, { ictus: s.ictus }); } catch (e) { return '<div class="tarjeta"><p class="vacio u-padding-10px">No se pudo escandir ese texto.</p></div>'; }
  if (r.error) return `<div class="tarjeta"><p class="vacio u-padding-10px">${esc(r.error)}</p></div>`;
  const nota = r.detectado
    ? `Metro detectado: <b>${esc(r.titulo)}</b>.${r.forzado ? ' Ningún metro encaja sin forzar: revisá el texto.' : ''}${r.cerca.length ? ` También podría ser: ${esclLista(r.cerca)}. Si sabés el metro, elegilo arriba.` : ''}`
    : `Metro: <b>${esc(r.titulo)}</b>.`;
  return `<div class="tarjeta"><p class="u-mt0">${nota}</p><p class="chico tenue u-m0">– larga · ∪ breve · × anceps · | fin de pie · || cesura · (…)‿ elisión · tilde: ictus. «Decididas por el metro»: las reglas no alcanzan y conviene chequearlas con las desinencias o el diccionario; «anceps sin determinar»: el metro admite larga o breve y solo el diccionario dice cuál es.</p></div>`
    + r.versos.map((v, i) => esclVerso(v, i + 1)).join('');
}
let esclT;
function setEscl(k, v) {
  esclS()[k] = v;
  if (k !== 'texto') return render();
  clearTimeout(esclT);
  esclT = setTimeout(() => { const r = $('#escl-res'); if (r) r.innerHTML = esclResultado(); }, 250);
}
// Agrega la vocal marcada en el cursor; si justo antes hay la misma vocal sin marca, la marca.
// Con el cursor en 0 y sin selección (el textarea recién rearmado por render()), va al final: donde venía escribiendo.
function marcaEscl(m) {
  const t = $('#escl-txt');
  if (!t) return;
  const enCero = !t.selectionStart && !t.selectionEnd;
  const a = enCero ? t.value.length : t.selectionStart, b = enCero ? a : t.selectionEnd;
  const base = m.normalize('NFD')[0], antes = t.value.slice(0, a), quita = a === b && antes.slice(-1).toLowerCase() === base ? 1 : 0;
  const nueva = quita && antes.slice(-1) !== base ? m.toUpperCase() : m;
  t.value = antes.slice(0, a - quita) + nueva + t.value.slice(b);
  const p = a - quita + nueva.length;
  t.focus();
  t.setSelectionRange(p, p);
  setEscl('texto', t.value);
}
function ejemploEscl(id) {
  const e = Escansion.EJEMPLOS.find(x => x.id === id);
  if (!e) return;
  Object.assign(esclS(), { texto: e.texto, metro: e.metro });
  render();
  aviso('Ejemplo cargado');
}

// Cronograma: interfaz (CSS grid / SVG propios). Se inserta en app.js.
// =====================================================================
// CRONOGRAMA (Gantt, PERT y Roy): las cuentas están en cronograma.js
// =====================================================================
Object.assign(AYUDA, {
  crMetodo: 'Los tres usan las mismas tareas y dependencias. Gantt dibuja barras en el tiempo; PERT trabaja con duraciones esperadas y probabilidades; Roy (método de los potenciales, MPM) muestra la red con fechas tempranas y tardías.',
  crDur: 'Duración de la tarea en días hábiles. Gantt y Roy usan este valor fijo.',
  crPert: 'PERT pide tres estimaciones: optimista (a, si todo sale bien), probable (m) y pesimista (b). Duración esperada = (a + 4m + b) ÷ 6.',
  crPre: 'Números de las tareas que tienen que terminar antes de que empiece esta, separados por coma (por ejemplo: 1, 3). Vacío si puede arrancar de entrada.',
  crPlazo: 'Cantidad de días hábiles que tenés para terminar. PERT calcula con qué probabilidad llegás (distribución normal sobre la ruta crítica).',
  crInicio: 'Fecha de arranque. Con ella, las duraciones se pasan a fechas salteando fines de semana y feriados.',
  crHolgura: 'Holgura total: cuántos días puede demorarse una tarea sin atrasar el proyecto. En la ruta crítica es 0.'
});
const crS = () => (E.cronograma = E.cronograma || { metodo: 'gantt', plazo: '', inicio: '', tareas: [] });
const crN = (id, ts) => { const i = ts.findIndex(x => x.id === id); return i < 0 ? '?' : String(i + 1); };
const crF = v => String(Math.round(v * 10) / 10).replace('.', ',');
const crFeriados = () => ((D.calendario && D.calendario.feriados) || []).map(f => f.fecha).filter(x => typeof x === 'string');
const crFecha = dias => { const c = crS(); if (!c.inicio) return ''; return Cronograma.sumarHabiles(c.inicio, dias, crFeriados()).split('-').reverse().join('/'); };

function vCronograma() {
  const c = crS(), M = c.metodo, ts = c.tareas;
  const pestana = (id, t) => `<button class="btn ${M === id ? '' : 'sec'} ch" aria-pressed="${M === id}" data-clic="setCr" data-clic-a="[&quot;metodo&quot;,${arg(id)},true]">${t}</button>`;
  const usaPert = M === 'pert' || M === 'comparar';
  const fila = (x, i) => `<tr><td class="ctl"><b>${i + 1}</b></td>
    <td class="cr-nombre"><input class="nota" maxlength="80" data-f="cr-t-${i}" aria-label="Nombre de la tarea ${i + 1}" value="${esc(x.t)}" data-entra="setCrT" data-entra-a="[${ja(i)},&quot;t&quot;,{&quot;v&quot;:1}]"></td>
    <td class="ctl" data-l="Días"><input class="nota" maxlength="6" inputmode="decimal" data-f="cr-d-${i}" aria-label="Duración en días de la tarea ${i + 1}" value="${esc(x.d)}" data-entra="setCrT" data-entra-a="[${ja(i)},&quot;d&quot;,{&quot;v&quot;:1}]"></td>
    ${usaPert ? ['a', 'm', 'b'].map(k => `<td class="ctl" data-l="${{ a: 'Optimista', m: 'Probable', b: 'Pesimista' }[k]}"><input class="nota" maxlength="6" inputmode="decimal" data-f="cr-${k}-${i}" aria-label="Estimación ${{ a: 'optimista', m: 'probable', b: 'pesimista' }[k]} de la tarea ${i + 1}" value="${esc(x[k])}" data-entra="setCrT" data-entra-a="[${ja(i)},${arg(k)},{&quot;v&quot;:1}]"></td>`).join('') : ''}
    <td class="ctl" data-l="Previas"><input class="nota" maxlength="200" data-f="cr-p-${i}" aria-label="Tareas previas de la tarea ${i + 1}" value="${esc(x.pre.map(p => crN(p, ts)).join(', '))}" placeholder="—" data-cambio="setCrPre" data-cambio-a="[${ja(i)},{&quot;v&quot;:1}]"></td>
    <td class="ctl"><button class="btn lin ch" aria-label="Quitar la tarea ${i + 1}" data-clic="quitarCr" data-clic-a="[${ja(i)}]">✕</button></td></tr>`;
  return `<p class="u-mt0 chico tenue">Cargá las tareas de la producción de un libro, con su duración y de cuáles dependen, y mirala con tres métodos: <b>Gantt</b> (barras), <b>PERT</b> (tres estimaciones y probabilidad de llegar a tiempo) y <b>Roy</b> (red de potenciales con ruta crítica y holguras). Usá uno solo o compará los tres. Las duraciones del ejemplo son orientativas. ${ay('crMetodo')}</p>${exp('crMetodo')}
    <div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploCr">Cargar un ejemplo (libro de narrativa)</button><button class="btn sec ch" data-clic="sumarCr">+ Tarea</button><button class="btn lin ch" data-clic="vaciarCr">Vaciar</button></div>
    <div class="fila u-margin-10px-0" role="group" aria-label="Método" >${pestana('gantt', 'Gantt')}${pestana('pert', 'PERT')}${pestana('roy', 'Roy')}${pestana('comparar', 'Comparar')}</div>
    <div class="esc"><div class="esc-datos">
      <div class="tarjeta"><h3>1. Las tareas</h3>
        <div class="dos"><div class="campo-esc"><label class="c" for="cr-inicio">Fecha de inicio ${ay('crInicio')}</label>${exp('crInicio')}<input id="cr-inicio" type="date" value="${esc(c.inicio)}" data-cambio="setCr" data-cambio-a="[&quot;inicio&quot;,{&quot;v&quot;:1}]"></div>
          <div class="campo-esc"><label class="c" for="cr-plazo">Plazo (días hábiles) ${ay('crPlazo')}</label>${exp('crPlazo')}<div class="con-unidad"><input id="cr-plazo" maxlength="6" inputmode="numeric" value="${esc(c.plazo)}" placeholder="opcional" data-entra="setCr" data-entra-a="[&quot;plazo&quot;,{&quot;v&quot;:1}]"><span>días</span></div></div></div>
        <div class="tabla-scroll"><table class="tabla cr-tareas"><thead><tr><th>N.º</th><th>Tarea</th><th>Días</th>${usaPert ? '<th title="Optimista">a</th><th title="Probable">m</th><th title="Pesimista">b</th>' : ''}<th>Previas</th><th><span class="solo-lector">Quitar</span></th></tr></thead>
        <tbody>${ts.length ? ts.map(fila).join('') : '<tr><td colspan="7" class="vacio">Sin tareas: cargá el ejemplo o sumá una.</td></tr>'}</tbody></table></div>
        <p class="chico tenue cr-ley">Qué es cada dato: <span>Días ${ay('crDur')}</span>${usaPert ? `<span>a, m y b ${ay('crPert')}</span>` : ''}<span>Previas ${ay('crPre')}</span></p>${exp('crDur')}${usaPert ? exp('crPert') + '<p class="u-mt6 chico tenue">a, m y b son opcionales: si no las cargás, PERT usa los días fijos.</p>' : ''}${exp('crPre')}</div>
    </div><div class="esc-res" id="cr-res" aria-live="polite">${crResultado()}</div></div>`;
}

function crResultado() {
  const c = crS(), M = c.metodo, ts = c.tareas;
  if (!ts.length) return '<div class="tarjeta"><p class="vacio u-padding-10px">Sumá tareas para ver el cronograma.</p></div>';
  const cmp = Cronograma.comparar(ts, c.plazo);
  if (cmp.error) return `<div class="tarjeta"><p class="u-m0 chico alerta">⚠ ${esc(cmp.error)}</p></div>`;
  const dato = (b, t) => `<div class="dato"><b>${b}</b><span>${t}</span></div>`;
  const nombres = ids => ids.map(id => `${crN(id, ts)}. ${esc((ts.find(x => x.id === id) || {}).t || '')}`).join(' → ');
  const fechaFin = d => crFecha(d) ? ` (≈ ${crFecha(d)})` : '';
  const gantt = () => {
    const r = cmp.gantt, T = r.total || 1;
    return `<div class="tarjeta"><h3>Gantt</h3><div class="pag-datos">${dato(crF(r.total), 'días hábiles en total')}${dato(r.criticas.length, 'tareas críticas')}</div>
      <p class="u-my6 chico">Termina a los <b>${crF(r.total)}</b> días${fechaFin(r.total)}.</p>
      <div class="cr-gantt" role="list">${r.tareas.map((v, i) => `<div class="cr-fila" role="listitem"><span class="cr-nom">${i + 1}. ${esc(v.t)}</span>
        <span class="cr-pista"><span class="cr-barra ${v.crit ? 'crit' : ''}" data-est="left:${v.es / T * 100}%;width:${Math.max(v.dur / T * 100, 0.8)}%" title="${esc(v.t)}: día ${crF(v.es)} al ${crF(v.ef)}"></span>${v.hol > 0 ? `<span class="cr-hol" data-est="left:${v.ef / T * 100}%;width:${v.hol / T * 100}%" title="Holgura: ${crF(v.hol)} días"></span>` : ''}</span>
        <span class="cr-dias chico tenue">${crF(v.es)}–${crF(v.ef)}</span></div>`).join('')}</div>
      <p class="u-mt8 chico tenue"><span class="cr-barra crit cr-ref"></span> Ruta crítica · <span class="cr-barra cr-ref"></span> Con holgura · <span class="cr-hol cr-ref"></span> Margen que puede demorarse ${ay('crHolgura')}</p>${exp('crHolgura')}</div>`;
  };
  // Red: columnas por nivel; cada nodo es una caja. Roy muestra fechas tempranas y tardías; PERT, duración esperada y varianza.
  const red = (r, tipo) => {
    const nv = Cronograma.niveles(ts), W = 168, H = 74, GX = 46, GY = 16, por = id => r.tareas.find(z => z.id === id);
    const cols = {}; r.tareas.forEach(v => { (cols[nv[v.id]] = cols[nv[v.id]] || []).push(v); });
    const nc = Object.keys(cols).length, filas = Math.max(...Object.values(cols).map(x => x.length));
    const pos = {}; Object.keys(cols).forEach(k => cols[k].forEach((v, j) => { pos[v.id] = { x: 10 + k * (W + GX), y: 10 + j * (H + GY) }; }));
    const ancho = 20 + nc * W + (nc - 1) * GX, alto = 20 + filas * H + (filas - 1) * GY;
    const flechas = r.tareas.flatMap(v => v.pre.map(p => {
      const a = pos[p], b = pos[v.id], crit = por(p).crit && v.crit && Math.abs(por(p).ef - v.es) < 1e-9;
      return `<path d="M${a.x + W} ${a.y + H / 2} C${a.x + W + GX / 2} ${a.y + H / 2},${b.x - GX / 2} ${b.y + H / 2},${b.x} ${b.y + H / 2}" class="cr-arco ${crit ? 'crit' : ''}" marker-end="url(#cr-fl)"/>`;
    })).join('');
    const nodos = r.tareas.map(v => {
      const p = pos[v.id], i = ts.findIndex(x => x.id === v.id) + 1;
      const l2 = tipo === 'roy'
        ? `<text x="${p.x + 8}" y="${p.y + 44}" class="cr-t2">T: ${crF(v.es)} · ${crF(v.ef)}</text><text x="${p.x + 8}" y="${p.y + 60}" class="cr-t2">L: ${crF(v.ls)} · ${crF(v.lf)} · h ${crF(v.hol)}</text>`
        : `<text x="${p.x + 8}" y="${p.y + 44}" class="cr-t2">te ${crF(v.dur)} · σ² ${crF(v.varianza)}</text><text x="${p.x + 8}" y="${p.y + 60}" class="cr-t2">${crF(v.es)} → ${crF(v.ef)} · h ${crF(v.hol)}</text>`;
      return `<g><rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="8" class="cr-nodo ${v.crit ? 'crit' : ''}"/><text x="${p.x + 8}" y="${p.y + 20}" class="cr-t1">${i}. ${esc(v.t.length > 22 ? v.t.slice(0, 21) + '…' : v.t)}</text>${l2}</g>`;
    }).join('');
    return `<div class="cr-red" tabindex="0" role="img" aria-label="Red de ${tipo === 'roy' ? 'Roy' : 'PERT'} con ${r.tareas.length} tareas; ruta crítica: ${esc(r.ruta.map(id => crN(id, ts)).join(', '))}"><svg viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}"><defs><marker id="cr-fl-${tipo}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="cr-punta"/></marker></defs>${flechas.replace(/#cr-fl/g, '#cr-fl-' + tipo)}${nodos}</svg></div>`;
  };
  const roy = () => {
    const r = cmp.roy;
    return `<div class="tarjeta"><h3>Roy (potenciales)</h3><div class="pag-datos">${dato(crF(r.total), 'días hábiles en total')}${dato(r.criticas.length, 'tareas críticas')}</div>
      <p class="u-my6 chico">Ruta crítica: ${nombres(r.ruta)}.</p>${red(r, 'roy')}
      <p class="u-mt8 chico tenue">En cada caja: <b>T</b> = inicio y fin más tempranos; <b>L</b> = inicio y fin más tardíos; <b>h</b> = holgura ${ay('crHolgura')}. Las cajas y flechas resaltadas son la ruta crítica.</p>${exp('crHolgura')}</div>`;
  };
  const pert = () => {
    const r = cmp.pert, p = r.prob;
    return `<div class="tarjeta"><h3>PERT</h3><div class="pag-datos">${dato(crF(r.total), 'días esperados')}${dato(crF(r.desvio), 'desvío estándar (σ)')}${p == null ? '' : dato(Math.round(p * 100) + ' %', 'de llegar en ' + c.plazo + ' días')}</div>
      <p class="u-my6 chico">Duración esperada: <b>${crF(r.total)}</b> días${fechaFin(r.total)}. Con un 95 % de confianza, entre ${crF(Math.max(0, r.total - 2 * r.desvio))} y ${crF(r.total + 2 * r.desvio)} días.${p == null ? ' Cargá un plazo para ver la probabilidad de llegar.' : ''}</p>
      ${r.tareas.some(v => v.estimado) ? '' : '<p class="u-my6 chico alerta">⚠ Ninguna tarea tiene estimaciones a, m y b: PERT usa los días fijos y el desvío da 0. Cargalas arriba.</p>'}
      <p class="u-my6 chico">Ruta crítica: ${nombres(r.ruta)}.</p>${red(r, 'pert')}</div>`;
  };
  const comparar = () => {
    const g = cmp.gantt, ro = cmp.roy, pe = cmp.pert;
    const fila = (n, r, extra) => `<tr><td><b>${n}</b></td><td>${crF(r.total)}</td><td>${r.criticas.length}</td><td>${extra}</td></tr>`;
    return `<div class="tarjeta"><h3>Los tres, lado a lado</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Método</th><th>Días totales</th><th>Críticas</th><th>Qué agrega</th></tr></thead><tbody>
      ${fila('Gantt', g, 'Cuándo pasa cada cosa y qué se superpone.')}${fila('Roy', ro, 'Holguras y fechas límite de cada tarea.')}${fila('PERT', pe, `σ = ${crF(pe.desvio)} días${pe.prob == null ? '' : ', ' + Math.round(pe.prob * 100) + ' % de llegar'}.`)}</tbody></table></div>
      <p class="u-mt8 chico">${cmp.igualRutaGR ? 'Gantt y Roy coinciden: con duraciones fijas hacen la misma cuenta, solo cambia cómo se dibuja. ' : ''}${Math.abs(pe.total - g.total) > 0.05 ? `PERT da <b>${crF(pe.total)}</b> días contra <b>${crF(g.total)}</b> del Gantt: las estimaciones pesimistas pesan más que las optimistas.` : ''}</p>
      <p class="u-mt6 chico tenue">Cuándo conviene cada uno: <b>Gantt</b> para comunicar y seguir el plan; <b>Roy</b> para saber qué tareas pueden demorarse; <b>PERT</b> cuando las duraciones son inciertas (primeras tiradas, traducciones, obras nuevas).</p></div>`;
  };
  return M === 'gantt' ? gantt() : M === 'roy' ? roy() : M === 'pert' ? pert() : comparar() + gantt() + roy() + pert();
}
let crT;
function crRefrescar() { clearTimeout(crT); crT = setTimeout(guardar, 300); const r = $('#cr-res'); if (r) r.innerHTML = crResultado(); }
function setCr(k, v, todo) { crS()[k] = k === 'plazo' ? String(v).replace(/[^\d.,]/g, '').slice(0, 6) : v; crRefrescar(); if (todo) render(); }
function setCrT(i, k, v) { const x = crS().tareas[i]; if (!x) return; x[k] = k === 't' ? String(v).replace(/[<>]/g, '').slice(0, 80) : String(v).replace(/[^\d.,]/g, '').slice(0, 6); crRefrescar(); }
function setCrPre(i, v) {
  const ts = crS().tareas, x = ts[i]; if (!x) return;
  x.pre = [...new Set(String(v).split(/[,;\s]+/).map(n => ts[parseInt(n, 10) - 1]).filter(y => y && y !== x).map(y => y.id))];
  crRefrescar();
}
function sumarCr() { const ts = crS().tareas; if (ts.length >= 60) return aviso('Máximo 60 tareas'); let n = ts.length + 1; while (ts.some(x => x.id === 'T' + n)) n++; ts.push({ id: 'T' + n, t: '', d: '1', a: '', m: '', b: '', pre: [] }); guardar(); render(); }
function quitarCr(i) { const ts = crS().tareas, id = (ts[i] || {}).id; ts.splice(i, 1); ts.forEach(x => { x.pre = x.pre.filter(p => p !== id); }); guardar(); render(); }
function ejemploCr() { const c = crS(); c.tareas = Cronograma.sanear(Cronograma.EJEMPLO.map(x => ({ ...x, d: String(x.d), a: String(x.a), m: String(x.m), b: String(x.b) }))); guardar(); render(); aviso('Ejemplo cargado'); }
function vaciarCr() { E.cronograma = null; guardar(); render(); }
// Simuladores como puerta de entrada (mejora 5): mucha gente llega a un simulador desde un buscador y no sabe que Galera es más.
// A quien no tiene nada cargado se le muestra, debajo del simulador, qué más puede hacer, con un solo clic a cada cosa.
// A quien ya usa Galera no se le muestra nada; al perfil profesional, las herramientas del oficio en lugar de la carrera.
function simPuerta(sim) {
  if (V.demo || conDatos()) return '';
  const a = (href, t, destino) => `<a class="gl-btn gl-btn--sec" href="${href}" data-clic="puertaClic" data-clic-a="[${arg(sim)},${arg(destino)}]">${t}</a>`;
  const n = SIMULADORES.length;
  return esPro()
    ? `<section class="gl-puerta" aria-labelledby="puerta-t"><h2 class="gl-t2" id="puerta-t">Más herramientas para hacer libros</h2>
      <p class="gl-chico">Galera tiene ${n} simuladores y un planificador de libros con Gantt y feriados. Gratis, sin cuenta, y lo que cargás queda en tu navegador.</p>
      <p class="gl-puerta-b">${a('/simuladores/', `Ver los ${n} simuladores`, 'simuladores')}${a('/libro/cronograma/', 'Planificar un libro', 'planificador')}</p></section>`
    : `<section class="gl-puerta" aria-labelledby="puerta-t"><h2 class="gl-t2" id="puerta-t">¿Estudiás Edición en la UBA?</h2>
      <p class="gl-chico">Galera es el gestor gratuito de la carrera: llevás tus materias y tu promedio, armás los horarios sin superposiciones y ves las fechas de inscripción y de mesas. Sin cuenta: todo queda en tu navegador.</p>
      <p class="gl-puerta-b">${a('/carrera/', 'Llevar mis materias', 'carrera')}${a('/horarios/', 'Armar mis horarios', 'horarios')}${a('/simuladores/', `Ver los ${n} simuladores`, 'simuladores')}</p></section>`;
}
function puertaClic(sim, destino) { medir('puerta_clic', { sim, destino }); }
