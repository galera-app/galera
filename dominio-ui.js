// =====================================================================
// ¿ESTÁ EN DOMINIO PÚBLICO? (Derechos Editoriales y del Autor, 0919): desde cuándo una obra se puede usar sin permiso, con la regla
// y el artículo de la ley de cada país, la comparación de plazos de Berna y el dominio público pagante del FNA. Motor en dominio.js.
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp, $$). Estado solo de la sesión (V.dom). Orientativo: no es asesoramiento legal.
// =====================================================================
Object.assign(AYUDA, {
  domOrigen: 'El país donde se publicó la obra por primera vez (para Berna, su «país de origen»). Algunos países no protegen una obra extranjera más tiempo que su país de origen: es la comparación de plazos.',
  domTipo: 'Cada tipo de obra puede tener su propio plazo: la fotografía y el cine suelen contarse distinto, y las obras anónimas o de empresas se cuentan desde la publicación.',
  domFna: 'En Argentina, editar una obra en dominio público no pide permiso a nadie, pero paga un derecho al Fondo Nacional de las Artes: el «dominio público pagante».'
});
const domS = () => (V.dom = V.dom || { pais: 'ar', tipo: 'autor', origen: '', muerte: '', vive: false, publicacion: '', identificado: false, traductorMuerte: '', traductorVive: false, publicacionTrad: '', pvp: '', tirada: '', clase: 'obra', aPedido: false });
const DOM_EJEMPLOS = [
  ['Borges (†1986)', { pais: 'ar', tipo: 'autor', muerte: '1986' }], ['Arlt (†1942)', { pais: 'ar', tipo: 'autor', muerte: '1942' }],
  ['Storni (†1938)', { pais: 'ar', tipo: 'autor', muerte: '1938' }], ['Cortázar en España (†1984)', { pais: 'es', tipo: 'autor', muerte: '1984' }],
  ['Lorca en España (†1936)', { pais: 'es', tipo: 'autor', muerte: '1936' }], ['Neruda en Chile (†1973)', { pais: 'cl', tipo: 'autor', muerte: '1973' }],
  ['Mistral en Chile (†1957)', { pais: 'cl', tipo: 'autor', muerte: '1957' }], ['Un libro de EE. UU. de 1930', { pais: 'us', tipo: 'autor', publicacion: '1930' }],
  ['Una foto publicada en 2000', { pais: 'ar', tipo: 'foto', publicacion: '2000' }]
];
const DOM_ETIQ = {
  muerte: { autor: 'Año de muerte del autor', colaboracion: 'Año de muerte del último coautor', postuma: 'Año de muerte del autor', anonima: 'Año de muerte del autor',
    foto: 'Año de muerte del fotógrafo', cine: 'Año de muerte del último colaborador', traduccion: 'Año de muerte del autor del original' },
  publicacion: { colectiva: 'Año de la primera publicación', foto: 'Año de la primera publicación', cine: 'Año del estreno o la primera publicación',
    anonima: 'Año de la primera publicación', traduccion: 'Año de publicación del original' }
};

function vDominio() {
  const s = domS(), D_ = Dominio, cs = D_.campos(s.pais, s.tipo, s.identificado);
  const opc = (lista, sel) => lista.map(([k, t]) => `<option value="${esc(k)}" ${sel === k ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const paises = D_.ORDEN.map(k => [k, D_.PAISES[k].t]);
  const anio = (k, t, vk) => `<div class="campo-esc"><label class="c" for="dom-${k}">${esc(t)}</label>
      <input id="dom-${k}" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="aaaa" value="${esc(s[k])}" ${vk && s[vk] ? 'disabled' : ''} data-entra="setDom" data-entra-a="[${arg(k)},{&quot;v&quot;:1}]">
      ${vk ? `<label class="elige u-mt6 ${s[vk] ? 'on' : ''}"><input type="checkbox" ${s[vk] ? 'checked' : ''} data-cambio="setDomR" data-cambio-a="[${arg(vk)},{&quot;c&quot;:1}]"><span>Vive</span></label>` : ''}</div>`;
  const pide = [];
  if (cs.includes('identificado')) pide.push(`<label class="elige ${s.identificado ? 'on' : ''}"><input type="checkbox" ${s.identificado ? 'checked' : ''} data-cambio="setDomR" data-cambio-a="[&quot;identificado&quot;,{&quot;c&quot;:1}]"><span>Se sabe quién es el autor</span></label>`);
  const campos = [];
  if (cs.includes('muerte')) campos.push(anio('muerte', (DOM_ETIQ.muerte[s.tipo] || DOM_ETIQ.muerte.autor) + (s.tipo === 'cine' && s.pais === 'ar' ? ' (argumento, producción o dirección)' : ''), 'vive'));
  if (cs.includes('traductorMuerte')) campos.push(anio('traductorMuerte', 'Año de muerte del traductor', 'traductorVive'));
  if (cs.includes('publicacion')) campos.push(anio('publicacion', DOM_ETIQ.publicacion[s.tipo] || 'Año de la primera publicación'));
  if (cs.includes('publicacionTrad')) campos.push(anio('publicacionTrad', 'Año de publicación de la traducción'));
  return `<p class="u-mt0 chico tenue">Elegí el país, el tipo de obra y las fechas: te dice desde cuándo la obra está en dominio público, con la regla y el artículo de la ley, o cuánto falta. Para el vocabulario (dominio público, derechos patrimoniales y morales) está el <button type="button" class="btn lin ch" data-clic="irSim" data-clic-a="[&quot;leyes&quot;]">traductor de Leyes del libro</button>.</p>
    <div class="tarjeta" role="note"><p class="u-m0"><b>Es orientativo, no es asesoramiento legal.</b> Los plazos salen del texto de cada ley, pero un caso real puede tener detalles que acá no entran (contratos, herederos, otras ediciones): chequeá el texto de la ley en los enlaces del final y, si vas a editar, consultá a un profesional.</p></div>
    <div class="fila u-margin-10px-0">${DOM_EJEMPLOS.map((e, i) => `<button class="btn sec ch" data-clic="ejemploDom" data-clic-a="[${ja(i)}]">${esc(e[0])}</button>`).join('')}</div>
    <div class="tarjeta"><h3>La obra</h3>
      <div class="dos"><div class="campo-esc"><label class="c" for="dom-pais">Dónde la querés usar</label>
          <select id="dom-pais" data-cambio="setDomR" data-cambio-a="[&quot;pais&quot;,{&quot;v&quot;:1}]">${opc(paises, s.pais)}</select></div>
        <div class="campo-esc"><label class="c" for="dom-tipo">Tipo de obra ${ay('domTipo')}</label>${exp('domTipo')}
          <select id="dom-tipo" data-cambio="setDomR" data-cambio-a="[&quot;tipo&quot;,{&quot;v&quot;:1}]">${opc(D_.TIPOS, s.tipo)}</select></div></div>
      ${pide.length ? `<div class="eligen u-mt8">${pide.join('')}</div>` : ''}
      ${campos.length ? `<div class="dos u-mt8">${campos.join('')}</div>` : ''}
      ${cs.includes('origen') ? `<div class="campo-esc u-mt8"><label class="c" for="dom-origen">País donde se publicó primero ${ay('domOrigen')}</label>${exp('domOrigen')}
        <select id="dom-origen" data-cambio="setDomR" data-cambio-a="[&quot;origen&quot;,{&quot;v&quot;:1}]"><option value="">El mismo</option>${opc(paises.filter(p => p[0] !== 'ue'), s.origen)}</select></div>` : ''}
    </div>
    <div id="dom-res" aria-live="polite">${domResultado()}</div>`;
}

const domNum = v => { const t = String(v == null ? '' : v).trim(); return /^\d{1,4}$/.test(t) ? Number(t) : null; };
function domDatos() {
  const s = domS();
  return { pais: s.pais, tipo: s.tipo, origen: s.origen, muerte: domNum(s.muerte), vive: s.vive, publicacion: domNum(s.publicacion), identificado: s.identificado,
    traductorMuerte: domNum(s.traductorMuerte), traductorVive: s.traductorVive, publicacionTrad: domNum(s.publicacionTrad), hoy: new Date() };
}

// La fecha, dicha según cómo cuenta la ley: desde el 1.º de enero, o en el aniversario del hecho.
const domCuando = (r, base) => r.cuenta === 'enero' ? `el 1.º de enero de <b>${r.desde}</b>`
  : `en <b>${r.desde}</b>, el día en que se cumple el plazo desde ${base === 'publicacion' ? 'la publicación' : 'la muerte'} (la ley cuenta desde ese día)`;
function domVeredicto(r) {
  const base = r.regla && r.regla.base;
  if (r.vive) return `<p class="escl-txt"><span class="chip tin">Protegida</span></p><p>Mientras el autor viva, la obra está protegida; el plazo empieza a correr con su muerte.</p>`;
  if (r.estado === 'libre') return `<p class="escl-txt"><span class="chip ok">En dominio público</span></p><p>Está en dominio público desde ${r.cuenta === 'enero' ? `el 1.º de enero de <b>${r.desde}</b>` : `<b>${r.desde}</b> (en el aniversario)`}.</p>`;
  if (r.estado === 'depende') return `<p class="escl-txt"><span class="chip ojo">Este año</span></p><p>Pasa al dominio público <b>en ${r.desde}</b>, el día en que se cumple el plazo: antes de esa fecha, todavía está protegida.</p>`;
  return `<p class="escl-txt"><span class="chip mal">Todavía no</span></p><p>Pasa al dominio público ${domCuando(r, base)}. Faltan <b>${r.faltan} ${r.faltan === 1 ? 'año' : 'años'}</b>.</p>`;
}

function domResultado() {
  const r = Dominio.calcular(domDatos()), s = domS();
  const fuentes = `<div class="tarjeta"><h3>Chequeá la ley</h3><ul class="u-m0">${r.fuentes.map(f => `<li><a href="${urlSegura(f.url)}" target="_blank" rel="noopener">${esc(f.t)} ↗</a></li>`).join('')}</ul>
      <p class="chico tenue u-mt8">Leímos cada plazo en el texto de la ley en diciembre de 2026. Las leyes cambian: antes de editar, confirmá que el artículo sigue igual.</p></div>`;
  if (r.estado === 'falta') return `<p class="chico tenue">Cargá ${r.pide.includes('muerte') ? 'el año de muerte' : 'el año de publicación'} (cuatro cifras) para hacer la cuenta.</p>` + (s.pais === 'ar' ? domFna(r) : '');
  if (r.estado === 'sin-dato') return `<div class="tarjeta"><p class="escl-txt"><span class="chip ojo">Sin cálculo</span></p><p class="u-m0">${esc(r.texto)}</p></div>` + fuentes;
  const regla = r.regla ? `<div class="tarjeta"><h3>La regla</h3><p class="u-m0">${esc(r.regla.texto)}</p><p class="u-mt6"><span class="chip tin">${esc(r.regla.art)}</span></p></div>` : '';
  const partes = r.partes ? `<div class="tarjeta"><h3>El original y la traducción</h3><dl class="escl-ficha">
      ${[['El original', r.partes.original], ['La traducción', r.partes.traduccion]].map(([t, p]) => `<dt>${t}</dt><dd>${p.vive ? 'protegida mientras viva su autor' : p.estado === 'libre' ? `libre desde ${p.desde}` : `protegida hasta ${p.desde}`}</dd>`).join('')}</dl></div>` : '';
  const c = r.comparacion;
  const comp = c ? `<div class="tarjeta"><h3>Comparación de plazos</h3><p class="u-m0">${esc(c.texto)}</p>${c.aplica && c.res ? `<p class="u-mt6">${c.res.desde === undefined
      ? `En ${esc(c.origen)} no se pudo calcular con estos datos, así que rige el plazo local.`
      : `En ${esc(c.origen)} pasa al dominio público en ${c.res.desde}. ${c.gana ? `Como es antes, también acá queda libre desde entonces (en lugar de ${r.antes.desde}).` : 'Como no es antes, rige el plazo local.'}`}</p>` : ''}
      ${c.art ? `<p class="u-mt6"><span class="chip tin">${esc(c.art)}</span> <span class="chip tin">Convenio de Berna, art. 7.8</span></p>` : ''}</div>` : '';
  const notas = r.notas.length ? `<div class="tarjeta"><h3>Casos raros</h3><ul class="u-m0">${r.notas.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : '';
  return `<div class="tarjeta">${domVeredicto(r)}</div>${regla}${partes}${comp}${notas}${s.pais === 'ar' ? domFna(r) : ''}${fuentes}`;
}

// Dominio público pagante: Decreto-Ley 1224/58, art. 6 inc. c; Decreto 6255/58; Res. FNA 15.850/77 (t. o. con la Res. 662/2022).
function domFna(r) {
  const s = domS(), f = domFnaDe(s);
  const libre = r.estado === 'libre';
  const clases = [['obra', 'La obra tal cual (1 %)'], ['derivada', 'Traducción o adaptación nueva (0,80 %)'], ['infantil', 'Adaptación de literatura infantil hecha en el país (0,50 %)']];
  return `<div class="tarjeta"><h3>En Argentina, el dominio público se paga ${ay('domFna')}</h3>${exp('domFna')}
      <p class="u-m0">${libre ? 'Esta obra se puede editar sin pedirle permiso a nadie, pero' : 'Cuando la obra pase al dominio público, se va a poder editar sin permiso, pero'} quien la edita en la Argentina le paga un derecho al <b>Fondo Nacional de las Artes</b>: es el «dominio público pagante» (Decreto-Ley 1224/58, art. 6, inc. c).</p>
      <ul class="u-mt6"><li>Libro en papel: el <b>1 % del precio de venta al público</b> por cada ejemplar; 0,80 % si es una traducción, adaptación o resumen nuevo de la obra, y 0,50 % si además es literatura infantil producida en el país (Res. FNA 15.850/77, rubro 12.1).</li>
        <li>Se paga antes de poner la edición a la venta, con una declaración jurada de los ejemplares y el precio (Res. FNA 15.850/77, art. 28). La impresión a pedido se calcula sobre 200 ejemplares.</li>
        <li>Libro digital: tres módulos por año y por obra (rubro 12.3).</li>
        <li>No pagan los libros de enseñanza primaria y secundaria, salvo las ediciones de lujo, las de menos de 500 ejemplares y las de bibliófilo (Res. FNA 15.850/77, art. 31).</li></ul>
      <div class="dos u-mt8"><div class="campo-esc"><label class="c" for="dom-pvp">Precio de venta al público</label><div class="con-unidad"><span>$</span><input id="dom-pvp" maxlength="12" inputmode="decimal" autocomplete="off" value="${esc(s.pvp)}" data-entra="setDom" data-entra-a="[&quot;pvp&quot;,{&quot;v&quot;:1}]"></div></div>
        <div class="campo-esc"><label class="c" for="dom-tirada">Tirada</label><div class="con-unidad"><input id="dom-tirada" maxlength="7" inputmode="numeric" autocomplete="off" value="${esc(s.tirada)}" ${s.aPedido ? 'disabled' : ''} data-entra="setDom" data-entra-a="[&quot;tirada&quot;,{&quot;v&quot;:1}]"><span>ejemplares</span></div>
          <label class="elige u-mt6 ${s.aPedido ? 'on' : ''}"><input type="checkbox" ${s.aPedido ? 'checked' : ''} data-cambio="setDomR" data-cambio-a="[&quot;aPedido&quot;,{&quot;c&quot;:1}]"><span>Impresión a pedido</span></label></div></div>
      <div class="campo-esc"><label class="c" for="dom-clase">Qué se edita</label><select id="dom-clase" data-cambio="setDomR" data-cambio-a="[&quot;clase&quot;,{&quot;v&quot;:1}]">${clases.map(([k, t]) => `<option value="${k}" ${s.clase === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <p class="u-mt6" id="dom-fna">${domFnaCuenta(f)}</p>
      <p class="chico tenue u-m0">Aranceles de la Res. FNA 15.850/77 con los cambios de la Res. 662/2022. El FNA puede actualizarlos: confirmalos con el Fondo antes de editar.</p></div>`;
}

const domCifra = v => String(v == null ? '' : v).replace(/[.\s]/g, '').replace(',', '.');
const domFnaDe = s => Dominio.fna(domCifra(s.pvp), domCifra(s.tirada), s.clase, s.aPedido);
const domFnaCuenta = f => f ? `Al FNA: <b>${$$(f.porEjemplar)}</b> por ejemplar y <b>${$$(f.total)}</b> por ${f.ejemplares.toLocaleString('es-AR')} ejemplares.` : 'Cargá el precio y la tirada para ver cuánto se paga.';

let domT = null;
// El precio y la tirada solo cambian la cuenta del FNA: se reescribe ese renglón para no perder el foco del campo.
function domRefrescar(k) {
  if (k === 'pvp' || k === 'tirada') { const f = $('#dom-fna'); if (f) f.innerHTML = domFnaCuenta(domFnaDe(domS())); return; }
  const r = $('#dom-res'); if (r) r.innerHTML = domResultado();
}
function setDom(k, v) { domS()[k] = String(v == null ? '' : v).slice(0, 12); clearTimeout(domT); domT = setTimeout(() => domRefrescar(k), 200); }
function setDomR(k, v) {
  const s = domS();
  s[k] = v;
  if (k === 'pais' && s.origen === v) s.origen = '';
  render();
}
function ejemploDom(i) {
  const e = DOM_EJEMPLOS[i];
  if (!e) return;
  const s = domS();
  Object.assign(s, { origen: '', muerte: '', vive: false, publicacion: '', identificado: false, traductorMuerte: '', traductorVive: false, publicacionTrad: '' }, e[1]);
  render(); aviso('Ejemplo cargado');
}
