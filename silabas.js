// Silabeo y tildación del castellano según la Ortografía de la lengua española (RAE y ASALE, 2010).
// Sin DOM: lo usan el simulador de silabeo y, después, la métrica castellana y el corte de palabras.
//   Silabas.analizar(palabra)            cómo se lee y si la tilde está bien, tal como está escrita
//   Silabas.acentuar(palabra, vocal)     cómo se escribe si el acento cae en esa vocal (índice en .vocales)
//   Silabas.texto(texto)                 una entrada de analizar() por palabra
// Reglas: vocales abiertas (a, e, o) y cerradas (i, u); diptongo = abierta + cerrada átona, cerrada átona + abierta o dos
// cerradas distintas; la h intercalada no impide el diptongo; la u de gue, gui, que, qui no suena; la y final tras vocal es
// vocal (rey, muy). Entre vocales, una consonante va con la siguiente; dos, se separan salvo los grupos pl, bl, fl, cl, gl,
// kl, pr, br, fr, cr, gr, kr, tr, dr y tl; ch, ll y rr no se separan.
const Silabas = (() => {
  const ABIERTAS = 'aeo', TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }, SIN = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
  const VOCAL = /[aeiouáéíóúü]/;
  const GRUPOS = new Set(['pl', 'bl', 'fl', 'cl', 'gl', 'kl', 'pr', 'br', 'fr', 'cr', 'gr', 'kr', 'tr', 'dr', 'tl']);
  const base = c => SIN[c] || c;
  const conTilde = c => 'áéíóú'.includes(c);
  const esVocal = c => VOCAL.test(c);

  // Letras → unidades: consonantes (ch, ll, rr, qu y gu ante e/i cuentan como una) y vocales con sus rasgos.
  function unidades(w) {
    const u = [];
    for (let i = 0; i < w.length;) {
      const c = w[i], s = w[i + 1], t = w[i + 2];
      const dos = c + (s || '');
      if (dos === 'ch' || dos === 'll' || dos === 'rr' || dos === 'qu' || (dos === 'gu' && t && 'eiéí'.includes(t))) {
        u.push({ t: 'C', ini: i, fin: i + 2, s: dos, muda: dos === 'qu' || dos === 'gu' }); i += 2; continue;
      }
      if (c === 'y' && (s === undefined || !esVocal(s))) {   // y final o ante consonante: vocal (rey, whisky, Byron); ante vocal, consonante (yo, reyes)
        u.push({ t: 'V', ini: i, fin: i + 1, s: c, b: 'i', abierta: false, tilde: false, y: true }); i++; continue;
      }
      if (esVocal(c)) {
        const b = base(c);
        u.push({ t: 'V', ini: i, fin: i + 1, s: c, b, abierta: ABIERTAS.includes(b), tilde: conTilde(c) });
      } else u.push({ t: 'C', ini: i, fin: i + 1, s: c });
      i++;
    }
    return u;
  }

  // ¿Pueden ir en la misma sílaba dos vocales seguidas?
  function diptongo(a, b) {
    if (a.abierta && b.abierta) return false;                       // dos abiertas: hiato
    if ((!a.abierta && a.tilde && b.abierta) || (!b.abierta && b.tilde && a.abierta)) return false;   // cerrada tónica + abierta
    if (!a.abierta && !b.abierta && a.b === b.b) return false;     // ii, uu (chiita, duunviro)
    return true;
  }

  function puedeSumar(nuc, v) {
    if (!diptongo(nuc[nuc.length - 1], v)) return false;
    const todas = nuc.concat([v]);
    if (todas.filter(x => x.abierta).length > 1 || todas.length > 3) return false;
    return todas.length < 3 || (!todas[0].abierta && todas[1].abierta && !todas[2].abierta);
  }

  // Separa una palabra en minúsculas (solo letras). Devuelve las sílabas como rangos de letras y los núcleos.
  function separar(w) {
    const u = unidades(w);
    const nucleos = [];   // { v: [unidades vocales], ini, fin } (fin: después de la última vocal; incluye la h intercalada)
    let ultimo = -1;
    u.forEach((x, k) => {
      if (x.t !== 'V') return;
      const n = nucleos[nucleos.length - 1];
      const entre = n ? u.slice(ultimo + 1, k) : null;
      if (n && (entre.length === 0 || (entre.length === 1 && entre[0].s === 'h')) && puedeSumar(n.v, x)) {
        n.v.push(x); n.fin = x.fin;
      } else if (n && (entre.length === 0 || (entre.length === 1 && entre[0].s === 'h')) && n.v.length === 2 && !n.v[1].abierta && !n.v[1].tilde && x.abierta && diptongo(n.v[1], x) &&
        (!n.v[0].abierta || n.v[1].ini > n.v[0].fin)) {   // cerrada (o h) + cerrada + abierta: la cerrada va con la abierta (vi-hue-la, rompe-hie-los; no pa-ra-noi-a)
        const y = n.v.pop(); n.fin = n.v[0].fin; n.uFin = n.uIni;
        nucleos.push({ v: [y, x], ini: y.ini, fin: x.fin, uIni: ultimo });
      } else nucleos.push({ v: [x], ini: x.ini, fin: x.fin, uIni: k });
      nucleos[nucleos.length - 1].uFin = k;
      ultimo = k;
    });
    if (!nucleos.length) return null;
    const cortes = [];   // posición de letra donde empieza cada sílaba desde la segunda
    for (let j = 1; j < nucleos.length; j++) {
      const cons = u.slice(nucleos[j - 1].uFin + 1, nucleos[j].uIni);
      let pasan = cons.length ? 1 : 0;
      if (cons.length >= 2) {
        const a = cons[cons.length - 2], b = cons[cons.length - 1];
        if (a.s.length === 1 && b.s.length === 1 && GRUPOS.has(a.s + b.s) && !(/^(subr|abrog)/.test(w) && a.ini === w.indexOf('r') - 1 && a.s === 'b')) pasan = 2;
      }
      cortes.push(pasan ? cons[cons.length - pasan].ini : nucleos[j].ini);
    }
    const lim = [0].concat(cortes, [w.length]);
    const silabas = nucleos.map((n, j) => ({ ini: lim[j], fin: lim[j + 1], nucleo: n }));
    return { silabas, nucleos, unidades: u };
  }

  // Vocal que lleva la tilde dentro del núcleo: la abierta; entre dos cerradas, la segunda.
  const vocalDeTilde = n => n.v.find(x => x.abierta) || n.v[n.v.length - 1];

  const NOMBRE = ['aguda', 'llana', 'esdrújula', 'sobresdrújula'];
  const ADVERBIO_NO = new Set(['ali', 'au', 'la', 'co', 'fo', 'ci', 'ator', 'experi', 'docu', 'comple', 'imple', 'incre', 'frag', 'pig', 'seg',
    'argu', 'regla', 'sedi', 'suple', 'de', 'cle', 'vehe', 'incle', 'ce', 'ame', 'tor', 'pala', 'ali', 'ape', 'cu', 'sar', 'calla', 'enfo', 'pi', 'ce', 'orna', 'para',
    'funda', 'presu', 'senti', 'pavi', 'fer', 'reco', 'atra', 'ac', 'impe', 'deme', 'esca', 'gra', 'inco', 'li', 'mo', 'pri']);
  // Monosílabos y otras palabras con tilde diacrítica (Ortografía 2010, § 3.4.3). [sin tilde, con tilde, cuándo lleva]
  const DIACRITICAS = [
    ['tu', 'tú', 'pronombre personal (tú sabés); sin tilde es posesivo (tu libro)'],
    ['el', 'él', 'pronombre personal (para él); sin tilde es artículo (el libro)'],
    ['mi', 'mí', 'pronombre personal (para mí); sin tilde es posesivo o nota musical'],
    ['si', 'sí', 'adverbio de afirmación o pronombre (dijo que sí; volvió en sí); sin tilde es conjunción o nota'],
    ['te', 'té', 'sustantivo, la infusión; sin tilde es pronombre'],
    ['se', 'sé', 'del verbo saber o ser (no sé; sé bueno); sin tilde es pronombre'],
    ['de', 'dé', 'del verbo dar (que le dé); sin tilde es preposición'],
    ['mas', 'más', 'adverbio de cantidad (más tiempo); sin tilde es conjunción adversativa, «pero»'],
    ['aun', 'aún', '«todavía» (aún no llegó); sin tilde equivale a «incluso» (aun así)'],
    ['que', 'qué', 'interrogativo o exclamativo (¿qué pasó?); sin tilde es relativo o conjunción'],
    ['quien', 'quién', 'interrogativo o exclamativo'], ['quienes', 'quiénes', 'interrogativo o exclamativo'],
    ['cual', 'cuál', 'interrogativo o exclamativo'], ['cuales', 'cuáles', 'interrogativo o exclamativo'],
    ['cuan', 'cuán', 'interrogativo o exclamativo'], ['cuanto', 'cuánto', 'interrogativo o exclamativo'],
    ['cuanta', 'cuánta', 'interrogativo o exclamativo'], ['cuantos', 'cuántos', 'interrogativo o exclamativo'],
    ['cuantas', 'cuántas', 'interrogativo o exclamativo'], ['como', 'cómo', 'interrogativo o exclamativo (¿cómo?)'],
    ['donde', 'dónde', 'interrogativo o exclamativo'], ['adonde', 'adónde', 'interrogativo o exclamativo'],
    ['cuando', 'cuándo', 'interrogativo o exclamativo'],
  ];
  const DIA_SIN = new Map(DIACRITICAS.map(d => [d[0], d])), DIA_CON = new Map(DIACRITICAS.map(d => [d[1], d]));
  // Tilde optativa desde la Ortografía 2010: la RAE recomienda no ponerla (y desde 2023 la admite si hay ambigüedad).
  const OPTATIVAS = new Set(['sólo', 'éste', 'ésta', 'éstos', 'éstas', 'ése', 'ésa', 'ésos', 'ésas', 'aquél', 'aquélla', 'aquéllos', 'aquéllas']);
  // Palabras que solo existen con tilde: sin ella no hay otra palabra igual (no van papá/papa, público/publico, número/numero…).
  const SIEMPRE = ['también', 'después', 'además', 'así', 'aquí', 'allí', 'ahí', 'allá', 'acá', 'jamás', 'quizás', 'atrás', 'detrás', 'adiós',
    'día', 'días', 'país', 'países', 'fácil', 'difícil', 'útil', 'árbol', 'lápiz', 'rápido', 'rápida', 'música', 'teléfono', 'economía',
    'energía', 'filosofía', 'biología', 'tecnología', 'poesía', 'policía', 'código', 'únicamente', 'único', 'única',
    'según', 'algún', 'ningún', 'común', 'están', 'sofá',
    'menú', 'jabón', 'corazón', 'razón', 'canción', 'lección', 'sábado', 'miércoles', 'éxito', 'cámara',
    'básico', 'política', 'político', 'histórico', 'histórica', 'técnico', 'técnica', 'fútbol',
    'lápices', 'árboles', 'exámenes', 'jóvenes', 'imágenes', 'orígenes', 'volúmenes', 'régimen', 'espécimen', 'carácter'];
  const SIEMPRE_MAP = new Map(SIEMPRE.map(p => [p.normalize('NFD').replace(/[́]/g, '').normalize('NFC'), p]));

  const quitarTildes = w => w.replace(/[áéíóú]/g, c => SIN[c]);
  const igualCaja = (orig, nueva) => [...nueva].map((c, i) => orig[i] && orig[i] !== orig[i].toLowerCase() ? c.toUpperCase() : c).join('');

  // La regla que decide la tilde, dada la sílaba tónica (0 = la última) y la palabra en minúsculas.
  function regla(w, desdeElFinal, nSil) {
    const fin = base(w[w.length - 1]), ante = base(w[w.length - 2] || '');
    const vocalFin = 'aeiou'.includes(fin) && !(fin === 'y');
    const consAntes = ante && !'aeiou'.includes(ante);
    if (nSil === 1) return { clase: 'monosílabo', lleva: false, txt: 'Monosílabo: no lleva tilde, salvo la diacrítica.' };
    const clase = NOMBRE[Math.min(desdeElFinal, 3)];
    if (desdeElFinal >= 2) return { clase, lleva: true, txt: `${clase[0].toUpperCase() + clase.slice(1)}: lleva tilde siempre.` };
    const termina = vocalFin ? 'en vocal' : fin === 'y' ? 'en -y, que cuenta como consonante' : `en -${fin}`;
    if (desdeElFinal === 0) {
      if ((fin === 'n' || fin === 's') && consAntes) return { clase, lleva: false, txt: `Aguda terminada en -${fin} precedida de otra consonante (robots): no lleva tilde.` };
      const lleva = vocalFin || fin === 'n' || fin === 's';
      return { clase, lleva, txt: lleva ? `Aguda terminada ${termina}: lleva tilde.` : `Aguda terminada ${termina}: no lleva tilde.` };
    }
    if (fin === 's' && consAntes) return { clase, lleva: true, txt: 'Llana terminada en -s precedida de otra consonante (bíceps): lleva tilde.' };
    const lleva = !(vocalFin || fin === 'n' || fin === 's');
    return { clase, lleva, txt: lleva ? `Llana terminada ${termina}: lleva tilde.` : `Llana terminada ${termina}: no lleva tilde.` };
  }

  // Vocales, diptongos, triptongos e hiatos de una palabra ya separada.
  function fenomenos(w, sep) {
    const d = [], t = [], h = [];
    sep.nucleos.forEach(n => {
      if (n.v.length === 2) d.push(n.v.map(x => w.slice(x.ini, x.fin)).join(''));
      if (n.v.length === 3) t.push(n.v.map(x => w.slice(x.ini, x.fin)).join(''));
    });
    for (let j = 1; j < sep.nucleos.length; j++) {
      const a = sep.nucleos[j - 1], b = sep.nucleos[j];
      const entre = sep.unidades.slice(a.uFin + 1, b.uIni);
      if (!entre.length || (entre.length === 1 && entre[0].s === 'h')) {
        const x = a.v[a.v.length - 1], y = b.v[0];
        h.push(w.slice(x.ini, x.fin) + '-' + w.slice(y.ini, y.fin));
      }
    }
    return { diptongos: d, triptongos: t, hiatos: h };
  }

  function armar(orig, w, sep, silTonica, notas) {
    const nSil = sep.silabas.length, desde = nSil - 1 - silTonica;
    const r = regla(w, desde, nSil);
    const nuc = sep.silabas[silTonica].nucleo;
    const tonica = nuc.v.find(x => x.tilde) || vocalDeTilde(nuc);
    // Hiato con cerrada tónica: la tilde va siempre (país, búho, reúne).
    const vecinas = [];
    sep.nucleos.forEach((n, j) => { if (n === nuc) { if (j > 0) vecinas.push(sep.nucleos[j - 1]); if (j < sep.nucleos.length - 1) vecinas.push(sep.nucleos[j + 1]); } });
    const pegada = m => { const a = Math.min(m.uFin, nuc.uFin), b = Math.max(m.uIni, nuc.uIni); const entre = sep.unidades.slice(a + 1, b); return !entre.length || (entre.length === 1 && entre[0].s === 'h'); };
    const hiatoCerrada = !tonica.abierta && nuc.v.length === 1 && vecinas.some(m => pegada(m) && m.v.some(x => x.abierta));
    let lleva = r.lleva, txt = r.txt;
    if (hiatoCerrada) { lleva = true; txt = 'La vocal tónica es cerrada (i, u) y está en hiato con una abierta: lleva tilde siempre, sea aguda, llana o esdrújula (país, búho, reúne).'; }
    const donde = lleva ? (hiatoCerrada ? tonica : vocalDeTilde(nuc)) : null;
    let correcta = '';
    for (let i = 0; i < w.length; i++) {
      const c = w[i];
      correcta += donde && i === donde.ini && !donde.y ? TILDE[base(c)] : (conTilde(c) ? SIN[c] : c);
    }
    return { clase: hiatoCerrada && nSil > 1 ? r.clase : r.clase, lleva, regla: txt, correcta: igualCaja(orig, correcta), tonica: silTonica, notas };
  }

  function salida(orig, w, sep, extra) {
    const silabas = sep.silabas.map((s, j) => ({ texto: orig.slice(s.ini, s.fin), tonica: j === extra.tonica }));
    const vocales = sep.unidades.filter(x => x.t === 'V').map(x => ({ letra: orig.slice(x.ini, x.fin), pos: x.ini }));
    const notas = extra.notas.slice();
    if (/tl/.test(w) && sep.silabas.some(s => w.slice(s.ini, s.ini + 2) === 'tl')) notas.push('La secuencia tl va en la misma sílaba en casi toda América (a-tle-ta); en buena parte de España se separa (at-le-ta). Las dos son correctas.');
    return Object.assign({ palabra: orig, separada: silabas.map(s => s.texto).join('-'), silabas, vocales }, fenomenos(orig.toLowerCase(), sep), extra, { notas });
  }

  // Adverbios en -mente: dos acentos; la tilde es la del adjetivo (rápida → rápidamente).
  function adverbio(w) {
    if (!w.endsWith('mente') || w.length < 8) return null;
    const raiz = w.slice(0, -5), sin = quitarTildes(raiz);
    if (ADVERBIO_NO.has(sin) || !/[aeiouáéíóúlnrsz]$/.test(raiz)) return null;
    if (!/[aeiouáéíóú]$/.test(raiz) && !/(l|n|r|s|z)$/.test(raiz)) return null;
    if (/[^aeiouáéíóú]e$/.test(raiz) && !/(nte|ble|ce|ve|re|ue|te|de|ne|me|ge|pe|ie|le|se|oe)$/.test(raiz)) return null;
    return raiz;
  }

  // Analiza una palabra tal como está escrita.
  function analizar(palabra) {
    const orig = String(palabra || '').normalize('NFC');
    const w = orig.toLowerCase();
    if (!/^[a-zñáéíóúü]+$/.test(w)) return { palabra: orig, estado: 'no', regla: 'Escribí una palabra con letras del castellano.' };
    const raiz = adverbio(w);
    if (raiz) {
      const a = analizar(orig.slice(0, raiz.length)), m = analizar(orig.slice(raiz.length));
      if (a.estado === 'no' || m.estado === 'no') return a.estado === 'no' ? a : m;
      return Object.assign({}, a, {
        palabra: orig, separada: a.separada + '-' + m.separada, silabas: a.silabas.concat(m.silabas.map(s => Object.assign({}, s, { secundaria: s.tonica, tonica: false }))),
        vocales: a.vocales.concat(m.vocales.map(v => ({ letra: v.letra, pos: v.pos + raiz.length }))),
        diptongos: a.diptongos.concat(m.diptongos), triptongos: a.triptongos, hiatos: a.hiatos,
        clase: 'adverbio en -mente', correcta: a.correcta + m.correcta, adverbio: true,
        regla: `Adverbio en -mente: tiene dos acentos y conserva la tilde del adjetivo (${a.correcta}). ${a.regla}`,
      });
    }
    const sep = separar(w);
    if (!sep) return { palabra: orig, estado: 'no', regla: 'No tiene vocales: no se puede separar en sílabas.' };
    const tildes = sep.unidades.filter(x => x.t === 'V' && x.tilde);
    const notas = [];
    if (tildes.length > 1) {
      const r = salida(orig, w, sep, Object.assign(armar(orig, w, sep, sep.silabas.findIndex(s => s.nucleo.v.includes(tildes[0])), notas), { estado: 'mal' }));
      r.regla = 'Una palabra lleva una tilde como mucho (salvo los compuestos con guion). ' + r.regla;
      return r;
    }
    let silT;
    if (tildes.length) silT = sep.silabas.findIndex(s => s.nucleo.v.includes(tildes[0]));
    else {
      const n = sep.silabas.length, fin = base(w[w.length - 1]), ante = base(w[w.length - 2] || '');
      const llana = 'aeiou'.includes(fin) || ((fin === 'n' || fin === 's') && 'aeiou'.includes(ante)) || (fin === 'n' && n > 1);
      silT = n === 1 ? 0 : llana ? n - 2 : n - 1;
    }
    const r = armar(orig, w, sep, silT, notas);
    let estado = 'bien';
    const dSin = DIA_SIN.get(w), dCon = DIA_CON.get(w);
    if (tildes.length) {
      if (r.correcta.toLowerCase() === w) estado = 'bien';
      else if (dCon) { estado = 'bien'; r.correcta = orig; r.regla = `Tilde diacrítica: «${dCon[1]}» la lleva cuando es ${dCon[2]}.`; }
      else if (OPTATIVAS.has(w)) { estado = 'optativa'; r.regla = 'Desde la Ortografía de 2010, la RAE recomienda escribirla sin tilde («solo», «este»…). Desde 2023 la admite solo si hay riesgo de ambigüedad.'; }
      else if (w === 'ó') { estado = 'sobra'; r.correcta = 'o'; r.regla = 'La conjunción «o» no lleva tilde, ni siquiera entre cifras (Ortografía 2010).'; }
      else estado = /[áéíóú]/.test(r.correcta.toLowerCase()) ? 'mal' : 'sobra';
    } else {
      const s = SIEMPRE_MAP.get(w);
      if (s) { estado = 'falta'; r.correcta = igualCaja(orig, s); r.regla = `«${s}» se escribe siempre con tilde (no existe otra palabra igual sin ella).`; }
      else if (/[^s]ci[oó]n$|si[oó]n$/.test(w) && sep.silabas.length > 1 && !/ione?s$/.test(w)) {
        estado = 'falta'; r.correcta = igualCaja(orig, w.slice(0, -2) + 'ón'); r.regla = 'Las palabras en -ción y -sión son agudas terminadas en -n: llevan tilde (canción, decisión).';
      } else if (dSin) { estado = 'diacritica'; r.regla += ` Ojo: «${dSin[1]}» lleva tilde cuando es ${dSin[2]}.`; }
    }
    return salida(orig, w, sep, Object.assign(r, { estado }));
  }

  // Cómo se escribe la palabra si el acento cae en la vocal número `n` (de .vocales).
  function acentuar(palabra, n) {
    const orig = String(palabra || '').normalize('NFC');
    const limpio = quitarTildes(orig.toLowerCase());
    const raiz = adverbio(limpio);
    if (raiz) {   // en un adverbio en -mente se elige el acento del adjetivo; «mente» tiene el suyo
      const a = acentuar(orig.slice(0, raiz.length), n), m = analizar(orig.slice(raiz.length));
      if (!a.silabas) return analizar(orig);
      const correcta = a.correcta + m.correcta;
      return Object.assign({}, a, {
        palabra: correcta, separada: a.separada + '-' + m.separada, correcta, adverbio: true, clase: 'adverbio en -mente',
        silabas: a.silabas.concat(m.silabas.map(s => Object.assign({}, s, { secundaria: s.tonica, tonica: false }))),
        vocales: a.vocales.concat(m.vocales.map(v => ({ letra: v.letra, pos: v.pos + raiz.length }))),
        regla: `Adverbio en -mente: conserva la tilde del adjetivo (${a.correcta}). ${a.regla}`,
        estado: correcta.toLowerCase() === orig.toLowerCase() ? 'bien' : (/[áéíóú]/.test(correcta) ? 'falta' : 'sobra'),
      });
    }
    const sep0 = separar(limpio);
    if (!sep0) return analizar(orig);
    const vs = sep0.unidades.filter(x => x.t === 'V');
    const v = vs[n];
    if (!v) return analizar(orig);
    // La cerrada elegida junto a una abierta forma hiato: se marca para separar bien.
    const w = v.y ? limpio : limpio.slice(0, v.ini) + (v.abierta ? v.s : (TILDE[v.b] || v.s)) + limpio.slice(v.fin);
    const sep = separar(w);
    const vv = sep.unidades.filter(x => x.t === 'V')[n];
    const silT = sep.silabas.findIndex(s => s.nucleo.v.includes(vv));
    const r = armar(orig, limpio, sep, silT, []);
    const ok = r.correcta.toLowerCase() === orig.toLowerCase();
    const dSin = DIA_SIN.get(limpio);
    if (sep.silabas.length === 1 && dSin) r.regla += ` Ojo: «${dSin[1]}» lleva tilde cuando es ${dSin[2]}.`;
    return salida(r.correcta, r.correcta.toLowerCase(), separar(r.correcta.toLowerCase()) || sep, Object.assign(r, { estado: ok ? 'bien' : (/[áéíóú]/.test(r.correcta) ? 'falta' : 'sobra'), elegida: n }));
  }

  // Interrogativos y exclamativos justo después de ¿ o ¡: quién, cuál, cuánto, adónde llevan tilde seguro; que, como, donde y
  // cuando pueden ser conjunción o relativo (¡Que te vaya bien!, ¿Como si nada?): se avisa, no se marca.
  const INTERROGATIVOS = new Set(['que', 'quien', 'quienes', 'cual', 'cuales', 'cuan', 'cuanto', 'cuanta', 'cuantos', 'cuantas', 'como', 'donde', 'adonde', 'cuando']);
  function texto(t) {
    const s = String(t || '').normalize('NFC');
    return [...s.matchAll(/[A-Za-zÑñÁÉÍÓÚÜáéíóúü]+/g)].map(m => {
      const r = analizar(m[0]), w = m[0].toLowerCase();
      if (INTERROGATIVOS.has(w) && /[¿¡]\s*$/.test(s.slice(0, m.index))) {
        const d = DIA_SIN.get(w);
        if (['que', 'como', 'donde', 'cuando'].includes(w)) return Object.assign(r, { estado: 'diacritica', regla: `Después de «¿» o «¡» casi siempre es interrogativo o exclamativo y va con tilde (${d[1]}); sin tilde, solo si es conjunción o relativo (¡Que te vaya bien!).` });
        return Object.assign(r, { estado: 'falta', correcta: igualCaja(m[0], d[1]), regla: `Después de «¿» o «¡», «${d[1]}» es interrogativo o exclamativo: lleva tilde.` });
      }
      return r;
    });
  }

  return { analizar, acentuar, texto, separar, DIACRITICAS };
})();
if (typeof module !== 'undefined') module.exports = Silabas;
