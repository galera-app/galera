// =====================================================================
// SILABEO Y TILDACIÓN (Corrección de Estilo): separa en sílabas, marca diptongos, triptongos e hiatos y dice si la tilde
// está bien según la Ortografía de la lengua española (RAE y ASALE, 2010). El motor está en silabas.js.
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.sil). Reusa los estilos .escl-*.
// =====================================================================
Object.assign(AYUDA, {
  silTexto: 'Una palabra o un texto. Con una sola palabra ves el detalle y podés elegir en qué vocal cae el acento. Con un texto, la lista de palabras y las tildes que hay que revisar.',
  silAcento: 'Sin tilde, la palabra se lee con el acento que marca la regla (llana si termina en vocal, -n o -s; aguda si no). Si se pronuncia de otra manera, tocá la vocal tónica y te dice cómo se escribe.'
});
const silS = () => (V.sil = V.sil || { texto: '', vocal: null });
const SIL_MAX = 400;
const SIL_EJEMPLOS = [['cancion', 'cancion'], ['país', 'país'], ['prohíbe', 'prohíbe'], ['Paraguay', 'Paraguay'], ['rápidamente', 'rápidamente'],
  ['Un texto con errores', 'El jóven fué a buscar el exámen, pero tambien se olvidó el guión de la canción. ¿Que dijo él? Aún no lo sé.']];
const SIL_ESTADO = { bien: ['ok', 'Bien'], falta: ['mal', 'Falta la tilde'], sobra: ['mal', 'Sobra la tilde'], mal: ['mal', 'Tilde mal puesta'],
  optativa: ['ojo', 'Tilde no recomendada'], diacritica: ['tin', 'Puede llevar tilde'] };

function vSilabeo() {
  const s = silS();
  return `<p class="u-mt0 chico tenue">Escribí una palabra o pegá un texto: separa en sílabas, marca la sílaba tónica, los diptongos, triptongos e hiatos, y dice si la tilde está bien y por qué, según la Ortografía de la lengua española (RAE, 2010).</p>
    <div class="fila u-margin-10px-0">${SIL_EJEMPLOS.map(e => `<button class="btn sec ch" data-clic="ejemploSil" data-clic-a="[${arg(e[1])}]">${esc(e[0])}</button>`).join('')}</div>
    <div class="tarjeta"><h3>La palabra o el texto</h3>
      <div class="campo-esc"><label class="c" for="sil-txt">Palabra o texto ${ay('silTexto')}</label>${exp('silTexto')}
        <textarea id="sil-txt" class="escl-entrada" rows="3" spellcheck="false" autocomplete="off" maxlength="8000" placeholder="canción" data-entra="setSil" data-entra-a="[{&quot;v&quot;:1}]">${esc(s.texto)}</textarea></div>
    </div>
    <div id="sil-res" aria-live="polite">${silResultado()}</div>`;
}

const silChip = e => { const x = SIL_ESTADO[e]; return x ? `<span class="chip ${x[0]}">${x[1]}</span>` : ''; };
const silSeparada = r => r.silabas.map(x => x.tonica ? `<b>${esc(x.texto)}</b>` : esc(x.texto)).join('-');
const silLista = a => a.length ? a.map(x => esc(x)).join(', ') : '—';

function silFicha(r) {
  const fila = (t, v) => `<dt>${t}</dt><dd>${v}</dd>`;
  return `<dl class="escl-ficha">${fila('Sílabas', `${r.silabas.length} · ${silSeparada(r)}`)}${fila('Acentuación', esc(r.clase))}
    ${fila('Diptongos', silLista(r.diptongos))}${r.triptongos.length ? fila('Triptongos', silLista(r.triptongos)) : ''}${fila('Hiatos', silLista(r.hiatos))}</dl>`;
}

function silUna(r) {
  const s = silS();
  if (r.estado === 'no') return `<div class="tarjeta"><p class="u-m0">${esc(r.regla)}</p></div>`;
  const veredicto = r.estado === 'bien' ? 'Así escrita, la tilde está bien.' : r.estado === 'diacritica' ? 'Así escrita está bien; mirá la nota.' :
    `Se escribe <b>${esc(r.correcta)}</b>.`;
  const vocales = r.vocales.map((v, i) => `<button type="button" class="btn sec ch ${s.vocal === i ? 'on' : ''}" data-clic="acentoSil" data-clic-a="[${ja(i)}]" aria-pressed="${s.vocal === i}" aria-label="Acento en la vocal ${i + 1}, ${esc(v.letra)}">${esc(v.letra)}</button>`).join('');
  const otra = s.vocal === null ? '' : silOtra(Silabas.acentuar(r.palabra, s.vocal));
  return `<div class="tarjeta"><p class="escl-n">${silChip(r.estado)}</p>
      <p class="escl-txt">${silSeparada(r)}</p>
      ${silFicha(r)}
      <p class="u-mt6">${veredicto} ${esc(r.regla)}</p>
      ${r.notas.map(n => `<p class="chico tenue u-mt6">${esc(n)}</p>`).join('')}</div>
    <div class="tarjeta"><h3>¿El acento cae en otra vocal? ${ay('silAcento')}</h3>${exp('silAcento')}
      <div class="fila escl-marcas" role="group" aria-label="Vocal tónica">${vocales}</div>${otra}</div>`;
}

function silOtra(r) {
  return `<div class="u-mt8"><p class="escl-txt">${silSeparada(r)} → <b>${esc(r.correcta)}</b></p>${silFicha(r)}<p class="u-mt6">${esc(r.regla)}</p></div>`;
}

function silResultado() {
  const s = silS();
  const pals = Silabas.texto(s.texto);
  if (!pals.length) return `<p class="chico tenue">Escribí una palabra para verla separada.</p>`;
  if (pals.length === 1 && !/\s/.test(s.texto.trim())) return silUna(pals[0]);
  const lista = pals.slice(0, SIL_MAX).filter(r => r.estado !== 'no');
  const revisar = lista.filter(r => ['falta', 'sobra', 'mal', 'optativa'].includes(r.estado));
  const tope = pals.length > SIL_MAX ? `<p class="chico tenue">Se muestran las primeras ${SIL_MAX} palabras de ${pals.length}.</p>` : '';
  const avisos = revisar.length ? revisar.map(r => `<li><b>${esc(r.palabra)}</b> → <b>${esc(r.correcta)}</b> ${silChip(r.estado)}<br><span class="chico">${esc(r.regla)}</span></li>`).join('') : '';
  return `<div class="tarjeta"><h3>${revisar.length ? `Para revisar (${revisar.length})` : 'Las tildes'}</h3>
      ${revisar.length ? `<ul class="u-m0">${avisos}</ul>` : `<p class="u-m0">No encontré tildes de más ni mal puestas.</p>`}
      <p class="chico tenue u-mt8">Solo se puede asegurar lo que está escrito: una palabra sin tilde puede ser otra (termino, término, terminó). Para ver otra pronunciación, escribí la palabra sola.</p></div>
    <div class="tarjeta"><h3>Palabra por palabra</h3>${tope}<div class="tabla-scroll"><table class="tabla"><thead><tr><th>Palabra</th><th>Sílabas</th><th>Acentuación</th><th>Tilde</th></tr></thead><tbody>
      ${lista.map(r => `<tr><td>${esc(r.palabra)}</td><td>${silSeparada(r)}</td><td>${esc(r.clase)}</td><td>${silChip(r.estado)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

let silT = null;
function setSil(v) {
  const s = silS();
  s.texto = String(v || '').slice(0, 8000); s.vocal = null;
  clearTimeout(silT);
  silT = setTimeout(() => { const r = $('#sil-res'); if (r) r.innerHTML = silResultado(); }, 200);
}
function acentoSil(i) { const s = silS(); s.vocal = s.vocal === i ? null : i; const r = $('#sil-res'); if (r) r.innerHTML = silResultado(); }
function ejemploSil(t) { const s = silS(); s.texto = t; s.vocal = null; render(); aviso('Ejemplo cargado'); }
