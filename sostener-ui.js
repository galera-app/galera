// Galera: pantalla «Cómo ayudar» (/sostener/): horas, costos, plan público, mecenas y quienes colaboraron.
// Va en el grupo «sostener» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarSostener y lo del plan que también lee Novedades (planBreve). Al nivel superior solo hay declaraciones.
'use strict';
const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const horasTxt = h => String(h).replace('.', ',') + (Number(h) === 1 ? ' hora' : ' horas');
const HOLA = 'hola@galera.com.ar', HISTORIAL_GH = 'https://github.com/galera-app/galera/commits/main';
function sostenerHoras(H) {
  if (!H || typeof H.horas_totales !== 'number') return '<p class="gl-chico">Las horas no se pudieron cargar ahora. Probá de nuevo más tarde.</p>';
  const sub = `de trabajo desde el ${fmtLarga(H.primer_commit)}, en ${H.sesiones} sesiones. Actualizado el ${fmtLarga(H.generado)}.`;
  const nota = `Cómo se cuenta: se toman todos los cambios que se guardaron en Galera y se juntan en sesiones (si entre un cambio y el siguiente pasaron menos de dos horas, es la misma sesión). A cada sesión se le suman 30 minutos de arranque. Es una estimación, y cualquiera puede verificarla en el <a href="${HISTORIAL_GH}" target="_blank" rel="noopener">historial público</a>.`;
  return `<p class="gl-cifra">${esc(horasTxt(H.horas_totales))}</p><p>${esc(sub)}</p><p class="gl-chico">${nota}</p>`;
}
function sostenerCostos(C) {
  if (!C || !Array.isArray(C.items)) return '<p class="gl-chico">Los costos no se pudieron cargar ahora.</p>';
  const nota = n => n ? ` <span class="gl-chico">${esc(n[0].toUpperCase() + n.slice(1))}.</span>` : '';
  return `<ul class="gl-renglones">${C.items.map(i => `<li><span>${esc(i.t)}${nota(i.nota)}</span><b>${i.monto == null ? 'a calcular' : esc(i.monto)}</b></li>`).join('')}</ul>
    ${C.actualizado ? `<p class="gl-chico">Actualizado el ${esc(fmtLarga(C.actualizado))}.</p>` : ''}`;
}
function sostenerPlan(P) {
  if (!P || !Array.isArray(P.etapas)) return '';
  const fila = i => { const [t, c] = ESTADO_PLAN[i.estado] || ESTADO_PLAN.planeado; return `<li><div><b>${esc(i.t)}</b><p>${esc(i.d)}</p></div><span class="${c}">${t}</span></li>`; };
  const listos = planItems(P).filter(i => i.estado === 'listo');
  return `<h2 id="plan">Qué se viene</h2><p>Esto es lo que tengo en el plan. Con tu ayuda llego más rápido; el orden puede cambiar según lo que me pidan.</p>` +
    P.etapas.map(e => { const L = (e.items || []).filter(i => i.estado !== 'listo'); return L.length ? `<h3>${esc(e.t)}</h3><ul class="gl-plan">${L.map(fila).join('')}</ul>` : ''; }).join('') +
    (listos.length ? `<details class="gl-plan-listos"><summary>Ya salió (${listos.length})</summary><ul class="gl-plan">${listos.map(fila).join('')}</ul></details>` : '');
}
function sostenerMecenas(M) {
  const L = M && Array.isArray(M.mecenas) ? M.mecenas : [];
  if (!L.length) return `<div class="gl-mecenas"><b>Todavía no hay mecenas.</b><p>Acá van a figurar quienes apoyen a Galera con un aporte y quieran que se sepa. Nadie figura sin que lo pida. Si hacés un aporte y querés estar, escribime a <a href="mailto:${HOLA}">${HOLA}</a> con el nombre que prefieras.</p></div>`;
  return `<p>Estas personas apoyaron a Galera y aceptaron figurar acá. Gracias.</p><ul class="gl-mecenas-lista">${L.map(m => {
    const [a, mes] = String(m.desde || '').split('-'), nombre = m.enlace ? `<a href="${urlSegura(m.enlace)}" target="_blank" rel="noopener">${esc(m.nombre)}</a>` : esc(m.nombre);
    return `<li>${nombre}${a && MESES_ES[Number(mes) - 1] ? `<small>Desde ${MESES_ES[Number(mes) - 1]} de ${esc(a)}</small>` : ''}</li>`;
  }).join('')}</ul><p class="gl-chico">Si querés figurar, escribime a <a href="mailto:${HOLA}">${HOLA}</a> con el nombre que quieras que aparezca.</p>`;
}
// Quienes respondieron preguntas frecuentes y firmaron (la firma sale de datos/preguntas.json: no hay otra lista que mantener).
function sostenerColaboradores(P) {
  const n = {};
  ((P && P.temas) || []).forEach(t => t.preguntas.forEach(p => { if (p.firma) n[p.firma] = (n[p.firma] || 0) + 1; }));
  const L = Object.keys(n).sort((a, b) => a.localeCompare(b, 'es'));
  const sumar = '<a href="/preguntas/?ver=sin-responder">preguntas sin responder</a>';
  if (!L.length) return `<div class="gl-mecenas"><b>Todavía no hay colaboraciones firmadas.</b><p>Si sabés la respuesta de alguna de las ${sumar}, contala. Si firmás, tu nombre aparece acá y debajo de la respuesta.</p></div>`;
  return `<p>Estas personas respondieron preguntas frecuentes y firmaron su respuesta. Gracias.</p><ul class="gl-mecenas-lista">${L.map(x => `<li>${esc(x)}${n[x] > 1 ? `<small>${n[x]} respuestas</small>` : ''}</li>`).join('')}</ul><p class="gl-chico">Podés sumarte desde las ${sumar}.</p>`;
}
function vSostener() {
  if (!D.sostener) { cargarSostener(); return '<p class="cargando">Cargando…</p>'; }
  const S = D.sostener, fila = (t, v) => `<div class="gl-donar"><span class="gl-chico">${t}</span><code>${esc(v)}</code><button class="gl-btn gl-btn--sec" type="button" data-clic="copiar" data-clic-a="[${arg(v)}]">Copiar</button></div>`;
  const mensual = APORTES.length ? `<div class="gl-tarjeta"><h3>Aporte mensual</h3><p>Se cobra solo cada mes por Mercado Pago, y lo cancelás cuando quieras.</p>
        ${APORTES.map((x, i) => `<a class="gl-btn${i ? ' gl-btn--sec' : ''}" href="${urlSegura(x.url)}" target="_blank" rel="noopener" ${dAcc('aporteClic', String(i + 1))}>Aportar ${pesos(x.monto)} por mes</a>`).join('')}
        <p class="gl-chico">Galera no ve tu tarjeta: el pago queda en Mercado Pago. La baja se hace desde Mercado Pago; para cambiar de monto, das de baja este y elegís otro. Si algo falla, escribime a <a href="mailto:${HOLA}">${HOLA}</a>.</p>
        <p class="gl-chico">¿Ya te sumaste? <button class="gl-enlace" type="button" ${dAcc('elegirMecenas', '')}>Elegí tu tarjeta</button></p></div>` : '';
  // En el celular el riel queda al final de la página: los montos van también como links acá, en «Con plata».
  const montos = APORTES.map((x, i) => `<a href="${urlSegura(x.url)}" target="_blank" rel="noopener" ${dAcc('aporteClic', String(i + 1))}>${pesos(x.monto)} por mes</a>`).join(', ').replace(/, ([^,]*)$/, ' o $1');
  return `<div class="gl-v gl-sost"><div class="gl-cab"><h1 class="gl-display">Cómo ayudar</h1></div>
    <p class="gl-baja">Galera es gratis, no pide cuenta y no tiene publicidad. Acá está cuánto trabajo lleva, qué cuesta y cómo ayudar.</p>
    <div class="gl-doc gl-doc--izq"><div class="gl-principal">
      <span class="gl-retrato" role="img" aria-label="Retrato de Fidel Chaves hecho de letras: el texto que cuenta de dónde sale el nombre de Galera."></span>
      <p class="gl-lead">Galera la hago yo, ${esc(MARCO.marca.firma)}, en mi tiempo libre. No pide registro ni vende datos: lo que cargás queda en tu dispositivo.</p>
      <h2 id="horas">Horas de trabajo</h2>${sostenerHoras(S.horas)}
      <h2 id="costos">Qué cuesta</h2>${sostenerCostos(S.costos)}
      <p>Con más apoyo podría pagar un plan superior de Claude y avanzar más frentes por semana.</p>
      <h2 id="ayudar">Trabajar conmigo y colaborar</h2><p>Hay tres maneras de ayudar. Todas son opcionales.</p>
      <ul class="gl-formas">
        <li><b>Con plata</b><p>${APORTES.length ? `Un aporte mensual por Mercado Pago, que es lo que más ayuda porque permite planificar: ${montos}. O un` : 'Un'} aporte único, del monto que quieras, por <a href="${urlSegura(DONAR.cafecito)}" target="_blank" rel="noopener" ${dAcc('aporteClic', 'unico')}>Cafecito</a> o por transferencia al alias <b>${esc(DONAR.alias)}</b>, sin comisión. Los datos para copiar están a un costado.</p></li>
        <li><b>Con tiempo</b><p>Avisame de un error, sugerime lo que falta o mandame tus apuntes para sumarlos: los reviso a mano antes de publicarlos. Se hace desde «Contame qué falta» o por mail.</p></li>
        <li><b>Un proyecto en común</b><p>Si tenés un proyecto editorial en el que pueda sumar con corrección, redacción o armado de contenidos, contame. Escribime a <a href="mailto:${HOLA}">${HOLA}</a>.</p></li></ul>
      <h2 id="mecenas">Mecenas</h2>${sostenerMecenas(S.mecenas)}
      <h2 id="colaboradores">Colaboradores</h2>${sostenerColaboradores(S.preguntas)}
      ${sostenerPlan(S.plan)}</div>
    <aside class="gl-riel" aria-label="Ayudar">${mensual}
      <div class="gl-tarjeta"><h3>Invitame un cafecito</h3><p>Un aporte único, del monto que quieras.</p><a class="gl-btn${APORTES.length ? ' gl-btn--sec' : ''}" href="${urlSegura(DONAR.cafecito)}" target="_blank" rel="noopener" ${dAcc('aporteClic', 'unico')}>Ir a Cafecito</a><p class="gl-chico">¿Ya me invitaste? <button class="gl-enlace" type="button" ${dAcc('logroExtra', 'cafe')}>Sumá tu tarjeta</button></p></div>
      <div class="gl-tarjeta"><h3>Transferencia</h3><p>Sin comisión, desde cualquier banco o billetera.</p>${DONAR.alias ? fila('Alias', DONAR.alias) : ''}${DONAR.cvu ? fila('CVU', DONAR.cvu) : ''}</div>
      <div class="gl-tarjeta"><h3>Escribime</h3><p>Para colaborar, sumar tus apuntes o proponer algo.</p><a class="gl-btn gl-btn--sec" href="mailto:${HOLA}">${HOLA}</a></div></aside></div></div>`;
}

