// =====================================================================
// REVISIÓN ORTOTIPOGRÁFICA (Corrección de Estilo): marca en un texto los problemas que se detectan con seguridad (diálogos,
// comillas, espacios, signos dobles, puntos suspensivos, cifras, símbolos, mayúsculas), con la regla, la fuente y la corrección.
// El motor está en ortotipo.js. Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.ort).
// =====================================================================
Object.assign(AYUDA, {
  ortTexto: 'Pegá un texto (un cuento, una nota, una lista). No se guarda ni se manda a ningún lado: se revisa en tu navegador.',
  ortHoja: 'La hoja de estilo decide lo que la norma deja abierto: qué comillas van primero, si los decimales van con coma o con punto y cómo se separan los millares. Por defecto, lo que recomienda la Ortografía de la RAE (2010).',
  ortNivel: 'Error: se aparta de la norma. Hoja: lo pide la hoja de estilo elegida. Revisar: es probable, pero depende del sentido; miralo antes de cambiarlo.'
});
const ortS = () => (V.ort = V.ort || { texto: '', hoja: 'rae', elipsis: true, duro: false });
const ORT_MAX = 20000, ORT_LISTA = 300;
const ORT_NIVEL = { error: ['mal', 'Error'], hoja: ['tin', 'Hoja de estilo'], revisar: ['ojo', 'Revisar'] };
const ORT_EJEMPLOS = [
  ['Diálogo de novela', '-¿Venís o no? -preguntó Marta.\n— Ya voy — dijo él—. Esperá que termino.\n—No sé. —Dijo Juan—, pero apurate.\n—Bueno —contestó ella—.'],
  ['Nota con cifras', 'Según el informe, el 35% de los 1.250.000 lectores lee en el celular. En el año 2.025 se vendieron 4.500 ejemplares de 300 grs. cada uno , a $ 12.500 . La tirada media es de 2,5 mil.'],
  ['Comillas y signos', 'El autor dijo: "La edición es un oficio." Después agregó: «Hay que leer "con lápiz"». Qué querés que te diga? ¡Es así!. Los libros, las revistas, los diarios..., etc...'],
];
const ortOp = s => ({ hoja: s.hoja, elipsis: s.elipsis, duro: s.duro });
const ortVer = x => x === '' ? '(nada)' : x.replace(/ /g, '␣').replace(/ /g, '⍽').replace(/\n/g, '¶');

function vOrtotipo() {
  const s = ortS();
  const hojas = Object.entries(Ortotipo.HOJAS).map(([id, h]) => `<option value="${esc(id)}" ${s.hoja === id ? 'selected' : ''}>${esc(h.t)}</option>`).join('');
  const caja = (k, t) => `<label class="elige ${s[k] ? 'on' : ''}"><input type="checkbox" ${s[k] ? 'checked' : ''} data-cambio="setOrt" data-cambio-a="[${arg(k)},{&quot;c&quot;:1}]"><span>${t}</span></label>`;
  return `<p class="u-mt0 chico tenue">Pegá un texto: marca los problemas ortotipográficos que se pueden detectar con seguridad (rayas de diálogo, comillas, espacios, signos de interrogación y exclamación, puntos suspensivos, cifras, símbolos y mayúsculas), cada uno con la regla, la fuente y la corrección, que podés aplicar de a una o todas juntas. Sigue la Ortografía de la RAE (2010) y, en lo que la RAE no regula, a Martínez de Sousa. No revisa el estilo.</p>
    <div class="fila u-margin-10px-0">${ORT_EJEMPLOS.map((e, i) => `<button class="btn sec ch" data-clic="ejemploOrt" data-clic-a="[${ja(i)}]">${esc(e[0])}</button>`).join('')}</div>
    <div class="tarjeta"><h3>El texto</h3>
      <div class="campo-esc"><label class="c" for="ort-txt">Texto ${ay('ortTexto')}</label>${exp('ortTexto')}
        <textarea id="ort-txt" class="escl-entrada" rows="8" spellcheck="false" autocomplete="off" maxlength="${ORT_MAX}" placeholder="—Hola —dijo." data-entra="setOrt" data-entra-a="[&quot;texto&quot;,{&quot;v&quot;:1}]">${esc(s.texto)}</textarea></div>
      <div class="campo-esc"><label class="c" for="ort-hoja">Hoja de estilo ${ay('ortHoja')}</label>${exp('ortHoja')}
        <select id="ort-hoja" data-cambio="setOrt" data-cambio-a="[&quot;hoja&quot;,{&quot;v&quot;:1}]">${hojas}</select></div>
      <div class="eligen u-mt8">${caja('elipsis', 'Puntos suspensivos con el carácter … (no tres puntos)')}${caja('duro', 'Espacio duro antes de % y de los símbolos')}</div>
    </div>
    <div id="ort-res" aria-live="polite">${ortResultado()}</div>`;
}

function ortTexto(t, marcas) {
  let h = '', k = 0;
  marcas.forEach((m, i) => {
    h += esc(t.slice(k, m.ini));
    const x = ORT_NIVEL[m.nivel];
    h += `<mark class="ort-m ort-${m.nivel}" title="${esc((i + 1) + '. ' + Ortotipo.REGLAS[m.regla].t + ' (' + x[1] + ')')}">${esc(m.orig.trim() ? m.orig : ortVer(m.orig) || '·')}</mark>`;
    k = m.fin;
  });
  return h + esc(t.slice(k));
}

function ortItem(t, m, i) {
  const r = Ortotipo.REGLAS[m.regla], x = ORT_NIVEL[m.nivel];
  const antes = t.slice(Math.max(0, m.ini - 24), m.ini).replace(/^\S*\s/, '…'), despues = t.slice(m.fin, m.fin + 24).replace(/\s\S*$/, '…');
  const cambio = m.prop === null ? `<b class="ort-orig">${esc(ortVer(m.orig))}</b>` : `<b class="ort-orig">${esc(ortVer(m.orig))}</b> → <b class="ort-prop">${esc(ortVer(m.prop))}</b>`;
  return `<li class="ort-item"><p class="u-m0"><span class="chip ${x[0]}">${x[1]}</span> <b>${esc(r.t)}</b></p>
    <p class="ort-ctx u-m0">${esc(antes.replace(/\n/g, ' '))}${cambio}${esc(despues.replace(/\n/g, ' '))}</p>
    <p class="chico u-m0">${esc(m.msg || '')}</p>
    <details class="escl-det"><summary>Fuente</summary><p class="chico u-m0">${esc(r.fuente)}</p></details>
    ${m.prop === null ? '' : `<button type="button" class="btn sec ch u-mt6" data-clic="aplicaOrt" data-clic-a="[${ja(i)}]">Aplicar</button>`}</li>`;
}

function ortResultado() {
  const s = ortS();
  if (!s.texto.trim()) return '<div class="tarjeta"><p class="vacio u-padding-10px">Pegá un texto o cargá uno de los ejemplos.</p></div>';
  const r = Ortotipo.revisar(s.texto, ortOp(s));
  const ms = r.marcas, c = r.cuenta;
  if (!ms.length) return `<div class="tarjeta"><h3>Sin marcas</h3><p class="u-m0">No encontré problemas ortotipográficos de los que se detectan con seguridad.</p>
    <p class="chico tenue u-mt8">Eso no quiere decir que el texto esté corregido: la puntuación que depende del sentido, las tildes, las cursivas y el estilo no se revisan acá.</p></div>`;
  const seguras = ms.filter(m => m.nivel !== 'revisar' && m.prop !== null).length;
  const tope = ms.length > ORT_LISTA ? `<p class="chico tenue">Se muestran las primeras ${ORT_LISTA} marcas de ${ms.length}.</p>` : '';
  const partes = [c.error && `${c.error} ${c.error === 1 ? 'error' : 'errores'}`, c.hoja && `${c.hoja} de la hoja de estilo`, c.revisar && `${c.revisar} para revisar`].filter(Boolean);
  return `<div class="tarjeta"><h3>Para corregir (${ms.length}) ${ay('ortNivel')}</h3>${exp('ortNivel')}
      <p class="u-mt0">${esc(partes.join(', '))}.</p>
      <div class="botones u-mt8">${seguras ? `<button type="button" class="btn" data-clic="todasOrt">Aplicar las seguras (${seguras})</button>` : ''}<button type="button" class="btn sec" data-clic="copiarOrt">Copiar el texto</button></div>
      <p class="chico tenue u-mt8">«Aplicar las seguras» corrige los errores y lo que pide la hoja; lo que dice «Revisar» queda para que lo decidas vos.</p></div>
    <div class="tarjeta"><h3>El texto marcado</h3><div class="ort-texto">${ortTexto(r.texto, ms)}</div></div>
    <div class="tarjeta"><h3>Marca por marca</h3>${tope}<ol class="ort-lista">${ms.slice(0, ORT_LISTA).map((m, i) => ortItem(r.texto, m, i)).join('')}</ol></div>`;
}

let ortT = null;
function ortPintar() { const r = $('#ort-res'); if (r) r.innerHTML = ortResultado(); }
function setOrt(k, v) {
  const s = ortS();
  if (k === 'texto') { s.texto = String(v || '').slice(0, ORT_MAX); clearTimeout(ortT); ortT = setTimeout(ortPintar, 300); return; }
  if (k === 'hoja') s.hoja = Ortotipo.HOJAS[v] ? v : 'rae';
  else s[k] = !!v;
  render();
}
function ortNuevo(t, msg) { const s = ortS(); s.texto = t.slice(0, ORT_MAX); render(); if (msg) aviso(msg); }
function aplicaOrt(i) {
  const s = ortS(), r = Ortotipo.revisar(s.texto, ortOp(s)), m = r.marcas[i];
  if (m) ortNuevo(Ortotipo.aplicar(r.texto, [m]), 'Corrección aplicada');
}
function todasOrt() { const s = ortS(); ortNuevo(Ortotipo.corregir(s.texto, ortOp(s)), 'Correcciones aplicadas'); }
function ejemploOrt(i) { const e = ORT_EJEMPLOS[i]; if (e) ortNuevo(e[1], 'Ejemplo cargado'); }
function copiarOrt() {
  const t = ortS().texto;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => aviso('Texto copiado'), () => aviso('No se pudo copiar. Seleccioná el texto y copialo a mano.'));
  else aviso('No se pudo copiar. Seleccioná el texto y copialo a mano.');
}
