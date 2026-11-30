// Galera: pantalla del Directorio (/directorio/): lista con filtros, índice A–Z y mapa de provincias.
// Va en el grupo «directorio» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarDirectorio, azIndice (lo comparte el Glosario) y cargarMapa (armar.py le pone la huella a mapa-ar.js). Al nivel superior solo hay declaraciones.
'use strict';
// Mapa de provincias: los trazos están en mapa-ar.js (lo genera 104-edicion-cursada/mapa_provincias.py desde Wikimedia Commons, CC BY-SA 3.0).
const nombreProv = p => ({ 'Ciudad Autónoma de Buenos Aires': 'Ciudad de Buenos Aires' })[p] || p;
// Inicial para el índice A–Z del Directorio: sin tildes ni signos; lo que no empieza con letra va a «#».
const inicialDir = a => { const c = sinTildes(a.n).replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
const actoresDelTipo = () => D.directorio.actores.filter(a => a.tipo === V.dir.tipo);
function directorioFiltrado(sinProv) {
  const q = sinTildes(V.dir.q).trim();
  return actoresDelTipo().filter(a => (sinProv || !V.dir.prov || a.provincia === V.dir.prov) && (!V.dir.linea || (a.linea || []).indexOf(V.dir.linea) >= 0) && (!V.dir.web || a.web) && (!V.dir.letra || inicialDir(a) === V.dir.letra)
    && (!q || sinTildes([a.n, a.provincia, a.localidad || '', (a.linea || []).join(' '), (a.servicios || []).join(' '), (a.ferias || []).join(' ')].join(' ')).indexOf(q) >= 0));
}
const DIR_PAG = 50;   // fichas por página: la página ya armada trae solo la primera
function directorioLista() {
  const L = directorioFiltrado().sort((a, b) => sinTildes(a.n) < sinTildes(b.n) ? -1 : 1), t = (D.directorio.tipos.find(x => x.id === V.dir.tipo) || {}).t || '';
  if (!L.length) return `<p class="gl-vacio">${actoresDelTipo().length ? 'No hay fichas con ese filtro.' : esc(t) + ': todavía no hay fichas cargadas.'}</p>`;
  const pags = Math.ceil(L.length / DIR_PAG), pag = Math.min(Math.max(V.dir.n || 0, 0), pags - 1), vis = L.slice(pag * DIR_PAG, (pag + 1) * DIR_PAG);
  const nav = pags > 1 ? `<nav class="gl-dir-paginas" aria-label="Páginas de fichas"><button class="gl-btn gl-btn--sec" type="button" data-clic="dirPag" data-clic-a="[${pag - 1}]"${pag ? '' : ' disabled'}>Anterior</button><span class="gl-chico">Página ${pag + 1} de ${pags}</span><button class="gl-btn gl-btn--sec" type="button" data-clic="dirPag" data-clic-a="[${pag + 1}]"${pag < pags - 1 ? '' : ' disabled'}>Siguiente</button></nav>` : '';
  let ini = '';
  const filas = vis.map(a => {
    const lin = a.linea || [], f = a.fuente || (D.directorio.fuentes || {})[a.fx] || {}, letra = inicialDir(a);
    const cab = letra !== ini ? (ini = letra, `<li class="gl-dir-letra" id="dir-${esc(letra === '#' ? 'num' : letra)}" aria-hidden="true">${esc(letra)}</li>`) : '';
    return `${cab}<li class="gl-dir-fila"><div class="gl-crece"><h3 class="gl-t4">${esc(a.n)}</h3>
      <span class="meta">${a.localidad ? esc(a.localidad) + ', ' : ''}${esc(nombreProv(a.provincia || ''))}${a.provincia ? ' · ' : ''}${esc(t)}</span>
      ${(a.ferias || []).length ? `<span class="meta gl-tenue">Estuvo en la ${esc(a.ferias.join(' y '))}</span>` : ''}
      ${lin.length ? `<span class="glo-tags">${lin.slice(0, 4).map(x => `<span class="gl-chip gl-chip--neutro">${esc(x)}</span>`).join(' ')}${lin.length > 4 ? ` <span class="gl-chip gl-chip--neutro" title="${esc(lin.slice(4).join(', '))}">+${lin.length - 4}</span>` : ''}</span>` : ''}
      ${(a.servicios || []).length ? `<span class="meta gl-tenue">Servicios: ${esc(a.servicios.join(', '))}</span>` : ''}
      ${f.url ? `<span class="meta gl-tenue"><a href="${urlSegura(f.url)}" target="_blank" rel="noopener">Fuente</a>${f.fecha ? ` (leída el ${esc(f.fecha.split('-').reverse().join('/'))})` : ''}</span>` : ''}</div>
      ${a.web ? `<a class="gl-dir-sitio" href="${urlSegura(a.web)}" target="_blank" rel="noopener">Sitio<span class="solo-lector"> de ${esc(a.n)} (se abre aparte)</span></a>` : ''}</li>`;
  }).join('');
  return `<p class="gl-cuenta" aria-live="polite">${L.length} ficha${L.length === 1 ? '' : 's'}${pags > 1 ? ` · ${pag * DIR_PAG + 1} a ${pag * DIR_PAG + vis.length}` : ''}</p><ul class="gl-dir-lista">${filas}</ul>${nav}`;
}
function directorioMapa() {
  if (typeof MAPA_AR === 'undefined') { cargarMapa(); return '<p class="chico tenue" role="status">Cargando el mapa…</p>'; }
  const cuenta = {}; directorioFiltrado(true).forEach(a => { if (a.provincia) cuenta[a.provincia] = (cuenta[a.provincia] || 0) + 1; });
  const M = MAPA_AR;
  return `<figure class="dir-fig"><svg class="dir-mapa" viewBox="${M.vb.join(' ')}" role="group" aria-label="Mapa de provincias: tocá una para filtrar">${Object.keys(M.prov).map(p => {
    const n = cuenta[p] || 0, sel = V.dir.prov === p, c = M.cen[p];
    return `<g class="${sel ? 'sel' : n ? 'con' : 'sin'}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${esc(p)}: ${n} ficha${n === 1 ? '' : 's'}" data-f="dir-${esc(p)}"
      data-clic="vAsig" data-clic-a="[&quot;dir.prov&quot;,${arg(sel ? '' : p)},true]" data-tecla="dirProvTecla" data-tecla-a="[{&quot;e&quot;:1},${arg(sel ? '' : p)}]">
      <title>${esc(nombreProv(p))}: ${n}</title><path d="${M.prov[p]}"/>${n ? `<text x="${c[0]}" y="${c[1] + 5}" text-anchor="middle">${n}</text>` : ''}</g>`;
  }).join('')}</svg><figcaption class="chico tenue">Mapa: <a href="https://commons.wikimedia.org/wiki/File:Argentina_politico.svg" target="_blank" rel="noopener">Wikimedia Commons</a> (CC BY-SA 3.0), recoloreado.</figcaption></figure>`;
}
function vDirectorio() {
  if (!D.directorio) { cargarDirectorio(); return '<div class="gl-v"><p class="gl-vacio" role="status">Cargando el directorio…</p></div>'; }
  const Dd = D.directorio;
  if (!Dd.actores.length) return '<div class="gl-v"><p class="gl-vacio" role="alert">No se pudo cargar el directorio. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>';
  const tipo = Dd.tipos.find(x => x.id === V.dir.tipo) || Dd.tipos[0];
  const lineas = [...new Set(actoresDelTipo().flatMap(a => a.linea || []))].sort((a, b) => a.localeCompare(b, 'es'));
  const letras = [...new Set(actoresDelTipo().map(inicialDir))].sort();
  const provs = [...new Set(actoresDelTipo().map(a => a.provincia).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  return `<div class="gl-v gl-dir"><div class="gl-cab"><h1 class="gl-display">Directorio del libro en Argentina</h1></div><p class="gl-baja">${esc(Dd.nota)}</p>
    <div class="gl-dir-pag">
      <aside class="gl-dir-lado" aria-label="Filtros">
        <label class="gl-busca" for="dir-q"><span class="gl-rotulo">Buscar por nombre o línea</span>
          <input id="dir-q" type="search" autocomplete="off" placeholder="Buscar por nombre o línea" value="${esc(V.dir.q)}" data-entra="dirBuscar" data-entra-a="[{&quot;v&quot;:1}]"></label>
        <p class="gl-rotulo gl-m32">Tipo</p>
        <div class="gl-opts" role="group" aria-label="Tipo de actor">${Dd.tipos.map(t => `<button type="button" class="gl-opt" aria-pressed="${V.dir.tipo === t.id}" data-f="dirt-${esc(t.id)}" data-clic="dirTipo" data-clic-a="[${arg(t.id)}]"><span class="gl-opt-g" aria-hidden="true"></span>${esc(t.t)} (${Dd.actores.filter(a => a.tipo === t.id).length})</button>`).join('')}</div>
        ${lineas.length ? `<label class="gl-campo-sel gl-m16"><span class="gl-rotulo">Línea</span><select id="dir-linea" data-cambio="vAsig" data-cambio-a="[&quot;dir.linea&quot;,{&quot;v&quot;:1},true]"><option value="">Todas las líneas</option>${lineas.map(l => `<option value="${esc(l)}" ${V.dir.linea === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}
        ${provs.length > 1 ? `<label class="gl-campo-sel gl-m16"><span class="gl-rotulo">Provincia</span><select id="dir-prov" data-cambio="vAsig" data-cambio-a="[&quot;dir.prov&quot;,{&quot;v&quot;:1},true]"><option value="">Todo el país</option>${provs.map(p => `<option value="${esc(p)}" ${V.dir.prov === p ? 'selected' : ''}>${esc(nombreProv(p))}</option>`).join('')}</select></label>` : ''}
        <div class="gl-opts gl-m16"><button type="button" class="gl-opt" aria-pressed="${!!V.dir.web}" data-f="dir-web" data-clic="vAlt" data-clic-a="[&quot;dir.web&quot;,true]"><span class="gl-opt-g" aria-hidden="true"></span>Solo las que tienen sitio web</button></div>
        ${(V.dir.prov || V.dir.linea || V.dir.web || V.dir.q || V.dir.letra) ? `<p class="gl-m16"><button class="gl-btn gl-btn--ter" type="button" data-clic="dirLimpiar">Limpiar filtros</button></p>` : ''}
        <p class="gl-aviso-cob"><b>Cobertura.</b> ${esc(tipo.cobertura)}</p></aside>
      <section class="gl-dir-main" aria-label="Mapa y fichas"><div id="dir-mapa">${directorioMapaVista()}</div><div id="dir-lista">${directorioLista()}</div></section>
      <aside class="gl-dir-riel" aria-label="Índice">
        ${letras.length > 1 && actoresDelTipo().length > 60 ? `<p class="gl-rotulo">Ir a la letra</p><div class="gl-azs" role="group" aria-label="Ir a la letra">${azIndice(new Set(letras), (l, c) => `<button type="button" class="${c}" aria-pressed="${V.dir.letra === l}" data-clic="vAsig" data-clic-a="[&quot;dir.letra&quot;,${arg(V.dir.letra === l ? '' : l)},true]">${l}</button>`, V.dir.letra)}</div>` : ''}
        <div class="gl-tarjeta gl-m16"><b>¿Falta una?</b><span class="gl-chico">Sugerí una editorial, imprenta o librería que no esté.</span><button class="gl-btn gl-btn--sec" type="button" data-clic="sugerirActor">Sugerí un actor</button></div>
        </aside></div></div>`;
}
const directorioMapaVista = () => directorioMapa();   // siempre arriba de las fichas, en la columna central
function sugerirActor() {
  const t = ({ editorial: 'una editorial', imprenta: 'una imprenta', distribuidora: 'una distribuidora', libreria: 'una librería', papel: 'un productor de papel', institucion: 'una institución (cámara, feria, biblioteca, gremio)' })[V.dir.tipo] || 'un actor';
  idea({ titulo: 'Sugerir ' + t, intro: 'Contame el nombre, la provincia y el sitio web o la red pública donde figura. Solo datos de empresas o proyectos públicos: nada de domicilios ni teléfonos de particulares.',
    ejemplo: 'Ej.: «Editorial tal», Rosario, Santa Fe, sitio…', prefijo: '[Directorio] ' });
}

