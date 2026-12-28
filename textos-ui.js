// Galera: tablero de la bibliografía (/textos/): qué textos están resumidos, cuáles en proceso y cuáles faltan, materia por materia.
// Va en el grupo «textos» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla. Datos: datos/textos.json (lo arma resumenes.py de 104).
// En app.js quedan cargarTextos y mailTexto (lo comparte «¿Qué textos faltan?» de Resúmenes). Al nivel superior solo hay declaraciones.
'use strict';
const TX_EST = { r: ['Resumido', 'gl-chip--ok'], p: ['En proceso', ''], f: ['Falta', 'gl-chip--aviso'] };
const txCuenta = L => ({ n: L.length, r: L.filter(x => x[2] === 'r').length, p: L.filter(x => x[2] === 'p').length, f: L.filter(x => x[2] === 'f').length });
const txPct = (a, n) => n ? Math.round(a / n * 100) : 0;
const txBarra = c => `<span class="gl-barra-p gl-tx-barra" aria-hidden="true"><i data-est="width:${c.n ? c.r / c.n * 100 : 0}%"></i><i class="proc" data-est="width:${c.n ? c.p / c.n * 100 : 0}%"></i></span>`;
// Los textos que pasan el filtro, con su lugar en la lista original (lo usa «Tengo este texto»). Primero los que faltan.
function textosDe(m) {
  const q = sinTildes(V.tx.q).trim();
  return m.textos.map((x, i) => [x, i]).filter(([x]) => (!V.tx.est || x[2] === V.tx.est) && (!q || sinTildes(x[1]).indexOf(q) >= 0))
    .sort((a, b) => 'fpr'.indexOf(a[0][2]) - 'fpr'.indexOf(b[0][2]) || a[1] - b[1]);
}
function textosLista() {
  const abre = V.tx.q.trim().length > 2 || !!V.tx.mat;
  let hay = 0;
  const filas = D.textos.materias.map((m, mi) => {
    if (V.tx.mat && m.id !== V.tx.mat) return '';
    const L = textosDe(m), c = txCuenta(m.textos);
    hay += L.length;
    if (!L.length) return '';
    return `<li><details${abre ? ' open' : ''}><summary><h2 class="gl-cob-nom">${esc(m.nombre)}</h2>
      <span class="meta gl-num">${c.r} de ${c.n} resumidos${c.p ? ` · ${c.p} en proceso` : ''} · ${c.f ? `falta${c.f === 1 ? '' : 'n'} ${c.f}` : 'no falta ninguno'}</span>${txBarra(c)}</summary>
      <ul class="gl-faltan">${L.map(([x, i]) => `<li class="gl-tx-fila"><span><span class="gl-chip ${TX_EST[x[2]][1]}">${TX_EST[x[2]][0]}</span></span>
        <div>${x[0] ? `<span class="gl-num">${esc(x[0])}</span> · ` : ''}${esc(x[1])}${x[2] === 'f' ? `<div><button class="gl-enlace" type="button" data-clic="txMandar" data-clic-a="[${ja(mi)},${ja(i)}]">Tengo este texto</button></div>` : ''}</div></li>`).join('')}</ul></details></li>`;
  }).join('');
  return `<p class="gl-cuenta" aria-live="polite">${hay} texto${hay === 1 ? '' : 's'}</p>${hay ? `<ul class="gl-cob-lista">${filas}</ul>` : '<p class="gl-vacio">No hay textos con ese filtro.</p>'}`;
}
function vTextos() {
  if (!D.textos) { cargarTextos(); return '<div class="gl-v"><p class="gl-vacio" role="status">Cargando los textos…</p></div>'; }
  if (!D.textos.materias.length) return '<div class="gl-v"><p class="gl-vacio" role="alert">No se pudo cargar la lista. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>';
  const M = D.textos.materias, c = txCuenta(M.flatMap(m => m.textos));
  const filtro = (k, t, n) => `<button type="button" aria-pressed="${V.tx.est === k}" data-f="tx-${k || 'todos'}" data-clic="vAsig" data-clic-a="[&quot;tx.est&quot;,${arg(k)},true]">${t} (${n})</button>`;
  return `<div class="gl-v gl-tx"><div class="gl-cab"><h1 class="gl-display">¿Qué textos faltan?</h1><span class="gl-crece"></span><button class="gl-btn" type="button" data-clic="txCompartir">Compartir</button></div>
    <p class="gl-baja">Estoy resumiendo la bibliografía obligatoria de Edición (FFyL, UBA), materia por materia. Acá se ve cuánto está hecho y qué PDF faltan. Si tenés alguno, mandámelo y lo sumo.</p>
    <section class="gl-tarjeta gl-m32" aria-label="Avance total"><p class="gl-chico"><b class="gl-t1 gl-num">${txPct(c.r, c.n)} %</b>&nbsp; resumido: ${c.r} de ${c.n} textos</p>${txBarra(c)}
      <ul class="gl-faltan"><li><span class="gl-chip gl-chip--ok">Resumido</span> ${c.r}: el resumen ya está publicado.</li><li><span class="gl-chip">En proceso</span> ${c.p}: tengo el texto y falta publicar el resumen.</li><li><span class="gl-chip gl-chip--aviso">Falta</span> ${c.f}: no tengo el PDF.</li></ul></section>
    <div class="gl-tarjeta gl-m16"><b>Cómo mandarme un texto</b><span class="gl-chico">Tocá «Tengo este texto»: se abre un mail con la cita ya escrita, y ahí adjuntás el PDF, las fotos o el link. También podés escribirme a <a href="mailto:${CONTACTO}">${CONTACTO}</a>. Lo uso solo para armar los resúmenes: la bibliografía no se publica.</span></div>
    <div class="gl-barra gl-m32"><label class="gl-busca" for="tx-q"><span class="gl-rotulo">Buscar por autor o título</span>
        <input id="tx-q" type="search" maxlength="100" autocomplete="off" placeholder="Chartier, colofón…" value="${esc(V.tx.q)}" data-entra="txBuscar" data-entra-a="[{&quot;v&quot;:1}]"></label>
      <label class="gl-campo-sel"><span class="gl-rotulo">Materia</span><select id="tx-mat" data-cambio="vAsig" data-cambio-a="[&quot;tx.mat&quot;,{&quot;v&quot;:1},true]"><option value="">Todas las materias</option>${M.map(m => `<option value="${esc(m.id)}" ${V.tx.mat === m.id ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></label></div>
    <div class="gl-m16"><div class="gl-filtros" role="group" aria-label="Estado">${filtro('', 'Todos', c.n)}${filtro('f', 'Faltan', c.f)}${filtro('p', 'En proceso', c.p)}${filtro('r', 'Resumidos', c.r)}</div></div>
    <div id="tx-lista" class="gl-m16">${textosLista()}</div></div>`;
}
function txMandar(mi, i) {
  const m = D.textos && D.textos.materias[mi], x = m && m.textos[i];
  if (x) mailTexto(m.id, m.nombre, x[0], x[1]);
}
