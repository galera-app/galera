// Pantalla del asistente: carga los datos, llama al motor (nucleo.js) y dibuja la conversación con textContent (nunca innerHTML).
(function () {
  'use strict';
  // Respaldo opcional con IA gratuita (solo para aprender). Vacío = apagado: la página no hace ninguna conexión externa.
  // Para probarlo: desplegar asistente/worker/ (ver README.md de esa carpeta), pegar acá su URL https y sumarla a connect-src de la CSP (marco/sitio.json).
  const LLM_URL = '';

  const chat = document.getElementById('asis-chat'), form = document.getElementById('asis-form'), campo = document.getElementById('asis-q');
  const EJEMPLOS = ['¿Cuándo rindo Corrección de Estilo?', 'Horarios de Marketing Editorial', '¿Cuál es el próximo feriado?', 'Programa de Derechos Editoriales', '¿Qué es la adecuación?'];
  let datos = null;
  const folioEl = document.getElementById('asis-folio');
  let folioSvg = null;
  // Folio cambia de estado un rato y vuelve al reposo; se reinicia la animación quitando y poniendo la clase.
  function folio(estado, ms) {
    if (!folioSvg) return;
    folioSvg.setAttribute('class', 'folio');
    void folioSvg.getBoundingClientRect();
    if (estado) folioSvg.setAttribute('class', 'folio folio--' + estado);
    if (ms) setTimeout(() => { if (folioSvg) folioSvg.setAttribute('class', 'folio'); }, ms);
  }

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  async function cargar() {
    const j = async f => { const r = await fetch('/datos/' + f); if (!r.ok) throw new Error(f); return r.json(); };
    const ind = await j('indice.json');
    const ultimo = a => (a && a[0]) ? j(a[0].archivo) : Promise.resolve(null);
    const [edicion, calendario, oferta, mesas, idiomas, preguntas, glosario, cuentas] = await Promise.all([
      ultimo(ind.carreras), ultimo(ind.calendarios), ultimo(ind.ofertas), ultimo(ind.mesas), ultimo(ind.idiomas),
      j('preguntas.json'), j('glosario.json'), j('cuentas-ig.json').catch(() => ({ cuentas: [] }))]);
    return { edicion, calendario, oferta, mesas: mesas ? [mesas] : [], idiomas, preguntas, glosario, cuentas };
  }

  function burbuja(quien, nodo) {
    const li = el('li', 'asis-b asis-' + quien);
    if (quien === 'galera') { const av = el('span', 'asis-av'); av.appendChild(window.Folio.nodo(document, { estatico: true })); li.appendChild(av); }
    li.appendChild(nodo); chat.appendChild(li); li.scrollIntoView({ block: 'nearest' }); return li; }

  function pintar(r) {
    const c = el('div', 'asis-resp');
    c.appendChild(el('p', 'asis-texto', r.texto));
    if (r.filas && r.filas.length) { const ul = el('ul', 'asis-filas'); r.filas.forEach(f => ul.appendChild(el('li', '', f))); c.appendChild(ul); }
    if (r.aviso) c.appendChild(el('p', 'asis-aviso', r.aviso));
    if (r.links && r.links.length) {
      const ul = el('ul', 'asis-links');
      r.links.forEach(l => {
        const a = el('a', '', l.t); a.href = l.url;
        if (/^https:/.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
        const li = el('li'); li.appendChild(a); ul.appendChild(li);
      });
      c.appendChild(ul);
    }
    return c;
  }

  async function consultarIA(pregunta, contexto) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(LLM_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ pregunta, contexto }) });
      if (!r.ok) return null;
      const j = await r.json();
      return typeof j.respuesta === 'string' ? j.respuesta.slice(0, 1200) : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  async function preguntar(texto) {
    burbuja('yo', el('p', '', texto));
    folio('piensa');
    if (!datos) { try { datos = await cargar(); } catch (e) { burbuja('galera', el('p', '', 'No pude cargar los datos de Galera. Probá de nuevo en un rato.')); return; } }
    const r = window.Asistente.responder(texto, datos, hoy());
    const b = burbuja('galera', pintar(r));
    if (r.intencion === 'nada') folio('no-sabe', 800); else if (r.confianza >= 0.6) folio('contento', 1300); else folio('', 0);
    const ok = document.getElementById('asis-llm-ok');
    if (LLM_URL && ok && ok.checked && r.intencion === 'nada') {
      const espera = el('p', 'asis-aviso', 'Consultando a la IA…'); b.firstChild.appendChild(espera);
      const ia = await consultarIA(texto, r.contexto);
      espera.textContent = ia ? 'Respuesta de la IA (puede equivocarse; confirmá en la fuente): ' + ia : 'La IA no respondió. Probá con otras palabras.';
    }
    if (typeof gtag === 'function') gtag('event', 'asistente_pregunta', { item_id: r.intencion, transport_type: 'beacon' });   // solo la intención, nunca el texto
  }

  form.addEventListener('submit', e => { e.preventDefault(); const t = campo.value.trim(); if (!t) return; campo.value = ''; preguntar(t); });
  const ej = document.getElementById('asis-ejemplos');
  EJEMPLOS.forEach(t => { const b = el('button', 'asis-ej', t); b.type = 'button'; b.addEventListener('click', () => preguntar(t)); ej.appendChild(b); });
  if (LLM_URL) { document.getElementById('asis-llm').hidden = false; document.getElementById('asis-llm-aviso').textContent = ' (salvo que actives la IA de respaldo)'; }
  if (folioEl && window.Folio) { folioSvg = window.Folio.nodo(document, { estado: 'saluda' }); folioEl.appendChild(folioSvg); setTimeout(() => folio('', 0), 1200); }
  burbuja('galera', el('p', '', 'Hola, soy Folio. Preguntame por mesas, horarios, programas, feriados o fechas del calendario.'));
})();
