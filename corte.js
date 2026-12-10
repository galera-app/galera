// Corte de palabras a fin de renglón según la Ortografía de la lengua española (RAE y ASALE, 2010), cap. II, § 4, en la
// versión del Diccionario panhispánico de dudas (2.ª ed., «guion», § 2), que repite sus normas y numera los apartados.
// Las recomendaciones de composición (2.15) y las de Martínez de Sousa (Ortografía y ortotipografía del español actual)
// se marcan aparte: son buen oficio, no norma. Sin DOM; usa silabas.js para separar en sílabas.
//   Corte.palabra(p, op)          dónde se puede cortar una palabra, y por qué no en los demás lugares
//   Corte.evaluar(p, pos, op)     si cortar antes de la letra `pos` está bien, y por qué
//   Corte.componer(t, ancho, op)  compone un texto justificado con cortes correctos; también el corte ingenuo y sin cortes
//   Corte.revisar(t, op)          revisa los cortes (guion a fin de renglón) de un texto ya compuesto
const Corte = (() => {
  const S = typeof Silabas !== 'undefined' ? Silabas : require('./silabas.js');
  const VOCAL = /[aeiouáéíóúü]/;
  const GRUPOS = new Set(['pl', 'bl', 'fl', 'cl', 'gl', 'kl', 'pr', 'br', 'fr', 'cr', 'gr', 'kr', 'tr', 'dr']);
  const LETRAS = /^[a-zñáéíóúü]+$/i;
  const ES = 'a-zñáéíóúü';

  // Normas (Ortografía 2010, cap. II, § 4; DPD, «guion», § 2.x).
  const REGLAS = {
    silaba: ['2.1', 'El guion va en una frontera de sílaba, no entre letras de la misma sílaba: te-léfono, telé-fono o teléfo-no.'],
    vocales: ['2.2', 'Dos o más vocales seguidas no se separan, formen diptongo, triptongo o hiato: cau-sa, no ca-usa; come-ríais, no comerí-ais.'],
    vocalSola: ['2.3', 'No se deja sola a fin de renglón la vocal con que empieza la palabra: amis-tad, no a-mistad. Con h delante sí se puede: he-rederos.'],
    x: ['2.4', 'Ante vocal, la x va con esa vocal: bo-xeo, no box-eo. Ante consonante, con la vocal anterior: ex-traño.'],
    h: ['2.5', 'La h intercalada no cuenta: se corta como si no estuviera (adhe-sivo, no ad-hesivo; prohí-ben, no pro-híben), salvo la división de un prefijo o un compuesto (des-hidratado).'],
    anomalo: ['2.5', 'No puede quedar a principio de renglón un grupo de letras ajeno al español (desi-nhibición, clo-rhidrato).'],
    digrafo: ['2.6a', 'Ch, ll y rr son una sola letra para el corte: ca-lle, pe-rro, pena-cho.'],
    grupo: ['2.6b', 'Los grupos pr, br, tr, dr, cr, kr, gr, fr, pl, bl, cl, kl, gl y fl no se separan: de-clarar, su-primir (salvo en un prefijo: sub-rayar).'],
    rr: ['2.7a', 'Si el prefijo termina en -r y la base empieza por r, se corta entre los dos: hiper-realismo, no hipe-rrealismo.'],
    sigla: ['2.11', 'Las siglas en mayúsculas no se dividen (NASA, IRPF). Sí los acrónimos que ya son palabras: Unes-co, ov-ni.'],
    abreviatura: ['2.10', 'Las abreviaturas no se dividen (apdo., teléf.).'],
    numero: ['2.14', 'Las expresiones numéricas, en arábigos o en romanos, no se dividen.'],
    extranjera: ['2.8', 'Las palabras de otras lenguas es preferible no dividirlas, salvo que se conozcan las reglas de esa lengua.'],
    guion: ['2.12', 'Si el corte cae en el guion de un compuesto, el guion se repite al principio del renglón siguiente: teórico-/-práctico. No se repite ante nombre propio: Calvo-/Sotelo.'],
    morfologia: ['2.7', 'En prefijos y compuestos vale también la división morfológica, aunque no respete las sílabas: des-amparo (y de-samparo), nos-otros (y no-sotros).'],
    tl: ['2.6c', 'La tl se corta según cómo se pronuncie: atle-ta (en casi toda América, a-tle-ta) o at-leta (en buena parte de España, at-le-ta).'],
  };
  // Recomendaciones de composición: DPD 2.15 y Martínez de Sousa. No son errores.
  const RECOMENDACIONES = {
    corta: 'Mejor no dividir palabras de cuatro letras o menos (DPD, 2.15b).',
    pocas: 'Quedan pocas letras de un lado: Martínez de Sousa aconseja no dejar menos de dos (o tres) a cada lado.',
    malsonante: 'El corte forma una palabra malsonante: mejor evitarlo (Chi-/cago; DPD, 2.15a).',
    ambigua: 'El corte puede leerse de otra manera: mejor evitarlo (El Gobier-/no aprobó la ley; DPD, 2.15a).',
    repetida: 'Quedan dos sílabas iguales seguidas (que que-/ría): mejor evitarlo (DPD, 2.15c).',
    trasPunto: 'Después de punto y seguido, mejor no dejar a fin de renglón tres letras o menos (Con-/sumimos; DPD, 2.15d).',
    enGuion: 'En un compuesto con guion, mejor cortar en el guion (contencioso-/-administrativo; DPD, 2.12).',
    extranjera: 'Parece una palabra de otra lengua: es preferible no dividirla (DPD, 2.8).',
    seguidos: 'Más de tres renglones seguidos terminan con guion: mejor evitarlo (DPD, 2.15f).',
    ultimaLinea: 'La última línea del párrafo tiene menos de cinco caracteres (DPD, 2.15e).',
    ultimaPalabra: 'Corta la última palabra del párrafo: Martínez de Sousa aconseja no hacerlo (tampoco la última de la página).',
  };
  const MALSONANTES = new Set(['culo', 'culos', 'cago', 'caga', 'cagar', 'puta', 'puto', 'putas', 'putos', 'pene', 'teta', 'tetas', 'mear', 'meo', 'pedo', 'pedos',
    'caca', 'coño', 'polla', 'pija', 'concha', 'orto', 'forro', 'verga', 'mierda', 'coger', 'cojones', 'joder', 'follar', 'pito', 'nabo', 'ano']);
  const AMBIGUAS = new Set(['no']);
  // Prefijos y compuestos con la división morfológica confirmada (DPD, 2.5, 2.6 y 2.7; el | marca el corte). Raíces: valen sus derivados.
  const MORFO = ['des|ampar', 'nos|otr', 'vos|otr', 'mal|interpret', 'radio|isótop', 're|integr', 'des|hidrat', 'co|habit', 'rompe|hielo', 'hispano|american',
    'contra|espionaj', 're|implant', 'sub|ray', 'sub|lunar', 'post|romántic', 'ad|renal', 'hiper|realis', 'inter|relaci', 'super|rápid', 'inter|racial',
    'ciber|revoluci', 'neo|gnóstic', 'para|psicolog', 'pre|ptolemaic', 'mal|estar', 'bien|estar', 'mal|humor', 'des|hac', 'des|hech', 'des|hiel', 'des|orden',
    'des|arm', 'des|igual', 'des|aparec', 'des|acuerd', 'des|ocup', 'des|abrig', 'des|honr', 'des|hered', 'des|interes', 'des|habit', 'des|unir', 'des|uni',
    'des|anim', 'des|aloj', 'des|activ', 'des|atent', 'des|organiz', 'des|abastec', 'des|agrad', 'des|aprob', 'des|ech', 'des|empleo', 'des|emplead',
    'in|humano', 'in|humana', 'in|útil', 'in|eficaz', 'in|eficien', 'in|estable', 'in|esperad', 'in|exact', 'in|existen', 'in|habitable', 'in|operante',
    'sub|acuátic', 'sub|urban', 'sub|estim', 'trans|atlántic', 'tras|atlántic', 'trans|oceánic', 'co|operar', 'co|operación', 'co|operativ', 'micro|ondas',
    'semi|abiert', 'entre|abiert', 'entre|abr', 'super|hombre', 'inter|american', 'contra|ataq', 'auto|estima', 'auto|escuela', 'sobre|entend', 'sobre|alimenta',
    're|unir', 're|unión', 're|uniones', 're|elegi', 're|hacer', 're|hecho', 're|hice', 're|hizo', 're|hago', 'pre|historia', 'pre|histórica', 'pre|histórico',
    'inter|oceánic', 'anti|inflamatori', 'semi|esfera', 'en|hora|buena'].map(x => { const p = x.split('|'); return { raiz: p.join(''), cortes: p.slice(0, -1).map((_, i) => p.slice(0, i + 1).join('').length) }; });
  // Prefijos vivos para la división morfológica dudosa: vale solo si la base es una palabra (DPD, 2.7).
  const PREFIJOS = ['contra', 'entre', 'hiper', 'inter', 'super', 'sobre', 'ciber', 'trans', 'infra', 'micro', 'macro', 'multi', 'extra', 'ultra', 'semi',
    'anti', 'auto', 'post', 'tras', 'vice', 'para', 'bien', 'des', 'sub', 'mal', 'pos', 'neo', 'pre'];
  // Divisiones que el DPD da como incorrectas: no hay prefijo reconocible o la base no es palabra.
  const NO_MORFO = ['inerme', 'arzobisp', 'península', 'arcángel', 'peliagud', 'cohib', 'inhib', 'prohib', 'rehus', 'rehuy', 'desierto', 'desiert', 'desear', 'deseo'];
  const ABREVIATURAS = new Set(['apdo', 'teléf', 'tel', 'pág', 'págs', 'etc', 'admón', 'art', 'arts', 'cap', 'caps', 'dpto', 'depto', 'ej', 'fig', 'figs', 'núm',
    'prof', 'profa', 'sra', 'sres', 'srta', 'vol', 'vols', 'avda', 'av', 'gral', 'atte', 'ed', 'eds', 'cf', 'op', 'cit', 'aprox', 'dir', 'coord', 'trad', 'ib', 'íd', 'n', 'p', 'pp']);
  const sinTildes = w => w.replace(/[áéíóúü]/g, c => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' })[c]);
  const nLetras = t => (t.match(new RegExp(`[${ES}]`, 'gi')) || []).length;

  function morfo(w) {   // cortes morfológicos confirmados, en posiciones de letra
    const m = MORFO.find(x => w.startsWith(x.raiz));
    return m ? m.cortes : [];
  }
  function morfoDudoso(w, pos) {   // ¿podría ser la frontera de un prefijo vivo?
    if (NO_MORFO.some(x => w.startsWith(x))) return null;
    const p = PREFIJOS.find(x => x.length === pos && w.startsWith(x));   // re-, co-, in-: solo los confirmados (MORFO)
    if (!p) return null;
    const base = w.slice(pos);
    if (base.length < 4) return null;
    const a = base[0], b = base[1] || '', ult = p[p.length - 1];
    const ok = VOCAL.test(a) || (a === 'h' && VOCAL.test(b)) || (ult === 'r' && a === 'r' && VOCAL.test(b)) || (!VOCAL.test(ult) && GRUPOS.has(ult + a));
    return ok ? { prefijo: p, base } : null;
  }
  const dudosaNota = (p, pos, md) => `Vale solo si «${p.slice(pos)}» es una palabra y «${md.prefijo}-» se reconoce como prefijo (DPD, 2.7). Si no, no es un corte válido.`;
  // Palabras de otras lenguas: letras que no son del castellano o grafías ajenas.
  const extranjera = w => /[^a-zñáéíóúü]/i.test(w) || /w|th|ph|ck|^sh|tt|ss|ff|pp|bb|dd|gg|zz/i.test(w);

  // ¿Qué clase de palabra es, para el corte? normal | compuesta | sigla | numero | abreviatura | extranjera | nada
  function clase(p) {
    if (!p) return 'nada';
    if (/\d/.test(p)) return 'numero';
    if (/\./.test(p) || ABREVIATURAS.has(p.toLowerCase())) return 'abreviatura';
    if (/^[IVXLCDM]+$/.test(p) && p.length > 1) return 'numero';
    if (/^[A-ZÑÁÉÍÓÚÜ]{2,}$/.test(p)) return 'sigla';
    if (/-/.test(p)) return 'compuesta';
    if (!/^\p{L}+$/u.test(p)) return 'nada';
    if (extranjera(p)) return 'extranjera';
    return 'normal';
  }

  // Evalúa cortar una palabra simple (solo letras) antes de la letra `pos`.
  function evaluarSimple(p, pos, op) {
    const w = p.toLowerCase(), sep = S.separar(w);
    const r = { pos, izq: p.slice(0, pos) + '-', der: p.slice(pos), estado: 'mal', regla: 'silaba', recs: [] };
    if (!sep || pos <= 0 || pos >= p.length) return r;
    const fronteras = sep.silabas.slice(1).map(s => s.ini);
    const u = sep.unidades;
    if (morfo(w).includes(pos)) Object.assign(r, { estado: 'bien', regla: 'morfologia', base: 'morfologia' });
    else if (fronteras.includes(pos)) {
      const j = sep.silabas.findIndex(s => s.ini === pos);
      const a = sep.silabas[j - 1].nucleo, b = sep.silabas[j].nucleo;
      const entre = u.slice(a.uFin + 1, b.uIni);
      const conH = entre.length === 1 && entre[0].s === 'h';
      const rrPref = morfo(w).some(m => m === pos + 1 && w.slice(pos, pos + 2) === 'rr' && /r$/.test(w.slice(0, m)));
      const md = (!entre.length || conH || w[pos] === 'h') ? morfoDudoso(w, pos) : null;
      if (md) Object.assign(r, { estado: 'dudosa', regla: 'morfologia', base: 'morfologia', nota: dudosaNota(p, pos, md) });
      else if (!entre.length || conH) r.regla = conH ? 'h' : 'vocales';
      else if (j === 1 && /^[aeiouáéíóúü]+$/.test(w.slice(0, pos))) r.regla = 'vocalSola';
      else if (w[pos] === 'h' && !VOCAL.test(w[pos - 1])) r.regla = 'h';
      else if (rrPref) r.regla = 'rr';
      else Object.assign(r, { estado: 'bien', regla: '', base: 'silaba' });
    } else {
      const k = u.findIndex(x => x.ini < pos && pos < x.fin);
      const dentro = k >= 0 ? u[k] : null;
      const izqU = u.find(x => x.fin === pos), derU = u.find(x => x.ini === pos);
      const md = morfoDudoso(w, pos);
      if (w[pos - 1] === 't' && w[pos] === 'l' && VOCAL.test(w[pos - 2] || '') && VOCAL.test(w[pos + 1] || '')) Object.assign(r, { estado: 'bien', regla: 'tl', base: 'silaba' });
      else if (md) Object.assign(r, { estado: 'dudosa', regla: 'morfologia', base: 'morfologia', nota: dudosaNota(p, pos, md) });
      else if (dentro) r.regla = ['ch', 'll', 'rr'].includes(dentro.s) ? 'digrafo' : 'silaba';
      else if (izqU && derU && izqU.t === 'V' && derU.t === 'V') r.regla = 'vocales';
      else if (izqU && derU && derU.s === 'h' && VOCAL.test(w[pos + 1] || '') && izqU.t === 'V') r.regla = 'vocales';
      else if (izqU && derU && izqU.s === 'h' && izqU.ini > 0 && VOCAL.test(w[pos - 2]) && derU.t === 'V') r.regla = 'vocales';
      else if (izqU && izqU.s === 'x' && derU && derU.t === 'V') r.regla = 'x';
      else if (izqU && derU && izqU.t === 'C' && derU.t === 'C' && GRUPOS.has(izqU.s + derU.s)) r.regla = 'grupo';
      else if (derU && derU.t === 'C' && u[u.indexOf(derU) + 1] && u[u.indexOf(derU) + 1].s === 'h' && derU.s.length === 1) r.regla = 'anomalo';
    }
    if (r.estado !== 'mal') r.recs = recomendaciones(p, pos, op);
    return r;
  }

  function recomendaciones(p, pos, op) {
    const min = (op && op.minimo) || 2, recs = [];
    const izq = sinTildes(p.slice(0, pos).toLowerCase()), der = sinTildes(p.slice(pos).toLowerCase());
    if (nLetras(p) <= 4) recs.push('corta');
    else if (nLetras(izq) < min || nLetras(der) < min) recs.push('pocas');
    if (MALSONANTES.has(izq) || MALSONANTES.has(der)) recs.push('malsonante');
    if (AMBIGUAS.has(der)) recs.push('ambigua');
    if (extranjera(p)) recs.push('extranjera');
    return recs;
  }

  // Evalúa un corte en cualquier palabra (también compuestas con guion). `pos`: letra donde empieza el renglón siguiente.
  function evaluar(p, pos, op) {
    p = String(p || '').normalize('NFC');
    const c = clase(p);
    const r = { pos, izq: p.slice(0, pos) + '-', der: p.slice(pos), estado: 'mal', regla: c, recs: [] };
    if (c === 'compuesta') {
      if (p[pos - 1] === '-') {   // corte en el guion del compuesto
        const mayus = /^\p{Lu}/u.test(p.slice(pos));
        return Object.assign(r, { izq: p.slice(0, pos), der: (mayus ? '' : '-') + p.slice(pos), estado: 'bien', regla: 'guion', base: 'guion', repite: !mayus });
      }
      if (p[pos] === '-') return Object.assign(r, { regla: 'guion' });
      let ini = 0;
      for (const parte of p.split('-')) {
        if (pos > ini && pos < ini + parte.length) {
          const e = evaluar(parte, pos - ini, op);
          return Object.assign(e, { pos, izq: p.slice(0, pos) + '-', der: p.slice(pos), recs: e.estado === 'mal' ? [] : e.recs.concat('enGuion') });
        }
        ini += parte.length + 1;
      }
      return r;
    }
    if (c === 'normal' || c === 'extranjera') return evaluarSimple(p, pos, op);
    return r;
  }

  // Todos los cortes de una palabra: los posibles y, entre las fronteras de sílaba, los que se descartan y por qué.
  function palabra(p, op) {
    p = String(p || '').normalize('NFC').trim();
    const c = clase(p), res = { palabra: p, clase: c, separada: '', cortes: [], descartes: [] };
    if (c === 'nada') return Object.assign(res, { nota: 'Escribí una palabra.' });
    if (c === 'sigla' || c === 'numero' || c === 'abreviatura') return Object.assign(res, { nota: REGLAS[c][1], ref: REGLAS[c][0] });
    const partes = p.split('-'), seps = [];
    let ini = 0;
    partes.forEach((parte, i) => {
      const w = parte.toLowerCase(), sep = /^\p{L}+$/u.test(parte) ? S.separar(w) : null;
      seps.push(sep ? sep.silabas.map(s => parte.slice(s.ini, s.fin)).join('-') : parte);
      const fronteras = sep ? sep.silabas.slice(1).map(s => s.ini) : [];
      for (let k = 1; k < parte.length; k++) {
        const e = evaluar(p, ini + k, op);
        if (e.estado !== 'mal') res.cortes.push(e);
        else if (fronteras.includes(k)) res.descartes.push(e);
      }
      if (i < partes.length - 1) res.cortes.push(evaluar(p, ini + parte.length + 1, op));
      ini += parte.length + 1;
    });
    res.separada = seps.join('-');
    res.cortes.sort((a, b) => a.pos - b.pos);
    if (c === 'extranjera') Object.assign(res, { nota: REGLAS.extranjera[1], ref: REGLAS.extranjera[0] });
    return res;
  }

  // ---- Texto ----
  const PARRAFOS = t => String(t || '').normalize('NFC').replace(/\r/g, '').split(/\n\s*\n/).map(x => x.trim().split(/\s+/).filter(Boolean)).filter(x => x.length);
  function token(t) {
    const m = t.match(/^([^\p{L}\d]*)(.*?)([^\p{L}\d]*)$/u);
    let core = m[2], trail = m[3];
    if (trail[0] === '.' && ABREVIATURAS.has(core.toLowerCase())) { core += '.'; trail = trail.slice(1); }
    return { t, lead: m[1], core, trail };
  }
  // Cortes válidos de un token en posiciones del token (no de la palabra).
  function cortesToken(tk, op) {
    if (tk.cortes) return tk.cortes;
    const c = clase(tk.core);
    tk.cortes = c === 'normal' || c === 'compuesta' ? palabra(tk.core, op).cortes.filter(x => x.estado === 'bien') : [];
    return tk.cortes;
  }

  function justificar(palabras, ancho, ultima) {
    const largo = palabras.reduce((s, x) => s + x.length, 0) + palabras.length - 1;
    if (ultima || palabras.length === 1 || largo >= ancho) return { texto: palabras.join(' '), hueco: 1 };
    const huecos = palabras.length - 1, extra = ancho - largo;
    let s = '', hueco = 1;
    palabras.forEach((x, i) => {
      s += x;
      if (i < huecos) { const n = 1 + Math.floor(extra / huecos) + (i < extra % huecos ? 1 : 0); hueco = Math.max(hueco, n); s += ' '.repeat(n); }
    });
    return { texto: s, hueco };
  }

  // Compone un párrafo. modo: 'bien' (cortes correctos), 'ingenuo' (corta donde se acaba el renglón), 'sin' (no corta).
  function componerParrafo(toks, ancho, modo, op, lineas, previo) {
    let cur = [], largo = 0, seguidos = previo.seguidos;
    const cerrar = (corte, ultima) => {
      const j = justificar(cur.map(x => x.t), ancho, ultima);
      lineas.push({ texto: j.texto, hueco: j.hueco, corte: corte || null, cola: corte ? corte.izq.length : 0, cabeza: 0, ultima: !!ultima, largo: j.texto.length });
      seguidos = corte ? seguidos + 1 : 0;
      cur = []; largo = 0;
    };
    toks.forEach((tk0, i) => {
      let tk = tk0, desde = 0, pre = '';
      const esUltima = i === toks.length - 1, ant = toks[i - 1];
      for (;;) {
        const resto = pre + tk.t.slice(desde);
        const sep = cur.length ? 1 : 0;
        if (largo + sep + resto.length <= ancho) { cur.push({ t: resto }); largo += sep + resto.length; break; }
        const libre = ancho - largo - sep;
        let elegido = null;
        if (modo === 'bien') {
          const forzado = !cur.length;
          const cands = cortesToken(tk, op).map(c => {
            const p = tk.lead.length + c.pos, izq = pre + tk.t.slice(desde, p) + (c.base === 'guion' ? '' : '-');
            const der = (c.repite ? '-' : '') + tk.t.slice(p);
            const recs = c.recs.slice();
            if (ant && desde === 0 && sinTildes(tk.core.slice(0, c.pos).toLowerCase()) === sinTildes(ant.core.toLowerCase())) recs.push('repetida');
            if (ant && desde === 0 && /[.!?…]$/.test(ant.trail) && nLetras(tk.core.slice(0, c.pos)) <= 3) recs.push('trasPunto');
            if (seguidos >= 3) recs.push('seguidos');
            if (esUltima) recs.push('ultimaPalabra');
            return { c, p, izq, der, recs };
          }).filter(x => x.p > desde && x.izq.length <= libre && !(x.p === desde));
          const limpias = cands.filter(x => !x.recs.length);
          const pool = limpias.length ? limpias : forzado ? cands : [];
          elegido = pool.sort((a, b) => b.izq.length - a.izq.length)[0] || null;
          if (elegido) elegido.estado = 'bien';
        } else if (modo === 'ingenuo' && libre >= 2) {
          const p = desde + libre - 1 - pre.length;
          if (p > desde && p < tk.t.length) {
            const enCore = p - tk.lead.length;
            const ev = enCore > 0 && enCore < tk.core.length ? evaluar(tk.core, enCore, op) : { estado: 'mal', regla: 'puntuacion', recs: [] };
            elegido = { p, izq: pre + tk.t.slice(desde, p) + '-', der: tk.t.slice(p), estado: ev.estado, regla: ev.regla, recs: ev.recs || [], c: ev };
          }
        }
        if (elegido) {
          cur.push({ t: elegido.izq });
          const c = elegido.c || {};
          cerrar({ palabra: tk.core, izq: elegido.izq, der: elegido.der, estado: elegido.estado, regla: elegido.regla || c.regla || '', recs: elegido.recs, repite: !!c.repite });
          pre = c.repite ? '-' : ''; desde = elegido.p;
          continue;
        }
        if (cur.length) { cerrar(null, false); continue; }
        cur.push({ t: resto }); largo = resto.length; break;   // no entra ni cortada: el renglón se pasa del ancho
      }
    });
    if (cur.length) cerrar(null, true);
    previo.seguidos = seguidos;
  }

  function componer(t, ancho, op) {
    ancho = Math.max(10, Math.min(120, Math.round(Number(ancho) || 40)));
    const modo = (op && op.modo) || 'bien';
    const parrafos = PARRAFOS(t).map(p => p.map(token)), lineas = [];
    parrafos.forEach((toks, k) => {
      const previo = { seguidos: 0 }, desde = lineas.length;
      componerParrafo(toks, ancho, modo, op, lineas, previo);
      for (let i = desde + 1; i < lineas.length; i++) if (lineas[i - 1].corte) lineas[i].cabeza = lineas[i - 1].corte.der.length;
      if (k < parrafos.length - 1) lineas.push({ texto: '', blanco: true, hueco: 0, corte: null, cola: 0, cabeza: 0, largo: 0 });
    });
    const llenas = lineas.filter(l => !l.blanco);
    const cortes = llenas.filter(l => l.corte).map(l => l.corte);
    const avisos = [];
    let seg = 0, maxSeg = 0;
    llenas.forEach(l => { seg = l.corte ? seg + 1 : 0; maxSeg = Math.max(maxSeg, seg); });
    if (maxSeg > 3) avisos.push('seguidos');
    if (llenas.some(l => l.ultima && l.largo < 5 && l.largo > 0)) avisos.push('ultimaLinea');
    return {
      ancho, modo, lineas,
      cortes: cortes.length, mal: cortes.filter(c => c.estado === 'mal').length, dudosos: cortes.filter(c => c.estado !== 'mal' && c.recs.length).length,
      hueco: llenas.filter(l => !l.ultima).reduce((m, l) => Math.max(m, l.hueco), 1),
      espacios: llenas.filter(l => !l.ultima).reduce((s, l) => s + (l.texto.match(/ /g) || []).length, 0),
      pasadas: llenas.filter(l => l.largo > ancho).length, avisos,
    };
  }

  // Revisa un texto ya compuesto: cada renglón que termina en letra + guion se une con el principio del siguiente.
  function revisar(t, op) {
    const lineas = String(t || '').normalize('NFC').replace(/\r/g, '').split('\n');
    const items = [], avisos = [];
    let seguidos = 0;
    lineas.forEach((l, i) => {
      const m = l.match(new RegExp(`(\\S*[${ES}])-\\s*$`, 'i'));
      const sig = lineas[i + 1];
      if (!m || sig === undefined || !sig.trim()) { if (l.trim()) seguidos = 0; return; }
      seguidos++;
      const tkI = token(m[1] + '-'), izq = tkI.lead.length ? m[1].slice(tkI.lead.length) : m[1];
      const primera = sig.trim().split(/\s+/)[0], tkD = token(primera);
      let pal, pos, it;
      if (tkD.lead === '-' || /^-/.test(tkD.core)) {   // guion repetido: compuesto
        const der = tkD.core.replace(/^-/, '');
        pal = izq + '-' + der; pos = izq.length + 1;
        it = evaluar(pal, pos, op);
      } else if (/^\p{Lu}\p{Ll}/u.test(tkD.core) && /\p{Ll}$/u.test(izq)) {
        pal = izq + '-' + tkD.core; pos = izq.length + 1;   // Calvo-/Sotelo: el guion es del nombre compuesto
        it = evaluar(pal, pos, op);
      } else {
        pal = izq + tkD.core; pos = izq.length;
        it = evaluar(pal, pos, op);
        if (it.estado !== 'bien' && nLetras(izq) >= 4 && nLetras(tkD.core) >= 4 && /o$/i.test(izq) && clase(tkD.core) === 'normal')
          it.nota = 'Si el guion es de un compuesto (franco-alemán), hay que repetirlo al principio del renglón siguiente: franco-/-alemán (DPD, 2.12).';
      }
      const recs = it.recs.slice();
      if (seguidos > 3) recs.push('seguidos');
      const fin = !lineas[i + 2] || !lineas[i + 2].trim();
      if (it.estado !== 'mal' && fin && sig.trim().split(/\s+/).length === 1) recs.push('ultimaPalabra');
      const posibles = clase(pal) === 'normal' || clase(pal) === 'compuesta' ? palabra(pal, op).cortes.filter(c => c.estado === 'bien').map(c => c.izq + '/' + c.der) : [];
      items.push(Object.assign({}, it, { renglon: i + 1, palabra: pal, corte: izq + '-/' + (it.repite ? '-' : '') + tkD.core.replace(/^-/, ''), recs, posibles }));
    });
    const parr = String(t || '').replace(/\r/g, '').split(/\n\s*\n/);
    parr.forEach(p => { const u = p.trim().split('\n').pop().trim(); if (u && u.replace(/[.,;:!?»”)]+$/, '').length < 5 && p.trim().split('\n').length > 1) avisos.push('ultimaLinea'); });
    return { items, mal: items.filter(x => x.estado === 'mal').length, dudosos: items.filter(x => x.estado === 'dudosa').length, avisos: [...new Set(avisos)] };
  }

  const EJEMPLOS = {
    palabras: ['amable', 'desamparo', 'nosotros', 'prohibir', 'adhesivo', 'boxeo', 'atleta', 'hiperrealismo', 'teórico-práctico', 'NASA'],
    texto: 'Cuando, por motivos de espacio, se deba dividir una palabra al final de una línea, se utilizará el guion de acuerdo con las normas ortográficas. El guion no debe separar letras de una misma sílaba, y dos o más vocales seguidas nunca se separan, formen diptongo, triptongo o hiato. Las palabras compuestas y prefijadas, como desamparo o nosotros, admiten además una división morfológica: des-amparo, nos-otros. En un compuesto como teórico-práctico, si el corte cae en el guion, este se repite al comienzo del renglón siguiente.',
    revisar: 'El guion de final de línea no debe separar letras de una misma síla-\nba. Tampoco se dejan vocales solas a fin de renglón: a-\nmistad está mal y amis-\ntad está bien. Las secuencias de vocales no se separan: ca-\nusa está mal. En los compuestos, el guion se repite: teórico-\n-práctico, pero no franco-\nalemán. Las siglas no se cortan, como en la NA-\nSA, y tampoco conviene que el Gobier-\nno lo haga.',
  };

  return { palabra, evaluar, componer, revisar, clase, REGLAS, RECOMENDACIONES, EJEMPLOS };
})();
if (typeof module !== 'undefined') module.exports = Corte;
