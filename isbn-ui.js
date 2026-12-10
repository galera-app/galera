// =====================================================================
// VALIDADOR DE ISBN Y EAN (Registro y Organización de Materiales Editoriales): valida ISBN-10, ISBN-13 y EAN-13, muestra la cuenta del
// dígito de control, convierte entre 10 y 13 y separa las partes con los rangos de la Agencia Internacional del ISBN. El motor está en
// isbn.js y los rangos en isbn-rangos.js (los escribe tools/isbn_rangos.py).
// Carga después de simuladores-ui.js (usa AYUDA, ay, exp). Estado solo de la sesión (V.isbn). Reusa los estilos .escl-*.
// =====================================================================
Object.assign(AYUDA, {
  isbnTexto: 'Uno o varios números, uno por renglón o separados por coma. Pueden ir con guiones, espacios o el rótulo «ISBN»: no cuentan.',
  isbnGen: 'Los 9 primeros dígitos de un ISBN-10 o los 12 primeros de un ISBN-13 o un EAN-13, sin el último. Te da el dígito de control.'
});
const isbnS = () => (V.isbn = V.isbn || { texto: '', gen: '' });
const ISBN_TIPO = { isbn10: 'ISBN-10', isbn13: 'ISBN-13', ean13: 'EAN-13' };
const ISBN_PARTES = [['prefijo', 'Prefijo'], ['grupo', 'Grupo de registro'], ['editorial', 'Editorial'], ['titulo', 'Publicación'], ['control', 'Control']];

function vIsbn() {
  const s = isbnS();
  return `<p class="u-mt0 chico tenue">Pegá uno o varios ISBN o códigos EAN-13: dice si son válidos, muestra la cuenta del dígito de control, pasa de ISBN-10 a ISBN-13 (y al revés) y separa las partes con los rangos de la Agencia Internacional del ISBN.</p>
    <div class="fila u-margin-10px-0">${Isbn.EJEMPLOS.map(e => `<button class="btn sec ch" data-clic="ejemploIsbn" data-clic-a="[${arg(e[1])}]">${esc(e[0])}</button>`).join('')}</div>
    <div class="tarjeta"><h3>Los números</h3>
      <div class="campo-esc"><label class="c" for="isbn-txt">ISBN o EAN-13 ${ay('isbnTexto')}</label>${exp('isbnTexto')}
        <textarea id="isbn-txt" class="escl-entrada" rows="3" spellcheck="false" autocomplete="off" inputmode="text" maxlength="4000" placeholder="978-987-738-257-0" data-entra="setIsbn" data-entra-a="[{&quot;v&quot;:1}]">${esc(s.texto)}</textarea></div>
    </div>
    <div id="isbn-res" aria-live="polite">${isbnResultado()}</div>
    <div class="tarjeta"><h3>Calcular el dígito de control</h3>
      <div class="campo-esc"><label class="c" for="isbn-gen">Los primeros 9 o 12 dígitos ${ay('isbnGen')}</label>${exp('isbnGen')}
        <input id="isbn-gen" autocomplete="off" inputmode="numeric" maxlength="30" placeholder="978-950-07-2824" value="${esc(s.gen)}" data-entra="setIsbnGen" data-entra-a="[{&quot;v&quot;:1}]"></div>
      <div id="isbn-gen-res" aria-live="polite">${isbnGenResultado()}</div></div>
    ${isbnPartesExplicadas()}`;
}

// La cuenta del dígito de control, en una tabla: dígito, peso y producto.
function isbnCuenta(c, n) {
  const filas = [['Dígito', p => p.d], ['Peso', p => p.peso], ['Producto', p => p.prod]];
  const tabla = `<div class="tabla-scroll"><table class="tabla isbn-t"><tbody>${filas.map(([t, f]) => `<tr><th scope="row">${t}</th>${c.pasos.map(p => `<td>${esc(String(f(p)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const final = c.mod === 11
    ? `${c.suma} dividido 11 da resto ${c.resto}. El control es 11 − ${c.resto} = ${11 - c.resto}${11 - c.resto === 11 ? ', que se escribe 0' : 11 - c.resto === 10 ? ', que se escribe X' : ''}.`
    : `${c.suma} dividido 10 da resto ${c.resto}. El control es 10 − ${c.resto} = ${10 - c.resto}${c.resto === 0 ? ', que se escribe 0' : ''}.`;
  const reglas = c.mod === 11 ? `Cada uno de los ${n} dígitos se multiplica por su peso, de 10 a 2, y se suman los productos.` : 'Los dígitos se multiplican por 1 y por 3, alternados, y se suman los productos.';
  return `${tabla}<p class="u-mt6">${reglas} Suma: <b>${c.suma}</b>. ${final} Control: <b>${c.control}</b>.</p>`;
}

function isbnPartes(p, sinPrefijo) {
  if (!p) return '';
  if (p.problema) return `<p class="alerta u-mt6">${esc(p.problema)}</p>`;
  const cols = ISBN_PARTES.filter(([k]) => !(sinPrefijo && k === 'prefijo'));
  return `<div class="tabla-scroll u-mt6"><table class="tabla isbn-t"><thead><tr>${cols.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead>
    <tbody><tr>${cols.map(([k]) => `<td><b>${esc(p[k])}</b>${k === 'grupo' ? `<br><span class="chico">${esc(p.zona)}</span>` : ''}</td>`).join('')}</tr></tbody></table></div>`;
}

function isbnUno(r, n, varios) {
  const cab = varios ? `<p class="escl-n">${n} · ${esc(r.entrada)}</p>` : '';
  if (r.error) return `<div class="tarjeta">${cab}<p class="escl-txt">${esc(r.entrada || '—')} <span class="chip mal">No es un ISBN</span></p><p class="u-mt6">${esc(r.error)}</p></div>`;
  const chip = r.valido && r.partes && r.partes.problema ? `<span class="chip">El control da, pero no es un ISBN asignado</span>` : r.valido ? `<span class="chip ok">${ISBN_TIPO[r.tipo]} válido</span>` : `<span class="chip mal">El control no da</span>`;
  const fila = (t, v) => v ? `<dt>${t}</dt><dd>${v}</dd>` : '';
  const ficha = r.tipo === 'ean13' ? '' : `<dl class="escl-ficha u-mt6">${fila(r.valido ? 'ISBN-13' : 'ISBN-13 con el control corregido', esc(r.isbn13g || r.isbn13))}${fila(r.valido ? 'ISBN-10' : 'ISBN-10 con el control corregido', r.isbn10 ? esc(r.isbn10g || r.isbn10) : 'no tiene (empieza con 979)')}</dl>`;
  const veredicto = r.valido ? '' : `<p class="u-mt6">El dígito de control es <b>${esc(r.dado)}</b>, pero la cuenta da <b>${esc(r.correcto)}</b>.</p>`;
  return `<div class="tarjeta">${cab}<p class="escl-txt">${esc(r.guiones || r.limpio)} ${chip}</p>${veredicto}
      ${isbnPartes(r.partes, r.tipo === 'isbn10')}${ficha}
      ${r.notas.map(x => `<p class="chico tenue u-mt6">${esc(x)}</p>`).join('')}
      <details class="escl-det" ${varios ? '' : 'open'}><summary>El dígito de control, paso a paso</summary>${isbnCuenta(r.calculo, r.tipo === 'isbn10' ? 9 : 12)}</details></div>`;
}

function isbnResultado() {
  const { items, total } = Isbn.revisar(isbnS().texto);
  if (!items.length) return `<p class="chico tenue">Escribí un ISBN para ver si es válido y separarlo en partes.</p>`;
  const varios = items.length > 1;
  const buenos = items.filter(r => r.valido).length;
  const resumen = varios ? `<p class="chico">${buenos} de ${items.length} válidos.${total > items.length ? ` Se revisan los primeros ${items.length} de ${total}.` : ''}</p>` : '';
  return resumen + items.map((r, i) => isbnUno(r, i + 1, varios)).join('');
}

function isbnGenResultado() {
  const g = Isbn.generar(isbnS().gen);
  if (g.error) return `<p class="alerta u-mt6">${esc(g.error)}</p>`;
  if (!g.calculo) return '';
  const otro = g.tipo === 'isbn10' ? `ISBN-13: <b>${esc(g.isbn13)}</b>` : g.tipo === 'isbn13' ? (g.isbn10 ? `ISBN-10: <b>${esc(g.isbn10)}</b>` : 'Sin ISBN-10 (empieza con 979).') : 'No empieza con 978 o 979: es un EAN-13, no un ISBN.';
  return `<p class="escl-txt u-mt6">${esc(g.guiones || g.completo)} <span class="chip ok">${ISBN_TIPO[g.tipo]}</span></p>
    <p class="u-mt6">${otro}</p>${isbnCuenta(g.calculo, g.tipo === 'isbn10' ? 9 : 12)}`;
}

function isbnPartesExplicadas() {
  const f = Isbn.FECHA.split('-').reverse().join('/');
  return `<details class="tarjeta pasos"><summary><b>Qué es cada parte</b></summary>
    <dl class="escl-ficha u-mt6">
      <dt>Prefijo</dt><dd>978 o 979: el código EAN para libros (Bookland). Los ISBN-10 no lo tienen.</dd>
      <dt>Grupo de registro</dt><dd>Un país, una zona geográfica o una lengua: 950, 987 y 631 son de Argentina; 84, de España; 607, 968 y 970, de México.</dd>
      <dt>Editorial</dt><dd>El número que la agencia del grupo le asigna a cada editorial. Cuanto más corto, más títulos puede publicar con él.</dd>
      <dt>Publicación</dt><dd>Cada título y cada edición o formato (tapa dura, rústica, e-book) lleva el suyo.</dd>
      <dt>Control</dt><dd>Un dígito que sale de la cuenta con los anteriores y detecta un dígito mal copiado y casi todos los cambios de lugar entre dos dígitos vecinos.</dd>
    </dl>
    <p class="u-mt6">Los guiones no son parte del número, pero ayudan a leerlo: el largo de cada parte cambia según el grupo y la editorial. Galera los pone con los rangos de la Agencia Internacional del ISBN del ${esc(f)}.</p>
    <p class="u-mt6">En la Argentina, el ISBN lo asigna la Agencia Argentina de ISBN, que funciona en la Cámara Argentina del Libro (CAL). En otros países lo asigna la agencia nacional de cada grupo.</p>
    <p class="chico tenue u-mt6">Fuentes: norma ISO 2108 y Manual del usuario del ISBN (Agencia Internacional del ISBN). Que el control dé bien no prueba que el libro exista: para eso, buscalo en el catálogo de la agencia.</p></details>`;
}

let isbnT = null;
function isbnPintar(id, f) { const r = $(id); if (r) r.innerHTML = f(); }
function setIsbn(v) {
  isbnS().texto = String(v || '').slice(0, 4000);
  clearTimeout(isbnT);
  isbnT = setTimeout(() => isbnPintar('#isbn-res', isbnResultado), 200);
}
function setIsbnGen(v) { isbnS().gen = String(v || '').slice(0, 30); isbnPintar('#isbn-gen-res', isbnGenResultado); }
function ejemploIsbn(t) { isbnS().texto = t; render(); aviso('Ejemplo cargado'); }
