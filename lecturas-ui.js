// Galera: pantalla de los Mapas de lectura (/lecturas/): mapas, tramos, obras marcadas como leídas y póster A3.
// Va en el grupo «lecturas» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarLecturas, mapaLectura y tituloMapa (los usa el título de la pestaña) y ajustarPoster (corre en cada render). Al nivel superior solo hay declaraciones.
'use strict';
const enCursiva = s => esc(s).replace(/\*([^*]+)\*/g, '<i>$1</i>');
const lecturasHechas = m => { const h = E.lecturas[m.id] || {}; return m.obras.filter(o => h[o.num]).length; };
const avanceLecturas = (m, vivo) => {
  const n = lecturasHechas(m), N = m.obras.length;
  return `<div class="gl-lec-av" data-pagefind-ignore><span class="gl-chico gl-num"${vivo ? ' role="status"' : ''}>${n} de ${N} leídas</span><span class="gl-barra-p" aria-hidden="true"><i data-est="width:${Math.round(n / N * 100)}%"></i></span></div>`;
};
const titularesMapa = m => m.catedras.map(c => c.titular).join(' y ');
function marcarLectura(id, n) {
  const m = mapaLectura(id);
  if (!m || !m.obras.some(o => o.num === n)) return;
  const h = E.lecturas[id] = E.lecturas[id] || {};
  if (h[n]) { delete h[n]; if (!Object.keys(h).length) delete E.lecturas[id]; }
  else { h[n] = true; medir('marcar_lectura', { item_id: id + '/' + n }); }
  guardar(); render();
}
function tarjetaObra(m, o) {
  const hecha = !!(E.lecturas[m.id] || {})[o.num], idt = 'lec-' + m.id + '-' + o.num;
  const titulo = o.pieza ? `«${esc(o.titulo)}»` : `<i>${esc(o.titulo)}</i>`;
  const cat = m.catedras.length > 1 && o.catedras ? (o.catedras.length > 1 ? 'Cátedras ' : 'Cátedra ') + esc(o.catedras) : '';
  const libre = o.url ? `<a class="gl-enlace" href="${urlSegura(o.url)}" target="_blank" rel="noopener">Leer en ${esc(o.fuente || 'una edición libre')} (se abre aparte)</a>`
    : `<span class="gl-chico gl-lec-sin">${o.derechos === 'derechos vigentes' ? 'Derechos vigentes' : 'Sin edición libre encontrada'}</span>`;
  const teoria = (o.teoria || []).length ? `<div class="gl-lec-ts"><span class="gl-chico">Para acompañar:</span>${o.teoria.map(x => `<a class="gl-lec-t" href="#teoria-${esc(x)}">${esc(x)}</a>`).join('')}</div>` : '';
  return `<li><article class="gl-tarjeta gl-lec-obra${hecha ? ' gl-lec-hecha' : ''}" id="${idt}">
    <div class="gl-lec-cab"><span class="gl-lec-casillero" aria-hidden="true"></span><span class="gl-lec-n gl-num">${esc(o.num)}</span>
      <span class="gl-chip gl-chip--neutro">${esc(o.genero)}</span><span class="gl-chip ${o.derechos === 'derechos vigentes' ? 'gl-chip--aviso' : 'gl-chip--ok'}">${esc(o.derechos)}</span></div>
    <h3 class="gl-lec-t3" id="${idt}-t">${titulo}</h3>
    <p class="gl-chico gl-lec-meta">${esc(o.autor)} · ${esc(o.anio)}${cat ? ' · ' + cat : ''}</p>
    ${o.desc ? `<p class="gl-lec-desc">${enCursiva(o.desc)}</p>` : ''}
    ${teoria}${libre}
    <button class="gl-btn ${hecha ? '' : 'gl-btn--sec'} gl-lec-marca" type="button" data-f="${idt}" aria-pressed="${hecha}" aria-describedby="${idt}-t" data-clic="marcarLectura" data-clic-a="[${arg(m.id)},${arg(o.num)}]">${hecha ? 'Leída' : 'Marcar como leída'}</button>
  </article></li>`;
}
function hilosMapa(m) {
  const varios = m.catedras.length > 1;
  return `<section class="gl-lec-sec" aria-labelledby="lec-hilos"><h2 class="gl-t2" id="lec-hilos">${varios ? 'El hilo de cada cátedra' : 'El hilo del programa'}</h2>
    <div class="gl-lec-hilos${varios ? ' gl-lec-hilos--2' : ''}">${m.catedras.map(c => `<div class="gl-lec-hilo">
      <p class="gl-lec-rot">${c.letra ? 'Cátedra ' + esc(c.letra) + ' · ' : ''}${esc(c.titular)}</p>
      <h3 class="gl-t3">${esc(c.hilo.titulo)}</h3>
      <p class="gl-chico">${esc(m.materia)} · ${esc(c.cuatrimestre)}</p>
      <p class="gl-lec-resumen">${enCursiva(c.hilo.resumen)}</p>
      <ul class="gl-lec-unidades">${c.hilo.unidades.map(u => `<li><span class="gl-num">Unidad ${esc(u.num)}</span> ${esc(u.titulo)}</li>`).join('')}</ul>
      <a class="gl-enlace" href="${urlSegura(c.programa_url)}" target="_blank" rel="noopener">Programa 2026 en PDF (copia de Galera)</a>
      <p class="gl-chico gl-lec-copia">Es la copia del programa que publicó el Departamento de Letras; su sitio cambió y los enlaces de origen ya no andan. <a class="gl-enlace" href="https://letras.filo.uba.ar/programacion-2c" target="_blank" rel="noopener">Programación del Departamento</a></p></div>`).join('')}</div></section>`;
}
function teoriaMapa(m) {
  return `<section class="gl-lec-sec" id="teoria" aria-labelledby="lec-teoria"><h2 class="gl-t2" id="lec-teoria">Teoría para acompañar</h2>
    <p class="gl-baja">Artículos y capítulos de crítica que las cátedras proponen junto a las obras. Cada número (T1, T2…) enlaza desde las lecturas que acompaña.</p>
    <ol class="gl-lista gl-lec-teoria">${m.teoria.map(x => `<li id="teoria-${esc(x.n)}"><span class="gl-lec-tn gl-num">${esc(x.n)}</span><div><b>«${esc(x.titulo)}»</b>
      <span class="gl-chico">${esc(x.autor)}${x.donde ? ' · ' + esc(x.donde) : ''}${m.catedras.length > 1 && x.catedras ? ' · Cátedra ' + esc(x.catedras) : ''}</span>
      ${x.obras ? `<span class="gl-chico">Lecturas: ${esc(x.obras)}</span>` : ''}</div></li>`).join('')}</ol></section>`;
}
function vLecturas() {
  if (!D.lecturas) { cargarLecturas(); return '<div class="gl-v"><p class="gl-vacio" role="status">Cargando los mapas…</p></div>'; }
  const L = D.lecturas.mapas;
  if (!L.length) return '<div class="gl-v"><p class="gl-vacio" role="alert">No se pudieron cargar los mapas. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>';
  const aviso = '<p class="gl-lec-aviso" role="note"><b>No es un canon oficial:</b> es lo que estas cátedras ponen a leer en 2026. Los programas cambian de un año a otro.</p>';
  if (!V.lec) return `<div class="gl-v gl-lec">
    <div class="gl-cab"><h2 class="gl-display">Mapas de lectura</h2></div>
    <p class="gl-baja">Qué se lee en la carrera de Letras (FFyL, UBA), materia por materia. Cada mapa ordena las lecturas de un programa por tramos, muestra la teoría que las acompaña y te dice cuáles están en dominio público y dónde leerlas. Podés marcar las que ya leíste.</p>
    ${aviso}
    <ul class="gl-rejilla gl-rejilla--3 gl-lec-indice">${L.map(m => `<li><a class="gl-tarjeta gl-lec-mapa" href="/lecturas/${esc(m.id)}/">
      <h3 class="gl-t3">${esc(m.titulo)}</h3><span class="gl-chico">${esc(m.materia)} · ${esc(titularesMapa(m))}</span>
      <p class="gl-lec-baja">${esc(m.bajada)}</p><span class="gl-chico gl-num">${m.obras.length} lecturas</span>${avanceLecturas(m)}</a></li>`).join('')}</ul></div>`;
  const m = mapaLectura(V.lec);
  if (m && V.pos) return vPoster(m);
  if (!m) return '<div class="gl-v gl-lec"><p class="gl-vacio" role="alert">No encontré ese mapa. <a class="gl-enlace" href="/lecturas/">Ver todos los mapas</a></p></div>';
  return `<div class="gl-v gl-lec gl-lec-pag">
    <p class="gl-chico gl-m4 gl-lec-fuera"><a class="gl-enlace" href="/lecturas/">← Todos los mapas</a></p>
    <div class="gl-cab"><h2 class="gl-t1">${esc(m.titulo)}</h2><span class="gl-crece"></span>
      <a class="gl-btn gl-btn--sec gl-lec-fuera" href="/lecturas/${esc(m.id)}/poster/">Ver el póster</a></div>
    <p class="gl-baja">${esc(m.bajada)}</p>
    ${aviso}
    ${avanceLecturas(m, true)}
    <div class="gl-lec-hilosw">${hilosMapa(m)}</div>
    <section class="gl-lec-sec" aria-labelledby="lec-lecturas"><h2 class="gl-t2" id="lec-lecturas">Las lecturas</h2>
      <p class="gl-baja">${esc(m.nota_tramos)}</p>
      ${m.tramos.map(t => `<section class="gl-lec-tramo" aria-labelledby="tramo-${esc(t.num)}"><h3 class="gl-t3" id="tramo-${esc(t.num)}"><span class="gl-lec-tn gl-num">${esc(t.num)}</span> ${esc(t.nombre)}</h3>
        <ul class="gl-rejilla gl-rejilla--3">${m.obras.filter(o => o.tramo === t.num).map(o => tarjetaObra(m, o)).join('')}</ul></section>`).join('')}</section>
    ${teoriaMapa(m)}
  </div>`;
}
const gotica = (t, cl) => `<span class="lp-got${cl ? ' ' + cl : ''}">${esc(t.charAt(0))}</span>${esc(t.slice(1))}`;
function tarjetaPoster(m, o, hecha) {
  const P = m.poster, xix = m.catedras.length > 1;
  const cats = xix ? esc(o.catedras.replace(/ y /g, ' ')) : '', ts = esc((o.teoria || []).join(' '));
  const pie = xix ? `<span class="lp-cat"><b>${cats}</b> <span>${ts}</span></span>` : `<span class="lp-cat"><span>${ts}</span></span>`;
  return `<button class="lp-obra${hecha ? ' lp-leida' : ''}" type="button" data-f="lp-${esc(o.num)}" aria-pressed="${hecha}" aria-label="${esc(o.num + '. ' + o.poster.titulo + ', de ' + o.poster.autor + (hecha ? '. Leída' : '. Sin leer'))}" data-clic="marcarLectura" data-clic-a="[${arg(m.id)},${arg(o.num)}]">
    <span class="lp-tj lp-tj${P.alto}"><span class="lp-n"><span>${esc(o.num)}</span><span class="lp-tr">${esc(o.tramo)}</span></span>
      <span class="lp-ti">${esc(o.poster.titulo)}</span><span class="lp-au">${esc(o.poster.autor)}</span><span class="lp-an">${esc(o.poster.anio)}</span>
      <span class="lp-pie">${pie}<span class="lp-cas" aria-hidden="true">${hecha ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 L5 9.2 L10 3" fill="none" stroke="#0671E0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>' : ''}</span></span></span></button>`;
}
function vPoster(m) {
  const P = m.poster, xix = m.catedras.length > 1, hechas = E.lecturas[m.id] || {}, n = lecturasHechas(m);
  const cab = xix ? `<div class="lp-fila lp-tramos"><div class="lp-tr-l">${P.tramos.map(([a, b]) => `<span><b>${esc(a)}</b> ${esc(b)}</span>`).join('')}</div>
      <div class="lp-cats">${m.catedras.map(c => `<span><b class="lp-letra">${esc(c.letra)}</b> ${esc(c.titular)}</span>`).join('')}</div></div>`
    : `<section class="lp-hilo lp-hilo${P.pad}"><div class="lp-hilo-t"><h2 class="lp-h2">${gotica('El hilo del programa')}</h2><p>${enCursiva(P.hilo)}</p></div>
      <div class="lp-unid">${P.hilo_unidades.map(([a, b]) => `<span><b>${esc(a)}</b> ${esc(b)}</span>`).join('')}</div></section>`;
  const t = x => `<div><b>${esc(x.n)}</b> ${esc(x.autor_corto)}, <i>${esc(x.titulo_corto)}</i> <span>${xix ? '· ' + esc(x.cat_poster) + ' ' : ''}→ ${esc(x.obras_poster)}</span></div>`;
  return `<div class="gl-v gl-lec gl-lec-poster">
    <p class="gl-chico gl-m4 gl-lp-fuera"><a class="gl-enlace" href="/lecturas/${esc(m.id)}/">← Volver al mapa</a></p>
    <p class="gl-lec-aviso gl-lp-fuera" role="note">Pensado para imprimir en A3 (29,7 × 42 cm). En A4 sale reducido.</p>
    <div class="gl-lp-acc gl-lp-fuera"><button class="gl-btn" type="button" data-clic="imprimir" data-clic-a="[${arg('lecturas/' + m.id + '/poster')}]">Imprimir</button>
      <a class="gl-btn gl-btn--sec" href="/lecturas/${esc(m.id)}/">Volver al mapa</a></div>
    <div class="lp-esc"><div class="lp-hoja">
      <header class="lp-cab"><div class="lp-cab-i"><div class="lp-logo"><span>g</span>alera</div>
        <h1 class="lp-h1">${gotica('Mapa de lectura')}</h1><div class="lp-sub">${esc(P.subtitulo)}</div></div>
        <div class="lp-cab-d"><div class="lp-baja">${esc(P.bajada)}</div><div class="lp-cuenta"><span class="lp-cn" role="status">${n}</span><span class="lp-cl">de ${m.obras.length} leídas</span></div></div></header>
      ${cab}
      <div class="lp-grilla">${m.obras.map(o => tarjetaPoster(m, o, !!hechas[o.num])).join('')}</div>
      <section class="lp-carril"><div class="lp-carril-c"><h2 class="lp-h2 lp-h2g">${gotica('Carril de teoría')}</h2><span>${esc(P.nota_teoria)}</span></div>
        <div class="lp-t4">${m.teoria.map(t).join('')}</div></section>
      <footer class="lp-pie-h"><span>${esc(P.pie)}</span><span class="lp-web"><span>g</span>alera.com.ar</span></footer>
    </div></div></div>`;
}
