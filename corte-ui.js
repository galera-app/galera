// =====================================================================
// CORTE DE PALABRAS A FIN DE RENGLÓN (Corrección de Estilo): dónde se puede cortar una palabra, un texto compuesto con cortes
// correctos frente al corte ingenuo, y la revisión de un texto ya cortado. Ortografía de la lengua española (RAE, 2010), cap. II,
// § 4, en la versión del DPD («guion», § 2). El motor está en corte.js (usa silabas.js).
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.cor). Reusa .escl-* y suma .corte-*.
// =====================================================================
Object.assign(AYUDA, {
  corPalabra: 'Una palabra, también compuesta con guion (teórico-práctico). Muestra todos los cortes posibles y, entre las fronteras de sílaba, cuáles no valen y por qué.',
  corAncho: 'Cuántos caracteres entran en el renglón, contando espacios y signos. Una columna de diario anda por los 30; un libro, entre 55 y 70.',
  corMinimo: 'Cuántas letras tienen que quedar como mínimo de cada lado del corte. Es una recomendación de oficio (Martínez de Sousa), no una norma: la RAE solo prohíbe dejar sola una vocal inicial.',
  corRevisar: 'Pegá el texto con los renglones como están: cada renglón que termina en letra y guion se une con el principio del siguiente y se revisa el corte.'
});
const corS = () => (V.cor = V.cor || { modo: 'palabra', palabra: '', texto: '', ancho: 32, minimo: 2, revisar: '' });
const COR_MODOS = [['palabra', 'Una palabra'], ['texto', 'Componer un texto'], ['revisar', 'Revisar cortes']];
const COR_ESTADO = { bien: ['ok', 'Bien'], mal: ['mal', 'Mal cortada'], dudosa: ['ojo', 'Depende'] };
const corChip = e => { const x = COR_ESTADO[e]; return x ? `<span class="chip ${x[0]}">${x[1]}</span>` : ''; };
const corRegla = k => { const r = Corte.REGLAS[k]; return r ? `${esc(r[1])} <span class="tenue">(DPD, ${esc(r[0])})</span>` : ''; };
const corRecs = recs => recs.length ? `<ul class="u-m0 chico">${[...new Set(recs)].map(r => `<li>${esc(Corte.RECOMENDACIONES[r])}</li>`).join('')}</ul>` : '';
const corCorte = c => `${esc(c.izq)}/${esc(c.der)}`;

function vCorte() {
  const s = corS();
  const modos = COR_MODOS.map(m => `<button type="button" class="btn sec ch ${s.modo === m[0] ? 'on' : ''}" data-clic="modoCor" data-clic-a="[${arg(m[0])}]" aria-pressed="${s.modo === m[0]}">${m[1]}</button>`).join('');
  return `<p class="u-mt0 chico tenue">Dónde se puede cortar una palabra a fin de renglón y dónde no, según la Ortografía de la lengua española (RAE, 2010), con las recomendaciones de composición aparte. Probá una palabra, componé un texto justificado o revisá los cortes de uno ya compuesto.</p>
    <div class="fila u-margin-10px-0" role="group" aria-label="Modo">${modos}</div>
    ${s.modo === 'texto' ? corVistaTexto() : s.modo === 'revisar' ? corVistaRevisar() : corVistaPalabra()}
    <div class="tarjeta"><h3>Norma y recomendación</h3><p class="u-mt0 chico">Las <b>reglas</b> son las de la Ortografía de la lengua española (RAE y ASALE, 2010, cap. II, § 4), numeradas como en el Diccionario panhispánico de dudas (2.ª ed., «guion», § 2). Las <b>recomendaciones</b> (palabras cortas, malsonantes, renglones seguidos, la última palabra del párrafo) son de composición: las del DPD (2.15) y las de José Martínez de Sousa (Ortografía y ortotipografía del español actual). No son errores, pero un buen corrector las mira.</p>
      <p class="chico tenue u-m0">La división de prefijos y compuestos (des-amparo) solo vale si la base es una palabra y el prefijo se reconoce: Galera la da por buena en las palabras que conoce y, en las demás, avisa que depende.</p></div>`;
}

function corVistaPalabra() {
  const s = corS();
  return `<div class="fila u-margin-10px-0">${Corte.EJEMPLOS.palabras.map(p => `<button class="btn sec ch" data-clic="ejemploCor" data-clic-a="[&quot;palabra&quot;,${arg(p)}]">${esc(p)}</button>`).join('')}</div>
    <div class="tarjeta"><h3>La palabra</h3>
      <div class="campo-esc"><label class="c" for="cor-pal">Palabra ${ay('corPalabra')}</label>${exp('corPalabra')}
        <input id="cor-pal" type="text" spellcheck="false" autocomplete="off" maxlength="60" placeholder="desamparo" value="${esc(s.palabra)}" data-entra="setCor" data-entra-a="[&quot;palabra&quot;,{&quot;v&quot;:1}]"></div>
    </div>
    <div id="cor-res" aria-live="polite">${corPalabraRes()}</div>`;
}

function corPalabraRes() {
  const s = corS();
  if (!s.palabra.trim()) return '<p class="chico tenue">Escribí una palabra para ver dónde se puede cortar.</p>';
  const r = Corte.palabra(s.palabra, { minimo: s.minimo });
  if (r.clase === 'nada') return `<div class="tarjeta"><p class="u-m0">${esc(r.nota)}</p></div>`;
  if (!r.separada) return `<div class="tarjeta"><p class="escl-txt">${esc(r.palabra)}</p><p class="u-mt6"><span class="chip mal">No se corta</span> ${corRegla(r.clase)}</p></div>`;
  const filas = r.cortes.map(c => `<tr><td class="corte-pal">${corCorte(c)}</td><td>${corChip(c.estado)}</td><td>${c.base === 'morfologia' ? corRegla('morfologia') : c.regla === 'tl' ? corRegla('tl') : c.base === 'guion' ? corRegla('guion') : 'Frontera de sílaba.'}${c.nota ? `<br><span class="chico">${esc(c.nota)}</span>` : ''}${corRecs(c.recs)}</td></tr>`).join('');
  const no = r.descartes.map(c => `<tr><td class="corte-pal">${corCorte(c)}</td><td>${corChip('mal')}</td><td>${corRegla(c.regla)}</td></tr>`).join('');
  return `<div class="tarjeta"><p class="escl-n">Sílabas</p><p class="escl-txt">${esc(r.separada)}</p>
      ${r.nota ? `<p class="alerta">${esc(r.nota)}</p>` : ''}
      ${r.cortes.length ? '' : '<p class="u-mt6">No tiene ningún corte posible.</p>'}</div>
    ${r.cortes.length ? `<div class="tarjeta"><h3>Dónde se puede cortar (${r.cortes.filter(c => c.estado === 'bien').length})</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Corte</th><th></th><th>Por qué</th></tr></thead><tbody>${filas}</tbody></table></div></div>` : ''}
    ${no ? `<div class="tarjeta"><h3>Fronteras de sílaba donde no se corta</h3><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Corte</th><th></th><th>Por qué</th></tr></thead><tbody>${no}</tbody></table></div></div>` : ''}`;
}

function corVistaTexto() {
  const s = corS();
  return `<div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploCor" data-clic-a="[&quot;texto&quot;,${arg(Corte.EJEMPLOS.texto)}]">Texto de ejemplo</button></div>
    <div class="tarjeta"><h3>El texto</h3>
      <div class="campo-esc"><label class="c" for="cor-txt">Un párrafo o más (separalos con un renglón en blanco)</label>
        <textarea id="cor-txt" class="escl-entrada" rows="5" spellcheck="false" autocomplete="off" maxlength="6000" placeholder="Pegá un párrafo" data-entra="setCor" data-entra-a="[&quot;texto&quot;,{&quot;v&quot;:1}]">${esc(s.texto)}</textarea></div>
      <div class="dos"><div class="campo-esc"><label class="c" for="cor-ancho">Ancho del renglón (caracteres) ${ay('corAncho')}</label>${exp('corAncho')}
          <input id="cor-ancho" type="number" inputmode="numeric" min="20" max="80" step="1" value="${esc(String(s.ancho))}" data-cambio="setCor" data-cambio-a="[&quot;ancho&quot;,{&quot;v&quot;:1}]"></div>
        <div class="campo-esc"><label class="c" for="cor-min">Letras mínimas a cada lado ${ay('corMinimo')}</label>${exp('corMinimo')}
          <select id="cor-min" data-cambio="setCor" data-cambio-a="[&quot;minimo&quot;,{&quot;v&quot;:1}]">${[2, 3].map(n => `<option value="${n}" ${s.minimo === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    </div>
    <div id="cor-res" aria-live="polite">${corTextoRes()}</div>`;
}

// Una composición como bloque monoespaciado: la cola cortada y la cabeza del renglón siguiente, resaltadas.
function corCaja(r) {
  const filas = r.lineas.map((l, i) => {
    if (l.blanco) return '';
    const ant = r.lineas[i - 1];
    const clase = c => c.estado === 'mal' ? 'corte-mal' : c.recs.length ? 'corte-ojo' : 'corte-g';
    let t = l.texto, ini = '', fin = '';
    if (ant && ant.corte && l.cabeza) { ini = `<span class="${clase(ant.corte)}">${esc(t.slice(0, l.cabeza))}</span>`; t = t.slice(l.cabeza); }
    if (l.corte) { fin = `<span class="${clase(l.corte)}">${esc(t.slice(t.length - l.cola))}</span>`; t = t.slice(0, t.length - l.cola); }
    return ini + esc(t) + fin;
  });
  return `<pre class="corte-caja">${filas.join('\n')}</pre>`;
}
function corResumen(r) {
  const p = [`${r.cortes} ${r.cortes === 1 ? 'corte' : 'cortes'}`];
  if (r.mal) p.push(`<b class="corte-txt-mal">${r.mal} mal ${r.mal === 1 ? 'hecho' : 'hechos'}</b>`);
  if (r.dudosos) p.push(`${r.dudosos} con recomendaciones`);
  p.push(`espacio más ancho: ${r.hueco}`);
  if (r.pasadas) p.push(`${r.pasadas} ${r.pasadas === 1 ? 'renglón se pasa' : 'renglones se pasan'} del ancho`);
  return `<p class="chico u-mt6">${p.join(' · ')}</p>${r.avisos.length ? corRecs(r.avisos) : ''}`;
}
function corMalos(r) {
  const malos = r.lineas.filter(l => l.corte && l.corte.estado === 'mal');
  return malos.length ? `<details class="escl-det"><summary>Por qué están mal</summary><ul class="u-m0 chico">${malos.map(l => `<li><b>${esc(l.corte.izq)}/${esc(l.corte.der)}</b>: ${corRegla(l.corte.regla) || 'Corta la puntuación, no la palabra.'}</li>`).join('')}</ul></details>` : '';
}
function corTextoRes() {
  const s = corS();
  if (!s.texto.trim()) return '<p class="chico tenue">Pegá un texto o cargá el de ejemplo.</p>';
  const op = m => ({ modo: m, minimo: s.minimo });
  const bien = Corte.componer(s.texto, s.ancho, op('bien')), ing = Corte.componer(s.texto, s.ancho, op('ingenuo')), sin = Corte.componer(s.texto, s.ancho, op('sin'));
  return `<div class="tarjeta"><h3>Con cortes correctos</h3>${corCaja(bien)}${corResumen(bien)}
      <p class="chico tenue u-mt6">Corta solo donde la norma lo permite y evita, si puede, los cortes que las recomendaciones desaconsejan. <span class="corte-g">verde</span>: corte bien hecho; <span class="corte-ojo">ámbar</span>: bien, pero con una recomendación en contra.</p></div>
    <div class="tarjeta"><h3>Corte ingenuo</h3>${corCaja(ing)}${corResumen(ing)}${corMalos(ing)}
      <p class="chico tenue u-mt6">Corta donde se acaba el renglón, sin mirar las sílabas. <span class="corte-mal">rojo</span>: corte mal hecho.</p></div>
    <div class="tarjeta"><h3>Sin cortes</h3>${corCaja(sin)}${corResumen(sin)}
      <p class="chico tenue u-mt6">Sin cortar, los espacios entre palabras crecen para justificar.</p></div>
    <div class="tarjeta"><h3>Lo que hace tu navegador</h3><div class="corte-auto" lang="es" data-est="width:${s.ancho + 2}ch">${s.texto.split(/\n\s*\n/).map(p => p.replace(/\s+/g, " ").trim()).filter(Boolean).map(p => `<p class="u-m0">${esc(p)}</p>`).join("")}</div>
      <p class="chico tenue u-mt6">El mismo texto con <code>hyphens: auto</code> de CSS, en una caja del mismo ancho. Usa el diccionario de cortes del navegador, que no siempre sigue la norma del español (y algunos no cortan nada).</p></div>`;
}

function corVistaRevisar() {
  const s = corS();
  return `<div class="fila u-margin-10px-0"><button class="btn sec ch" data-clic="ejemploCor" data-clic-a="[&quot;revisar&quot;,${arg(Corte.EJEMPLOS.revisar)}]">Texto de ejemplo</button></div>
    <div class="tarjeta"><h3>El texto compuesto</h3>
      <div class="campo-esc"><label class="c" for="cor-rev">Texto con cortes a fin de renglón ${ay('corRevisar')}</label>${exp('corRevisar')}
        <textarea id="cor-rev" class="escl-entrada" rows="7" spellcheck="false" autocomplete="off" maxlength="8000" placeholder="Pegá el texto con los renglones como están" data-entra="setCor" data-entra-a="[&quot;revisar&quot;,{&quot;v&quot;:1}]">${esc(s.revisar)}</textarea></div>
    </div>
    <div id="cor-res" aria-live="polite">${corRevisarRes()}</div>`;
}
function corRevisarRes() {
  const s = corS();
  if (!s.revisar.trim()) return '<p class="chico tenue">Pegá un texto con palabras cortadas a fin de renglón.</p>';
  const r = Corte.revisar(s.revisar, { minimo: s.minimo });
  if (!r.items.length) return `<div class="tarjeta"><p class="u-m0">No encontré renglones que terminen en una palabra cortada con guion.</p>${corRecs(r.avisos)}</div>`;
  const filas = r.items.map(x => `<tr${x.estado === 'mal' ? ' class="escl-mal"' : ''}><td>${x.renglon}</td><td class="corte-pal">${esc(x.corte)}</td><td>${corChip(x.estado)}</td>
      <td>${x.estado === 'mal' ? corRegla(x.regla) : x.base === 'morfologia' ? corRegla('morfologia') : x.base === 'guion' ? corRegla('guion') : x.regla === 'tl' ? corRegla('tl') : 'Frontera de sílaba.'}
      ${x.nota ? `<br><span class="chico">${esc(x.nota)}</span>` : ''}${x.estado === 'mal' && x.posibles.length ? `<br><span class="chico">Se puede cortar: ${x.posibles.map(esc).join(', ')}</span>` : ''}${corRecs(x.recs)}</td></tr>`).join('');
  const titulo = r.mal ? `${r.mal} ${r.mal === 1 ? 'corte mal hecho' : 'cortes mal hechos'} de ${r.items.length}` : `Los ${r.items.length} cortes están bien`;
  return `<div class="tarjeta"><h3>${titulo}</h3>${corRecs(r.avisos)}<div class="tabla-scroll"><table class="tabla"><thead><tr><th>Renglón</th><th>Corte</th><th></th><th>Por qué</th></tr></thead><tbody>${filas}</tbody></table></div></div>`;
}

const COR_RES = { palabra: corPalabraRes, texto: corTextoRes, revisar: corRevisarRes };
let corT = null;
function setCor(k, v) {
  const s = corS();
  if (k === 'ancho') s.ancho = Math.max(20, Math.min(80, Math.round(Number(v)) || 32));
  else if (k === 'minimo') s.minimo = Number(v) === 3 ? 3 : 2;
  else s[k] = String(v || '').slice(0, 8000);
  clearTimeout(corT);
  corT = setTimeout(() => { const r = $('#cor-res'); if (r) r.innerHTML = COR_RES[s.modo](); }, k === 'ancho' || k === 'minimo' ? 0 : 200);
}
function modoCor(m) { if (COR_RES[m]) { corS().modo = m; render(); } }
function ejemploCor(m, t) { const s = corS(); if (!COR_RES[m]) return; s.modo = m; s[m] = t; render(); aviso('Ejemplo cargado'); }
