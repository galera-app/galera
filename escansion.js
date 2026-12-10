// Escansión de versos latinos (métrica cuantitativa), según la ficha de cátedra «Nociones elementales de métrica latina»
// (V. Iribarren y M. S. Ventura, Lengua y Cultura Latinas IV, FFyL-UBA, 2007).
// Es el mismo algoritmo que escandir.py, el script de la skill «escansion-latina» (104-edicion-cursada/trabajo/encargos/2026-12-escandir):
// si se toca uno, se toca el otro y se corre la prueba de paridad de esa carpeta.
// Hace la parte mecánica: separa las sílabas, aplica la sinalefa, marca las cantidades que se saben sin diccionario (diptongo, posición,
// vocal ante vocal, muta cum liquida) y busca cómo encaja el verso en el metro. Si no encaja, prueba los fenómenos de la ficha (hiato,
// sinícesis, diéresis, hipermetría) y dice cuál usó. Lo que solo decide el metro queda marcado «por el metro».
// Sin DOM: lo usa simuladores-ui.js y lo prueba tools/probar_simuladores.js.
const Escansion = (() => {
  const MACRON = '̄', BREVE = '̆', DIAER = '̈', ACUTE = '́', CIRC = '̂';
  const VOWELS = new Set('aeiouy');
  const esV = c => VOWELS.has(c);
  const HARD = 10;      // costo de una cantidad segura contradicha por el metro
  const SOFT = 0.5;     // costo de contradecir una terminación «que suele ser»
  const VARIANT = 2;    // costo de recurrir a un fenómeno (hiato, sinícesis...)
  const RES_PEN = 0.3;
  const LIG = { 'æ': 'ae', 'Æ': 'Ae', 'œ': 'oe', 'Œ': 'Oe' };
  const PUNCT = ',.;:!?—–';
  const COMB = /\p{Mn}/u, LETRA = /^\p{L}+$/u;

  // ------------------------------------------------------------ léxico mínimo
  const PREF_I = /^(ad|ab|ob|sub|con|in|dis|per|trans|circum)(?=i[aeou])/;
  const PREF_U = /^(ad|ob|sub|con|in|dis|per|trans|circum)(?=u[aeiou])/;
  const SU_CONS = /(?:^|con|man|as|per|dis)s(?=u(?:ad|au|esc|et))/g;
  const INI_I_VOC = ['iamb', 'iulus', 'iuli', 'iulo', 'iulum', 'iaso', 'ion'];
  const EU_DIPH = new Set(['heu', 'eheu', 'seu', 'neu', 'ceu', 'neuter', 'neutra', 'neutrum', 'neutri', 'neutro', 'neutram', 'neutros', 'neutras', 'neutrius', 'heus']);
  const EU_NOT = new Set(['eum', 'eunt', 'euntes', 'euntem', 'eundem', 'eundum', 'eunti', 'euntis', 'eunte', 'eundo', 'euntibus', 'euntium']);
  const SPLIT_OE = /^(poe[tms]|coer|coem|coe[uo])/;
  const SIN_DEFAULT = new Set(['deinde', 'dein', 'proinde', 'proin', 'dehinc', 'deinceps', 'dii', 'diis']);
  const DIP_UI = new Set(['cui', 'huic']);
  const NO_ELIDE = new Set(['o', 'a', 'io', 'ah', 'heu', 'eheu', 'ei']);   // interjecciones: no se eliden
  // Cantidades que «suelen ser» (no seguras): palabras frecuentes, por vocal.
  const SOFT_WORDS = {
    et: 'S', at: 'S', ad: 'S', ab: 'S', ob: 'S', sub: 'S', in: 'S', per: 'S', sed: 'S', nec: 'S', ut: 'S', id: 'S', quid: 'S',
    quod: 'S', it: 'S', tibi: 'S-', mihi: 'S-', sibi: 'S-', ubi: 'S-', ibi: 'S-', nisi: 'S-', quasi: 'S-', ego: 'S-', modo: 'SS',
    cito: 'S-', bene: 'SS', male: 'SS', nihil: 'SS', nil: 'L', non: 'L', hoc: 'L', sic: 'L', huc: 'L', quoque: 'SS', neque: 'SS',
    itaque: 'SSS', deus: 'SS', pater: 'SS', super: 'SS', iterum: 'SSS', tamen: 'SS', simul: 'SS', semel: 'SS', uel: 'S', uelut: 'SS',
    ueluti: 'SS-', sine: 'SS', tu: 'L', me: 'L', te: 'L', se: 'L', qui: 'L', quo: 'L', de: 'L', pro: 'L', si: 'L', a: 'L', e: 'L',
    o: 'L', mea: 'SS', tua: 'SS', sua: 'SS', meus: 'SS', tuus: 'SS', suus: 'SS', caput: 'SS', deos: 'SL', dea: 'S-'
  };
  const sw = low => Object.prototype.hasOwnProperty.call(SOFT_WORDS, low) ? SOFT_WORDS[low] : null;

  // ------------------------------------------------------------ letras y palabras
  const letra = (base, orig, mark = '', cons = false) => ({ base, orig, mark, cons });
  const unidad = (k, t, ci, o) => Object.assign({ k, t, ci, w: 1, mute: false, liq: false, lm: false, sm: false, dip: false, note: '',
    elided: false, merged: false, syn: false, no_vav: false, hiatus: false }, o || {});

  function toLetters(word) {
    const s = Array.from(word.normalize('NFD'));
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      i++;
      let marks = '';
      while (i < s.length && COMB.test(s[i])) { marks += s[i]; i++; }
      if (LIG[ch]) {
        const [a, b] = LIG[ch];
        out.push(letra(a.toLowerCase(), a));
        out.push(letra(b.toLowerCase(), b));
        continue;
      }
      const low = ch.toLowerCase();
      if (!LETRA.test(low)) continue;
      const mark = (marks.includes(MACRON) || marks.includes(CIRC)) ? 'L' : marks.includes(BREVE) ? 'S' : marks.includes(DIAER) ? 'D' : '';
      if (low === 'v') out.push(letra('u', ch, mark, ch === 'v'));
      else if (low === 'j') out.push(letra('i', ch, mark, true));
      else if (low === 'k') out.push(letra('c', ch, mark));
      else out.push(letra(low, ch, mark));
    }
    return out;
  }

  // Palabras con la puntuación que las sigue.
  function splitWords(line) {
    const words = [];
    for (const m of line.matchAll(/(\p{L}+(?:[̀-ͯ]\p{L}*)*)([^\p{L}\p{N}_]*)/gu)) {
      const letters = toLetters(m[1]);
      if (!letters.length) continue;
      words.push({ text: m[1], letters, low: letters.map(l => l.base).join(''), punct: Array.from(m[2]).filter(c => PUNCT.includes(c)).join('') });
    }
    return words;
  }

  // ------------------------------------------------------------ análisis de la palabra
  function diphthong(low, letters, i) {
    if (i + 1 >= letters.length) return null;
    const b2 = letters[i + 1];
    if (b2.mark || b2.cons) return null;
    const pair = letters[i].base + b2.base;
    if (pair === 'ae') return true;
    if (pair === 'oe') return !SPLIT_OE.test(low);
    if (pair === 'au') {
      if (i + 2 < letters.length && esV(letters[i + 2].base) && !letters[i + 2].cons) return null;   // a + u consonántica: auis = a-uis
      return true;
    }
    if (pair === 'eu') {
      if (EU_DIPH.has(low)) return true;
      const rest = low.slice(i + 2);
      // eu + consonante: diptongo (Teucri, Europa, Leuce), salvo -eus/-eum (deus, meus, aureum) y las formas de eo (eunt, euntes)
      if (rest && !esV(rest[0]) && rest !== 's' && rest !== 'm' && rest[0] !== 'n' && !EU_NOT.has(low)) return true;
      return null;
    }
    if (pair === 'ui' && DIP_UI.has(low)) return true;
    return null;
  }

  // ¿i/u funciona como consonante? -> [por defecto, tipo de variante, peso] o null.
  function semivowel(low, letters, i, units, suPos) {
    const L = letters[i];
    if (L.mark) return null;
    if (i + 1 >= letters.length) return null;
    const nl = letters[i + 1];
    if (!esV(nl.base) || nl.cons) return null;
    const prev = units.length ? units[units.length - 1] : null;
    if (L.base === 'i') {
      if (i === 0) {
        const voc = low === 'io' || INI_I_VOC.some(p => low.startsWith(p));
        return [!voc, 'i_inicial', 1];
      }
      if (prev && prev.k === 'V') return [true, 'i_intervocalica', 2];
      const m = PREF_I.exec(low);
      if (m && i === m[0].length) return [true, 'i_prefijo', 1];
      if (prev && prev.k === 'C') return [false, 'semicons', 1];
      return null;
    }
    if (L.base === 'u') {
      if (i === 0) return [true, null, 1];
      if (prev && prev.k === 'V') return [true, null, 1];
      const m = PREF_U.exec(low);
      if (m && i === m[0].length) return [true, 'u_prefijo', 1];
      if (suPos.has(i)) return [true, 'u_su', 1];
      if (i === letters.length - 2 && letters[letters.length - 1].base === 'e' && 'ds'.includes(letters[i - 1].base)) return [true, 'u_enclitica', 1];   // -ue enclítica: quidue, plusue
      if (i >= 2 && 'lr'.includes(letters[i - 1].base) && esV(letters[i - 2].base)) return [true, 'u_lr', 1];
      if (prev && prev.k === 'C') return [false, 'semicons', 1];
    }
    return null;
  }

  // Los puntos de variante (fenómenos que se pueden activar) son claves de texto: dip|palabra|letra, sv|palabra|letra|tipo,
  // sin|palabra|letra, eli|palabra y hyp.
  function parseWord(wd, wi, applied, points) {
    const letters = wd.letters, low = wd.low, n = letters.length;
    const suPos = new Set(Array.from(low.matchAll(SU_CONS), m => m.index + m[0].length));
    const units = [];
    const flip = (pid, def) => { points.push(pid); return def !== applied.has(pid); };
    let i = 0;
    while (i < n) {
      const L = letters[i], b = L.base;
      if (L.cons) {
        const prev = units.length ? units[units.length - 1] : null;
        const w = (b === 'i' && prev && prev.k === 'V' && i + 1 < n && esV(letters[i + 1].base)) ? 2 : 1;
        units.push(unidad('C', L.orig, i, { w, note: b === 'i' ? 'i consonántica' : 'u consonántica' }));
        i++;
        continue;
      }
      if (b === 'h') { units.push(unidad('H', L.orig, i, { w: 0 })); i++; continue; }
      if (b === 'q' && i + 1 < n && letters[i + 1].base === 'u') {
        units.push(unidad('C', L.orig + letters[i + 1].orig, i, { mute: true, note: 'qu: la u es prótesis' }));
        i += 2;
        continue;
      }
      if (b === 'g' && i + 2 < n && i > 0 && letters[i - 1].base === 'n' && letters[i + 1].base === 'u' && esV(letters[i + 2].base)) {
        units.push(unidad('C', L.orig + letters[i + 1].orig, i, { mute: true, note: 'gu: la u es prótesis' }));
        i += 2;
        continue;
      }
      if ('cpt'.includes(b) && i + 1 < n && letters[i + 1].base === 'h') {
        units.push(unidad('C', L.orig + letters[i + 1].orig, i, { mute: true }));
        i += 2;
        continue;
      }
      if (b === 'r' && i + 1 < n && letters[i + 1].base === 'h') {
        units.push(unidad('C', L.orig + letters[i + 1].orig, i, { liq: true }));
        i += 2;
        continue;
      }
      if (b === 'x' || b === 'z') { units.push(unidad('C', L.orig, i, { w: 2, note: `${b} es consonante doble` })); i++; continue; }
      if (esV(b)) {
        const d = diphthong(low, letters, i);
        if (d !== null) {
          if (flip(`dip|${wi}|${i}`, d)) {
            units.push(unidad('V', L.orig + letters[i + 1].orig, i, { dip: true }));
            i += 2;
            continue;
          }
          units.push(unidad('V', L.orig, i, { lm: L.mark === 'L', sm: L.mark === 'S', no_vav: true }));
          i++;
          continue;
        }
        const sv = semivowel(low, letters, i, units, suPos);
        if (sv !== null) {
          const [def, ptype, w] = sv;
          const cons = ptype ? flip(`sv|${wi}|${i}|${ptype}`, def) : def;
          if (cons) {
            units.push(unidad('C', L.orig, i, { w, note: b === 'i' ? 'i consonántica' : 'u consonántica' }));
            i++;
            continue;
          }
          if (def && ptype) {   // i/u consonántica leída como vocal (diéresis)
            const prev = [...units].reverse().find(u => u.k === 'V');
            if (prev) prev.no_vav = true;
          }
        }
        units.push(unidad('V', L.orig, i, { lm: L.mark === 'L', sm: L.mark === 'S' }));
        i++;
        continue;
      }
      // f + l/r se comporta como muta cum liquida (sĭnĕ flōrĭbus)
      units.push(unidad('C', L.orig, i, { mute: 'bpdtgcf'.includes(b), liq: 'lr'.includes(b) }));
      i++;
    }
    const vidx = [];
    units.forEach((u, j) => { if (u.k === 'V') vidx.push(j); });
    for (let z = 0; z + 1 < vidx.length; z++) {
      const a = vidx[z], c = vidx[z + 1];
      let soloH = true;
      for (let x = a + 1; x < c; x++) if (units[x].k !== 'H') soloH = false;
      if (soloH && !units[a].merged) {
        if (flip(`sin|${wi}|${units[a].ci}`, SIN_DEFAULT.has(low))) {
          units[a].syn = true;
          units[c].merged = true;
        }
      }
    }
    return units;
  }

  // ------------------------------------------------------------ el verso
  function softEnd(vowel, tail, nvow) {
    if (tail === '') {
      if (nvow === 1) return ['L', 'los monosílabos terminados en vocal suelen ser largos'];
      if (vowel === 'o') return ['L', '-o final suele ser larga (-ō verbal, dat./abl.)'];
      if (vowel === 'i') return ['L', '-i final suele ser larga (gen., nom. pl., dat.)'];
      if (vowel === 'u') return ['L', '-u final suele ser larga (4.ª decl.)'];
      if (vowel === 'e') return ['S', '-e final suele ser breve (abl. 3.ª, infinitivo, -que)'];
      return null;
    }
    if (tail === 's') {
      if (vowel === 'a' || vowel === 'o') return ['L', `-${vowel}s final suele ser larga (ac. pl.)`];
      if (vowel === 'u') return ['S', '-us final suele ser breve (2.ª decl.)'];
      return null;
    }
    if (tail === 't' || tail === 'd') return ['S', `-${vowel}${tail} final suele ser breve`];
    if (tail === 'r') return ['S', `-${vowel}r final suele ser breve`];
    if (tail === 'n' && (vowel === 'e' || vowel === 'i')) return ['S', `-${vowel}n final suele ser breve`];
    return null;
  }

  // Devuelve las sílabas, los puntos de variante, los fenómenos, las unidades por palabra y la secuencia [palabra, unidad, u].
  function buildLine(words, applied, hasNext) {
    const points = [];
    const parsed = words.map((wd, wi) => parseWord(wd, wi, applied, points));
    const phen = [];
    const flip = (pid, def) => { points.push(pid); return def !== applied.has(pid); };
    const finalVowel = U => {
      if (!U.length) return [null, false];
      const last = U[U.length - 1];
      if (last.k === 'C' && last.t.toLowerCase() === 'm' && U.length >= 2 && U[U.length - 2].k === 'V') return [U[U.length - 2], true];
      if (last.k === 'V') return [last, false];
      return [null, false];
    };
    const elide = (U, fv, endm) => {
      fv.elided = true;
      if (fv.merged) {   // sinícesis + elisión: cae todo el núcleo
        for (let j = U.indexOf(fv) - 1; j >= 0; j--) {
          const u = U[j];
          if (u.k === 'V') { u.elided = true; if (u.syn) break; }
        }
      }
      if (endm) U[U.length - 1].elided = true;
    };
    for (let wi = 0; wi < words.length - 1; wi++) {
      const U = parsed[wi], N = parsed[wi + 1];
      const [fv, endm] = finalVowel(U);
      if (!fv) continue;
      const first = N.find(u => u.k !== 'H');
      if (!first || first.k !== 'V') continue;
      if (!flip(`eli|${wi}`, !NO_ELIDE.has(words[wi].low))) {
        fv.hiatus = true;
        phen.push(['hiato', wi]);
        continue;
      }
      if (words[wi + 1].low === 'es' || words[wi + 1].low === 'est') {
        first.elided = true;
        if (endm) U[U.length - 1].elided = true;
        phen.push(['prodelision', wi]);
      } else {
        elide(U, fv, endm);
        phen.push(['sinalefa', wi]);
      }
    }
    if (hasNext) {
      const [fv, endm] = finalVowel(parsed[parsed.length - 1]);
      if (fv && flip('hyp', false)) {
        elide(parsed[parsed.length - 1], fv, endm);
        phen.push(['hipermetro', words.length - 1]);
      }
    }
    // núcleos
    const seq = [];
    parsed.forEach((U, wi) => U.forEach((u, ui) => seq.push([wi, ui, u])));
    const nuclei = [];
    for (let k = 0; k < seq.length; k++) {
      const u = seq[k][2];
      if (u.k === 'V' && !u.elided && !u.merged) {
        let end = k;
        if (u.syn) {
          let j = k + 1;
          while (j < seq.length && !(seq[j][2].k === 'V' && seq[j][2].merged)) j++;
          end = j;
        }
        nuclei.push([k, end]);
      }
    }
    const syls = [];
    nuclei.forEach(([s, e], ni) => {
      const [wi, , u] = seq[s];
      const nxt = ni + 1 < nuclei.length ? nuclei[ni + 1][0] : seq.length;
      const between = [];
      for (let j = e + 1; j < nxt; j++) if (!seq[j][2].elided) between.push(seq[j]);
      const cons = between.filter(x => x[2].k === 'C');
      let weight = 0;
      for (const x of cons) weight += x[2].w;
      const cross = between.some(x => x[0] !== wi) || (ni + 1 < nuclei.length && seq[nxt][0] !== wi);
      const lastOfLine = ni === nuclei.length - 1;
      let q = '?', why = 'por el metro';
      if (u.syn) { q = 'L'; why = 'sinícesis: dos vocales en una sílaba larga'; }
      else if (u.dip) { q = 'L'; why = 'diptongo'; }
      else if (u.lm) { q = 'L'; why = 'larga marcada en la entrada'; }
      else if (weight >= 2 && !lastOfLine) {
        const mcl = cons.length === 2 && cons[0][2].mute && cons[1][2].liq && cons[0][2].w === 1 && cons[0][0] === cons[1][0];
        const lettersTxt = cons.map(x => x[2].t.toLowerCase()).join(' + ');
        if (mcl) { q = 'A'; why = `muta cum liquida (${lettersTxt}): anceps`; }
        else if (cons.length === 1 && cons[0][2].w === 2) { q = 'L'; why = `posición (${cons[0][2].note})`; }
        else {
          const entre = (cross && cons[0][0] !== cons[cons.length - 1][0]) || (cons.length && cons[0][0] !== wi);
          q = 'L'; why = `posición (${lettersTxt}${entre ? ', entre palabras' : ''})`;
        }
      } else if (weight === 0 && !lastOfLine) {
        if (u.hiatus) { q = '?'; why = 'hiato: la vocal no se elide (puede abreviarse)'; }
        else if (!cross && !u.no_vav) { q = 'S'; why = 'vocal ante vocal'; }
      }
      if (q === '?' && u.sm) { q = 'S'; why = 'breve marcada en la entrada'; }
      if (q === '?' && lastOfLine) why = 'última sílaba: anceps';
      syls.push({ q, why, soft: null, soft_why: '', w: wi, s, e });
    });
    // cantidades que «suelen ser», para las sílabas sin decidir
    parsed.forEach((U, wi) => {
      const low = words[wi].low;
      const vow = [];
      U.forEach((u, j) => { if (u.k === 'V' && !u.merged) vow.push(j); });
      const pal = sw(low);
      for (const syl of syls) {
        if (syl.w !== wi || (syl.q !== '?' && syl.q !== 'A')) continue;
        const [, ui, u] = seq[syl.s];
        const pos = vow.indexOf(ui);
        if (pal && pos >= 0 && pos < pal.length && (pal[pos] === 'L' || pal[pos] === 'S')) {
          syl.soft = pal[pos];
          syl.soft_why = `«${low}» suele tener esta cantidad`;
          continue;
        }
        if (pos === vow.length - 1 && !u.elided) {
          const ue = seq[syl.e][2];
          const endci = ue.ci + (ue.dip ? 1 : 0);
          const tail = low.slice(endci + 1).replaceAll('h', '');
          const r = softEnd(low[endci], tail, vow.length);
          if (r) { syl.soft = r[0]; syl.soft_why = r[1]; }
        }
      }
    });
    return { syls, points, phen, parsed, seq };
  }

  // ------------------------------------------------------------ metros
  const E = (k, f = null, ict = false, pen = null) => ({ k, f, ict, pen: pen || {} });
  function hexametro() {
    const el = [];
    for (let f = 1; f <= 5; f++) el.push(E('L', f, true), E('B', f, false, f === 5 ? { L: 1.5 } : null));
    el.push(E('L', 6, true), E('F', 6));
    return el;
  }
  const pentametro = () => [E('L', 1, true), E('B', 1), E('L', 2, true), E('B', 2), E('L', 3, true),
    E('L', 4, true), E('S', 4), E('S', 4), E('L', 5, true), E('S', 5), E('S', 5), E('F', 6, true)];
  function yambico(nfeet, evenPure = true, final = 'SF') {
    const el = [];
    for (let f = 1; f <= nfeet; f++) {
      const odd = f % 2 === 1;
      el.push(E((odd || !evenPure) ? 'A' : 'S', f), E('R', f, true));
    }
    if (final === 'SF') el.push(E('S', nfeet + 1), E('F', nfeet + 1, true));
    else if (final === 'F') el.push(E('F', nfeet + 1));
    return el;
  }
  function escazonte() {
    const el = [];
    for (let f = 1; f <= 4; f++) el.push(E('X', f), E('L', f, true));
    el.push(E('S', 5), E('L', 5, true), E('L', 6, true), E('F', 6));
    return el;
  }
  function arquiloqueo() {
    const el = [];
    for (let f = 1; f <= 3; f++) el.push(E('L', f, true), E('B', f));
    el.push(E('L', 4, true), E('S', 4), E('S', 4));
    el.push(E('L', 5, true), E('S', 5), E('L', 6, true), E('S', 6), E('L', 7, true), E('F', 7));
    return el;
  }
  // 'L' larga, 'S' breve, 'X' anceps, 'F' final; ' marca el ictus.
  const eolico = spec => spec.split(' ').map(tok => E(tok[0], null, tok.endsWith("'")));
  const C = (name, after = null, inside = null) => ({ name, after, inside });
  const HEX_CES = [C('trihemímera', 3), C('pentemímera', 5), C('trocaica', null, 6), C('heptemímera', 7), C('diéresis bucólica', 8)];
  const YAMB_CES = [C('pentemímera', 5), C('heptemímera', 7)];
  const cesSilabas = (...ks) => ks.map(k => C(`después de la ${k}.ª sílaba`, k));

  const M = (nombre, el, ces) => ({ nombre, el, ces });
  const METROS = {
    'hexametro': M('hexámetro dactílico', hexametro(), HEX_CES),
    'pentametro': M('pentámetro dactílico', pentametro(), [C('diéresis central', 5)]),
    'trimetro-yambico': M('trímetro yámbico', yambico(5, true), YAMB_CES),
    'escazonte': M('trímetro yámbico escazonte (coliambo)', escazonte(), YAMB_CES),
    'senario': M('senario yámbico', yambico(5, false), YAMB_CES),
    'senario-cataletico': M('senario yámbico cataléctico', yambico(5, false, 'F'), [C('pentemímera', 5)]),
    'dimetro-yambico': M('dímetro yámbico', yambico(3, true), []),
    'arquiloqueo': M('verso arquiloqueo', arquiloqueo(), [C('diéresis (tras la tetrapodia)', 9)]),
    'adonico': M('adónico', eolico("L' S S L' F"), []),
    'aristofanio': M('aristofanio', eolico("L' S S L' S L' F"), []),
    'ferecracio': M('ferecracio', eolico("L' L L' S S L' F"), []),
    'gliconio': M('gliconio', eolico("L' L L' S S L' S F'"), cesSilabas(3, 4)),
    'asclepiadeo-menor': M('asclepiadeo menor', eolico("L' L L' S S L' L' S S L' S F'"), cesSilabas(6)),
    'asclepiadeo-mayor': M('asclepiadeo mayor', eolico("L' L L' S S L' L' S S L' L' S S L' S F'"), cesSilabas(6, 10)),
    'falecio': M('endecasílabo falecio', eolico("X' X L' S S L' S L' S L' F"), cesSilabas(5, 6)),
    'safico-menor': M('sáfico menor', eolico("L' S L' X L' S S L' S L' F"), cesSilabas(5, 6)),
    'safico-mayor': M('sáfico mayor', eolico("L' S L' X L' S S L' L' S S L' S L' F"), cesSilabas(5, 8)),
    'endecasilabo-alcaico': M('endecasílabo alcaico', eolico("X L' S L' X L' S S L' S F'"), cesSilabas(5)),
    'eneasilabo-alcaico': M('eneasílabo alcaico', eolico("X L' S L' X L' S L' F"), cesSilabas(6)),
    'decasilabo-alcaico': M('decasílabo alcaico', eolico("L' S S L' S S L' S L' F"), cesSilabas(4))
  };
  const ESTROFAS = {
    'distico-elegiaco': { nombre: 'dístico elegíaco', seq: ['hexametro', 'pentametro'] },
    'estrofa-safica': { nombre: 'estrofa sáfica', seq: ['safico-menor', 'safico-menor', 'safico-menor', 'adonico'] },
    'estrofa-alcaica': { nombre: 'estrofa alcaica', seq: ['endecasilabo-alcaico', 'endecasilabo-alcaico', 'eneasilabo-alcaico', 'decasilabo-alcaico'] },
    'asclepiadea-a': { nombre: 'estrofa asclepiadea A', seq: ['asclepiadeo-menor', 'asclepiadeo-menor', 'asclepiadeo-menor', 'gliconio'] },
    'asclepiadea-b': { nombre: 'estrofa asclepiadea B', seq: ['asclepiadeo-menor', 'asclepiadeo-menor', 'ferecracio', 'gliconio'] },
    'distico-gliconio-asclepiadeo': { nombre: 'dístico de gliconio y asclepiadeo menor', seq: ['gliconio', 'asclepiadeo-menor'] },
    'distico-aristofanio-safico': { nombre: 'dístico de aristofanio y sáfico mayor', seq: ['aristofanio', 'safico-mayor'] },
    'cuarto-arquiloqueo': { nombre: 'cuarto metro arquiloqueo', seq: ['arquiloqueo', 'senario-cataletico'] },
    'epodo-hexametro-dimetro': { nombre: 'dístico de hexámetro y dímetro yámbico', seq: ['hexametro', 'dimetro-yambico'] }
  };
  const ALIAS = { 'endecasilabo': 'falecio', 'coliambo': 'escazonte', 'trimetro-escazonte': 'escazonte', 'senario-yambico': 'senario',
    'hexametro-dactilico': 'hexametro', 'pentametro-dactilico': 'pentametro', 'trimetro': 'trimetro-yambico',
    'trimetro-cataletico': 'senario-cataletico', 'safica': 'estrofa-safica', 'alcaica': 'estrofa-alcaica', 'elegiaco': 'distico-elegiaco' };

  // ------------------------------------------------------------ ajuste al metro (programación dinámica)
  const REAL = { L: [['L']], S: [['S']], X: [['X']], F: [['X']], B: [['S', 'S'], ['L']], R: [['L'], ['S', 'S']], A: [['X'], ['S', 'S']] };
  const options = el => REAL[el.k].map(real => {
    const key = real.join('');
    const pen = Object.prototype.hasOwnProperty.call(el.pen, key) ? el.pen[key] : ((el.k === 'R' || el.k === 'A') && real.length === 2 ? RES_PEN : 0);
    return [real, pen];
  });
  function cost(slot, syl) {
    const q = syl.q, soft = syl.soft, abierta = q === '?' || q === 'A';
    if (slot === 'L') return q === 'S' ? HARD : (soft === 'S' && abierta ? SOFT : 0);
    if (slot === 'S') return q === 'L' ? HARD : (soft === 'L' && abierta ? SOFT : 0);
    return 0;
  }
  function costReal(real, syls, s) { let c = 0; for (let j = 0; j < real.length; j++) c += cost(real[j], syls[s + j]); return c; }
  function fitTable(syls, elems) {
    const n = syls.length, m = elems.length;
    const best = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity));
    best[m][n] = 0;
    for (let e = m - 1; e >= 0; e--) {
      const ops = options(elems[e]);
      for (let s = n; s >= 0; s--) {
        let b = Infinity;
        for (const [real, pen] of ops) {
          const k = real.length;
          if (s + k > n || best[e + 1][s + k] === Infinity) continue;
          const c = pen + costReal(real, syls, s) + best[e + 1][s + k];
          b = Math.min(b, c);
        }
        best[e][s] = b;
      }
    }
    return best;
  }
  function solutions(syls, elems, best, margin, cap = 40) {
    const out = [], limit = best[0][0] + margin, path = [];
    const dfs = (e, s, acc) => {
      if (out.length >= cap * 5) return;
      if (acc + best[e][s] > limit + 1e-9) return;
      if (e === elems.length) { if (s === syls.length) out.push([acc, path.slice()]); return; }
      for (const [real, pen] of options(elems[e])) {
        const k = real.length;
        if (s + k > syls.length) continue;
        const c = pen + costReal(real, syls, s);
        path.push(real);
        dfs(e + 1, s + k, acc + c);
        path.pop();
      }
    };
    dfs(0, 0, 0);
    out.sort((a, b) => a[0] - b[0]);
    return out.slice(0, cap);
  }

  // ------------------------------------------------------------ búsqueda con fenómenos
  function evaluate(words, elems, applied, hasNext) {
    const r = buildLine(words, applied, hasNext);
    const best = fitTable(r.syls, elems);
    return Object.assign(r, { score: best[0][0] + VARIANT * applied.size, fit: best[0][0], best, applied });
  }
  function search(words, meterKey, hasNext = false) {
    const elems = METROS[meterKey].el;
    const base = evaluate(words, elems, new Set(), hasNext);
    if (base.fit < HARD) return base;
    const pts = [...new Set(base.points)];
    let best = base;
    const singles = [];
    for (const p of pts) {
      const r = evaluate(words, elems, new Set([p]), hasNext);
      singles.push(r);
      if (r.score < best.score) best = r;
    }
    if (best.fit < HARD) return best;
    // pares, solo entre los que mejoraron algo
    const ranked = pts.map((p, i) => [p, singles[i]]).sort((a, b) => a[1].score - b[1].score).slice(0, 12);
    for (let i = 0; i < ranked.length; i++) {
      for (let j = i + 1; j < ranked.length; j++) {
        const r = evaluate(words, elems, new Set([ranked[i][0], ranked[j][0]]), hasNext);
        if (r.score < best.score) best = r;
      }
    }
    return best;
  }

  // ------------------------------------------------------------ presentación
  const SYM = { L: '–', S: '∪', X: '×' };
  const FOOT_NAMES = { LSS: 'dáctilo', LL: 'espondeo', SL: 'yambo', LS: 'troqueo', SSS: 'tríbraco', SSL: 'anapesto', SSSS: 'proceleusmático', LSSL: 'coriambo' };
  const PHEN_TXT = { sinalefa: 'sinalefa', prodelision: 'prodelisión (es/est)', hiato: 'hiato',
    hipermetro: 'verso hipermétrico: la última vocal se elide con el verso siguiente' };
  const VAR_TXT = {
    dip: 'diéresis: el diptongo se separa en dos sílabas', sin: 'sinícesis: dos vocales en una sílaba',
    i_intervocalica: 'diéresis: la i entre vocales se lee como vocal', i_inicial: 'la i inicial se lee como vocal',
    i_prefijo: 'la i tras prefijo se lee como vocal', u_prefijo: 'diéresis: la u tras prefijo se lee como vocal',
    u_su: 'diéresis: la u de su- se lee como vocal', u_lr: 'diéresis: la u tras l/r se lee como vocal',
    u_enclitica: 'la -ue enclítica se lee como vocal', semicons: 'sinícesis: i/u se lee como semiconsonante'
  };
  const ANCEPS_FOOT = { XL: 'yambo o espondeo', XS: 'troqueo o pirriquio', LX: 'espondeo o troqueo', SX: 'yambo o pirriquio',
    X: 'anceps (medio pie)', L: 'larga (medio pie)', S: 'breve (medio pie)' };
  const footName = key => FOOT_NAMES[key] || ANCEPS_FOOT[key] || key.replaceAll('L', '–').replaceAll('S', '∪').replaceAll('X', '×');

  // Asigna a cada sílaba su lugar en el metro.
  function realize(res, path, elems) {
    const slots = [];
    let s = 0;
    path.forEach((real, e) => real.forEach((sl, j) => {
      slots.push({ slot: sl, elem: e, first: j === 0, last: j === real.length - 1, foot: elems[e].f, ict: elems[e].ict && j === 0, syl: res.syls[s] });
      s++;
    }));
    return slots;
  }
  // Cantidad que se muestra. En los lugares anceps, solo la segura (o la probable si guess).
  function finalQ(sl, guess = true) {
    if (sl.slot === 'L' || sl.slot === 'S') return sl.slot;
    const q = sl.syl.q;
    if (q === 'L' || q === 'S') return q;
    return guess ? (sl.syl.soft || 'X') : 'X';
  }
  // Para cada límite entre sílabas: [¿fin de palabra?, ¿con sinalefa?, puntuación].
  function wordEnds(res) {
    const { syls, parsed } = res, out = [];
    for (let k = 0; k < syls.length - 1; k++) {
      const a = syls[k].w, b = syls[k + 1].w;
      if (a === b) { out.push([false, false, '']); continue; }
      const pw = parsed[b - 1];
      const elid = pw.length ? pw.slice(-2).some(u => u.elided) : false;
      out.push([true, elid, res.words[b - 1].punct]);
    }
    return out;
  }
  function intraSplit(U, a, b) {
    const cons = [];
    for (let j = a + 1; j < b; j++) if (U[j].k === 'C' && !U[j].elided) cons.push(j);
    if (!cons.length) return a + 1;
    if (cons.length === 1) return (U[cons[0]].w === 2 && 'xz'.includes(U[cons[0]].t.toLowerCase())) ? cons[0] + 1 : cons[0];
    if (U[cons[cons.length - 2]].mute && U[cons[cons.length - 1]].liq) return cons[cons.length - 2];
    return cons[cons.length - 1];
  }

  function detectCesuras(slots, ends, meterKey) {
    const specs = METROS[meterKey].ces;
    const lastSylOfElem = {};
    slots.forEach((sl, k) => { if (sl.last) lastSylOfElem[sl.elem] = k; });
    const found = [];
    for (const c of specs) {
      let k;
      if (c.after != null) {
        const e = c.after - 1;
        if (!(e in lastSylOfElem)) continue;
        k = lastSylOfElem[e];
      } else {
        const e = c.inside - 1;
        const ks = [];
        slots.forEach((sl, i) => { if (sl.elem === e) ks.push(i); });
        if (ks.length !== 2) continue;
        k = ks[0];
      }
      if (k < ends.length && ends[k][0]) found.push({ nombre: c.name, bound: k, sinalefa: ends[k][1], puntuacion: ends[k][2] });
    }
    const names = {};
    for (const f of found) names[f.nombre] = f;
    let elegidas = [], tipo;
    const unir = l => l.map(f => f.nombre).join(' + ');
    if (meterKey === 'hexametro') {
      const pent = names['pentemímera'], tri = names['trihemímera'], hept = names['heptemímera'], troc = names['trocaica'], buc = names['diéresis bucólica'];
      const punct = f => !!(f && f.puntuacion);
      if (pent && (punct(pent) || !(punct(tri) || punct(hept))) && !pent.sinalefa) elegidas = [pent];
      else if (tri && hept && troc) elegidas = [tri, troc, hept];
      else if (tri && hept) elegidas = [tri, hept];
      else if (troc && hept) elegidas = [troc, hept];
      else if (pent) elegidas = [pent];
      else if (troc) elegidas = [troc];
      else if (hept) elegidas = [hept];
      if (buc && Array.from(buc.puntuacion).some(ch => '.;:!?'.includes(ch)) && !elegidas.includes(buc)) elegidas.push(buc);
      tipo = unir(elegidas) || 'sin cesura clara';
      if (elegidas.slice(0, 3).map(f => f.nombre).join('|') === 'trihemímera|trocaica|heptemímera') tipo = 'triple A (trihemímera + trocaica + heptemímera)';
    } else if (['trimetro-yambico', 'escazonte', 'senario'].includes(meterKey)) {
      const p = names['pentemímera'], h = names['heptemímera'];
      if (p && (p.puntuacion || !(h && h.puntuacion))) elegidas = [p];
      else if (h) elegidas = [h];
      else if (p) elegidas = [p];
      tipo = unir(elegidas) || 'sin cesura';
    } else if (['gliconio', 'falecio', 'safico-menor'].includes(meterKey)) {
      // una de dos (a o b): la que tenga fin de palabra; si están las dos, la puntuada
      if (found.length === 2) elegidas = (found[1].puntuacion && !found[0].puntuacion) ? [found[1]] : [found[0]];
      else elegidas = found;
      tipo = unir(elegidas) || 'sin cesura';
    } else {
      elegidas = found;
      tipo = unir(elegidas) || (specs.length ? 'sin cesura' : '—');
    }
    const faltan = ['hexametro', 'trimetro-yambico', 'escazonte', 'senario', 'gliconio', 'falecio', 'safico-menor'].includes(meterKey)
      ? [] : specs.map(c => c.name).filter(n => !(n in names));
    return { tipo, elegidas, posibles: found.map(f => f.nombre), faltan };
  }

  function render(res, path, elems, meterKey, ictus = true) {
    const { words, parsed, seq } = res;
    const slots = realize(res, path, elems);
    const ends = wordEnds(res);
    const marks = {};   // dónde van las marcas de cantidad
    for (const sl of slots) {
      const [wi, ui] = seq[sl.syl.s];
      marks[wi + ',' + ui] = [finalQ(sl, false), sl.ict && ictus];
    }
    const ces = detectCesuras(slots, ends, meterKey);
    const cesBounds = new Set(ces.elegidas.map(c => c.bound));
    const seps = {};   // límite k -> separador
    const isFeet = elems.some(el => el.f);
    for (let k = 0; k < slots.length - 1; k++) {
      if (cesBounds.has(k)) seps[k] = '||';
      else if (isFeet && slots[k].foot !== slots[k + 1].foot) seps[k] = '|';
    }
    const beforeUnit = {}, beforeWord = {};
    for (const k of Object.keys(seps).map(Number)) {
      const a = res.syls[k], b = res.syls[k + 1];
      if (a.w === b.w) beforeUnit[a.w + ',' + intraSplit(parsed[a.w], seq[a.e][1], seq[b.s][1])] = seps[k];
      else beforeWord[b.w] = seps[k];
    }
    const parts = parsed.map((U, wi) => {
      let txt = '';
      U.forEach((u, ui) => {
        const key = wi + ',' + ui;
        if (key in beforeUnit) txt += beforeUnit[key];
        let piece = u.t;
        if (key in marks && u.k === 'V') {
          const [q, ic] = marks[key];
          const m = q === 'L' ? MACRON : q === 'S' ? BREVE : '';
          piece = piece[0] + m + (ic ? ACUTE : '') + piece.slice(1);
        }
        if (u.elided) piece = '(' + piece + ')';
        txt += piece;
      });
      return txt.replaceAll(')(', '') + words[wi].punct;
    });
    let line = '';
    parts.forEach((txt, wi) => {
      if (wi > 0) {
        const elid = parsed[wi - 1].slice(-2).some(u => u.elided) || parsed[wi].slice(0, 1).some(u => u.elided);
        const sep = beforeWord[wi];
        if (elid) {
          line += '‿' + (sep === '||' ? sep + ' ' : (sep || ''));
          if (sep === '||') line = line.slice(0, -3) + ' || ';
        } else line += sep === '||' ? ' ' + sep + ' ' : ' ' + (sep || '');
      }
      line += txt;
    });
    line = line.normalize('NFC');
    const scheme = [];
    slots.forEach((sl, k) => { scheme.push(SYM[finalQ(sl, false)]); if (k in seps) scheme.push(seps[k]); });
    const feet = [];
    if (isFeet) {
      let cur = null, buf = [];
      for (const sl of slots) {
        if (sl.foot !== cur && buf.length) { feet.push(buf); buf = []; }
        cur = sl.foot;
        buf.push(finalQ(sl, false));
      }
      feet.push(buf);
    }
    return { texto: line, esquema: scheme.join(' '), pies: feet.map(f => footName(f.join(''))), slots, cesuras: ces };
  }

  // Texto de la sílaba dentro de su palabra (sin lo elidido).
  function silabaTxt(res, syl) {
    const { seq, parsed, syls } = res, wi = syl.w, U = parsed[wi];
    const mine = syls.filter(x => x.w === wi), idx = mine.indexOf(syl);
    const ua = seq[syl.s][1], ue = seq[syl.e][1];
    const start = idx === 0 ? 0 : intraSplit(U, seq[mine[idx - 1].e][1], ua);
    const end = idx === mine.length - 1 ? U.length : intraSplit(U, ue, seq[mine[idx + 1].s][1]);
    const txt = U.slice(start, end).filter(u => !u.elided).map(u => u.t).join('').toLowerCase();
    return mine.length === 1 ? txt : `${txt} (${res.words[wi].text.toLowerCase()})`;
  }

  const r2 = x => Math.round(x * 100) / 100;

  // Escande un verso con un metro. nextLine sirve para ver si es hipermétrico. Devuelve null si no hay palabras.
  function analyzeLine(line, meterKey, nextLine = null, alternativas = 2, ictus = true) {
    const words = splitWords(line);
    if (!words.length) return null;
    const nw = nextLine ? splitWords(nextLine) : [];
    const hasNext = !!(nw.length && (esV(nw[0].letters[0].base) || nw[0].letters[0].base === 'h'));
    const res = search(words, meterKey, hasNext);
    res.words = words;
    const elems = METROS[meterKey].el;
    if (res.fit === Infinity) {
      const n = res.syls.length;
      return { verso: line, metro: meterKey, nombre_metro: METROS[meterKey].nombre, encaja: false, silabas: n,
        error: `${n} sílabas: no hay forma de encajarlas en este metro, ni con hiato, sinícesis o diéresis. Revisá el texto o el metro.` };
    }
    const sols = solutions(res.syls, elems, res.best, 0.6);
    const top = sols[0];
    const out = render(res, top[1], elems, meterKey, ictus);
    const alts = [], seen = new Set([out.esquema]);
    for (const [sc, p] of sols.slice(1)) {
      const r = render(res, p, elems, meterKey, ictus);
      if (seen.has(r.esquema)) continue;
      seen.add(r.esquema);
      alts.push({ texto: r.texto, esquema: r.esquema, pies: r.pies, diferencia: r2(sc - top[0]) });
      if (alts.length >= alternativas) break;
    }
    const detalle = out.slots.map(sl => {
      const syl = sl.syl, wi = res.seq[syl.s][0], q = finalQ(sl), known = syl.q;
      let motivo;
      if (known === 'L' || known === 'S') motivo = syl.why;
      else if (known === 'A') motivo = syl.why + ' → el metro pide ' + (q === 'L' ? 'larga' : 'breve');
      else if (sl.slot === 'X') {
        motivo = syl.why.includes('anceps') ? syl.why : 'anceps en el metro';
        if (syl.soft) motivo += ` (${syl.soft_why})`;
      } else {
        motivo = 'por el metro';
        if (syl.soft) motivo += syl.soft === q ? `; coincide: ${syl.soft_why}` : `; OJO: ${syl.soft_why}`;
        else if (syl.why.includes('hiato')) motivo = syl.why + '; por el metro';
      }
      const fq = finalQ(sl, false);
      return { silaba: silabaTxt(res, syl), palabra: res.words[wi].text, cantidad: fq === 'L' ? 'larga' : fq === 'S' ? 'breve' : 'anceps',
        lugar_anceps: sl.slot === 'X', segura: known === 'L' || known === 'S', motivo,
        conflicto: (known === 'L' && sl.slot === 'S') || (known === 'S' && sl.slot === 'L') };
    });
    const w = res.words, fen = [];
    for (const [kind, wi] of res.phen) {
      if (kind === 'sinalefa' || kind === 'hiato' || kind === 'prodelision') fen.push(`${PHEN_TXT[kind]}: ${w[wi].text} + ${w[wi + 1].text}`);
      else fen.push(PHEN_TXT[kind]);
    }
    const aplicados = [...res.applied].map(p => p.split('|'));
    for (const p of aplicados) {
      if (p[0] === 'dip') fen.push(`${VAR_TXT.dip} (${w[+p[1]].text})`);
      else if (p[0] === 'sin') {
        const pal = w[+p[1]], par = pal.low.slice(+p[2], +p[2] + 2);
        fen.push(`${par === 'eu' ? 'eu como diptongo (palabra griega)' : VAR_TXT.sin} (${pal.text})`);
      } else if (p[0] === 'sv') fen.push(`${VAR_TXT[p[3]] || p[3]} (${w[+p[1]].text})`);
    }
    res.parsed.forEach((U, wi) => {
      for (const u of U) if (u.syn && !aplicados.some(p => p[0] === 'sin' && +p[1] === wi)) fen.push(`sinícesis habitual (${w[wi].text})`);
    });
    return {
      verso: line, metro: meterKey, nombre_metro: METROS[meterKey].nombre, encaja: true,
      forzado: detalle.some(d => d.conflicto), silabas: res.syls.length,
      escansion: out.texto, esquema: out.esquema, pies: out.pies,
      cesura: out.cesuras.tipo, cortes_posibles: out.cesuras.posibles, cesuras_ausentes: out.cesuras.faltan, fenomenos: fen,
      por_el_metro: detalle.filter(d => !d.segura && !d.lugar_anceps).map(d => d.silaba),
      anceps_abiertas: detalle.slice(0, -1).filter(d => d.lugar_anceps && !d.segura).map(d => d.silaba),
      detalle, alternativas: alts, puntaje: r2(top[0])
    };
  }

  // ------------------------------------------------------------ detección de metro
  const METER_PRIOR = { 'senario-cataletico': 0.5, 'arquiloqueo': 0.3, 'dimetro-yambico': 0.3, 'senario': 0.05 };

  // Puntaje para elegir metro: el ajuste más lo que el metro deja sin explicar. Un metro permisivo (con muchos anceps y
  // resoluciones) encaja casi cualquier verso; por eso se penaliza cada cantidad segura que cae en un lugar anceps y cada resolución.
  function meterScore(line, key, cache) {
    const ck = key + '\n' + line;
    if (cache && cache.has(ck)) return cache.get(ck);
    const v = (() => {
      const words = splitWords(line);
      if (!words.length) return Infinity;
      const elems = METROS[key].el;
      const r = search(words, key, false);
      if (r.fit === Infinity) return Infinity;
      const sols = solutions(r.syls, elems, r.best, 0, 1);
      if (!sols.length) return Infinity;
      let extra = METER_PRIOR[key] || 0, s = 0;
      if (key === 'hexametro') {   // los hexámetros con muchos espondeos son raros
        const spond = sols[0][1].filter((real, e) => elems[e].k === 'B' && real.length === 1 && real[0] === 'L').length;
        extra += 0.35 * Math.max(0, spond - 2);
      }
      sols[0][1].forEach((real, e) => {
        const k = elems[e].k;
        if ((k === 'R' || k === 'A') && real.length === 2) extra += 0.2;
        for (const sl of real) {
          if (sl === 'X' && s < r.syls.length - 1 && (r.syls[s].q === 'L' || r.syls[s].q === 'S')) extra += 0.4;
          s++;
        }
      });
      return r.score + extra;
    })();
    if (cache) cache.set(ck, v);
    return v;
  }

  // Elige metro o estrofa por el menor puntaje total.
  function detect(lines) {
    const cache = new Map(), cands = [];
    const suma = f => lines.reduce((t, l, i) => t + f(l, i), 0);
    for (const key of Object.keys(METROS)) cands.push([suma(l => meterScore(l, key, cache)), 'metro', key]);
    if (lines.length >= 2) {
      for (const [key, est] of Object.entries(ESTROFAS)) {
        for (let off = 0; off < est.seq.length; off++) {
          const total = suma((l, i) => meterScore(l, est.seq[(i + off) % est.seq.length], cache));
          cands.push([total + 0.01 * off, 'estrofa', [key, off]]);
        }
      }
    }
    cands.sort((a, b) => a[0] - b[0]);
    return cands;
  }

  const normalizarClave = k => { const x = String(k || '').trim().toLowerCase(); return ALIAS[x] || x; };

  // La lista de metros (uno por verso), el nombre del esquema y, si se detectó, la nota y los candidatos cercanos.
  function plan(lines, metro) {
    if (metro) {
      const k = normalizarClave(metro);
      if (METROS[k]) return { metros: lines.map(() => k), titulo: METROS[k].nombre, nota: null, detectado: false, cerca: [], clave: k };
      if (ESTROFAS[k]) { const s = ESTROFAS[k].seq; return { metros: lines.map((_, i) => s[i % s.length]), titulo: ESTROFAS[k].nombre, nota: null, detectado: false, cerca: [], clave: k }; }
      throw new Error(`No conozco el metro «${metro}».`);
    }
    const cands = detect(lines);
    const [total, kind, key] = cands[0];
    const nombre = (kd, ky) => kd === 'metro' ? METROS[ky].nombre : ESTROFAS[ky[0]].nombre;
    const cerca = [];
    for (const [t, k2, key2] of cands.slice(1)) {
      const n2 = nombre(k2, key2);
      if (t - total <= 0.6 && n2 !== nombre(kind, key) && !cerca.includes(n2)) cerca.push(n2);
    }
    let nota = `metro detectado: ${nombre(kind, key)}`;
    if (total >= HARD) nota += ' (ningún metro encaja sin forzar: revisá el texto)';
    if (cerca.length) nota += `; también podría ser: ${cerca.slice(0, 3).join(', ')}. Si sabés el metro, pasalo con --metro`;
    const base = { titulo: nombre(kind, key), nota, detectado: true, cerca: cerca.slice(0, 3), forzado: total >= HARD };
    if (kind === 'metro') return Object.assign(base, { metros: lines.map(() => key), clave: key });
    const s = ESTROFAS[key[0]].seq;
    return Object.assign(base, { metros: lines.map((_, i) => s[(i + key[1]) % s.length]), clave: key[0] });
  }

  // Todo junto: texto (un verso por renglón) y metro o estrofa (vacío: lo detecta).
  function escandir(texto, metro, opciones) {
    const o = Object.assign({ alternativas: 2, ictus: true }, opciones || {});
    const lines = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).filter(l => splitWords(l).length);
    if (!lines.length) return { error: 'Escribí o pegá al menos un verso en latín.', versos: [] };
    let p;
    try { p = plan(lines, metro); } catch (e) { return { error: e.message, versos: [] }; }
    const versos = lines.map((l, i) => analyzeLine(l, p.metros[i], i + 1 < lines.length ? lines[i + 1] : null, o.alternativas, o.ictus));
    return Object.assign({}, p, { versos });
  }

  const LISTA = {
    metros: Object.entries(METROS).map(([id, m]) => ({ id, nombre: m.nombre })),
    estrofas: Object.entries(ESTROFAS).map(([id, e]) => ({ id, nombre: e.nombre, versos: e.seq.map(k => METROS[k].nombre) }))
  };

  // Ejemplos de la ficha (los mismos que prueba la skill).
  const EJEMPLOS = [
    { id: 'eneida', t: 'Virgilio, Eneida 1.1-4 (hexámetros)', metro: 'hexametro',
      texto: 'Arma uirumque cano, Troiae qui primus ab oris\nItaliam fato profugus Lauiniaque uenit\nlitora, multum ille et terris iactatus et alto\nui superum saeuae memorem Iunonis ob iram' },
    { id: 'petronio', t: 'Petronio 132.15 (dístico elegíaco)', metro: 'distico-elegiaco',
      texto: 'Quid me constricta spectatis fronte Catones\ndamnatisque nouae simplicitatis opus?' },
    { id: 'catulo51', t: 'Catulo 51.13-16 (estrofa sáfica)', metro: 'estrofa-safica',
      texto: 'Otium, Catulle, tibi molestum est;\notio exultas nimiumque gestis;\notium et reges prius et beatas\nperdidit urbes.' },
    { id: 'horacio19', t: 'Horacio, Odas 1.9.1-4 (estrofa alcaica)', metro: 'estrofa-alcaica',
      texto: 'Vides ut alta stet niue candidum\nSoracte, nec iam sustineant onus\nsiluae laborantes, geluque\nflumina constiterint acuto?' },
    { id: 'catulo8', t: 'Catulo 8.3 y 8.5 (escazontes)', metro: 'escazonte',
      texto: 'Fulsere quondam candidi tibi soles,\namata nobis quantum amabitur nulla.' }
  ];

  return { METROS, ESTROFAS, ALIAS, LISTA, EJEMPLOS, splitWords, analyzeLine, plan, detect, escandir, normalizarClave };
})();
if (typeof module !== 'undefined') module.exports = Escansion;
