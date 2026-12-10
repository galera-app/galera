// Validador de ISBN y EAN (Registro y Organización de Materiales Editoriales).
// Reglas de la norma ISO 2108 (ISBN) y del Manual del usuario del ISBN de la Agencia Internacional del ISBN (7.ª ed., 2017):
// - ISBN-10: nueve dígitos y uno de control. Pesos 10 a 1; la suma tiene que dar múltiplo de 11. El control es 11 − (suma de los
//   nueve primeros con pesos 10…2) mód 11; si da 10 se escribe X, y si da 11, 0.
// - ISBN-13 (y cualquier EAN-13): doce dígitos y uno de control. Pesos 1 y 3 alternados; el control es 10 − (suma mód 10), y si da 10, 0.
// - Un ISBN-10 pasa a ISBN-13 con el prefijo 978 y un control nuevo. Solo los 978 tienen ISBN-10: los 979 no.
// - Las partes (prefijo, grupo de registro, editorial, publicación y control) se separan con los rangos de la Agencia (isbn-rangos.js).
// Sin DOM: lo usa isbn-ui.js y lo prueban tools/pruebas/isbn.test.js y tools/probar_simuladores.js.
const Isbn = (() => {
  const R = typeof IsbnRangos !== 'undefined' ? IsbnRangos : require('./isbn-rangos.js');
  const MAX = 50;   // números por consulta
  const SEP = /[\s\-‐‑‒–—―.·_/]/g;

  // ----- dígito de control -----
  function control10(nueve) {
    const pasos = [...nueve].map((d, i) => ({ d, peso: 10 - i, prod: (10 - i) * +d }));
    const suma = pasos.reduce((s, p) => s + p.prod, 0), resto = suma % 11, v = (11 - resto) % 11;
    return { pasos, suma, resto, mod: 11, valor: v, control: v === 10 ? 'X' : String(v) };
  }
  function control13(doce) {
    const pasos = [...doce].map((d, i) => ({ d, peso: i % 2 ? 3 : 1, prod: (i % 2 ? 3 : 1) * +d }));
    const suma = pasos.reduce((s, p) => s + p.prod, 0), resto = suma % 10, v = (10 - resto) % 10;
    return { pasos, suma, resto, mod: 10, valor: v, control: String(v) };
  }
  // ISSN (ISO 3297): siete dígitos con pesos 8…2, mód 11, X si da 10. Sirve para leer un EAN-13 con prefijo 977.
  function controlIssn(siete) {
    const suma = [...siete].reduce((s, d, i) => s + (8 - i) * +d, 0), v = (11 - suma % 11) % 11;
    return v === 10 ? 'X' : String(v);
  }

  // ----- conversiones -----
  const a13 = isbn10 => { const doce = '978' + isbn10.slice(0, 9); return doce + control13(doce).control; };
  const a10 = isbn13 => { if (!isbn13.startsWith('978')) return null; const nueve = isbn13.slice(3, 12); return nueve + control10(nueve).control; };

  // ----- rangos y guiones -----
  // Las reglas terminan siempre en 9999999 (lo controla tools/isbn_rangos.py), así que alguna cubre el número.
  const largoEn = (reglas, siete) => +reglas.split(' ').find(r => +siete <= +r.split(':')[0]).split(':')[1];
  const siete = s => (s + '0000000').slice(0, 7);
  // Separa un ISBN-13 (13 dígitos, con el control que tenga) en sus partes. No valida el control.
  function separar(isbn13) {
    const prefijo = isbn13.slice(0, 3), resto = isbn13.slice(3, 12), control = isbn13.slice(12);
    const out = { prefijo, grupo: '', editorial: '', titulo: '', control, zona: '', fecha: R.fecha, guiones: '', problema: '' };
    const rp = R.prefijos[prefijo];
    if (!rp) { out.problema = `El prefijo ${prefijo} no es de libros: los ISBN empiezan con 978 o 979.`; return out; }
    const lg = largoEn(rp, siete(resto));
    const clave = lg ? prefijo + '-' + resto.slice(0, lg) : '';
    const g = R.grupos[clave];
    if (!g) { out.problema = `El grupo de registro que sigue a ${prefijo} no está asignado en los rangos de la Agencia Internacional (${R.fecha}).`; return out; }
    out.grupo = resto.slice(0, lg); out.zona = g[0];
    const tras = resto.slice(lg), le = largoEn(g[1], siete(tras));
    if (!le) { out.problema = `El número de editorial cae en un rango que la Agencia todavía no asignó para ${g[0]} (rangos del ${R.fecha}).`; return out; }
    out.editorial = tras.slice(0, le); out.titulo = tras.slice(le);
    out.guiones = [prefijo, out.grupo, out.editorial, out.titulo, control].join('-');
    return out;
  }
  const guiones10 = (isbn10, partes) => partes.guiones ? partes.guiones.slice(4, -1) + isbn10.slice(-1) : '';

  // ----- entrada -----
  // Saca rótulos («ISBN», «ISBN-13:», «EAN»), espacios, guiones y puntos. La x final se pasa a mayúscula.
  const limpiar = s => String(s || '').replace(/\b(?:ISBN|EAN|GTIN)(?:[\s-]*1[03](?!\d))?\s*:?/gi, '').replace(SEP, '').toUpperCase();
  // Varios números: uno por renglón o separados por coma o punto y coma. En un mismo renglón, si lo limpio no tiene el largo de
  // un número y hay espacios, prueba con cada pedazo.
  function extraer(texto) {
    const out = [];
    for (const linea of String(texto || '').split(/[\n\r,;]+/)) {
      const t = linea.trim();
      if (!t) continue;
      const l = limpiar(t);
      if (l.length === 10 || l.length === 13 || !/\s/.test(t.replace(/\b(?:ISBN|EAN|GTIN)(?:[\s-]*1[03](?!\d))?\s*:?\s*/gi, ''))) out.push(t);
      else out.push(...t.split(/\s+/).filter(x => /\d/.test(x)));   // «Rayuela 978…»: la palabra sola no cuenta como número
    }
    return out;
  }

  function analizar(entrada) {
    const limpio = limpiar(entrada);
    const base = { entrada: String(entrada).trim(), limpio, tipo: '', valido: false, error: '', dado: '', correcto: '', calculo: null,
      isbn10: '', isbn13: '', isbn10g: '', isbn13g: '', partes: null, guiones: '', notas: [] };
    if (!limpio) return { ...base, error: 'No hay dígitos.' };
    const malos = limpio.replace(/[0-9X]/g, '');
    if (malos) return { ...base, error: `Tiene caracteres que no van en un ISBN: ${[...new Set(malos)].join(' ')}.` };
    if (limpio.length === 10) {
      if (limpio.slice(0, 9).includes('X')) return { ...base, tipo: 'isbn10', error: 'La X solo puede ir al final, como dígito de control (vale 10).' };
      const c = control10(limpio.slice(0, 9)), dado = limpio[9];
      const r = { ...base, tipo: 'isbn10', calculo: c, dado, correcto: c.control, valido: dado === c.control };
      const bueno = limpio.slice(0, 9) + c.control;
      r.isbn10 = bueno; r.isbn13 = a13(bueno);
      const p13 = separar(r.isbn13);
      r.isbn13g = p13.guiones; r.isbn10g = guiones10(bueno, p13); r.guiones = guiones10(limpio, p13);
      r.partes = { ...p13, prefijo: '', control: dado };
      r.notas.push(r.valido ? 'Desde 2007 los libros llevan ISBN-13: este es su equivalente con el prefijo 978.'
        : `Con estos nueve primeros dígitos, el control tendría que ser ${c.control}. Si el error está en otro dígito, el control no lo dice: revisá contra el libro o el catálogo.`);
      return r;
    }
    if (limpio.length === 13) {
      if (limpio.includes('X')) return { ...base, tipo: 'ean13', error: 'Un ISBN-13 o EAN-13 tiene solo dígitos: la X va únicamente en el ISBN-10.' };
      const c = control13(limpio.slice(0, 12)), dado = limpio[12], pre = limpio.slice(0, 3);
      const bueno = limpio.slice(0, 12) + c.control;
      const r = { ...base, calculo: c, dado, correcto: c.control, valido: dado === c.control };
      if (pre === '978' || pre === '979') {
        r.tipo = 'isbn13'; r.isbn13 = bueno; r.isbn10 = a10(bueno) || '';
        r.partes = separar(limpio); r.guiones = r.partes.guiones;
        r.isbn13g = separar(bueno).guiones; r.isbn10g = r.isbn10 ? guiones10(r.isbn10, r.partes) : '';
        if (pre === '979') r.notas.push(limpio[3] === '0' ? 'El 979-0 es del ISMN (música impresa), no del ISBN.' : 'Los ISBN que empiezan con 979 no tienen ISBN-10: nacieron cuando ya se usaba el de 13 dígitos.');
      } else {
        r.tipo = 'ean13';
        if (pre === '977') { const s = limpio.slice(3, 10); r.notas.push(`El 977 es del ISSN (publicaciones periódicas): ISSN ${s.slice(0, 4)}-${s.slice(4)}${controlIssn(s)}.`); }
        else r.notas.push('Es un código EAN-13 (GTIN-13) válido para un producto, pero no un ISBN: los libros empiezan con 978 o 979.');
      }
      if (!r.valido) r.notas.push(`Con estos doce primeros dígitos, el control tendría que ser ${c.control}. Si el error está en otro dígito, el control no lo dice: revisá contra el libro o el catálogo.`);
      return r;
    }
    return { ...base, error: `Tiene ${limpio.length} ${limpio.length === 1 ? 'dígito' : 'dígitos'}: un ISBN-10 tiene 10 y un ISBN-13 o EAN-13, 13.` };
  }

  // Varios números a la vez (hasta MAX).
  function revisar(texto) {
    const todos = extraer(texto);
    return { items: todos.slice(0, MAX).map(analizar), total: todos.length };
  }

  // Generador: con 9 dígitos da el ISBN-10 (y su ISBN-13); con 12, el EAN-13 o ISBN-13.
  function generar(texto) {
    const l = limpiar(texto);
    if (/[^0-9]/.test(l)) return { error: 'Escribí solo dígitos (los guiones y espacios no cuentan).' };
    if (l.length === 9) {
      const c = control10(l), isbn10 = l + c.control;
      return { error: '', tipo: 'isbn10', calculo: c, completo: isbn10, isbn13: a13(isbn10), guiones: guiones10(isbn10, separar(a13(isbn10))) };
    }
    if (l.length === 12) {
      const c = control13(l), completo = l + c.control, libro = /^97[89]/.test(l);
      const partes = libro ? separar(completo) : null;
      return { error: '', tipo: libro ? 'isbn13' : 'ean13', calculo: c, completo, isbn10: libro ? a10(completo) || '' : '', guiones: partes ? partes.guiones : '' };
    }
    return { error: l.length ? `Tiene ${l.length} ${l.length === 1 ? 'dígito' : 'dígitos'}: hacen falta 9 (ISBN-10) o 12 (ISBN-13 o EAN-13).` : '' };
  }

  const zona = (grupo, prefijo = '978') => (R.grupos[prefijo + '-' + grupo] || [''])[0];
  // ISBN reales (verificados en catálogos): Rayuela (Alfaguara, 2016), El Aleph (Emecé, 2009), Cien años de soledad (Sudamericana, 2010),
  // Rayuela (Cátedra, 1984), Cien años de soledad (Diana, México, 2012) y la revista Nature (ISSN 0028-0836).
  const EJEMPLOS = [
    ['Rayuela', '978-987-738-257-0'],
    ['Un ISBN-10 con X', '950-04-2309-X'],
    ['Con un dígito mal', '978-950-07-2824-8'],
    ['Varios a la vez', '9789500728249\n84-376-0457-5\n978-607-07-1486-3\n9770028083002'],
  ];

  return { MAX, FECHA: R.fecha, limpiar, extraer, control10, control13, controlIssn, a13, a10, separar, analizar, revisar, generar, zona, EJEMPLOS };
})();
if (typeof module !== 'undefined') module.exports = Isbn;
