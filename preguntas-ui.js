// Galera: pantalla de Preguntas frecuentes (/preguntas/): lista por tema, preguntas sin responder y el formulario para responderlas.
// Va en el grupo «preguntas» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarPreguntas y lo que también usa el buscador (rankearPreguntas, preguntasLista, respuestaHtml). Al nivel superior solo hay declaraciones.
'use strict';
async function mandarPregunta(e) {
  e.preventDefault();
  const f = $('#p-form'), texto = val('p-t'), contacto = val('p-c'), st = $('#p-estado'), b = $('#p-b');
  if (texto.length < 5) { st.textContent = 'Escribí tu pregunta.'; st.className = 'gl-baja gl-bad'; return; }
  if (contacto && !mailValido(contacto)) { st.textContent = 'Revisá el mail: parece que tiene un error (o dejalo vacío).'; st.className = 'gl-baja gl-bad'; return; }
  b.disabled = true; b.textContent = 'Enviando…'; st.textContent = ''; st.className = 'gl-baja';
  try {
    await postBuzon('[Pregunta] ' + texto, contacto, val('p-w'), Date.now() - (mandarPregunta.t0 || Date.now()));
    f.reset(); b.disabled = false; b.textContent = 'Enviar pregunta';
    st.textContent = 'Quedó anotada. Gracias: la voy a mirar para sumarla acá.'; st.className = 'gl-baja';
  } catch (err) {
    b.disabled = false; b.textContent = 'Enviar pregunta';
    st.innerHTML = `No se pudo enviar (${esc(err.message || 'sin conexión')}). Probá de nuevo o <a href="mailto:${SOPORTE}?subject=${encodeURIComponent('Galera: pregunta')}&body=${encodeURIComponent(texto)}">mandala por mail</a>.`; st.className = 'gl-baja gl-bad';
  }
}
// PREGUNTAS SIN RESPONDER: cada una abre un formulario para dejar la respuesta, que llega a la pestaña «respuestas» del Sheet del buzón
// (sugerencias/Codigo.gs). Nada se publica solo: Fidel la revisa y la pasa a las respondidas con 104-edicion-cursada/faq_responder.py.
// La firma es opcional y solo se manda con la aceptación. La misma regla de firma está en Codigo.gs y en tools/armar.py.
const RE_FIRMA = /^\p{L}[\p{L}\p{M} .'’-]{1,59}$/u;
const firmaHtml = p => p.firma ? `<p class="gl-faq-firma">Respondió: ${esc(p.firma)}</p>` : '';
function verFaq(modo) { V.faq = modo; V.faqAbierta = ''; V.faqEnviada = ''; history.replaceState(null, '', rutaActual()); render(); }
const filtroFaq = n => `<div class="gl-barra"><div class="gl-filtros" role="group" aria-label="Qué preguntas ver">${[['', 'Respondidas'], ['sin', `Sin responder (${n})`]].map(([k, t]) =>
  `<button type="button" aria-pressed="${V.faq === k}" data-clic="verFaq" data-clic-a="[${arg(k)}]">${t}</button>`).join('')}</div></div>`;
// Abre el formulario de una pregunta (uno por vez) y lleva el foco al campo; al cerrar, el foco vuelve a su botón.
function abrirRespuesta(id) {
  V.faqAbierta = id; V.faqEnviada = ''; mandarRespuesta.t0 = Date.now(); render();
  const el = id ? $('#r-t') : document.getElementById('b-' + V.faqCerrada);
  if (el) el.focus();
}
function cerrarRespuesta() { V.faqCerrada = V.faqAbierta; abrirRespuesta(''); }
const formRespuesta = id => `<form id="r-form" class="gl-faq-form" data-envia="mandarRespuesta" data-envia-a="[{&quot;e&quot;:1},${arg(id)}]" novalidate>
    <div class="gl-campo"><label for="r-t">Tu respuesta</label><textarea id="r-t" maxlength="2000" rows="5" required aria-describedby="r-ayuda"></textarea></div>
    <p id="r-ayuda" class="gl-chico">Contá lo que sabés y de dónde sale: una página oficial o tu experiencia, y de cuándo. Solo texto, con dos links como máximo y sin datos personales de nadie.</p>
    <div class="gl-campo"><label for="r-f">Tu nombre, si querés que figure (opcional)</label><input id="r-f" maxlength="60" autocomplete="name" spellcheck="false"></div>
    <label class="gl-faq-acepto"><input type="checkbox" id="r-a"><span>Acepto que mi nombre aparezca debajo de la respuesta y entre quienes colaboran, en Cómo ayudar.</span></label>
    <div aria-hidden="true" class="u-oculto"><label>No completar<input id="r-w" tabindex="-1" autocomplete="off"></label></div>
    <div class="gl-faq-acc"><button class="gl-btn" id="r-b" type="submit">Enviar respuesta</button><button class="gl-btn gl-btn--sec" type="button" data-clic="cerrarRespuesta">Cancelar</button></div>
    <p id="r-estado" class="gl-baja" role="status" aria-live="polite"></p></form>`;
function faqSinResponder(S, T) {
  const grupos = T.map(t => [t, S.filter(p => p.tema === t.id)]).filter(([, L]) => L.length);
  return `<div data-pagefind-ignore><p class="gl-baja">Estas preguntas llegaron y Galera todavía no tiene la respuesta. Si sabés alguna, contala: la reviso antes de publicarla y, si querés, figura tu nombre.</p>
    ${grupos.map(([t, L]) => `<section class="gl-faq-tema" aria-labelledby="sin-${esc(t.id)}"><h2 id="sin-${esc(t.id)}" class="gl-t2 gl-faq-h">${esc(t.titulo)}</h2>
      ${L.map(p => `<article class="gl-tarjeta gl-faq-p"><h3 id="${esc(p.id)}" class="gl-faq-q">${esc(p.pregunta)}</h3>
        ${V.faqAbierta === p.id ? formRespuesta(p.id)
          : V.faqEnviada === p.id ? `<p class="gl-baja" id="r-gracias" tabindex="-1" role="status">Gracias: tu respuesta llegó. La reviso antes de publicarla.${E.extras.respuesta ? ` <button class="gl-enlace" type="button" ${dAcc('compartirLogro', 'respuesta')}>Ver tu tarjeta por ayudar</button>` : ''}</p>`
          : `<div class="gl-faq-acc"><button class="gl-btn gl-btn--sec" id="b-${esc(p.id)}" type="button" data-clic="abrirRespuesta" data-clic-a="[${arg(p.id)}]">Sé la respuesta</button></div>`}
      </article>`).join('')}</section>`).join('')}</div>`;
}
async function mandarRespuesta(e, id) {
  e.preventDefault();
  const texto = val('r-t'), firma = val('r-f').replace(/\s+/g, ' '), acepta = $('#r-a').checked, st = $('#r-estado'), b = $('#r-b');
  const mal = m => { st.textContent = m; st.className = 'gl-baja gl-bad'; };
  // Lo mismo que controla el servidor, dicho antes para que nadie pierda lo que escribió.
  if (texto.length < 20) return mal('Escribí un poco más: la respuesta necesita al menos 20 caracteres.');
  if (texto.length > 2000) return mal('Es muy larga: máximo 2.000 caracteres.');
  if (/<\s*[a-z\/!?]|\[(url|link|img)[=\]]|(javascript|data|vbscript|file):/i.test(texto)) return mal('Escribila como texto común, sin etiquetas ni código.');
  if ((texto.match(/https?:\/\//gi) || []).length > 2) return mal('Dejá dos links como máximo.');
  if (firma && !RE_FIRMA.test(firma)) return mal('El nombre solo puede llevar letras, espacios, puntos, apóstrofos y guiones (hasta 60).');
  if (firma && !acepta) return mal('Para que figure tu nombre, marcá la casilla de aceptación o dejá el nombre vacío.');
  b.disabled = true; b.textContent = 'Enviando…'; st.textContent = ''; st.className = 'gl-baja';
  try {
    await postBuzonDatos({ tipo: 'respuesta', pregunta: id, texto, firma, acepta, web: val('r-w'), ms: Date.now() - (mandarRespuesta.t0 || Date.now()) });
    ganarExtra('respuesta');
    V.faqAbierta = ''; V.faqEnviada = id; render();
    const ok = $('#r-gracias'); if (ok) ok.focus();
  } catch (err) {
    b.disabled = false; b.textContent = 'Enviar respuesta';
    st.innerHTML = `No se pudo enviar (${esc(err.message || 'sin conexión')}). Probá de nuevo o <a href="mailto:${SOPORTE}?subject=${encodeURIComponent('Galera: respuesta a una pregunta')}&body=${encodeURIComponent(id + '\n\n' + texto)}">mandala por mail</a>.`; st.className = 'gl-baja gl-bad';
  }
}
function vPreguntas() {
  if (!D.preguntas) { cargarPreguntas(); return '<div class="gl-v"><p class="gl-vacio" role="status">Cargando las preguntas…</p></div>'; }
  const T = D.preguntas.temas;
  if (!T.length) return '<div class="gl-v"><p class="gl-vacio" role="alert">No se pudieron cargar las preguntas. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>';
  mandarPregunta.t0 = mandarPregunta.t0 || Date.now();
  const S = Array.isArray(D.preguntas.sinResponder) ? D.preguntas.sinResponder : [];
  const cab = `<div class="gl-cab"><h2 class="gl-display">Preguntas frecuentes</h2></div>
    <p class="gl-baja">Lo que más se pregunta al empezar y al cursar Edición en la UBA. Si algo cambió o no coincide con tu cátedra, vale lo que diga el Departamento y el Reglamento Académico.</p>${S.length ? filtroFaq(S.length) : ''}`;
  if (V.faq === 'sin' && S.length) return `<div class="gl-v gl-faq">${cab}${faqSinResponder(S, T)}</div>`;
  return `<div class="gl-v gl-faq"><span hidden data-pagefind-filter="tipo:pregunta"></span>
    ${cab}
    <nav class="gl-faq-ind" aria-label="Temas de las preguntas"><ul class="gl-lista">${T.map(t => `<li><a href="#${esc(t.id)}">${esc(t.titulo)}</a></li>`).join('')}</ul></nav>
    ${T.map(t => `<section class="gl-faq-tema" aria-labelledby="${esc(t.id)}"><h2 id="${esc(t.id)}" class="gl-t2 gl-faq-h">${esc(t.titulo)}</h2>
      ${t.preguntas.map(p => `<article class="gl-tarjeta gl-faq-p"><h3 id="${esc(p.id)}" class="gl-faq-q">${esc(p.pregunta)}</h3>
        <div class="gl-faq-r">${respuestaHtml(p.respuesta)}</div>${firmaHtml(p)}
        ${(p.variantes || []).length ? `<p hidden>${esc(p.variantes.join('. '))}.</p>` : ''}
        <a class="gl-enlace gl-faq-ancla" href="#${esc(p.id)}">Link a esta pregunta</a></article>`).join('')}</section>`).join('')}
    <section class="gl-faq-nueva" id="no-esta" aria-labelledby="no-esta-h" data-pagefind-ignore><h2 id="no-esta-h" class="gl-t2 gl-faq-h">¿No está tu pregunta?</h2>
      <p class="gl-baja">Escribila y la sumo si le sirve a más gente. No pongas datos personales.${S.length ? ` Y si sabés la respuesta de alguna que todavía no la tiene, mirá las <a href="/preguntas/?ver=sin-responder" data-clic="verFaq" data-clic-a="[&quot;sin&quot;]" data-clic-pd>preguntas sin responder</a>.` : ''}</p>
      <form id="p-form" class="gl-faq-form" data-envia="mandarPregunta" data-envia-a="[{&quot;e&quot;:1}]" novalidate>
        <div class="gl-campo"><label for="p-t">Tu pregunta</label><textarea id="p-t" maxlength="1000" rows="4" required placeholder="Ej.: ¿hasta cuándo puedo anotarme a una mesa de examen?"></textarea></div>
        <div class="gl-campo"><label for="p-c">Tu mail, solo si querés que te responda (opcional)</label><input id="p-c" type="email" maxlength="120" autocomplete="email"></div>
        <div aria-hidden="true" class="u-oculto"><label>No completar<input id="p-w" tabindex="-1" autocomplete="off"></label></div>
        <div class="gl-faq-acc"><button class="gl-btn" id="p-b" type="submit">Enviar pregunta</button></div>
        <p id="p-estado" class="gl-baja" role="status" aria-live="polite"></p>
      </form></section></div>`;
}
