// Galera: pantallas de Horarios y Calendario (grilla, sugeridas, comisiones propias, bloqueos, vista de mes y exportar .ics).
// Va en el grupo «horarios» de MARCO.carga (tools/armar.py), después de horarios.js y mesas.js: app.js lo baja recién al
// abrir una de esas dos pantallas, y el service worker lo guarda con el núcleo sin conexión.
// En app.js quedan las piezas que también usan otras pantallas o compartir.js (hor, oferta, comisiones, elegidas,
// nombreMateria, listaSemana, misFechas, repasos, descargar). Al nivel superior solo hay declaraciones.
'use strict';
// ¿La materia (o la opción de una electiva) de esta comisión ya figura como aprobada en Mi carrera?
function yaAprobada(id) {
  return D.plan.materias.some(m => (E.materias[m.id] || {}).estado === 'aprobada' && (m.id === id || (m.opciones || []).some(o => o.id === id && E.materias[m.id].opcion === id)));
}
function vHorarios() {
  const h = hor(), of = oferta(), C = comisiones();
  const disponibles = [...new Set(C.map(c => c.materia))];
  const sel = elegidas(), ch = Horarios.choques(sel), r = Horarios.resumen(sel, h.bloqueos);
  // Con los horarios confirmados, la oferta y los avisos se pliegan en un resumen: queda a la vista solo la semana.
  const listo = h.listo && sel.length > 0;
  const out = [];
  const diasChoque = [...new Set(ch.map(x => Horarios.DIAS[x.dia].toLowerCase()))];
  out.push(`<div class="gl-cab"><h2 class="gl-display">Horarios</h2><span class="gl-crece"></span>${ch.length ? `<span class="gl-hchoque"><i aria-hidden="true"></i>${ch.length === 1 ? '1 superposición' : ch.length + ' superposiciones'}: ${diasChoque.join(', ')}</span>` : ''}</div>
    <p class="gl-bajada">Marcá las materias que querés cursar y mirá cómo quedan en la semana. Si dos se pisan, aparecen con rayas rojas.</p>
    <div class="gl-flex gl-oferta">${D.ofertasMeta.length > 1 ? `<select class="gl-sel" aria-label="Cuatrimestre" data-cambio="cambiarOferta" data-cambio-a="[{&quot;v&quot;:1}]">${D.ofertasMeta.map(o => `<option value="${o.id}" ${o.id === V.oferta ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select>` : `<p class="gl-t3 gl-sin-inicial">${esc(of.nombre)}</p>`}</div>`);
  const enChoqueMat = new Set(ch.flatMap(x => [x.a.materia, x.b.materia]));
  const lado = [], centro = [], resto = [];
  if (!listo) {
  if (of.nota && !of.comisiones.length) out.push(`<div class="gl-tarjeta gl-chico">${esc(of.nota)}</div>`);
  if (of.fuente) out.push(`<p class="gl-chico">Oferta publicada por la Facultad${of.actualizado ? ', cargada el ' + fmt(of.actualizado) : ''}. <a href="${urlSegura(of.fuente)}" target="_blank" rel="noopener">Ver la planilla original</a>. Puede haber cambios de último momento.</p>`);
  if (of.idiomas) out.push(`<p class="gl-chico">Los idiomas (inglés, francés, alemán, italiano y portugués) los publica el Departamento de Lenguas Modernas${of.idiomas.actualizado ? ', cargados el ' + fmt(of.idiomas.actualizado) : ''}. <a href="${urlSegura(of.idiomas.fuente)}" target="_blank" rel="noopener">Ver el blog del Departamento</a>. Se inscriben por SUIGA, en «Otras materias, seminarios e idiomas».</p>`);
  }

  // Columna lateral: qué materias (o el resumen, con los horarios confirmados).
  if (listo) lado.push(vListo(sel, of));
  else {
  lado.push(`<p class="gl-rotulo">Qué querés cursar</p>`);
  // Las que ya aprobaste no aparecen, salvo que las pidas o ya las hayas elegido. Los seminarios van aparte, plegados.
  const ocultas = disponibles.filter(id => yaAprobada(id) && h.materias.indexOf(id) < 0);
  const visibles = V.verAprobadas ? disponibles : disponibles.filter(id => ocultas.indexOf(id) < 0);
  const opcionMat = id => `<label class="gl-elige-m ${h.materias.indexOf(id) >= 0 && enChoqueMat.has(id) ? 'gl-elige-m--mal' : ''}">
      <input type="checkbox" data-f="q${esc(id)}" ${h.materias.indexOf(id) >= 0 ? 'checked' : ''} data-cambio="quieroCursar" data-cambio-a="[${arg(id)},{&quot;c&quot;:1}]"><span>${esc(nombreMateria(id))}${yaAprobada(id) ? ' <small>(aprobada)</small>' : ''}</span></label>`;
  const sems = visibles.filter(id => extra(id)), mats = visibles.filter(id => !extra(id));
  const semAbierto = V.verSem || sems.some(id => h.materias.indexOf(id) >= 0);
  lado.push(disponibles.length ? `<div class="gl-eligen">${mats.map(opcionMat).join('')}</div>
    ${sems.length ? `<details class="gl-sems" ${semAbierto ? 'open' : ''} data-abre="vFijar" data-abre-a="[&quot;verSem&quot;,{&quot;o&quot;:1}]"><summary>Seminarios y PST <span class="gl-chip">${sems.length}</span></summary><div class="gl-eligen">${sems.map(opcionMat).join('')}</div></details>` : ''}
    ${ocultas.length ? `<p class="gl-chico">${V.verAprobadas ? 'Se muestran también las que ya aprobaste.' : `No muestro ${ocultas.length === 1 ? 'una materia que ya aprobaste' : ocultas.length + ' materias que ya aprobaste'}.`}
      <button class="gl-enlace" data-clic="vAlt" data-clic-a="[&quot;verAprobadas&quot;]">${V.verAprobadas ? 'Ocultarlas' : 'Mostrarlas'}</button></p>` : ''}`
    : '<p class="gl-chico">No hay horarios cargados para este cuatrimestre. Cargá los de tus materias con «Cargar un horario a mano».</p>');
  lado.push(`<button class="gl-btn gl-btn--sec gl-btn--c" type="button" data-clic="horarioPropio">+ Cargar un horario a mano</button>`);
  }

  // Columna central: la semana y, debajo, las comisiones.
  if (ch.length) centro.push(`<div class="gl-aviso" role="alert"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19zM12 10v4.5M12 17.2v.1"/></svg><div><b>${ch.length === 1 ? 'Hay una superposición' : 'Hay ' + ch.length + ' superposiciones'}</b>
    ${ch.map(x => `<div class="gl-chico">${Horarios.DIAS[x.dia]} ${x.desde}-${x.hasta}: ${esc(siglaMateria(x.a.materia))} (${esc(x.a.tipo)}) con ${esc(siglaMateria(x.b.materia))} (${esc(x.b.tipo)})</div>`).join('')}</div></div>`);
  if (r.enBloqueo) centro.push(`<div class="gl-aviso" role="alert"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19zM12 10v4.5M12 17.2v.1"/></svg><div><b>Se pisa con un horario en que no podés</b> <span class="gl-chico">(${Math.round(r.enBloqueo / 60 * 10) / 10} h)</span></div></div>`);
  if (sel.length) centro.push(`<p class="gl-chico">${r.dias.length} ${r.dias.length === 1 ? 'día' : 'días'} por semana (${r.dias.map(d => Horarios.DIAS[d].toLowerCase()).join(', ')}) · ${Math.round(r.clase / 60 * 10) / 10} h de clase${r.huecos ? ' · ' + Math.round(r.huecos / 60 * 10) / 10 + ' h de huecos' : ''}</p>`);
  centro.push(diasSemana(sel, h.bloqueos, ch) + grilla(sel, h.bloqueos, ch));
  if (sel.length) centro.push(`<details class="gl-hlista"><summary>Ver la semana como lista</summary>${listaSemana(sel)}</details>`);
  if (!listo && h.materias.length) {
    resto.push(`<div class="gl-sec"><h2 class="gl-t2">Elegí comisiones</h2><span class="botones"><button class="gl-btn gl-btn--ter gl-btn--c" data-clic="bloqueo">Horario en que no puedo</button><button class="gl-btn gl-btn--c" data-clic="sugerir">Sugerir combinaciones</button></span></div>
      <p class="gl-chico">Para sugerir, tengo en cuenta los horarios en que no podés${h.bloqueos.length ? ` (cargaste ${h.bloqueos.length})` : ''}. <label class="gl-chico"><input type="checkbox" class="" ${h.sinSabado ? 'checked' : ''} data-cambio="sinSabado" data-cambio-a="[{&quot;c&quot;:1},false]"> Evitar sábados</label></p>`);
    if (V.sugeridas) resto.push(vSugeridas());
    Horarios.grupos(h.materias, C).forEach(g => {
      const clave = g.materia + '|' + g.tipo;
      resto.push(`<div class="gl-tarjeta gl-hcom"><div class="gl-hcomh"><b>${esc(nombreMateria(g.materia))}</b><span class="gl-chip">${esc(g.tipo)}</span></div>
        ${g.opciones.map(c => `<label class="gl-com"><input type="radio" data-f="r${esc(c.id)}" name="${esc(clave)}" ${h.elegidas[clave] === c.id ? 'checked' : ''} data-cambio="elegirComision" data-cambio-a="[${arg(clave)},${arg(c.id)}]">
          <span class="gl-crece"><b>${esc(c.nombre || 'Única')}</b> · ${c.bloques.map(b => Horarios.DIAS[b.dia] + ' ' + b.desde + '-' + b.hasta).join(' y ')}
          <span class="gl-chico">${[c.docente, c.aula, c.modalidad].filter(Boolean).map(esc).join(' · ')}${c.propia ? ' · cargado por vos' : ''}</span></span>
          ${c.propia ? `<button class="gl-btn gl-btn--ter gl-btn--c" data-clic="borrarPropia" data-clic-a="[${arg(c.id)}]" data-clic-pd aria-label="Borrar este horario">Quitar</button>` : ''}</label>`).join('')}</div>`);
    });
    if (sel.length) resto.push(`<div class="gl-flex"><span class="gl-chico">Se guarda solo. Cuando termines, plegá la oferta y quedate con tu semana.</span>
      <button class="gl-btn" data-clic="horariosListos">Listo, guardar mis horarios</button></div>`);
  } else {
    resto.push(`<div><button class="gl-btn gl-btn--ter gl-btn--c" data-clic="bloqueo">Horario en que no puedo</button></div>`);
  }
  const p = sel.length && periodoDe(V.oferta);
  if (p) resto.push(`<div class="gl-tarjeta gl-flex"><span class="gl-crece gl-chico">Llevá estas clases a Google Calendar u otro calendario: se repiten cada semana del ${fmt(p.desde)} al ${fmt(p.hasta)}${feriadosEn(p).length ? ', sin los feriados' : ''}.</span>
    <button class="gl-btn gl-btn--sec gl-btn--c" data-clic="ayudaCalendario">Llevar a mi calendario</button></div>`);
  if (h.materias.length) resto.push(`<div class="gl-tarjeta gl-flex"><span class="gl-crece gl-chico">Pasale al grupo lo que vas a cursar${sel.length ? ' y tu semana: una imagen para las historias o un link que se abre solo para mirar' : ''}.</span>
    <button class="gl-btn gl-btn--sec gl-btn--c" data-clic="abrirQueCursar">Qué voy a cursar</button>${sel.length ? '<button class="gl-btn gl-btn--sec gl-btn--c" data-clic="imagenSemana">Mi semana en imagen</button><button class="gl-btn gl-btn--sec gl-btn--c" data-clic="linkSemana">Link para mirar</button>' : ''}</div>`);
  if (h.bloqueos.length) resto.push(`<p class="gl-chico">No puedo: ${h.bloqueos.map((b, i) => `${esc(b.t || '')} ${Horarios.DIAS[b.dia].toLowerCase()} ${b.desde}-${b.hasta} <button class="gl-enlace" data-clic="borrarBloqueo" data-clic-a="[${ja(i)}]">quitar</button>`).join(' · ')}</p>`);
  out.push(`<div class="gl-hcols"><aside class="gl-hside" aria-label="Materias">${lado.join('')}</aside><section class="gl-hmain" aria-label="Tu semana"><div class="gl-hsem">${centro.join('')}</div><div class="gl-hrest">${resto.join('')}</div></section></div>`);
  return `<div class="gl-hor">${out.join('')}</div>`;
}
function vListo(sel, of) {
  const h = hor(), por = {};
  sel.forEach(c => { (por[c.materia] ??= []).push(c); });
  return `<div class="gl-tarjeta"><div class="gl-flex"><b>Tus horarios están guardados</b><span class="gl-crece"></span>
      <button class="gl-btn gl-btn--ter gl-btn--c" data-clic="editarHorarios">Cambiar materias o comisiones</button></div>
    <ul class="gl-resumen">${Object.keys(por).map(m => `<li><b>${esc(nombreMateria(m))}</b>
      <span class="gl-chico">${por[m].map(c => esc(c.tipo) + (c.nombre ? ' ' + esc(c.nombre) : '')).join(' · ')}</span></li>`).join('')}</ul>
    ${h.materias.length > Object.keys(por).length ? `<p class="gl-chico">Hay materias marcadas sin comisión elegida.</p>` : ''}
    ${of.fuente ? `<p class="gl-chico">Oferta${of.actualizado ? ' del ' + fmt(of.actualizado) : ''}, sujeta a cambios: <a href="${urlSegura(of.fuente)}" target="_blank" rel="noopener">planilla de la Facultad</a>.</p>` : ''}</div>`;
}
function horariosListos() {
  const h = hor(), faltan = Horarios.grupos(h.materias, comisiones()).filter(g => !h.elegidas[g.materia + '|' + g.tipo]);
  if (faltan.length) return aviso('Te falta elegir: ' + faltan.map(g => siglaMateria(g.materia) + ' (' + g.tipo.toLowerCase() + ')').join(', '));
  h.listo = true; V.sugeridas = null; guardar(); render(); window.scrollTo(0, 0); aviso('Horarios guardados'); invitarLuego('horarios', 3500);
}
function editarHorarios() { hor().listo = false; guardar(); render(); }
function grilla(sel, bloqueos, ch) {
  const todos = sel.flatMap(c => c.bloques).concat(bloqueos);
  let desde = 8 * 60, hasta = 22 * 60;
  if (todos.length) { desde = Math.min(desde, ...todos.map(b => Math.floor(Horarios.min(b.desde) / 60) * 60)); hasta = Math.max(hasta, ...todos.map(b => Math.ceil(Horarios.min(b.hasta) / 60) * 60)); }
  const PX = 44 / 60, alto = (hasta - desde) * PX;
  const enChoque = new Set(ch.flatMap(x => [x.a.id, x.b.id]));
  const horas = []; for (let m = desde; m < hasta; m += 60) horas.push(m);
  const pos = b => `top:${(Horarios.min(b.desde) - desde) * PX}px;height:${(Horarios.min(b.hasta) - Horarios.min(b.desde)) * PX - 2}px`;
  const col = d => `<div class="gl-scol" data-est="height:${alto}px">
    ${bloqueos.filter(b => b.dia === d).map(b => `<div class="gl-bq gl-bq--bloq" data-est="${pos(b)}"><span>${esc(b.t || 'No puedo')}</span><span class="gl-bh">${b.desde} – ${b.hasta}</span></div>`).join('')}
    ${sel.flatMap(c => c.bloques.filter(b => b.dia === d).map(b => `<div class="gl-bq ${enChoque.has(c.id) ? 'gl-bq--choque' : ''}" title="${esc(nombreMateria(c.materia))} · ${esc(c.tipo)} ${esc(c.nombre || '')}" data-est="${pos(b)}">
      <span>${esc(nombreMateria(c.materia))}</span><span class="gl-bh">${b.desde} – ${b.hasta} · ${esc(c.tipo.toLowerCase())}${c.aula ? ' · ' + esc(c.aula) : ''}</span></div>`)).join('')}</div>`;
  return `<div class="gl-sem" aria-hidden="true"><div class="gl-sdia"></div>${[1, 2, 3, 4, 5, 6].map(d => `<div class="gl-sdia">${Horarios.DIAS[d].slice(0, 3)}</div>`).join('')}
    <div class="gl-shoras" data-est="height:${alto}px">${horas.filter(m => (m / 60) % 2 === 0).map(m => `<span class="gl-shora" data-est="top:${(m - desde) * PX}px">${String(m / 60).padStart(2, '0')}</span>`).join('')}</div>
    ${[1, 2, 3, 4, 5, 6].map(col).join('')}</div>`;
}
// Celular: el día elegido, con sus clases en bloques (la grilla de la semana queda para pantallas anchas).
function diasSemana(sel, bloqueos, ch) {
  const clases = d => sel.flatMap(c => c.bloques.filter(b => b.dia === d).map(b => ({ c, b }))).sort((x, y) => Horarios.min(x.b.desde) - Horarios.min(y.b.desde));
  let d = V.hdia;
  if (!d) { const hoy = new Date().getDay(); d = hoy >= 1 && hoy <= 6 && clases(hoy).length ? hoy : [1, 2, 3, 4, 5, 6].find(x => clases(x).length) || 1; }
  const enChoque = new Set(ch.flatMap(x => [x.a.id, x.b.id])), delDia = clases(d), pisa = ch.filter(x => x.dia === d);
  const bq = bloqueos.filter(b => b.dia === d);
  return `<div class="gl-hdia"><div class="gl-dias" role="group" aria-label="Día">${[1, 2, 3, 4, 5, 6].map(n => `<button type="button" class="${n === d ? 'on' : ''}" aria-pressed="${n === d}" aria-label="${Horarios.DIAS[n]}" data-clic="vAsig" data-clic-a="[&quot;hdia&quot;,${ja(n)}]">${'LMXJVS'[n - 1]}</button>`).join('')}</div>
    ${pisa.length ? `<div class="gl-aviso" role="alert"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19zM12 10v4.5M12 17.2v.1"/></svg><div>${pisa.map(x => `Se pisan ${esc(siglaMateria(x.a.materia))} y ${esc(siglaMateria(x.b.materia))} el ${Horarios.DIAS[d].toLowerCase()} de ${x.desde} a ${x.hasta}.`).join(' ')}</div></div>` : ''}
    ${delDia.map(({ c, b }) => `<div class="gl-blk ${enChoque.has(c.id) ? 'gl-blk--mal' : ''}"><b>${esc(nombreMateria(c.materia))}</b><span class="gl-chico">${b.desde} a ${b.hasta}${c.aula ? ' · ' + esc(c.aula) : c.modalidad ? ' · ' + esc(c.modalidad.toLowerCase()) : ''}</span>
      <span class="gl-chip ${enChoque.has(c.id) ? 'gl-chip--mal' : ''}">${enChoque.has(c.id) ? 'Superposición' : esc(c.tipo) + (c.nombre ? ' ' + esc(c.nombre) : '')}</span></div>`).join('')}
    ${bq.map(b => `<div class="gl-blk gl-blk--bloq"><b>${esc(b.t || 'No puedo')}</b><span class="gl-chico">${b.desde} a ${b.hasta}</span></div>`).join('')}
    ${delDia.length || bq.length ? '' : `<p class="gl-chico">${sel.length ? 'Ese día no tenés clases.' : 'Todavía no elegiste comisiones.'}</p>`}</div>`;
}
async function cambiarOferta(id) {
  V.oferta = id; V.sugeridas = null;
  if (!D.ofertas.some(o => o.id === id)) {
    const m = D.ofertasMeta.find(o => o.id === id);
    try { D.ofertas.push(await conIdiomas(await json(m.archivo))); } catch (e) { aviso('No se pudo cargar ese cuatrimestre. Revisá la conexión y probá de nuevo.'); }
  }
  render();
}
function quieroCursar(id, si) { const h = hor(); h.materias = h.materias.filter(x => x !== id); if (si) h.materias.push(id); V.sugeridas = null; guardar(); render(); }
function elegirComision(clave, id) { hor().elegidas[clave] = id; guardar(); render(); }
function sugerir() {
  const h = hor();
  V.sugeridas = Horarios.sugerir(h.materias, comisiones(), { bloqueos: h.bloqueos, sinSabado: h.sinSabado }, 5);
  render();
}
function vSugeridas() {
  const s = V.sugeridas, h = hor();
  if (!s.combinaciones.length) return '<div class="gl-tarjeta">No hay comisiones para combinar.</div>';
  return `<div class="gl-tarjeta"><div class="gl-flex"><b class="gl-crece">Las mejores combinaciones</b>
    <label class="gl-chico"><input type="checkbox" class="" ${h.sinSabado ? 'checked' : ''} data-cambio="sinSabado" data-cambio-a="[{&quot;c&quot;:1},true]"> Evitar sábados</label>
    <button class="gl-btn gl-btn--ter gl-btn--c" data-clic="vAsig" data-clic-a="[&quot;sugeridas&quot;,null]">Cerrar</button></div>
    <p class="gl-chico">${s.recortado ? 'Revisé una parte de las' : 'Revisé las'} ${s.total.toLocaleString('es-AR')} combinaciones posibles${s.sinChoques ? ' y me quedé con las que no tienen superposiciones' : '; ninguna está libre de superposiciones'}. Primero evito superposiciones, después tus horarios ocupados, y después busco menos días y menos huecos.</p>
    ${s.combinaciones.map((c, i) => `<div class="gl-sug ${i === 0 && !c.choques.length ? 'gl-sug--mejor' : ''}"><div class="gl-flex"><span class="gl-crece">
      ${c.choques.length ? `<span class="gl-chip gl-chip--mal">${c.choques.length} superposición${c.choques.length > 1 ? 'es' : ''}</span>` : '<span class="gl-chip gl-chip--ok">Sin superposiciones</span>'}
      ${c.resumen.enBloqueo ? '<span class="gl-chip gl-chip--aviso">pisa un horario ocupado</span>' : ''}
      <span class="gl-chip">${c.resumen.dias.length} días</span> <span class="gl-chip">${Math.round(c.resumen.huecos / 60 * 10) / 10} h de huecos</span>
      <span class="gl-chico">${c.comisiones.map(x => esc(siglaMateria(x.materia)) + ' ' + esc(x.tipo.slice(0, 1)) + (x.nombre ? ' ' + esc(x.nombre) : '') + ': ' + x.bloques.map(b => Horarios.DIAS[b.dia].slice(0, 2) + ' ' + b.desde).join('+')).join(' · ')}</span></span>
      <button class="gl-btn gl-btn--c" data-clic="usarSugerida" data-clic-a="[${ja(i)}]">Usar esta</button></div></div>`).join('')}</div>`;
}
function usarSugerida(i) { const h = hor(); V.sugeridas.combinaciones[i].comisiones.forEach(c => { h.elegidas[c.materia + '|' + c.tipo] = c.id; }); V.sugeridas = null; guardar(); render(); aviso('Combinación aplicada'); }
const opcionesDia = d => [1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === d ? 'selected' : ''}>${Horarios.DIAS[n]}</option>`).join('');
function horarioPropio() {
  const planOps = D.plan.materias.flatMap(m => m.opciones && m.opciones.some(o => o.codigo) ? m.opciones.filter(o => o.codigo).map(o => [o.id, o.nombre]) : [[m.id, m.nombre]]);
  abrir(cab('Cargar un horario') + `<div class="gl-campo"><label for="h-m">Materia</label><select id="h-m">${planOps.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('')}<option value="__otra">Otra (escribila abajo)</option></select></div>
    <div class="gl-campo"><label for="h-otra">Nombre, si no está en la lista</label><input id="h-otra" maxlength="120" autocomplete="off"></div>
    <div class="gl-campos"><div class="gl-campo"><label for="h-t">Tipo</label><select id="h-t"><option>Teórico</option><option>Práctico</option><option>Teórico-práctico</option></select></div>
      <div class="gl-campo"><label for="h-c">Comisión</label><input id="h-c" maxlength="20" placeholder="Ej.: 2" autocomplete="off"></div></div>
    <div class="gl-campos gl-campos--3"><div class="gl-campo"><label for="h-d">Día</label><select id="h-d">${opcionesDia(1)}</select></div><div class="gl-campo"><label for="h-a">Desde</label><input type="time" id="h-a" value="19:00" step="900"></div><div class="gl-campo"><label for="h-b">Hasta</label><input type="time" id="h-b" value="21:00" step="900"></div></div>
    <div class="gl-campos"><div class="gl-campo"><label for="h-doc">Docente (opcional)</label><input id="h-doc" maxlength="120" autocomplete="off"></div><div class="gl-campo"><label for="h-aula">Aula o modalidad (opcional)</label><input id="h-aula" maxlength="60" autocomplete="off"></div></div>
    <p class="gl-chico">Si la comisión cursa dos días, cargala dos veces con el mismo número de comisión: se juntan solas.</p>
    <div class="botones"><button class="gl-btn" data-clic="guardarPropio">Agregar</button><button class="gl-btn gl-btn--ter" data-clic="cerrar">Cancelar</button></div>`);
}
function guardarPropio() {
  const a = val('h-a'), b = val('h-b');
  if (!a || !b || Horarios.min(b) <= Horarios.min(a)) return aviso('La hora de fin es antes que la de inicio');
  let m = val('h-m');
  if (m === '__otra') { m = val('h-otra').replace(/\|/g, '/').slice(0, 120); if (!m) return aviso('Escribí el nombre de la materia'); }
  const h = hor(), tipo = val('h-t'), nombre = val('h-c'), bloque = { dia: Number(val('h-d')), desde: a, hasta: b };
  const igual = h.propias.find(c => c.materia === m && c.tipo === tipo && (c.nombre || '') === nombre);
  if (igual) igual.bloques.push(bloque);
  else h.propias.push({ id: 'p' + uid(), materia: m, tipo, nombre, docente: val('h-doc'), aula: val('h-aula'), bloques: [bloque], propia: true });
  if (h.materias.indexOf(m) < 0) h.materias.push(m);
  const c = igual || h.propias[h.propias.length - 1];
  if (!h.elegidas[m + '|' + tipo]) h.elegidas[m + '|' + tipo] = c.id;
  guardar(); cerrar(); render(); aviso('Horario agregado');
}
function borrarPropia(id) { const h = hor(); h.propias = h.propias.filter(c => c.id !== id); Object.keys(h.elegidas).forEach(k => { if (h.elegidas[k] === id) delete h.elegidas[k]; }); guardar(); render(); }
function bloqueo() {
  abrir(cab('Horario en que no puedo') + `<p class="gl-chico">Trabajo, otra cursada, lo que sea. Se tiene en cuenta al sugerir combinaciones.</p>
    <div class="gl-campo"><label for="b-t">Qué es (opcional)</label><input id="b-t" maxlength="40" placeholder="Trabajo" autocomplete="off"></div>
    <div class="gl-campos gl-campos--3"><div class="gl-campo"><label for="b-d">Día</label><select id="b-d"><option value="0">Lunes a viernes</option>${opcionesDia(0)}</select></div>
      <div class="gl-campo"><label for="b-a">Desde</label><input type="time" id="b-a" value="09:00" step="900"></div><div class="gl-campo"><label for="b-b">Hasta</label><input type="time" id="b-b" value="18:00" step="900"></div></div>
    <div class="botones"><button class="gl-btn" data-clic="guardarBloqueo">Agregar</button><button class="gl-btn gl-btn--ter" data-clic="cerrar">Cancelar</button></div>`);
}
function guardarBloqueo() {
  const a = val('b-a'), b = val('b-b'), d = Number(val('b-d'));
  if (!a || !b || Horarios.min(b) <= Horarios.min(a)) return aviso('La hora de fin es antes que la de inicio');
  (d ? [d] : [1, 2, 3, 4, 5]).forEach(dia => hor().bloqueos.push({ dia, desde: a, hasta: b, t: val('b-t') }));
  V.sugeridas = null; guardar(); cerrar(); render();
}
function borrarBloqueo(i) { hor().bloqueos.splice(i, 1); V.sugeridas = null; guardar(); render(); }

function calCab(extra) { return `<div class="gl-cab"><h2 class="gl-display">Calendario</h2><span class="gl-crece"></span>${extra || ''}</div>`; }
function vCalendario() { return `<div class="gl-calx">${vCalendarioIn()}</div>`; }
function vCalendarioIn() {
  const c = D.calendario, t = hoy();
  // De las mesas publicadas, al calendario van solo las de las materias que tenés regulares o en curso.
  const mias = D.plan.materias.filter(m => ['regular', 'cursando'].indexOf((E.materias[m.id] || {}).estado) >= 0)
    .flatMap(m => mesasDe(m).map(x => ({ t: 'Mesa de ' + nombreDe(m) + (x.aula ? ' (aula ' + x.aula + ')' : ''), tipo: 'mesa', desde: x.fecha, hasta: x.fecha, hora: x.hora, materia: m.id })))
    .concat((typeof mesasElegidas === 'function' ? mesasElegidas() : []).map(x => ({ t: 'Mesa de ' + nombreMesa(x) + (x.aula ? ' (aula ' + x.aula + ')' : ''), tipo: 'mesa', desde: x.fecha, hasta: x.fecha, hora: x.hora, materia: materiaDelPlan(x.materia) })))
    .filter((e, i, a) => a.findIndex(o => o.desde === e.desde && o.hora === e.hora && (o.materia || o.t) === (e.materia || e.t)) === i);
  const fer = (c.feriados || []).map(f => ({ t: f.t, tipo: 'feriado', desde: f.fecha, hasta: f.fecha }));
  const todos = c.eventos.concat(fer, misFechas(), mias, repasos()).sort((a, b) => a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0);
  // Filtro: "Mis fechas" son las que cargaste, las mesas de tus materias y los repasos; "Oficial" es el calendario de la Facultad y los feriados.
  const MIO = ['mio', 'mesa', 'repaso'], filtro = V.calFiltro || 'todo';
  const visibles = todos.filter(e => filtro === 'todo' || (filtro === 'mias') === (MIO.indexOf(e.tipo) >= 0));
  const futuros = visibles.filter(e => e.hasta >= t), pasados = visibles.filter(e => e.hasta < t);
  const periodo = c.periodos.find(p => p.desde <= t && p.hasta >= t);
  const chip = { examen: ['gl-chip--mal', 'Exámenes'], inscripcion: ['', 'Inscripción'], cursada: ['gl-chip--ok', 'Cursada'], tramite: ['gl-chip--aviso', 'Trámite'], info: ['gl-chip--neutro', 'Info'], mio: ['gl-chip--aviso', 'Tuyo'], mesa: ['gl-chip--mal', 'Mesa'], feriado: ['gl-chip--aviso', 'Feriado'], repaso: ['', 'Repaso'], especial: ['gl-chip--aviso', 'Feriado'] };
  const turnos = typeof panelMesas === 'function' ? panelMesas() : ''; // mesas.js (bajo demanda, con horarios.js)
  const fila = e => { const enCurso = e.desde <= t && e.hasta >= t; return `<div class="gl-ev ${enCurso ? 'hoy' : ''} ${e.hasta < t ? 'gl-pasado' : ''}"><div class="gl-cuando">${fmtRango(e.desde, e.hasta)}</div>
    <div class="gl-crece">${e.res ? `${esc(e.t)}: <button class="gl-enlace" data-clic="empezarPractica" data-clic-a="[${arg(e.res)}]">practicar ${RONDA} preguntas</button>` : e.materia ? `<button class="gl-enlace" data-clic="abrirMateria" data-clic-a="[${arg(e.materia)}]">${esc(e.t)}</button>` : esc(e.t)}${e.hora ? ' · ' + esc(e.hora) + ' h' : ''}${enCurso && e.desde !== e.hasta ? ' <span class="gl-chico">(en curso)</span>' : ''}</div>
    <span class="gl-chip ${(chip[e.tipo] || chip.info)[0]}">${(chip[e.tipo] || chip.info)[1]}</span></div>`; };
  let semana = '';
  if (periodo) { const n = Math.floor((fecha(t) - fecha(periodo.desde)) / 6048e5) + 1, tot = Math.ceil((fecha(periodo.hasta) - fecha(periodo.desde)) / 6048e5); semana = `<div class="gl-tarjeta"><p class="gl-cuerpo"><b>${esc(periodo.nombre)}</b>: semana ${n} de ${tot}</p><div class="gl-barra-p"><i data-est="width:${Math.round(n * 100 / tot)}%;background:var(--tinta)"></i></div></div>`; }
  if ((V.calVista || 'mes') === 'mes') return calMes(todos, t, semana, turnos);
  return `${calCab()}${semana}<div class="gl-sec"><h2 class="gl-t2">Lo que viene</h2><span class="gl-flex">${V.oferta && E.horarios[V.oferta] && elegidas().length && periodoDe(V.oferta) ? '<button class="gl-btn gl-btn--sec gl-btn--c" data-clic="ayudaCalendario">Llevar mi cursada al calendario</button>' : ''}${misFechas().length ? '<button class="gl-btn gl-btn--sec gl-btn--c" data-clic="exportarIcs">Llevar mis fechas al calendario (.ics)</button>' : ''}</span></div>
    <div class="gl-flex">${calVistaSeg()}<div class="gl-seg" role="group" aria-label="Qué fechas ver">${[['todo', 'Todo'], ['mias', 'Mis fechas'], ['oficial', 'Oficial']].map(([k, n]) => `<button class="${filtro === k ? 'on' : ''}" aria-pressed="${filtro === k}" data-clic="vAsig" data-clic-a="[&quot;calFiltro&quot;,${arg(k)}]">${n}</button>`).join('')}</div>
      <span class="gl-crece"></span><button class="gl-btn gl-btn--ter gl-btn--c" data-clic="ir" data-clic-a="[${arg('links')}]">Cómo inscribirse y trámites</button></div>
    <p class="gl-chico">Calendario académico ${c.anio} de la Facultad más tus parciales y finales (se cargan desde cada materia, en Mi carrera). ${esc(c.nota)}
      ${repasos().length ? 'Antes de cada parcial o final de una materia con resumen, te sugiero tres repasos cortos: una semana, tres días y un día antes.' : ''}</p>
    <div class="gl-tarjeta">${futuros.map(fila).join('') || '<p class="gl-chico">' + (filtro === 'mias' ? 'Todavía no cargaste fechas propias: se suman desde cada materia, en Mi carrera.' : 'No queda nada en el calendario de este año.') + '</p>'}</div>
    ${turnos}
    ${pasados.length ? `<button class="gl-btn gl-btn--ter gl-btn--c" data-clic="vAlt" data-clic-a="[&quot;verPasados&quot;]">${V.verPasados ? 'Ocultar' : 'Ver'} lo que ya pasó (${pasados.length})</button>${V.verPasados ? `<div class="gl-tarjeta">${pasados.map(fila).join('')}</div>` : ''}` : ''}
    ${c.consultado ? `<p class="gl-chico">Calendario cotejado con la <a href="${urlSegura(c.fuente.url)}" target="_blank" rel="noopener">Secretaría Académica</a> el ${fmt(c.consultado)}. Los feriados salen de argentina.gob.ar y se actualizan solos (incluye los de la Ciudad, donde está la Facultad).</p>` : ''}`;
}
// Calendario en vista de mes (lienzo): filtros por tipo a un costado, cuadrícula y «Lo que viene» en la columna derecha.
const CAL_GRUPOS = [['fechas', 'Parciales e inscripciones', ['inscripcion', 'cursada', 'tramite', 'info', 'mio', 'repaso']], ['mesas', 'Mesas de examen', ['mesa', 'examen']], ['feriados', 'Feriados', ['feriado', 'especial']]];
const calGrupo = tipo => (CAL_GRUPOS.find(g => g[2].indexOf(tipo) >= 0) || CAL_GRUPOS[0])[0];
const calMarca = tipo => ({ mesas: 'r', feriados: 's' })[calGrupo(tipo)] || '';
function calVistaSeg() { const v = V.calVista || 'mes'; return `<div class="gl-seg" role="group" aria-label="Vista">${[['mes', 'Mes'], ['lista', 'Lista']].map(([k, n]) => `<button type="button" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-clic="vAsig" data-clic-a="[&quot;calVista&quot;,${arg(k)}]">${n}</button>`).join('')}</div>`; }
function calMover(d) {
  const [y, m] = (V.calMes || hoy().slice(0, 7)).split('-').map(Number), n = new Date(y, m - 1 + d, 1);
  V.calMes = iso(n).slice(0, 7); render();
}
function calMes(todos, t, previo, turnos) {
  const mes = V.calMes || t.slice(0, 7), [y, m] = mes.split('-').map(Number), ocultos = V.calOcultos || [];
  const soloMias = V.calFiltro === 'mias';
  const MIO = ['mio', 'mesa', 'repaso'];
  const vis = todos.filter(e => ocultos.indexOf(calGrupo(e.tipo)) < 0 && (!soloMias || MIO.indexOf(e.tipo) >= 0));
  const porDia = {};
  vis.forEach(e => { [e.desde, e.hasta].filter((x, i, a) => a.indexOf(x) === i).forEach(d => { (porDia[d] ??= []).push(e); }); });
  const primero = new Date(y, m - 1, 1), vacios = (primero.getDay() + 6) % 7, dias = new Date(y, m, 0).getDate();
  const celdas = [];
  for (let i = 0; i < vacios; i++) celdas.push('<div class="gl-cal-cel vacia" aria-hidden="true"></div>');
  for (let d = 1; d <= dias; d++) {
    const k = mes + '-' + String(d).padStart(2, '0'), ev = porDia[k] || [];
    celdas.push(`<div class="gl-cal-cel ${k === t ? 'hoy' : ''}" role="group" aria-label="${d} de ${MESES_LARGOS[m - 1].toLowerCase()}${k === t ? ', hoy' : ''}${ev.length ? ': ' + ev.length + (ev.length === 1 ? ' evento' : ' eventos') : ''}"><b>${d}</b>${ev.slice(0, 3).map(e => `<span class="gl-cal-ev"><i class="gl-cal-pt ${calMarca(e.tipo)}" aria-hidden="true"></i><span>${esc(e.t)}</span></span>`).join('')}${ev.length > 3 ? `<span class="gl-chico">+${ev.length - 3} más</span>` : ''}</div>`);
  }
  const prox = vis.filter(e => e.hasta >= t).slice(0, 5);
  const opc = (g, n) => { const on = ocultos.indexOf(g) < 0; return `<button type="button" class="gl-cal-opt ${on ? 'on' : ''}" aria-pressed="${on}" data-clic="calAlternar" data-clic-a="[${arg(g)}]"><i class="gl-cal-ck ${on ? 'on' : ''}" aria-hidden="true"></i>${n}</button>`; };
  const ag = e => { const d = fecha(e.desde); return `<div class="gl-cal-ag"><div class="gl-cal-fe"><b>${d.getDate()}</b>${MESES[d.getMonth()].toUpperCase()}</div><div><span>${esc(e.t)}</span><span class="gl-chico">${[e.hasta !== e.desde && 'hasta el ' + fmt(e.hasta), e.hora && e.hora + ' h'].filter(Boolean).join(' · ') || ({ mesas: 'Mesa de examen', feriados: 'Feriado' })[calGrupo(e.tipo)] || 'Fecha'}</span></div></div>`; };
  const ref = (c, n) => `<span class="gl-flex"><i class="gl-cal-pt ${c}" aria-hidden="true"></i>${n}</span>`;
  return `${calCab(`${V.oferta && E.horarios[V.oferta] && elegidas().length && periodoDe(V.oferta) ? '<button class="gl-btn gl-btn--sec gl-btn--c" data-clic="ayudaCalendario">Llevar mi cursada al calendario</button>' : ''}`)}${previo}
    <p class="gl-chico">Calendario académico ${D.calendario.anio} de la Facultad, tus fechas, las mesas de tus materias y los feriados de Argentina. Los marcadores dicen qué hay cada día.</p>
    <div class="gl-cal-pag"><aside class="gl-cal-lado" aria-label="Filtros"><div class="gl-rotulo">Qué mostrar</div>${CAL_GRUPOS.map(g => opc(g[0], g[1])).join('')}
      <button type="button" class="gl-cal-opt ${soloMias ? 'on' : ''}" aria-pressed="${soloMias}" data-clic="vAsig" data-clic-a="[&quot;calFiltro&quot;,${arg(soloMias ? 'todo' : 'mias')}]"><i class="gl-cal-ck ${soloMias ? 'on' : ''}" aria-hidden="true"></i>Solo mis fechas</button>
      <div class="gl-rotulo">Referencias</div><div class="gl-cal-ref gl-chico">${ref('', 'Parcial o inscripción')}${ref('r', 'Mesa de examen')}${ref('s', 'Feriado')}</div></aside>
    <section class="gl-cal-mes" aria-label="Mes"><div class="gl-flex gl-cal-nav">${calVistaSeg()}<span class="gl-crece"></span>
      <button class="gl-btn gl-btn--sec gl-btn--c" type="button" aria-label="Mes anterior" data-clic="calMover" data-clic-a="[-1]">‹</button><b class="gl-cal-tit">${MESES_LARGOS[m - 1]} ${y}</b><button class="gl-btn gl-btn--sec gl-btn--c" type="button" aria-label="Mes siguiente" data-clic="calMover" data-clic-a="[1]">›</button>${mes !== t.slice(0, 7) ? '<button class="gl-btn gl-btn--ter gl-btn--c" type="button" data-clic="vAsig" data-clic-a="[&quot;calMes&quot;,null]">Hoy</button>' : ''}</div>
      <div class="gl-cal-grilla">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<div class="gl-cal-dia" aria-hidden="true">${x}</div>`).join('')}${celdas.join('')}</div>
      <p class="gl-chico">Los feriados de Argentina salen de argentina.gob.ar.</p></section>
    <aside class="gl-cal-rail" aria-label="Lo que viene"><div class="gl-rotulo">Lo que viene</div>${prox.map(ag).join('') || '<p class="gl-chico">No queda nada con estos filtros.</p>'}
      <p><button class="gl-btn gl-btn--sec" data-clic="vAsig" data-clic-a="[&quot;calVista&quot;,${arg('lista')}]">Ver todo en lista</button></p></aside></div>${turnos}`;
}
function calAlternar(g) { const o = V.calOcultos = V.calOcultos || [], i = o.indexOf(g); if (i >= 0) o.splice(i, 1); else o.push(g); render(); }
function exportarIcs() {
  const evs = misFechas().map((e, i) => ({ uid: 'galera-fecha-' + i + '-' + e.desde.replace(/-/g, '') + '@galera.com.ar', t: e.t, fecha: e.desde, desde: /^\d\d?:\d\d$/.test(e.hora || '') ? e.hora.padStart(5, '0') : '' }));
  descargar('mis-fechas-galera.ics', Horarios.ics(evs, hoy()), 'text/calendar');
}
// La cursada elegida en Horarios, como clases que se repiten cada semana entre el inicio y el fin del cuatrimestre
// (según el calendario académico) y sin los feriados que trae el calendario.
function periodoDe(id) { return ((D.calendario || {}).periodos || []).find(p => p.id.toLowerCase() === String(id).toLowerCase()) || null; }
function feriadosEn(p) { return ((D.calendario || {}).feriados || []).filter(f => f.fecha >= p.desde && f.fecha <= p.hasta); }
function exportarCursada() {
  const p = periodoDe(V.oferta), sel = elegidas();
  if (!p) return aviso('Todavía no tengo las fechas de este cuatrimestre');
  if (!sel.length) return aviso('Elegí primero tus comisiones');
  const fer = feriadosEn(p), clases = Horarios.clases(sel, p, fer.map(f => f.fecha));
  const evs = clases.map(x => ({
    uid: 'galera-clase-' + V.oferta + '-' + x.c.id + '-' + x.i + '@galera.com.ar',
    t: nombreMateria(x.c.materia) + ' (' + x.c.tipo.toLowerCase() + (x.c.nombre ? ' ' + x.c.nombre : '') + ')',
    fecha: x.primera, desde: x.b.desde, hasta: x.b.hasta, ultima: x.ultima, sin: x.sin,
    lugar: x.c.aula ? 'Aula ' + x.c.aula : x.c.modalidad || '',
    nota: [x.c.docente && 'Docente: ' + x.c.docente, p.nombre + ': del ' + fmt(p.desde) + ' al ' + fmt(p.hasta) + '.',
      x.sin.length ? 'Sin clase: ' + x.sin.map(s => fmt(s) + ' (' + fer.find(f => f.fecha === s).t + ')').join(', ') + '.' : '',
      'Horarios sujetos a cambios: confirmá en la planilla de la Facultad. Armado con Galera, galera.com.ar/'].filter(Boolean).join('\n')
  }));
  descargar('galera-' + V.oferta.toLowerCase() + '.ics', Horarios.ics(evs, hoy()), 'text/calendar');
  aviso(evs.length === 1 ? 'Se bajó 1 clase semanal' : 'Se bajaron ' + evs.length + ' clases semanales');
}
function ayudaCalendario() {
  abrir(cab('Llevar la cursada a tu calendario') + `<p>Se baja un archivo <b>.ics</b> con cada clase como evento que se repite todas las semanas, desde el primer día del cuatrimestre hasta el último, sin los feriados.</p>
    <p><b>Google Calendar</b>: desde la compu, en calendar.google.com, ⚙ Configuración → Importar y exportar → Importar, y elegí el archivo. Conviene crear antes un calendario aparte (por ejemplo, «Facultad»): si después cambiás de comisión, lo borrás entero y volvés a importar.</p>
    <p><b>iPhone o Mac</b>: abrí el archivo y tocá «Agregar todo». <b>Outlook</b>: Agregar calendario → Cargar desde archivo.</p>
    <p class="chico tenue">El archivo se arma en tu navegador: no pasa por ningún servidor.</p>
    <div class="fila"><span class="crece"></span><button class="btn" data-clic="exportarCerrar">📅 Bajar el archivo</button></div>`);
}

