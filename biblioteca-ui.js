// Galera: pantalla de la Biblioteca (/biblioteca/): libros recomendados, Libros sobre Libros, bibliografía de la carrera y publicaciones periódicas.
// Va en el grupo «biblioteca» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarBiblioteca, cargarBibExtra y tapa. Al nivel superior solo hay declaraciones.
'use strict';
// Biblioteca tiene dos solapas: «Libros» (los recomendados, la colección «Libros sobre Libros» del FCE y los libros de la bibliografía de los programas, todo junto
// y filtrable por origen, tema y materia) y las publicaciones periódicas del sector.
const SOLAPAS_BIB = [['libros', 'Libros'], ['per', 'Publicaciones periódicas']];
const ORIGEN_LIBRO = { rec: 'Recomendado', fce: 'Libros sobre Libros (FCE)', prog: 'De la bibliografía de la carrera' };
const TEMA_FCE = { oficio: 'El oficio editorial', industria: 'La industria del libro', historia: 'Historia del libro y la lectura', lectura: 'Historia del libro y la lectura', tipografia: 'Diseño y tipografía', derechos: 'Derechos y contratos' };
function ponerBib(s) { V.bib = s; history.replaceState(null, '', rutaActual()); render(); }
function vBiblioteca() {
  const solapas = `<div class="gl-filtros" role="group" aria-label="Biblioteca">${SOLAPAS_BIB.map(([k, t]) => `<button type="button" aria-pressed="${V.bib === k}" data-f="bib-${k}" data-clic="ponerBib" data-clic-a="[${arg(k)}]">${t}</button>`).join('')}</div>`;
  return `<div class="gl-v gl-bib"><div class="gl-cab"><h1 class="gl-display">Biblioteca</h1></div>
    <p class="gl-baja">Libros para editar, libros sobre libros, la bibliografía de la carrera y revistas y medios del sector editorial, con su link oficial. Buscá por título o autor; las tapas llevan a la ficha del libro.</p>
    <div class="gl-barra">${solapas}</div>${V.bib === 'per' ? vPeriodicas() : vLibros()}</div>`;
}
// Un solo catálogo con la misma forma para los tres orígenes. La clave k es única (r:, f:, p:) y es la que usa la ficha.
function catalogoLibros() {
  const n = D.biblioteca.libros.length + D.sobre.libros.length + D.prog.libros.length;
  if (catalogoLibros.c && catalogoLibros.c.n === n) return catalogoLibros.c.L;
  const L = [], co = D.prog.coinciden || {};
  D.biblioteca.libros.forEach(l => L.push({ ...l, k: 'r:' + l.id, origen: 'rec', materias: co['r:' + l.id] || [] }));
  D.sobre.libros.forEach(l => L.push({ k: 'f:' + l.id, id: l.id, origen: 'fce', t: l.titulo, autor: l.autor, editorial: l.editorial, anio: l.anio, paginas: l.paginas, isbn: l.isbn, tema: TEMA_FCE[l.tema] || 'La industria del libro', url: l.url, materias: co['f:' + l.id] || [], sinTapa: true }));
  D.prog.libros.forEach(l => L.push({ k: 'p:' + l.id, id: l.id, origen: 'prog', t: l.titulo, autor: l.autor || 'Autoría sin datos', editorial: l.editorial, anio: l.anio, tema: l.tema, materias: l.materias || [], sinTapa: true }));
  catalogoLibros.c = { n, L };
  return L;
}
function librosFiltrados() {
  const f = V.bl, q = sinTildes(f.q).trim();
  return catalogoLibros().filter(l => (!f.origen || l.origen === f.origen) && (!f.tema || l.tema === f.tema) && (!f.mat || (l.materias || []).some(m => m.c === f.mat))
    && (!q || sinTildes([l.t, l.autor, l.editorial || ''].join(' ')).indexOf(q) >= 0));
}
function estanteLibros() {
  const L = librosFiltrados(), tope = typeof PRERENDER !== 'undefined' ? Infinity : (V.bl.n || 48);
  if (!L.length) return '<p class="gl-vacio" role="status">No hay libros con ese filtro.</p>';
  const mas = L.length > tope ? `<p class="gl-m16"><button class="gl-btn gl-btn--sec" type="button" data-clic="blMas" data-clic-a="[${ja(tope + 96)}]">Mostrar más (${L.length - tope} restantes)</button></p>` : '';
  return `<p class="gl-cuenta gl-m16" aria-live="polite">${L.length} libro${L.length === 1 ? '' : 's'}</p><div class="gl-estante">
    ${L.slice(0, tope).map(l => `<button class="gl-libro" type="button" data-clic="abrirLibro" data-clic-a="[${arg(l.k)}]" aria-label="${esc(l.t)}, de ${esc(l.autor)}: ver ficha">${tapa(l)}</button>`).join('')}
    <button class="gl-libro" type="button" data-clic="sugerirLibro"><span class="gl-tapa sumar"><span>¿Falta un libro?<b>Sugerir un libro</b></span></span></button></div>${mas}`;
}
function vLibros() {
  if (!D.biblioteca) { cargarBiblioteca(); return '<p class="cargando">Cargando la biblioteca…</p>'; }
  if (!D.sobre) { cargarBibExtra('sobre', 'libros-sobre-libros.json'); return '<p class="cargando">Cargando…</p>'; }
  if (!D.prog) { cargarBibExtra('prog', 'libros-programas.json'); return '<p class="cargando">Cargando…</p>'; }
  const B = D.biblioteca, f = V.bl;
  if (!B.libros.length) return '<p class="vacio">No se pudo cargar la biblioteca. <button class="btn sec" type="button" data-clic="recargar">Probar de nuevo</button></p>';
  const todos = catalogoLibros(), temas = [...new Set(todos.map(l => l.tema))].sort((a, b) => a.localeCompare(b, 'es'));
  const mats = D.prog.materias || {}, cuenta = o => todos.filter(l => l.origen === o).length;
  const chip = (k, t, v, n) => `<button type="button" aria-pressed="${f[k] === v}" data-f="bl-${k}-${esc(v)}" data-clic="vAsigBl" data-clic-a="[${ja(k)},${arg(v)}]">${esc(t)}${n === undefined ? '' : ' (' + n + ')'}</button>`;
  return `<p class="gl-chico gl-m16">${esc(B.nota)} Sumamos la colección «Libros sobre Libros» del Fondo de Cultura Económica y los libros de la bibliografía de los programas de la carrera, con las materias que los piden. Tocá una tapa para ver la ficha.</p>
    <div class="gl-barra gl-barra--b"><div class="gl-filtros" role="group" aria-label="Origen del libro">${chip('origen', 'Todos', '', todos.length)}${Object.keys(ORIGEN_LIBRO).map(o => chip('origen', ORIGEN_LIBRO[o], o, cuenta(o))).join('')}</div></div>
    <div class="gl-barra gl-barra--b">
      <label class="gl-busca"><span class="gl-rotulo">Buscar por título, autor o editorial</span>
        <input id="bl-q" type="search" autocomplete="off" placeholder="Título, autor o editorial" value="${esc(f.q)}" data-entra="blBuscar" data-entra-a="[{&quot;v&quot;:1}]"></label>
      <label class="gl-campo-sel"><span class="gl-rotulo">Tema</span><select id="bl-tema" data-cambio="vAsig" data-cambio-a="[&quot;bl.tema&quot;,{&quot;v&quot;:1},true]"><option value="">Todos los temas</option>${temas.map(t => `<option ${f.tema === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="gl-campo-sel"><span class="gl-rotulo">Materia</span><select id="bl-mat" data-cambio="vAsig" data-cambio-a="[&quot;bl.mat&quot;,{&quot;v&quot;:1},true]"><option value="">Todas las materias</option>${Object.keys(mats).sort().map(c => `<option value="${esc(c)}" ${f.mat === c ? 'selected' : ''}>${esc(c + ' · ' + mats[c])}</option>`).join('')}</select></label></div>
    <div id="bl-lista">${estanteLibros()}</div>
    <p class="gl-chico gl-m32">Libros sobre Libros: datos bibliográficos de <a href="https://fce.com.ar/colecciones/libros-sobre-libros/" target="_blank" rel="noopener">Fondo de Cultura Económica Argentina</a>. Bibliografía de la carrera: tomada de los programas de cada materia; los datos de edición son los que figuran en el programa y puede haber ediciones más nuevas.</p>`;
}
const fechaCorta = f => f ? f.split('-').reverse().join('/') : '';
function vPeriodicas() {
  if (!D.per) { cargarBibExtra('per', 'periodicas.json'); return '<p class="cargando">Cargando…</p>'; }
  const P = D.per;
  if (!P.publicaciones.length) return '<p class="vacio">No se pudo cargar esta lista. <button class="btn sec" type="button" data-clic="recargar">Probar de nuevo</button></p>';
  const cuenta = id => P.publicaciones.filter(p => p.idioma === id).length;
  const delIdioma = P.publicaciones.filter(p => p.idioma === V.perIdi);
  const L = delIdioma.filter(p => !V.perTipo || p.tipo === V.perTipo), tipos = P.tipos.filter(t => delIdioma.some(p => p.tipo === t.id));
  const nomTipo = id => (P.tipos.find(t => t.id === id) || {}).t || '';
  return `<p class="gl-chico gl-m16">${esc(P.nota)}</p>
    <div class="gl-barra gl-barra--b"><div class="gl-filtros" role="group" aria-label="Idioma de la publicación">${P.idiomas.map(i => `<button type="button" aria-pressed="${V.perIdi === i.id}" data-f="peri-${i.id}" data-clic="perIdi" data-clic-a="[${arg(i.id)}]">${esc(i.t)} (${cuenta(i.id)})</button>`).join('')}</div></div>
    ${tipos.length > 1 ? `<div class="gl-barra gl-barra--b"><div class="gl-filtros" role="group" aria-label="Tipo de publicación"><button type="button" aria-pressed="${!V.perTipo}" data-clic="vAsig" data-clic-a="[&quot;perTipo&quot;,&quot;&quot;]">Todas</button>${tipos.map(t => `<button type="button" aria-pressed="${V.perTipo === t.id}" data-clic="vAsig" data-clic-a="[&quot;perTipo&quot;,${arg(t.id)}]">${esc(t.t)}</button>`).join('')}</div></div>` : ''}
    <p class="gl-cuenta gl-m16" aria-live="polite">${L.length} publicacion${L.length === 1 ? '' : 'es'}</p>
    <ul class="gl-rejilla gl-rejilla--3"><li><div class="gl-tarjeta gl-sumar"><b>¿Falta alguna?</b><span class="meta">Contame el nombre y el sitio.</span><button class="gl-btn gl-btn--sec" type="button" data-clic="sugerirPeriodica">Sugerila</button></div></li>
    ${L.map(p => `<li><article class="gl-tarjeta"><h3 class="gl-t3">${esc(p.t)}</h3><span class="meta">${esc(p.pais)} · ${esc(nomTipo(p.tipo))} · ${esc(p.editor)}${p.aa ? ' · acceso abierto' : ''}</span>
      <p class="gl-chico gl-m4">${esc(p.d)}</p><div class="gl-tarjeta-pie"><a href="${urlSegura(p.url)}" target="_blank" rel="noopener">Sitio oficial (se abre aparte)</a></div></article></li>`).join('')}</ul>
    <p class="gl-chico gl-m32">Revisadas el ${esc(fechaCorta(P.actualizado))}.</p>`;
}
function sugerirPeriodica() {
  idea({ titulo: '📰 Sugerir una publicación periódica', intro: 'Contame el nombre, el idioma y el sitio oficial de la revista o el medio del sector que sumarías.',
    ejemplo: 'Ej.: «Tal revista», en portugués, https://…', prefijo: '[Periódicas] ' });
}
function abrirLibro(k) {
  const l = catalogoLibros().find(x => x.k === k);
  if (!l) return;
  const dato = (t, v) => v ? `<dt>${t}</dt><dd>${esc(v)}</dd>` : '';
  const mats = (l.materias || []).map(m => `<li>${esc(m.c)} · ${esc((D.prog.materias || {})[m.c] || '')} <span class="chico tenue">(${m.n === 'obl' ? 'obligatoria' : 'complementaria'})</span></li>`).join('');
  abrir(cab(esc(l.t)) + `<div class="ficha-libro">${tapa(l, true)}<div class="crece">
      ${l.subtitulo ? `<p class="u-margin-0-0-6px_font-style-italic">${esc(l.subtitulo)}</p>` : ''}
      <p class="u-mb8"><b>${esc(l.autor)}</b></p><span class="chip tin">${esc(l.tema)}</span> <span class="chip">${esc(ORIGEN_LIBRO[l.origen])}</span>
      <dl class="datos-libro">${dato('Editorial', l.editorial)}${dato('Año de la edición', l.anio)}${dato('Páginas', l.paginas)}${dato('ISBN', l.isbn)}</dl></div></div>
    ${l.sinopsis ? `<p>${esc(l.sinopsis)}</p>` : ''}
    ${mats ? `<p class="u-margin-10px-0-4px"><b>Lo piden en la carrera:</b></p><ul class="chico">${mats}</ul>` : ''}
    ${l.link ? `<p><a href="${urlSegura(l.link.url)}" target="_blank" rel="noopener">${esc(l.link.t)} ↗</a></p>` : ''}
    ${l.url ? `<p><a href="${urlSegura(l.url)}" target="_blank" rel="noopener">Ficha del editor ↗</a></p>` : ''}
    <div class="botones"><button class="btn" data-clic="cerrar">Listo</button></div>`, 'l:' + k);
}
function sugerirLibro() {
  idea({ titulo: 'Recomendar un libro', intro: '¿Qué libro sumarías a la biblioteca? Contame el título, quién lo escribió y por qué sirve para editar.',
    ejemplo: 'Ej.: «Manual de edición», de tal autora: lo usé para…', prefijo: '[Biblioteca] ' });
}

