// Galera: pantalla del buscador de todo el sitio (/buscar/): pide a Pagefind, pinta los resultados y «Ver más».
// Va en el grupo «buscar» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan pagefind() y precargarBuscador() (la lupa de la cabecera calienta el índice desde cualquier pantalla,
// y Preguntas también busca). Al nivel superior solo hay declaraciones.
'use strict';
const busQ = () => V.bus.q.trim();
// Folio en el buscador: su respuesta con los datos de Galera sale de asistente/ (se baja recién al buscar; si falla, la búsqueda sigue sola).
const cargarFolio = () => cargarFolio.p || (cargarFolio.p = new Promise((ok, mal) => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/asistente/folio-busca.css'; document.head.appendChild(l);
  const pedir = src => new Promise((r, m) => { const s = document.createElement('script'); s.src = src; s.addEventListener('load', r); s.addEventListener('error', m); document.head.appendChild(s); });
  pedir('/asistente/nucleo.js').then(() => pedir('/asistente/folio-busca.js')).then(ok, e => { cargarFolio.p = null; mal(e); });
}));
const folioBus = () => {
  const f = V.bus.folio;
  if (!f || V.bus.folioQ !== busQ()) return '';
  const lista = a => a.length ? `<ul>${a.join('')}</ul>` : '';
  return `<section class="gl-bus-folio" aria-label="Respuesta de Folio"><img class="folio-img" src="/img/folio-quieto.svg" alt="" width="40" height="45"><div><h2>Folio responde</h2><p>${esc(f.texto)}</p>`
    + lista(f.filas.map(x => `<li>${esc(x)}</li>`)) + (f.aviso ? `<p class="gl-chico">${esc(f.aviso)}</p>` : '')
    + lista(f.links.map(l => `<li><a href="${esc(l.url)}"${/^https:/.test(l.url) ? ' target="_blank" rel="noopener"' : ''}>${esc(l.t)}</a></li>`)) + '</div></section>';
};
// Cada archivo del índice es una página con su <h1> como título y su <main> como cuerpo.
async function buscarPf(q) {
  const pf = await pagefind();
  // En paralelo: la búsqueda general arranca ya (baja el índice del término una sola vez) mientras se resuelven el filtro y preguntas.json.
  const buscaTodos = pf.search(q);
  buscaTodos.catch(() => {});
  const datos = async (r, n) => Promise.all(r.results.slice(0, n).map(x => x.data()));
  // Respuestas rápidas: la página de Preguntas frecuentes (filtro tipo:pregunta) trae por encabezado las preguntas que coinciden (sub_results, con su ancla);
  // arriba van hasta dos con la respuesta completa de datos/preguntas.json. Otra página marcada con ese filtro va aparte, como resultado común.
  let rap = [], pregs = [];
  try {
    const [fp] = await Promise.all([pf.search(q, { filters: { tipo: 'pregunta' } }), cargarPreguntas()]);
    const dp = await datos(fp, 3);
    const lista = preguntasLista(), ids = [];
    // Orden de relevancia de Pagefind (suma de balanced_score de cada encabezado), no el de la página.
    const rel = [];
    dp.forEach(x => (x.sub_results || []).forEach(sr => { const id = (sr.anchor && sr.anchor.id) || String(sr.url || '').split('#')[1]; if (id && lista[id] && !rel.some(r => r.id === id)) rel.push({ id, sc: (sr.weighted_locations || []).reduce((n, w) => n + (w.balanced_score || 0), 0) }); }));
    rel.sort((x, y) => y.sc - x.sc).forEach(r => ids.push(r.id));
    pregs = rankearPreguntas(q, ids.map(id => lista[id]));
    rap = dp.filter(x => x.url.split('#')[0] !== '/preguntas/').slice(0, 1);
  } catch (e) { rap = []; pregs = []; }
  const vistas = new Set(rap.map(x => x.url).concat(pregs.length ? ['/preguntas/'] : []));
  // Pagefind tolera tanto las diferencias que «qjkvwp» encuentra la letra «q» suelta. Se descarta el resultado cuyas palabras resaltadas no empiezan
  // como alguna de las buscadas (mismas 3 primeras letras o, si la palabra es más corta, toda ella): así «correlativas» sigue trayendo «correlación».
  // Se comparan solo alfanuméricos y sin los puntos de adentro («1.er» ≈ «1er», «2.024» ≈ «2024»); si la consulta lleva números no se filtra.
  const normaBus = s => sinTildes(s).replace(/([a-z0-9])\.(?=[a-z0-9])/g, '$1').split(/[^a-z0-9]+/).filter(Boolean);
  const buscadas = normaBus(q), conNumeros = buscadas.some(p => /\d/.test(p));
  const parecida = (w, p) => { let i = 0; while (i < w.length && i < p.length && w[i] === p[i]) i++; return i >= Math.min(3, p.length); };
  const conSentido = x => { const m = [...String(x.excerpt).matchAll(/<mark>([^<]*)<\/mark>/g)].flatMap(k => normaBus(k[1])); return conNumeros || !m.length || m.some(w => buscadas.some(p => parecida(w, p))); };
  // De a 10: solo se baja el fragmento de lo que se muestra; el resto queda detrás de «Ver más resultados».
  const todos = (await buscaTodos).results;
  const traer = async desde => {
    const out = []; let i = desde;
    while (out.length < 10 && i < todos.length) {
      const lote = await Promise.all(todos.slice(i, i + 10).map(x => x.data()));
      i += 10;
      lote.forEach(x => { if (!vistas.has(x.url) && conSentido(x)) { vistas.add(x.url); out.push(x); } });
    }
    return { out, sig: i, hay: i < todos.length };
  };
  const p = await traer(0);
  return { res: p.out, rap, pregs, traer, sig: p.sig, hay: p.hay, cargando: false };
}
function lanzarBusqueda() {
  const B = V.bus, q = busQ();
  if (q.length < 2) { B.folio = null; B.folioQ = ''; B.pide = null; B.hecha = q; B.res = []; B.rap = []; B.pregs = []; B.error = false; B.sinIndice = false; return; }
  if (B.pide === q) return;
  B.pide = q; B.sinIndice = false; B.folio = null; B.folioQ = '';
  cargarFolio().then(() => window.FolioBusca.responder(q)).catch(() => null).then(f => { if (B.pide !== q) return; B.folio = f; B.folioQ = q; if (V.tab === 'buscar') pintarBusqueda(); });
  buscarPf(q).then(r => {
    if (B.pide !== q) return;
    Object.assign(B, r, { hecha: q, error: false });
    // Solo con consentimiento de Analytics y sin el término: largo y cantidad de palabras. Una vez por consulta asentada (1,5 s sin cambios), no por cada tecla.
    if (!r.res.length && !r.rap.length && !r.pregs.length && window.galeraConsent && galeraConsent.on()) {
      clearTimeout(B.medirT);
      B.medirT = setTimeout(() => { if (B.pide === q && B.medida !== q) { B.medida = q; medir('busqueda_sin_resultados', { largo: q.length, palabras: q.split(/\s+/).length }); } }, 1500);
    }
  }).catch(e => { if (B.pide === q) Object.assign(B, { hecha: q, error: true, sinIndice: !!(e && e.sinIndice), res: [], rap: [], pregs: [] }); })
    .finally(() => { if (V.tab === 'buscar' && B.pide === q) pintarBusqueda(); });
}
// «Ver más resultados»: baja los próximos fragmentos. El botón se reemplaza al repintar, así que el foco pasa al primer resultado nuevo (no salta al contenedor).
async function verMasBus() {
  const B = V.bus, q = busQ();
  if (!B.hay || B.cargando || !B.traer) return;
  const traer = B.traer;
  B.cargando = true;
  const antes = B.res.length;
  const btn = document.getElementById('bus-mas'); if (btn) { btn.disabled = true; btn.textContent = 'Cargando…'; }
  try {
    const r = await B.traer(B.sig);
    if (B.pide !== q || B.traer !== traer) return;   // la búsqueda cambió (aunque sea a la misma consulta) mientras cargaba: no mezclar
    B.res.push(...r.out); B.sig = r.sig; B.hay = r.hay;
  } catch (e) { /* queda el botón para reintentar */ }
  B.cargando = false;
  if (V.tab !== 'buscar') return;
  agregarBusqueda(antes);
  const nuevo = document.querySelectorAll('#bus-res .gl-bus-res:not(.gl-bus-rap) h2 a')[antes];
  if (nuevo) nuevo.focus({ preventScroll: false });
  else { const b = document.getElementById('bus-mas'); if (b) b.focus({ preventScroll: true }); }
}
// «Ver más»: suma solo los resultados nuevos a la lista (sin repintar los anteriores) y actualiza el botón y el estado.
function agregarBusqueda(antes) {
  const B = V.bus, lista = document.getElementById('bus-lista');
  if (!lista) return pintarBusqueda();
  lista.insertAdjacentHTML('beforeend', B.res.slice(antes).map(x => itemBus(x)).join(''));
  const mas = document.querySelector('#bus-res .gl-bus-mas');
  if (mas && !B.hay) mas.remove();
  else if (mas) { const b = mas.querySelector('button'); if (b) { b.disabled = false; b.textContent = 'Ver más resultados'; } }
  estadoBusqueda();
}
// Estado corto y aparte de la lista (role=status): se anuncia sin releer los resultados.
const textoEstadoBus = () => {
  const B = V.bus, q = busQ(), n = B.res.length + B.rap.length + B.pregs.length;
  return q.length < 2 || B.hecha !== q || B.error || !n ? '' : (B.hay ? 'Mostrando ' + n + ' resultados' : n === 1 ? '1 resultado' : n + ' resultados') + ' para «' + q + '».';
};
function estadoBusqueda() { const e = document.getElementById('bus-estado'); if (e) e.textContent = textoEstadoBus(); }
function pintarBusqueda() {
  const el = $('#bus-res'); if (!el) return;
  estadoBusqueda();
  const dentro = el.contains(document.activeElement);   // si el foco estaba en lo que se repinta (p. ej. «Probar de nuevo»), pasa al contenedor
  el.innerHTML = cuerpoBusqueda();
  if (dentro) el.focus({ preventScroll: true });
}
// El extracto de Pagefind ya viene con las entidades codificadas y solo trae <mark>; cualquier otro < se escapa por las dudas.
const extractoBus = h => String(h || '').replace(/<(?!\/?mark>)/g, '&lt;').replace(/&(?!(?:[a-z][a-z0-9]*|#\d+|#x[\da-f]+);)/gi, '&amp;');
const etiquetaBus = u => { const p = (u || '').split('#')[0], k = Object.keys(MARCO.pantallas).find(id => id !== 'inicio' && MARCO.pantallas[id].url !== '/' && p.startsWith(MARCO.pantallas[id].url)); return k ? MARCO.pantallas[k].t : ''; };
const itemBus = (x, rapida) => `<li class="gl-tarjeta gl-bus-res${rapida ? ' gl-bus-rap' : ''}"><h2><a href="${esc(x.url)}">${esc((x.meta && x.meta.title) || x.url)}</a></h2>${etiquetaBus(x.url) ? `<span class="gl-chip">${esc(etiquetaBus(x.url))}</span>` : ''}<p>${extractoBus(x.excerpt)}</p></li>`;
function cuerpoBusqueda() {
  const B = V.bus, f = folioBus();
  // Sin resultados del buscador, queda solo lo de Folio; con resultados, Folio va arriba y los resultados debajo.
  if (f && !B.error && B.hecha === busQ() && !B.res.length && !B.rap.length && !B.pregs.length) return f;
  return f + cuerpoBusquedaPf();
}
function cuerpoBusquedaPf() {
  const B = V.bus, q = busQ();
  if (q.length < 2) return '<p class="gl-baja">Escribí al menos dos letras. Se busca en los resúmenes, el glosario, los simuladores, los links y el resto de las pantallas.</p>';
  if (B.hecha !== q) return '<p class="gl-vacio" aria-hidden="true">Buscando…</p>';   // sin anunciar: se oye solo el resultado final
  if (B.error && B.sinIndice) return '<p class="gl-vacio">El buscador todavía no está disponible en esta versión del sitio. Mientras tanto, podés mirar el <a href="/glosario/">Glosario</a> o los <a href="/r/">Resúmenes</a>.</p>';
  if (B.error) return '<p class="gl-vacio">No pude cargar el buscador. Puede ser la conexión. <button class="gl-btn gl-btn--sec" type="button" data-clic="busRepetir">Probar de nuevo</button></p>';
  if (!B.res.length && !B.rap.length && !B.pregs.length) return `<div class="gl-vacio"><p>No encontré nada para «${esc(q)}». Probá con otra palabra o con menos palabras; las tildes no importan.</p><p>También podés mirar el <a href="/glosario/">Glosario</a>, <a href="/preguntas/#no-esta">dejar tu pregunta</a> o <button class="gl-enlace" type="button" data-clic="idea">contarme qué falta</button>.</p></div>`;
  return (B.pregs.length ? `<h2 class="gl-bus-h">Respuesta rápida</h2><ul class="gl-lista gl-bus-lista">${B.pregs.map(p => `<li class="gl-tarjeta gl-bus-res gl-bus-rap"><h3 class="gl-bus-p">${esc(p.pregunta)}</h3><div class="gl-faq-r">${respuestaHtml(p.respuesta)}</div><a class="gl-enlace" href="/preguntas/#${esc(p.id)}">Ver en Preguntas frecuentes</a></li>`).join('')}</ul>` : '')
    + (B.rap.length ? `<h2 class="gl-bus-h">Otra respuesta rápida</h2><ul class="gl-lista gl-bus-lista">${B.rap.map(x => itemBus(x, true)).join('')}</ul>` : '')
    + (B.res.length ? `<ul id="bus-lista" class="gl-lista gl-bus-lista">${B.res.map(x => itemBus(x)).join('')}</ul>` : '')
    + (B.hay ? `<p class="gl-bus-mas"><button id="bus-mas" class="gl-btn gl-btn--sec" type="button" data-clic="verMasBus">Ver más resultados</button></p>` : '');
}
function buscarEnviar(e) {
  e.preventDefault();
  clearTimeout(buscarEnviar.t);
  buscarCon($('#bus-q').value);
}
function buscarCon(v) {
  const antes = rutaActual();
  V.bus.q = String(v || '').slice(0, 100);
  const ahora = rutaActual();
  if (ahora !== antes) history[antes === '/buscar/' ? 'pushState' : 'replaceState'](null, '', ahora);
  lanzarBusqueda(); pintarBusqueda();
}
function vBuscar() {
  if (typeof PRERENDER === 'undefined') { if (busQ().length >= 2) lanzarBusqueda(); else precargarBuscador(); }
  return `<div class="gl-v gl-buscar"><div class="gl-cab"><h2 class="gl-display">Buscar en Galera</h2></div>
    <div class="gl-bus-cab"><img class="folio-img" src="/img/folio.svg" alt="" width="48" height="54"><p class="gl-baja"><b>Folio te ayuda a buscar.</b> Si escribís algo concreto, como «cuándo rindo Corrección de Estilo», «horarios de Marketing Editorial» o «próximo feriado», responde primero con los datos de Galera y su fuente, y debajo van los resultados de siempre. No usa inteligencia artificial: si no sabe, lo dice. Lo que escribís no sale de tu navegador.</p></div>
    <form class="gl-barra gl-bus-form" role="search" data-envia="buscarEnviar" data-envia-a="[{&quot;e&quot;:1}]"><label class="gl-busca" for="bus-q"><span class="gl-rotulo">Qué querés encontrar</span><input id="bus-q" name="q" maxlength="100" type="search" enterkeyhint="search" autocomplete="off" placeholder="correlativas, final, gramaje…" value="${esc(V.bus.q)}" data-entra="busTipeo" data-entra-a="[{&quot;v&quot;:1}]"></label><button class="gl-btn" type="submit">Buscar</button></form>
    <p id="bus-estado" class="gl-baja" role="status">${esc(textoEstadoBus())}</p>
    <div id="bus-res" tabindex="-1">${cuerpoBusqueda()}</div></div>`;
}
