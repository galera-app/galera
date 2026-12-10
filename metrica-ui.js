// =====================================================================
// MÉTRICA CASTELLANA (Teoría y Análisis Literario): cuenta las sílabas de cada verso con sinalefa y ley del acento final,
// prueba licencias, marca los acentos, la rima y la estrofa. El motor está en metrica.js (usa silabas.js).
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.met). Reusa los estilos .escl-*.
// =====================================================================
Object.assign(AYUDA, {
  metTexto: 'Un verso por renglón; una línea en blanco separa las estrofas. Si un diptongo se separa (diéresis), marcalo con ü o ï: ruïdo, süave.',
  metMedida: 'Si la sabés, elegila: los versos que no la den se ajustan con licencias. Si no, se toma la medida que repiten los versos del poema (en la lira y la silva, dos).'
});
const metS = () => (V.met = V.met || { texto: '', medida: '', ejemplo: '' });
const MET_MAX = 60;
const MET_MEDIDAS = [['', 'Detectarla'], ...[5, 6, 7, 8, 9, 10, 11, 12, 14].map(n => [String(n), `${n} · ${Metrica.nombre(n)}`]), ['7,11', '7 y 11 (lira, silva)'], ['7,5', '7 y 5 (seguidilla)']];

function vMetrica() {
  const s = metS();
  const opt = (v, t) => `<option value="${esc(v)}" ${s.medida === v ? 'selected' : ''}>${esc(t)}</option>`;
  return `<p class="u-mt0 chico tenue">Pegá un poema, un verso por renglón: cuenta las sílabas métricas con la sinalefa y la ley del acento final, prueba licencias si un verso no da la medida, marca los acentos y dice la rima y la estrofa.</p>
    <div class="fila escl-ejemplos u-margin-10px-0">${Metrica.EJEMPLOS.map(e => `<button class="btn sec ch" data-clic="ejemploMet" data-clic-a="[${arg(e.id)}]">${esc(e.t)}</button>`).join('')}</div>
    <div class="tarjeta"><h3>Los versos</h3>
      <div class="campo-esc"><label class="c" for="met-txt">Un verso por renglón ${ay('metTexto')}</label>${exp('metTexto')}
        <textarea id="met-txt" class="escl-entrada" rows="6" spellcheck="false" autocomplete="off" maxlength="8000" placeholder="En tanto que de rosa y azucena" data-entra="setMet" data-entra-a="[&quot;texto&quot;,{&quot;v&quot;:1}]">${esc(s.texto)}</textarea></div>
      <div class="dos"><div class="campo-esc"><label class="c" for="met-medida">Medida ${ay('metMedida')}</label>${exp('metMedida')}
        <select id="met-medida" data-cambio="setMet" data-cambio-a="[&quot;medida&quot;,{&quot;v&quot;:1}]">${MET_MEDIDAS.map(m => opt(m[0], m[1])).join('')}</select></div></div>
    </div>
    <div id="met-res" aria-live="polite">${metResultado()}</div>`;
}

const metLista = l => l.map(x => esc(x)).join(', ');
const metOrd = l => l.map(n => n + '.ª').join(', ');
const metEscandido = v => v.trozos.map(t => esc(t.sep) + (t.ton ? `<b>${esc(t.t)}</b>` : esc(t.t))).join('');
const metLic = l => l.map(c => `${esc(c.tipo)}: ${esc(c.txt)}${c.por ? ` <span class="tenue">(${esc(c.por)})</span>` : ''}`).join('<br>');

function metVerso(v, n) {
  const fila = (t, x) => x ? `<dt>${t}</dt><dd>${x}</dd>` : '';
  const cab = `<p class="escl-n">${n} · ${esc(v.nombre)}${v.tipo ? ' ' + esc(v.tipo) : ''} · ${esc(v.arte)}</p>`;
  const cuenta = v.compuesto
    ? v.hemistiquios.map(h => `${h.fonologicas} fonológicas, termina en ${esc(h.final)}: ${esc(h.ajuste)} → ${h.medida}`).join(' ‖ ')
    : `${v.fonologicas} fonológicas, termina en ${esc(v.final)}: ${esc(v.ajuste)} → ${v.medida}`;
  const rima = v.letra !== '-' ? `-${esc(v.rima.desde)} · ${esc(v.tipoRima)} (${esc(v.letra)})` : `-${esc(v.rima.desde)} · suelto`;
  const alts = v.alternativas.length ? `<details class="escl-det"><summary>Otras lecturas posibles (${v.alternativas.length})</summary>${v.alternativas.map(a =>
    `<p class="escl-txt escl-alt">${esc(a.escansion)}</p><p class="chico u-m0">${metLic(a.licencias)}</p>`).join('')}</details>` : '';
  return `<div class="tarjeta escl-v">${cab}<p class="escl-txt">${metEscandido(v)}</p><p class="escl-esq" aria-label="Acentos">${esc(v.esquema)}</p>
    <dl class="escl-ficha">${fila('Cuenta', cuenta)}${fila('Acentos', (v.compuesto ? v.hemistiquios.map(h => metOrd(h.acentos)).join(' ‖ ') : metOrd(v.acentos)) + (v.notaTipo ? ` <span class="tenue">(${esc(v.notaTipo)})</span>` : ''))}
      ${fila('Rima', rima)}${fila('Licencias', metLic(v.licencias))}</dl>
    ${v.encaja ? '' : `<p class="alerta u-m0">No encaja: ${esc(v.error)}.</p>`}${alts}</div>`;
}

function metResultado() {
  const s = metS();
  if (!s.texto.trim()) return '<div class="tarjeta"><p class="vacio u-padding-10px">Escribí o pegá versos, o cargá uno de los ejemplos.</p></div>';
  if (s.texto.split(/\r?\n/).filter(l => l.trim()).length > MET_MAX) return `<div class="tarjeta"><p class="vacio u-padding-10px">Hasta ${MET_MAX} versos por vez: partí el poema en tramos.</p></div>`;
  let r;
  try { r = Metrica.analizar(s.texto, s.medida); } catch (e) { return '<div class="tarjeta"><p class="vacio u-padding-10px">No se pudo medir ese texto.</p></div>'; }
  if (r.error) return `<div class="tarjeta"><p class="vacio u-padding-10px">${esc(r.error)}</p></div>`;
  const ej = Metrica.EJEMPLOS.find(e => e.id === s.ejemplo && e.texto === s.texto);
  const medidas = r.medidas.map(m => `${Metrica.nombre(m)}s`).join(' y ');
  const fila = (t, x) => x ? `<dt>${t}</dt><dd>${x}</dd>` : '';
  return `<div class="tarjeta"><dl class="escl-ficha">${fila('Medida', `${esc(medidas)}${r.detectada ? ' <span class="tenue">(detectada)</span>' : ''}`)}
      ${fila('Rima', `${esc(r.rima)}${r.alterna ? ` en los ${esc(r.alterna)}` : ''} · <b>${esc(r.esquema)}</b>`)}${fila('Estrofa', r.estrofa.nombre ? `<b>${esc(r.estrofa.nombre)}</b>${r.estrofa.nota ? ` <span class="tenue">(${esc(r.estrofa.nota)})</span>` : ''}` : 'sin nombre reconocido')}</dl>
      ${ej ? `<p class="chico tenue u-m0">${esc(ej.fuente)}</p>` : ''}
      <p class="chico tenue u-mt8">Negrita: sílaba con acento · ‿ sinalefa · | dialefa · ‖ cesura · ● acento en el esquema. Las palabras átonas (artículos, preposiciones, conjunciones, pronombres átonos) no llevan acento. Mayúscula en la rima: arte mayor.</p></div>`
    + r.versos.map((v, i) => metVerso(v, i + 1)).join('');
}

let metT;
function setMet(k, v) {
  metS()[k] = v;
  if (k !== 'texto') return render();
  clearTimeout(metT);
  metT = setTimeout(() => { const r = $('#met-res'); if (r) r.innerHTML = metResultado(); }, 250);
}
function ejemploMet(id) {
  const e = Metrica.EJEMPLOS.find(x => x.id === id);
  if (!e) return;
  Object.assign(metS(), { texto: e.texto, medida: e.medida, ejemplo: e.id });
  render();
  aviso('Ejemplo cargado');
}
