// Métrica castellana: cuenta las sílabas métricas de cada verso, prueba licencias, marca los acentos, la rima y la estrofa.
// Sin DOM: lo usa metrica-ui.js. Usa silabas.js (Silabas.separar y Silabas.analizar) para las sílabas y la tónica de cada palabra.
// Reglas (T. Navarro Tomás, Métrica española, 1956; A. Quilis, Métrica española, 1969; RAE, Ortografía 2010, cap. I):
//   - Sinalefa: la vocal final de una palabra y la inicial de la siguiente (también con h muda) forman una sola sílaba.
//     La conjunción y entre vocales va con la vocal que sigue (rosa | y‿azucena). La h de hie-, hue- y la y inicial son consonantes.
//   - Ley del acento final: si el verso termina en aguda se suma una sílaba; en llana, igual; en esdrújula, se resta una.
//   - Licencias: dialefa (se deshace una sinalefa), sinéresis (dos vocales en hiato de una palabra en una sílaba) y diéresis
//     (un diptongo en dos sílabas; se marca con ü o ï). Se prueban solo si el verso no da la medida esperada.
//   - Versos compuestos (alejandrino 7 + 7, 8 + 8, dodecasílabo 6 + 6): cada hemistiquio se cuenta aparte, con su ley del
//     acento final, y la cesura impide la sinalefa.
//   - Rima desde la última vocal tónica: consonante si coinciden vocales y consonantes; asonante si coinciden solo las vocales
//     (en los diptongos cuenta la vocal fuerte; en las esdrújulas se saltea la penúltima; i y u finales valen e y o).
const Metrica = (() => {
  const S = typeof Silabas !== 'undefined' ? Silabas : require('./silabas.js');
  const VOC = 'aeiouáéíóúüï', TONICAS = 'áéíóú';
  const esV = c => !!c && VOC.includes(c);
  const SIN = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ï: 'i' };
  const sinTilde = s => s.replace(/[áéíóúüï]/g, c => SIN[c]);
  // Palabras átonas (Navarro Tomás, Manual de entonación; Quilis, § 2): artículos, preposiciones, conjunciones, relativos,
  // pronombres átonos, posesivos antepuestos y tratamientos. Las que llevan tilde diacrítica (qué, tú, él, más) son tónicas.
  const ATONAS = new Set(('el la lo los las al del a ante bajo cabe con contra de desde en entre hacia hasta para por sin so sobre tras ' +
    'y e ni o u que pero mas aunque porque pues si sino conque como cuando donde adonde mientras quien quienes cual cuales ' +
    'cuyo cuya cuyos cuyas cuanto cuanta cuantos cuantas me te se nos os le les mi mis tu tus su sus don fray san sor').split(' '));
  const NOMBRES = { 2: 'bisílabo', 3: 'trisílabo', 4: 'tetrasílabo', 5: 'pentasílabo', 6: 'hexasílabo', 7: 'heptasílabo', 8: 'octosílabo',
    9: 'eneasílabo', 10: 'decasílabo', 11: 'endecasílabo', 12: 'dodecasílabo', 13: 'tridecasílabo', 14: 'alejandrino', 15: 'pentadecasílabo',
    16: 'hexadecasílabo', 17: 'heptadecasílabo', 18: 'octodecasílabo', 19: 'eneadecasílabo' };
  const nombre = n => NOMBRES[n] || (n < 2 ? 'de una sílaba' : `de ${n} sílabas`);
  const arte = n => n <= 8 ? 'arte menor' : 'arte mayor';
  const FINAL = ['aguda', 'llana', 'esdrújula', 'sobresdrújula'];
  const AJUSTE = ['se suma una sílaba', 'se cuenta igual', 'se resta una sílaba', 'se restan dos sílabas'];

  // Una palabra: sus sílabas (rangos de letras y vocales), la vocal tónica y si empieza o termina en vocal.
  function palabra(orig) {
    orig = orig.normalize('NFC');
    const low = orig.toLowerCase();
    const marcas = [];
    let plano = '';
    for (let i = 0; i < low.length; i++) {
      const c = low[i];
      const poetica = c === 'ï' || (c === 'ü' && !(low[i - 1] === 'g' && 'eiéí'.includes(low[i + 1] || '')));
      if (poetica) marcas.push(i);
      plano += poetica ? (c === 'ï' ? 'i' : 'u') : c;
    }
    const sep = S.separar(plano);
    if (!sep) return null;
    let sils = sep.silabas.map(s => ({ ini: s.ini, fin: s.fin, v: s.nucleo.v.map(u => ({ p: u.ini, b: u.b, ab: u.abierta, ti: u.tilde, y: !!u.y })) }));
    const a = S.analizar(plano);
    // En los adverbios en -mente el acento del verso cae en -men- (Navarro Tomás, § 9): la tilde del adjetivo es secundaria.
    let tk = a.silabas && a.silabas.length === sils.length ? a.silabas.findIndex(s => a.adverbio ? s.secundaria : s.tonica) : -1;
    if (tk < 0) {   // por las dudas: la regla general (llana si termina en vocal, -n o -s)
      const n = sils.length, f = plano[plano.length - 1];
      tk = n === 1 ? 0 : 'aeiouns'.includes(f) ? n - 2 : n - 1;
    }
    const nuc = sils[tk].v;
    const tv = (nuc.find(u => u.ti) || nuc.find(u => u.ab) || nuc[nuc.length - 1]).p;
    marcas.forEach(m => {   // diéresis marcada: separa la vocal con ü o ï de su vecina del diptongo
      const k = sils.findIndex(s => s.v.length > 1 && s.v.some(u => u.p === m));
      if (k >= 0) sils = partir(sils, k, sils[k].v.findIndex(u => u.p === m));
    });
    const esY = low === 'y';
    return {
      orig, low, sils, tv, marcas: marcas.length, esY,
      atona: ATONAS.has(low),
      ini: esY || (/^h?[aeiouáéíóúüï]/.test(low) && !/^h[iu][aeiouáéíóú]/.test(low)),
      fin: esY || esV(low[low.length - 1]),
      h: low[0] === 'h',
    };
  }

  // Separa la sílaba k en dos, entre la vocal j y su vecina (si j es la primera, después de ella).
  function partir(sils, k, j) {
    const s = sils[k], c = j > 0 ? j : 1, corte = s.v[c].p;
    const izq = { ini: s.ini, fin: corte, v: s.v.slice(0, c) }, der = { ini: corte, fin: s.fin, v: s.v.slice(c) };
    return sils.slice(0, k).concat([izq, der], sils.slice(k + 1));
  }
  const unir = (sils, k) => sils.slice(0, k).concat([{ ini: sils[k].ini, fin: sils[k + 1].fin, v: sils[k].v.concat(sils[k + 1].v) }], sils.slice(k + 2));
  const tonicaDe = w => w.sils.findIndex(s => s.v.some(u => u.p === w.tv));

  const puede = (a, b) => a.fin && b.ini;
  // Sinalefas de partida: todas las posibles, salvo la y entre vocales, que va con la siguiente.
  function juntas(ws) {
    const jun = [], yr = [];
    for (let j = 0; j < ws.length - 1; j++) {
      const y = ws[j + 1].esY && j + 2 < ws.length && puede(ws[j + 1], ws[j + 2]);
      jun.push(puede(ws[j], ws[j + 1]) && !y);
      yr.push(puede(ws[j], ws[j + 1]) && y);
    }
    return { jun, yr };
  }

  // Cuenta las palabras [a, b): grupos de sílabas (con las sinalefas), medida con la ley del acento final y acentos.
  function medir(ws, jun, a, b) {
    const grupos = [];
    let gi = -1;
    for (let k = a; k < b; k++) {
      const w = ws[k], tk = tonicaDe(w);
      w.sils.forEach((s, i) => {
        const ton = i === tk && (!w.atona || k === b - 1);
        const sil = { t: w.orig.slice(s.ini, s.fin), ton, w: k, i };
        if (i === 0 && k > a && jun[k - 1]) { const g = grupos[grupos.length - 1]; g.s.push(sil); g.ton = g.ton || ton; }
        else grupos.push({ s: [sil], ton });
        if (k === b - 1 && i === tk) gi = grupos.length - 1;
      });
    }
    const last = ws[b - 1], post = last.sils.length - 1 - tonicaDe(last);
    return { grupos, medida: gi + 2, post, acentos: grupos.map((g, i) => g.ton && i <= gi ? i + 1 : 0).filter(Boolean), a, b };
  }

  // Licencias posibles en las palabras [a, b). sign: +1 suma una sílaba, -1 resta una. score: cuánto se usa (más, más probable).
  function candidatos(ws, jun, yr, a, b) {
    const c = [];
    for (let j = a; j < b - 1; j++) {
      const p = ws[j], q = ws[j + 1];
      if (jun[j]) {
        const tq = tonicaDe(q) === 0 && !q.atona, tp = tonicaDe(p) === p.sils.length - 1 && !p.atona;
        const por = [tq ? 'ante vocal tónica' : '', q.h ? 'ante h: en los clásicos, la h que viene de f- latina se aspiraba' : '', tp ? 'después de vocal tónica' : ''].filter(Boolean).join('; ');
        c.push({ tipo: 'dialefa', sign: 1, score: 1 + (tq ? 3 : 0) + (q.h ? 2 : 0) + (tp ? 1 : 0), j, txt: `${p.orig} | ${q.orig}`, por });
      } else if (yr[j]) c.push({ tipo: 'sinalefa con la y', sign: -1, score: 2, j, txt: `${p.orig}‿y‿${ws[j + 2].orig}`, por: 'la y se une también a la vocal anterior' });
    }
    for (let k = a; k < b; k++) {
      const w = ws[k], sl = w.sils, tk = tonicaDe(w);
      for (let i = 0; i < sl.length; i++) {
        const s = sl[i], n = sl[i + 1];
        const vf = s.v[s.v.length - 1];
        if (n && vf.p === s.fin - 1 && !vf.y && (n.v[0].p === n.ini || (w.low[n.ini] === 'h' && n.v[0].p === n.ini + 1)) && !n.v[0].y) {
          const x = vf, y = n.v[0];
          const score = x.ab && y.ab ? 3 : ((!x.ab && x.ti) || (!y.ab && y.ti)) ? 1 : 2;
          c.push({ tipo: 'sinéresis', sign: -1, score, w: k, k: i, txt: silabeo(w, unir(sl, i)), por: x.ab && y.ab ? 'dos vocales abiertas en hiato' : 'hiato dentro de la palabra' });
        }
        if (s.v.length === 2 && !s.v.some(u => u.y)) {
          const par = s.v[0].b + s.v[1].b;
          if (/^[iu]e$/.test(par)) continue;   // ie, ue (tierra, fuego): no se separan
          const creciente = !s.v[0].ab;
          c.push({ tipo: 'diéresis', sign: 1, score: creciente ? 2 + (i === tk ? 1 : 0) : 1, w: k, k: i, txt: silabeo(w, partir(sl, i, 0)), por: `se escribiría ${conDieresis(w, s)}` });
        }
      }
    }
    return c;
  }
  const silabeo = (w, sils) => sils.map(s => w.orig.slice(s.ini, s.fin)).join('-');
  function conDieresis(w, s) {   // la diéresis va en la vocal cerrada; entre dos cerradas, en la segunda
    const u = !s.v[0].ab && !s.v[1].ab ? s.v[1] : !s.v[0].ab ? s.v[0] : s.v[1];   // ruïdo, süave
    const ch = w.orig[u.p], m = { i: 'ï', u: 'ü', I: 'Ï', U: 'Ü', í: 'í', ú: 'ú' }[ch] || ch;
    return w.orig.slice(0, u.p) + m + w.orig.slice(u.p + 1);
  }

  function aplicar(ws, jun, combo) {
    const w2 = ws.slice(), j2 = jun.slice();
    combo.filter(c => c.j !== undefined).forEach(c => { j2[c.j] = c.tipo === 'dialefa' ? false : true; if (c.tipo !== 'dialefa') j2[c.j + 1] = true; });
    const por = {};
    combo.filter(c => c.w !== undefined).forEach(c => (por[c.w] = por[c.w] || []).push(c));
    Object.keys(por).forEach(k => {
      let sils = w2[k].sils;
      por[k].sort((x, y) => y.k - x.k).forEach(c => { sils = c.tipo === 'diéresis' ? partir(sils, c.k, 0) : unir(sils, c.k); });
      w2[k] = Object.assign({}, w2[k], { sils });
    });
    return { ws: w2, jun: j2 };
  }

  function* combinaciones(arr, n, desde = 0, pre = []) {
    if (pre.length === n) { yield pre; return; }
    for (let i = desde; i < arr.length; i++) yield* combinaciones(arr, n, i + 1, pre.concat([arr[i]]));
  }

  // Busca las licencias que llevan las palabras [a, b) a la medida meta. Devuelve las lecturas, la mejor primero.
  function ajustar(ws, jun, yr, a, b, meta, max) {
    const m0 = medir(ws, jun, a, b);
    if (m0.medida === meta) return [{ ws, jun, m: m0, lic: [], score: 0 }];
    const d = meta - m0.medida;
    if (Math.abs(d) > max) return [];
    const cs = candidatos(ws, jun, yr, a, b).filter(c => c.sign === Math.sign(d)).sort((x, y) => y.score - x.score).slice(0, 14);
    const sols = [];
    for (const combo of combinaciones(cs, Math.abs(d))) {
      if (combo.filter(c => c.j !== undefined).some((c, i, l) => l.some((o, k) => k !== i && Math.abs(o.j - c.j) <= 1 && o.tipo !== c.tipo))) continue;
      const r = aplicar(ws, jun, combo), m = medir(r.ws, r.jun, a, b);
      if (m.medida === meta) sols.push({ ws: r.ws, jun: r.jun, m, lic: combo, score: combo.reduce((s, c) => s + c.score, 0) });
    }
    return sols.sort((x, y) => y.score - x.score);
  }

  // Endecasílabos (Navarro Tomás, § 21; Quilis, § 61): enfático 1.ª-6.ª, heroico 2.ª-6.ª, melódico 3.ª-6.ª, sáfico 4.ª-8.ª.
  function tipoEndecasilabo(ac) {
    const t = n => ac.includes(n), f = Math.min(...ac);
    if (t(6) && f <= 3) return { tipo: ['enfático', 'heroico', 'melódico'][f - 1], nota: `acentos en ${f}.ª, 6.ª y 10.ª` };
    if (t(4) && t(8)) return { tipo: 'sáfico', nota: 'acentos en 4.ª, 8.ª y 10.ª' };
    if (t(6)) return { tipo: 'a maiore', nota: 'acento en 6.ª y 10.ª, sin acento en las tres primeras' };
    if (t(4) && t(7)) return { tipo: 'dactílico', nota: 'acentos en 4.ª, 7.ª y 10.ª (de gaita gallega)' };
    return { tipo: '', nota: 'sin acento en 6.ª ni en 4.ª y 8.ª: ritmo anómalo, o alguna palabra que cuento como átona se lee tónica' };
  }

  // Rima desde la vocal tónica de la última palabra.
  function fonetica(s) {
    return sinTilde(s).replace(/qu/g, 'k').replace(/gu(?=[ei])/g, 'G').replace(/c(?=[ei])/g, 'z').replace(/c/g, 'k').replace(/g(?=[ei])/g, 'j')
      .replace(/G/g, 'g').replace(/v/g, 'b').replace(/h/g, '').replace(/y$/, 'i').replace(/w/g, 'u');
  }
  function rimaDe(w) {
    const tk = tonicaDe(w), post = w.sils.length - 1 - tk, ult = w.sils[w.sils.length - 1];
    const fuerte = s => (s.v.find(u => u.ab) || s.v[s.v.length - 1]).b;
    const fin = post ? ({ i: 'e', u: 'o' }[fuerte(ult)] || fuerte(ult)) : '';
    return { cons: fonetica(w.low.slice(w.tv)), ason: sinTilde(w.low[w.tv]) + fin, desde: w.orig.slice(w.tv), palabra: w.low };
  }

  // ----- el poema -----
  function prepararVerso(linea) {
    const ws = (linea.normalize('NFC').match(/[a-zñáéíóúüï]+/giu) || []).map(palabra).filter(Boolean);
    if (!ws.length) return null;
    const { jun, yr } = juntas(ws);
    const plano = medir(ws, jun, 0, ws.length);
    const comp = {};
    [6, 7, 8].forEach(h => { const c = compuesto(ws, jun, yr, h, 0); if (c) comp[2 * h] = c; });
    return { texto: linea.trim(), ws, jun, yr, plano, comp };
  }

  // Busca un corte en hemistiquios de h sílabas cada uno, con hasta `max` licencias por hemistiquio.
  function compuesto(ws, jun, yr, h, max) {
    let mejor = null;
    for (let s = 1; s < ws.length; s++) {
      const iz = ajustar(ws, jun, yr, 0, s, h, max), de = iz.length ? ajustar(ws, jun, yr, s, ws.length, h, max) : [];
      if (!iz.length || !de.length) continue;
      const L = iz[0], R = de[0], n = L.lic.length + R.lic.length, sc = L.score + R.score;
      if (!mejor || n < mejor.n || (n === mejor.n && sc > mejor.sc)) {
        const r = aplicar(ws, jun, L.lic.concat(R.lic));
        mejor = { n, sc, corte: s, ws: r.ws, jun: r.jun, lic: L.lic.concat(R.lic), hem: [medir(r.ws, r.jun, 0, s), medir(r.ws, r.jun, s, ws.length)] };
      }
    }
    return mejor;
  }

  // Las medidas que se esperan: la elegida o las que repiten los versos (en la lira y la silva, dos).
  function esperadas(prep, elegida) {
    if (elegida && elegida.length) return elegida;
    const cuenta = {};
    prep.forEach(p => {
      // Un verso que entra como compuesto (7 + 7, 8 + 8) no suma su cuenta sin cesura: un hemistiquio agudo daría 15 y pasaría por medida.
      const comp = [14, 16].filter(m => p.comp[m]);
      const ms = new Set(comp.length ? comp : [p.plano.medida]);
      ms.forEach(m => { cuenta[m] = (cuenta[m] || 0) + 1; });
    });
    const n = prep.length, orden = Object.keys(cuenta).map(Number).sort((x, y) => cuenta[y] - cuenta[x] || x - y);
    let e = orden.filter(m => cuenta[m] >= 2 && cuenta[m] >= 0.2 * n);
    if (e.length > 1 && e.includes(14) && cuenta[14] >= cuenta[e[0]]) e = [14].concat(e.filter(m => m !== 14 && cuenta[m] > cuenta[14] * 0.5));
    return e.length ? e : [orden[0]];
  }

  function resolver(p, metas) {
    const lecturas = [];
    for (const meta of metas) {
      const conComp = meta === 14 || meta === 16 || (meta === 12 && !(p.plano.medida === 12));
      if (conComp) { const c = p.comp[meta] && p.comp[meta].n === 0 ? p.comp[meta] : compuesto(p.ws, p.jun, p.yr, meta / 2, 2); if (c) lecturas.push({ meta, comp: c, n: c.n, sc: c.sc, pref: meta === 12 ? 0 : 1 }); }
      ajustar(p.ws, p.jun, p.yr, 0, p.ws.length, meta, 3).forEach(r => lecturas.push({ meta, plano: r, n: r.lic.length, sc: r.score, pref: 0 }));
    }
    lecturas.sort((x, y) => x.n - y.n || y.pref - x.pref || y.sc - x.sc);
    return lecturas;
  }

  function salidaVerso(p, lect, rima, metas) {
    const v = { texto: p.texto, palabras: p.ws.map(w => w.orig), rima };
    const marcadas = p.ws.filter(w => w.marcas).map(w => ({ tipo: 'diéresis', txt: silabeo(w, w.sils), por: 'marcada en el texto' }));
    if (!lect) {
      const m = p.plano;
      return Object.assign(v, partes(p.ws, p.jun, [m], [], 0), { encaja: false, medida: m.medida, nombre: nombre(m.medida), arte: arte(m.medida),
        final: FINAL[Math.min(m.post, 3)], ajuste: AJUSTE[Math.min(m.post, 3)], fonologicas: m.grupos.length, acentos: m.acentos, licencias: marcadas, alternativas: [],
        error: `cuenta ${m.medida} sílabas y no llega a ${metas.join(' ni ')} con una sinéresis, diéresis o dialefa por sílaba que falte o sobre` }, tipoDe(m.medida, m.acentos));
    }
    const lic = l => marcadas.concat(l.map(c => ({ tipo: c.tipo, txt: c.txt, por: c.por })));
    if (lect.comp) {
      const c = lect.comp, med = c.hem[0].medida + c.hem[1].medida;
      return Object.assign(v, partes(c.ws, c.jun, c.hem, c.lic, c.corte), { encaja: true, medida: med, nombre: nombre(med) + ` (${c.hem[0].medida} + ${c.hem[1].medida})`, arte: arte(med),
        compuesto: true, hemistiquios: c.hem.map(h => ({ texto: p.ws.slice(h.a, h.b).map(w => w.orig).join(' '), medida: h.medida, final: FINAL[Math.min(h.post, 3)], ajuste: AJUSTE[Math.min(h.post, 3)], acentos: h.acentos, fonologicas: h.grupos.length })),
        final: FINAL[Math.min(c.hem[1].post, 3)], ajuste: AJUSTE[Math.min(c.hem[1].post, 3)], acentos: c.hem[0].acentos.concat(c.hem[1].acentos.map(x => x + c.hem[0].medida)),
        fonologicas: c.hem[0].grupos.length + c.hem[1].grupos.length, licencias: lic(c.lic), alternativas: [], tipo: '', notaTipo: 'cada hemistiquio con su acento en la penúltima sílaba' });
    }
    const r = lect.plano, m = r.m;
    return Object.assign(v, partes(r.ws, r.jun, [m], r.lic, 0), { encaja: true, medida: m.medida, nombre: nombre(m.medida), arte: arte(m.medida),
      final: FINAL[Math.min(m.post, 3)], ajuste: AJUSTE[Math.min(m.post, 3)], fonologicas: m.grupos.length, acentos: m.acentos, licencias: lic(r.lic), alternativas: [] }, tipoDe(m.medida, m.acentos));
  }
  const tipoDe = (n, ac) => { if (n !== 11) return { tipo: '', notaTipo: '' }; const t = tipoEndecasilabo(ac); return { tipo: t.tipo, notaTipo: t.nota }; };

  // El verso escandido: «-» entre sílabas de una palabra, «‿» en la sinalefa, «|» en la dialefa, «‖» en la cesura.
  function partes(ws, jun, medidas, lic, corte) {
    const dial = new Set(lic.filter(c => c.tipo === 'dialefa').map(c => c.j));
    let escansion = '', esquema = '';
    const sils = [], trozos = [];
    medidas.forEach((m, h) => {
      if (h) { escansion += ' ‖ '; esquema += ' ‖ '; }
      m.grupos.forEach((g, i) => {
        const t = g.s.map(x => x.t).join('‿');
        const sep = h && !i ? ' ‖ ' : !i ? '' : g.s[0].i === 0 ? (dial.has(g.s[0].w - 1) ? ' | ' : ' ') : '-';
        if (i) escansion += sep;
        escansion += t;
        trozos.push({ sep, t, ton: g.ton });
        sils.push({ t, ton: g.ton, n: h ? i + 1 + medidas[0].medida : i + 1 });
      });
      for (let i = 1; i <= m.medida; i++) esquema += m.acentos.includes(i) ? '●' : '○';
    });
    return { escansion, esquema, trozos, silabas: sils, corte };
  }

  // ----- rima y estrofa -----
  function esquemaRima(versos) {
    const n = versos.length, letras = new Array(n).fill('-'), tipos = {};
    const r = versos.map(v => v.rima);
    const socios = (i, idx, k) => idx.some(j => j !== i && r[j][k] === r[i][k] && r[j].palabra !== r[i].palabra);
    // Romance y afines: los pares (o los impares) asuenan entre sí y los otros quedan sueltos.
    if (n >= 4) for (const par of [1, 0]) {
      const Q = [...Array(n).keys()].filter(i => i % 2 === par), R = [...Array(n).keys()].filter(i => i % 2 !== par);
      const cuenta = {};
      Q.forEach(i => { cuenta[r[i].ason] = (cuenta[r[i].ason] || 0) + 1; });
      const K = Object.keys(cuenta).sort((x, y) => cuenta[y] - cuenta[x])[0];
      if (cuenta[K] >= 2 && cuenta[K] >= 0.75 * Q.length && R.filter(i => socios(i, R, 'cons')).length <= 0.5 * R.length && R.filter(i => r[i].ason === K).length <= 0.5 * R.length) {
        const miembros = [...Array(n).keys()].filter(i => r[i].ason === K && (Q.includes(i) || true));
        miembros.forEach(i => { letras[i] = 'a'; });
        tipos.a = miembros.every(i => r[i].cons === r[miembros[0]].cons) ? 'consonante' : 'asonante';
        return { letras: caja(letras, versos), tipos, alterna: par === 1 ? 'pares' : 'impares', clave: K };
      }
    }
    let sig = 0;
    const letra = () => String.fromCharCode(97 + sig++);
    const todos = [...Array(n).keys()];
    for (let i = 0; i < n; i++) {
      if (letras[i] !== '-') continue;
      const grupo = todos.filter(j => j >= i && letras[j] === '-' && r[j].cons === r[i].cons);
      if (grupo.length > 1) { const l = letra(); grupo.forEach(j => { letras[j] = l; }); tipos[l] = 'consonante'; }
    }
    if (!Object.keys(tipos).length) for (let i = 0; i < n; i++) {
      if (letras[i] !== '-') continue;
      const grupo = todos.filter(j => j >= i && letras[j] === '-' && r[j].ason === r[i].ason);
      if (grupo.length > 1) { const l = letra(); grupo.forEach(j => { letras[j] = l; }); tipos[l] = 'asonante'; }
    }
    return { letras: caja(letras, versos), tipos };
  }
  // Mayúscula para el arte mayor, minúscula para el menor (Quilis).
  const caja = (letras, versos) => letras.map((l, i) => l !== '-' && versos[i].medida >= 9 ? l.toUpperCase() : l);

  function canon(letras) {
    const m = {};
    let s = 0;
    return letras.map(l => l === '-' ? '-' : (m[l.toLowerCase()] = m[l.toLowerCase()] || String.fromCharCode(97 + s++))).join('');
  }
  const todas = (ms, n) => ms.every(m => m === n);
  // Reconoce una estrofa (Navarro Tomás, «Repertorio de estrofas»; Quilis, cap. IV).
  function estrofa(letras, ms, tipos) {
    const n = letras.length, c = canon(letras), mayor = ms.every(m => m >= 9), menor = ms.every(m => m <= 8);
    const ason = Object.values(tipos).includes('asonante'), cons = !ason && Object.keys(tipos).length > 0;
    if (n === 14 && (todas(ms, 11) || todas(ms, 14)) && /^(abba|abab)(abba|abab|cddc|cdcd)/.test(c.slice(0, 8))) {
      const t = c.slice(8), cuart = new Set(c.slice(0, 8));
      if (!t.includes('-') && [...t].every(l => !cuart.has(l) && t.split(l).length > 2)) return todas(ms, 14) ? 'soneto en alejandrinos' : 'soneto';
    }
    if (n === 10 && todas(ms, 8) && c === 'abbaaccddc') return 'décima (espinela)';
    if (n === 8 && todas(ms, 11) && c === 'abababcc') return 'octava real';
    if (n === 5 && ms.join() === '7,11,7,7,11' && c === 'ababb') return 'lira';
    if (n === 4 && ms.join() === '7,5,7,5' && c === '-a-a') return 'seguidilla';
    if (n === 4 && c === 'abba' && cons) return mayor ? 'cuarteto' : menor ? 'redondilla' : '';
    if (n === 4 && c === 'abab' && cons) return mayor ? 'serventesio' : menor ? 'cuarteta' : '';
    if (n === 4 && c === '-a-a' && menor) return 'copla';
    if (n === 3 && mayor && /^a-a|aba$/.test(c)) return 'terceto';
    if (n === 2 && c === 'aa') return 'pareado';
    if (n === 6 && c === 'aabccb') return mayor ? 'sexteto' : menor ? 'sextilla' : '';
    if (n >= 7 && mayor && (n - 1) % 3 === 0 && encadenados(c)) return 'tercetos encadenados';
    return '';
  }
  function encadenados(c) {
    for (let i = 0; i + 3 < c.length; i += 3) if (c[i] !== c[i + 2] || c[i + 1] !== c[i + 3]) return false;
    return true;
  }
  const PLURAL = { 'décima (espinela)': 'décimas', 'octava real': 'octavas reales', lira: 'liras', redondilla: 'redondillas', cuarteto: 'cuartetos', serventesio: 'serventesios',
    cuarteta: 'cuartetas', sexteto: 'sextetos', sextilla: 'sextillas', copla: 'coplas', seguidilla: 'seguidillas', terceto: 'tercetos', pareado: 'pareados' };

  function analizar(texto, medida) {
    const lineas = String(texto || '').replace(/\r/g, '').split('\n');
    const prep = [], bloques = [];
    let b = 0, abierto = false;
    lineas.forEach(l => {
      const p = l.trim() ? prepararVerso(l) : null;
      if (!p) { if (abierto) b++; abierto = false; return; }
      p.bloque = b; abierto = true; prep.push(p);
    });
    if (!prep.length) return { error: 'Escribí o pegá versos: uno por renglón.' };
    const elegida = String(medida || '').split(/[ ,y]+/).map(Number).filter(x => x >= 2 && x <= 24);
    const metas = esperadas(prep, elegida);
    const versos = prep.map(p => {
      const ls = resolver(p, metas);
      const v = salidaVerso(p, ls[0], rimaDe(p.ws[p.ws.length - 1]), metas);
      v.alternativas = ls.slice(1, 4).filter(l => l.n > 0).map(l => salidaVerso(p, l, v.rima, metas)).map(a => ({ escansion: a.escansion, medida: a.medida, licencias: a.licencias }));
      v.bloque = p.bloque;
      return v;
    });
    const rima = esquemaRima(versos);
    versos.forEach((v, i) => { v.letra = rima.letras[i]; v.tipoRima = rima.tipos[rima.letras[i].toLowerCase()] || ''; });
    const nb = prep[prep.length - 1].bloque + 1;
    const porBloque = [...Array(nb).keys()].map(k => versos.filter(v => v.bloque === k));
    const esquema = porBloque.map(vs => vs.map(v => v.letra).join('')).join(' ');
    const ms = versos.map(v => v.medida);
    const tipos = Object.values(rima.tipos);
    const rimaTxt = !tipos.length ? 'sin rima' : tipos.every(t => t === 'consonante') ? 'consonante' : tipos.every(t => t === 'asonante') ? 'asonante' : 'consonante y asonante';
    return { versos, metas, detectada: !elegida.length, esquema, rima: rimaTxt, alterna: rima.alterna || '',
      estrofa: estrofaPoema(versos, rima, porBloque, ms), medidas: [...new Set(ms)].sort((x, y) => x - y) };
  }

  function estrofaPoema(versos, rima, porBloque, ms) {
    const n = versos.length, frec = {};
    ms.forEach(m => { frec[m] = (frec[m] || 0) + 1; });
    const moda = Number(Object.keys(frec).sort((x, y) => frec[y] - frec[x])[0]), regular = frec[moda] >= 0.8 * n;
    if (!Object.keys(rima.tipos).length) return regular && n > 1 ? { nombre: 'verso blanco', nota: 'versos medidos (' + nombre(moda) + 's) y sin rima' } : { nombre: 'verso libre', nota: 'sin medida regular ni rima' };
    const todo = estrofa(rima.letras, ms, rima.tipos);
    if (todo && (todo.startsWith('soneto') || todo === 'tercetos encadenados')) return { nombre: todo };
    if (rima.alterna && regular && n > 4) {
      const nm = moda === 8 ? 'romance' : moda < 8 ? 'romancillo' : moda === 11 ? 'romance heroico' : `romance de ${nombre(moda)}s`;
      return { nombre: nm, nota: `rima ${rima.tipos.a} en los ${rima.alterna}; los otros versos, sueltos` };
    }
    if (porBloque.length === 1 || !porBloque.length) {
      if (todo) return { nombre: todo };
    } else {
      const cada = porBloque.map(vs => estrofa(vs.map(v => v.letra), vs.map(v => v.medida), rima.tipos));
      if (cada.every(e => e && e === cada[0])) return { nombre: PLURAL[cada[0]] || cada[0], nota: `${cada.length} estrofas iguales` };
      if (cada.some(Boolean)) return { nombre: 'estrofas distintas', nota: cada.map((e, i) => `${i + 1}: ${e || 'sin nombre'}`).join(' · ') };
    }
    const solo7y11 = ms.every(m => m === 7 || m === 11) && ms.includes(7) && ms.includes(11);
    if (solo7y11 && n >= 5) return { nombre: 'silva', nota: 'heptasílabos y endecasílabos con rima libre' };
    return { nombre: '', nota: '' };
  }

  // Ejemplos de dominio público, con la edición de la que sale el texto (ortografía modernizada).
  const EJEMPLOS = [
    { id: 'garcilaso', t: 'Garcilaso: soneto XXIII', medida: '', fuente: 'Garcilaso de la Vega, soneto XXIII, en Las obras de Boscán y algunas de Garcilaso de la Vega (Barcelona, Carles Amorós, 1543). Ortografía modernizada.',
      texto: 'En tanto que de rosa y azucena\nse muestra la color en vuestro gesto,\ny que vuestro mirar ardiente, honesto,\ncon clara luz la tempestad serena;\n\ny en tanto que el cabello, que en la vena\ndel oro se escogió, con vuelo presto\npor el hermoso cuello blanco, enhiesto,\nel viento mueve, esparce y desordena:\n\ncoged de vuestra alegre primavera\nel dulce fruto antes que el tiempo airado\ncubra de nieve la hermosa cumbre.\n\nMarchitará la rosa el viento helado,\ntodo lo mudará la edad ligera\npor no hacer mudanza en su costumbre.' },
    { id: 'gongora', t: 'Góngora: «Mientras por competir…»', medida: '', fuente: 'Luis de Góngora, soneto de 1582, en Obras en verso del Homero español (Madrid, Luis Sánchez, 1627). Ortografía modernizada.',
      texto: 'Mientras por competir con tu cabello,\noro bruñido al sol relumbra en vano;\nmientras con menosprecio en medio el llano\nmira tu blanca frente el lilio bello;\n\nmientras a cada labio, por cogello,\nsiguen más ojos que al clavel temprano,\ny mientras triunfa con desdén lozano\ndel luciente cristal tu gentil cuello,\n\ngoza cuello, cabello, labio y frente,\nantes que lo que fue en tu edad dorada\noro, lilio, clavel, cristal luciente,\n\nno solo en plata o víola troncada\nse vuelva, mas tú y ello juntamente\nen tierra, en humo, en polvo, en sombra, en nada.' },
    { id: 'quevedo', t: 'Quevedo: «Miré los muros…»', medida: '', fuente: 'Francisco de Quevedo, en El Parnaso español (Madrid, Diego Díaz de la Carrera, 1648). Ortografía modernizada.',
      texto: 'Miré los muros de la patria mía,\nsi un tiempo fuertes, ya desmoronados,\nde la carrera de la edad cansados,\npor quien caduca ya su valentía.\n\nSalime al campo, vi que el sol bebía\nlos arroyos del hielo desatados,\ny del monte quejosos los ganados,\nque con sombras hurtó su luz al día.\n\nEntré en mi casa: vi que, amancillada,\nde anciana habitación era despojos;\nmi báculo, más corvo y menos fuerte;\n\nvencida de la edad sentí mi espada.\nY no hallé cosa en que poner los ojos\nque no fuese recuerdo de la muerte.' },
    { id: 'romance', t: 'Romance del prisionero', medida: '', fuente: 'Romancero viejo (anónimo), versión de los pliegos sueltos y cancioneros del siglo XVI. Ortografía modernizada.',
      texto: 'Que por mayo era, por mayo,\ncuando hace la calor,\ncuando los trigos encañan\ny están los campos en flor,\ncuando canta la calandria\ny responde el ruiseñor,\ncuando los enamorados\nvan a servir al amor;\nsino yo, triste, cuitado,\nque vivo en esta prisión;\nque ni sé cuándo es de día\nni cuándo las noches son,\nsino por una avecilla\nque me cantaba al albor.\nMatómela un ballestero;\ndele Dios mal galardón.' },
    { id: 'sorjuana', t: 'Sor Juana: redondillas', medida: '', fuente: 'Sor Juana Inés de la Cruz, en Inundación castálida (Madrid, Juan García Infanzón, 1689). Ortografía modernizada.',
      texto: 'Hombres necios que acusáis\na la mujer sin razón,\nsin ver que sois la ocasión\nde lo mismo que culpáis:\n\nsi con ansia sin igual\nsolicitáis su desdén,\n¿por qué queréis que obren bien\nsi las incitáis al mal?' },
    { id: 'frayluis', t: 'Fray Luis: lira', medida: '', fuente: 'Fray Luis de León, «Vida retirada», en Obras propias (Madrid, Imprenta del Reino, 1631). Ortografía modernizada; la diéresis es del original.',
      texto: 'El aire el huerto orea\ny ofrece mil olores al sentido;\nlos árboles menea\ncon un manso ruïdo\nque del oro y del cetro pone olvido.' },
    { id: 'calderon', t: 'Calderón: décima', medida: '', fuente: 'Pedro Calderón de la Barca, La vida es sueño, I, en Primera parte de comedias (Madrid, María de Quiñones, 1636). Ortografía modernizada.',
      texto: 'Apurar, cielos, pretendo,\nya que me tratáis así,\nqué delito cometí\ncontra vosotros naciendo;\naunque si nací, ya entiendo\nqué delito he cometido:\nbastante causa ha tenido\nvuestra justicia y rigor,\npues el delito mayor\ndel hombre es haber nacido.' },
    { id: 'ercilla', t: 'Ercilla: octava real', medida: '', fuente: 'Alonso de Ercilla, La Araucana, I (Madrid, Pierres Cosin, 1569). Ortografía modernizada.',
      texto: 'No las damas, amor, no gentilezas\nde caballeros canto enamorados,\nni las muestras, regalos y ternezas\nde amorosos afectos y cuidados;\nmas el valor, los hechos, las proezas\nde aquellos españoles esforzados,\nque a la cerviz de Arauco no domada\npusieron duro yugo por la espada.' },
    { id: 'dario', t: 'Darío: alejandrinos', medida: '', fuente: 'Rubén Darío, «Sonatina», en Prosas profanas (Buenos Aires, 1896).',
      texto: 'La princesa está triste… ¿qué tendrá la princesa?\nLos suspiros se escapan de su boca de fresa,\nque ha perdido la risa, que ha perdido el color.\nLa princesa está pálida en su silla de oro,\nestá mudo el teclado de su clave sonoro,\ny en un vaso, olvidada, se desmaya una flor.' },
    { id: 'machado', t: 'Machado: «Caminante…»', medida: '', fuente: 'Antonio Machado, «Proverbios y cantares», XXIX, en Poesías completas (Madrid, Residencia de Estudiantes, 1917).',
      texto: 'Caminante, son tus huellas\nel camino y nada más;\ncaminante, no hay camino,\nse hace camino al andar.\nAl andar se hace camino,\ny al volver la vista atrás\nse ve la senda que nunca\nse ha de volver a pisar.\nCaminante, no hay camino,\nsino estelas en la mar.' },
    { id: 'storni', t: 'Storni: «Tú me quieres blanca»', medida: '', fuente: 'Alfonsina Storni, «Tú me quieres blanca», en El dulce daño (Buenos Aires, 1918).',
      texto: 'Tú me quieres alba,\nme quieres de espumas,\nme quieres de nácar.\nQue sea azucena\nsobre todas, casta.\nDe perfume tenue.\nCorola cerrada.' },
  ];

  return { analizar, palabra, nombre, arte, tipoEndecasilabo, fonetica, EJEMPLOS, NOMBRES };
})();
if (typeof module !== 'undefined') module.exports = Metrica;
