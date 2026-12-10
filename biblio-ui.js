// =====================================================================
// BIBLIOGRAFÍA EN APA 7 (Corrección de Estilo): elegís el tipo de fuente, cargás los datos y arma la referencia y la cita en el
// texto, con una lista ordenada que se copia con formato (cursivas y sangría francesa). El motor está en biblio.js.
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.apa; V.bib es de la biblioteca): no se guarda nada.
// =====================================================================
Object.assign(AYUDA, {
  bibAutores: 'Uno por renglón. Personas: «Apellido, Nombre» (García Márquez, Gabriel). Si la partícula no se usa con el apellido, va al final: «Beauvoir, Simone de». Instituciones: el nombre entero; la sigla, entre corchetes al final (Organización Mundial de la Salud [OMS]).',
  bibEnlace: 'Si tiene DOI, va el DOI (de cualquier forma: 10.1037/…, doi:… o el link); queda como https://doi.org/… Si no tiene, la URL, solo si se consulta en línea.',
  bibOriginal: 'Para clásicos y traducciones: el año en que se publicó por primera vez. La cita lleva los dos años (Freud, 1900/1991).',
  bibConsulta: 'Solo para páginas que cambian y no tienen fecha (un perfil, una estadística que se actualiza). Lo demás no la lleva.',
  bibPagCita: 'Para una cita textual: la página (o páginas) de donde sale. Se suma a la cita en el texto, no a la referencia.',
  bibLista: 'Se ordena como pide APA: letra por letra, el autor solo antes que con coautores y, del mismo autor, por año. Si un autor tiene dos obras del mismo año, se ordenan por título y llevan letra (2020a, 2020b). La lista dura lo que la pestaña abierta.',
});
const bibS = () => (V.apa = V.apa || { tipo: 'libro', datos: {}, lista: [], editando: null });
const BIB_AY = { autores: 'bibAutores', enlace: 'bibEnlace', original: 'bibOriginal', consulta: 'bibConsulta', pagCita: 'bibPagCita' };
const BIB_EJEMPLOS = [
  ['Libro traducido', 'libro', { autores: 'Bourdieu, Pierre', anio: '1995', titulo: 'Las reglas del arte: Génesis y estructura del campo literario', traductor: 'Kauf, Thomas', editorial: 'Anagrama', original: '1992' }],
  ['Capítulo', 'capitulo', { autores: 'Aron, L.\nBotella, M.\nLubart, T.', anio: '2019', titulo: 'Culinary arts: Talent and their development', editores: 'Subotnik, R. F.\nOlszewski-Kubilius, P.\nWorrell, F. C.', rolEd: 'ed', libro: 'The psychology of high performance: Developing human potential into domain-specific talent', paginas: '345-359', editorial: 'American Psychological Association', enlace: '10.1037/0000120-016' }],
  ['Artículo con DOI', 'articulo', { autores: 'Grady, J. S.\nHer, M.\nMoreno, G.\nPerez, C.\nYelinek, J.', anio: '2019', titulo: 'Emotions in storybooks: A comparison of storybooks that represent ethnic and racial groups in the United States', revista: 'Psychology of Popular Media Culture', volumen: '8', numero: '3', paginas: '207-217', enlace: 'https://doi.org/10.1037/ppm0000185' }],
  ['Página web', 'web', { autores: 'Organización Mundial de la Salud [OMS]', anio: '2018', mes: '5', dia: '24', titulo: 'Las 10 principales causas de defunción', sitio: 'Organización Mundial de la Salud', enlace: 'https://www.who.int/es/news-room/fact-sheets/detail/the-top-10-causes-of-death' }],
  ['Ley', 'ley', { norma: 'Ley', nro: '11723', anio: '1933', titulo: 'Régimen legal de la propiedad intelectual', mes: '9', dia: '30', enlace: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42755/texact.htm' }],
  ['Video', 'video', { autores: 'Harvard University', anio: '2019', mes: '8', dia: '28', titulo: 'Soft robotic gripper for jellyfish', formato: 'Video', plataforma: 'YouTube', enlace: 'https://www.youtube.com/watch?v=guRoWTYfxMs' }],
  ['Comunicación personal', 'comunicacion', { autores: 'Robinson, E.', anio: '2019', mes: '1', dia: '4' }],
];

function vBiblio() {
  const s = bibS(), T = Biblio.TIPO[s.tipo];
  return `<p class="u-mt0 chico tenue">Elegí el tipo de fuente y cargá los datos: arma la referencia para la lista y la cita en el texto según las normas APA (7.ª edición), con las adaptaciones al castellano. Si falta un dato, te avisa en lugar de inventarlo.</p>
    <div class="fila u-margin-10px-0">${BIB_EJEMPLOS.map((e, i) => `<button class="btn sec ch" data-clic="ejemploBib" data-clic-a="[${ja(i)}]">${esc(e[0])}</button>`).join('')}</div>
    <div class="tarjeta"><h3>La fuente</h3>
      <div class="campo-esc"><label class="c" for="bib-tipo">Tipo de fuente</label>
        <select id="bib-tipo" data-cambio="tipoBib" data-cambio-a="[{&quot;v&quot;:1}]">${Biblio.TIPOS.map(t => `<option value="${esc(t.id)}" ${t.id === s.tipo ? 'selected' : ''}>${esc(t.t)}</option>`).join('')}</select></div>
      <div class="dos">${T.campos.concat(s.tipo === 'comunicacion' ? [] : ['pagCita']).map(c => bibCampo(c)).join('')}</div>
      ${s.editando ? `<p class="chico tenue u-mt8">Estás corrigiendo una entrada de la lista: al sumarla, reemplaza a la anterior.</p>` : ''}
    </div>
    <div id="bib-res" aria-live="polite">${bibResultado()}</div>
    <div id="bib-lista">${bibLista()}</div>`;
}

function bibCampo(c) {
  const [k, propia] = Array.isArray(c) ? c : [c];
  const [t0, tipo, extra] = Biblio.CAMPOS[k], t = propia || t0, d = bibS().datos, v = d[k] == null ? '' : d[k], id = 'bib-' + k;
  const ayK = BIB_AY[k], lab = `<label class="c" for="${id}">${esc(t)} ${ayK ? ay(ayK) : ''}</label>${ayK ? exp(ayK) : ''}`;
  const entra = `data-entra="setBib" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]"`, cambia = `data-cambio="setBib" data-cambio-a="[${arg(k)},{&quot;v&quot;:1}]"`;
  let campo;
  if (tipo === 'area') campo = `<textarea id="${id}" rows="${k === 'autores' ? 3 : 2}" spellcheck="false" autocomplete="off" maxlength="4000" placeholder="${esc(extra)}" ${entra}>${esc(v)}</textarea>`;
  else if (tipo === 'sel') campo = `<select id="${id}" ${cambia}>${extra.map(([o, x]) => `<option value="${esc(o)}" ${String(v) === o ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  else if (tipo === 'mes') campo = `<select id="${id}" ${cambia}><option value="">—</option>${Biblio.MESES.map((m, i) => `<option value="${i + 1}" ${String(v) === String(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}</select>`;
  else if (tipo === 'fecha') campo = `<input id="${id}" type="date" value="${esc(v)}" ${cambia}>`;
  else campo = `<input id="${id}" maxlength="${k === 'titulo' || k === 'libro' || k === 'enlace' ? 600 : 200}" autocomplete="off" placeholder="${esc(extra)}" value="${esc(v)}" ${entra}>`;
  return `<div class="campo-esc${tipo === 'area' || k === 'titulo' || k === 'libro' || k === 'enlace' ? ' bib-ancho' : ''}">${lab}${campo}</div>`;
}

const BIB_NIVEL = { falta: ['mal', 'Falta'], ojo: ['ojo', 'Revisá'], info: ['tin', 'Nota'] };
const bibAvisos = r => r.avisos.length ? `<ul class="bib-avisos">${r.avisos.map(a => `<li><span class="chip ${BIB_NIVEL[a.nivel][0]}">${BIB_NIVEL[a.nivel][1]}</span> ${esc(a.t)}</li>`).join('')}</ul>` : '';

function bibResultado() {
  const s = bibS(), r = Biblio.referencia(s.tipo, s.datos);
  const c = r.cita, luego = c.luego;
  const cita = `<dl class="escl-ficha"><dt>Parentética</dt><dd>${esc(c.parentetica)}</dd><dt>Narrativa</dt><dd>${esc(c.narrativa)}</dd>
    ${luego ? `<dt>Después, con la sigla</dt><dd>${esc(luego.parentetica)} · ${esc(luego.narrativa)}</dd>` : ''}</dl>
    ${c.cursiva ? `<p class="chico tenue u-m0">El título de la cita va en cursiva: <i>${esc(c.cursiva)}</i>.</p>` : ''}`;
  if (r.sinReferencia) return `<div class="tarjeta"><h3>La cita en el texto</h3>${cita}${bibAvisos(r)}</div>`;
  return `<div class="tarjeta"><h3>La referencia</h3>
      <p class="bib-ref">${r.html}</p>
      ${bibAvisos(r)}
      <div class="fila u-mt8"><button class="btn ch" type="button" data-clic="sumarBib">${s.editando ? 'Guardar en la lista' : 'Sumar a la lista'}</button>
        <button class="btn sec ch" type="button" data-clic="copiarBib" data-clic-a="[&quot;una&quot;]">Copiar con formato</button>
        <button class="btn sec ch" type="button" data-clic="copiarBib" data-clic-a="[&quot;una&quot;,true]">Copiar sin formato</button></div></div>
    <div class="tarjeta"><h3>La cita en el texto</h3>${cita}
      <p class="chico tenue u-mt6">Si el autor tiene otra obra del mismo año en tu lista, la letra (2020a, 2020b) aparece al sumarlas.</p></div>`;
}

function bibLista() {
  const s = bibS();
  if (!s.lista.length) return `<div class="tarjeta"><h3>Tu lista de referencias ${ay('bibLista')}</h3>${exp('bibLista')}<p class="chico tenue u-m0">Todavía está vacía: armá una referencia y sumala.</p></div>`;
  const refs = Biblio.lista(s.lista);
  return `<div class="tarjeta"><h3>Tu lista de referencias (${refs.length}) ${ay('bibLista')}</h3>${exp('bibLista')}
      <ol class="bib-lista">${refs.map(r => `<li><p class="bib-ref u-m0">${r.html}</p>
        <p class="chico tenue u-m0">${esc(r.cita.parentetica)} · ${esc(r.cita.narrativa)}
          <button class="btn sec ch" type="button" data-clic="editarBib" data-clic-a="[${arg(r.id)}]" aria-label="Corregir esta referencia">Corregir</button>
          <button class="btn sec ch" type="button" data-clic="quitarBib" data-clic-a="[${arg(r.id)}]" aria-label="Quitar esta referencia">Quitar</button></p></li>`).join('')}</ol>
      <div class="fila u-mt8"><button class="btn ch" type="button" data-clic="copiarBib" data-clic-a="[&quot;lista&quot;]">Copiar la lista con formato</button>
        <button class="btn sec ch" type="button" data-clic="copiarBib" data-clic-a="[&quot;lista&quot;,true]">Copiar sin formato</button>
        <button class="btn sec ch" type="button" data-clic="vaciarBib">Vaciar</button></div>
      <p class="chico tenue u-mt6">Con formato, al pegar en Word o en Google Docs quedan las cursivas y la sangría francesa.</p></div>`;
}

const bibPintar = () => { const r = $('#bib-res'); if (r) r.innerHTML = bibResultado(); };
const bibPintarLista = () => { const l = $('#bib-lista'); if (l) l.innerHTML = bibLista(); };
function setBib(k, v) { bibS().datos[k] = String(v == null ? '' : v).slice(0, 4000); bibPintar(); }
function tipoBib(t) { const s = bibS(); if (Biblio.TIPO[t]) s.tipo = t; render(); }
function ejemploBib(i) { const e = BIB_EJEMPLOS[i], s = bibS(); if (!e) return; s.tipo = e[1]; s.datos = Object.assign({}, e[2]); s.editando = null; render(); aviso('Ejemplo cargado'); }
function sumarBib() {
  const s = bibS(), r = Biblio.referencia(s.tipo, s.datos);
  if (r.sinReferencia) return;
  if (r.avisos.some(a => a.nivel === 'falta' && a.t === 'Falta el título.')) { aviso('Falta el título: sin título no se puede sumar.'); return; }
  const e = { id: s.editando || uid(), tipo: s.tipo, datos: Object.assign({}, s.datos) };
  const i = s.lista.findIndex(x => x.id === e.id);
  if (i >= 0) s.lista[i] = e; else s.lista.push(e);
  s.editando = null;
  render(); aviso(i >= 0 ? 'Referencia corregida' : 'Sumada a la lista');
}
function editarBib(id) { const s = bibS(), e = s.lista.find(x => x.id === id); if (!e) return; s.tipo = e.tipo; s.datos = Object.assign({}, e.datos); s.editando = id; render(); const t = $('#bib-tipo'); if (t) t.focus(); }
function quitarBib(id) { const s = bibS(); s.lista = s.lista.filter(x => x.id !== id); if (s.editando === id) { s.editando = null; render(); } else bibPintarLista(); aviso('Quitada de la lista'); }
async function vaciarBib() { if (!await confirmar('¿Vaciar la lista de referencias?', 'Vaciar')) return; const s = bibS(); s.lista = []; s.editando = null; bibPintarLista(); }
// Con formato: HTML (cursivas y sangría francesa) y texto plano a la vez, para que cada programa tome el que entiende.
function copiarBib(que, plano) {
  const s = bibS();
  const refs = que === 'lista' ? Biblio.lista(s.lista) : [Biblio.referencia(s.tipo, s.datos)];
  const c = Biblio.copia(refs);
  const ok = () => aviso(que === 'lista' ? 'Lista copiada' : 'Referencia copiada'), mal = () => aviso('No se pudo copiar. Seleccioná el texto y copialo a mano.');
  if (!plano && navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([c.html], { type: 'text/html' }), 'text/plain': new Blob([c.texto], { type: 'text/plain' }) })]).then(ok, mal);
  } else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c.texto).then(ok, mal);
  else mal();
}
