// Revisión ortotipográfica: marca en un texto los problemas que se pueden detectar con seguridad, cada uno con su regla,
// su fuente y la corrección propuesta. Fuentes: Ortografía de la lengua española (RAE y ASALE, 2010) y, para lo que la RAE no
// regula (comillas rectas, semirraya, carácter de puntos suspensivos, espacio duro), J. Martínez de Sousa, Ortografía y
// ortotipografía del español actual (2014).
// Sin DOM: lo usa ortotipo-ui.js y lo prueban tools/pruebas/ortotipo.test.js y tools/probar_simuladores.js.
//   Ortotipo.revisar(texto, opciones)   { texto, marcas: [{ regla, nivel, ini, fin, orig, prop, msg }], cuenta }
//   Ortotipo.aplicar(texto, marcas)     el texto con las propuestas de esas marcas (las que se pisan, solo la primera)
//   Ortotipo.corregir(texto, opciones)  el texto con todas las correcciones seguras (error y hoja), en pasadas hasta que no queden
// Niveles: «error» (se aparta de la norma), «hoja» (lo pide la hoja de estilo elegida) y «revisar» (probable, pero hay que mirarlo).
// Criterio: mejor marcar menos y seguro. Lo que depende del sentido (dónde empieza una pregunta, si un 3.5 es un decimal) va
// como «revisar»; lo de estilo (a nivel de, queísmo…) no se marca.
const Ortotipo = (() => {
  const OLE = 'Ortografía de la lengua española (RAE y ASALE, 2010)';
  const MDS = 'J. Martínez de Sousa, Ortografía y ortotipografía del español actual (2014)';
  const DURO = ' ';   // espacio duro (de no separación)

  // Las reglas, en orden de prioridad: si dos marcas se pisan, queda la de la regla que va primero.
  const REGLAS = {
    'raya-doble': { t: 'Dos o tres guiones en lugar de raya', fuente: `${OLE}, cap. III, § 3.4.7 (la raya). ${MDS}: los guiones dobles son un sustituto de máquina de escribir.` },
    'raya-guion': { t: 'Guion o semirraya en lugar de raya', fuente: `${OLE}, cap. III, § 3.4.7 (la raya; el guion es otro signo, § 4.1.1). ${MDS}: la semirraya (–) es para intervalos, no para incisos ni diálogos.` },
    'raya-cierre-final': { t: 'Raya de cierre al final del párrafo', fuente: `${OLE}, cap. III, § 3.4.7.1.3 a: no se escribe raya de cierre si tras el comentario del narrador no sigue hablando el personaje.` },
    'raya-punto': { t: 'Puntuación y raya del narrador', fuente: `${OLE}, cap. III, § 3.4.7.1.3 b y c: el punto, la coma, el punto y coma y los dos puntos van detrás de la raya que cierra el inciso; ante un inciso con verbo de lengua, el parlamento no se cierra con punto.` },
    'raya-verbo': { t: 'Verbo de lengua del narrador en mayúscula', fuente: `${OLE}, cap. III, § 3.4.7.1.3 b: el comentario introducido por un verbo de lengua (decir, preguntar, responder…) empieza con minúscula, aunque lo preceda un cierre de interrogación o exclamación o puntos suspensivos.` },
    'raya-espacio': { t: 'Espacio junto a la raya', fuente: `${OLE}, cap. III, § 3.4.7: las rayas de apertura y de cierre van pegadas al primer y al último carácter de lo que encierran, y separadas por un espacio de lo que las precede o las sigue (salvo otro signo de puntuación).` },
    'raya-sin-cierre': { t: 'Inciso sin raya de cierre', fuente: `${OLE}, cap. III, § 3.4.7.1.1: la raya de cierre de un inciso no se suprime, aunque lo siga un punto o el inciso termine el enunciado.` },
    'comillas-rectas': { t: 'Comillas rectas', fuente: `${OLE}, cap. III, § 3.4.8: en español se usan las comillas angulares (« »), las inglesas (“ ”) y las simples (‘ ’). ${MDS}: las rectas (" ") son propias de la máquina de escribir y del teclado, no de un texto compuesto.` },
    'comillas-mezcla': { t: 'Comillas de apertura y de cierre distintas', fuente: `${OLE}, cap. III, § 3.4.8: las comillas son un signo doble; cada tipo se cierra con su par.` },
    'comillas-orden': { t: 'Tipo de comillas según el nivel', fuente: `${OLE}, cap. III, § 3.4.8: en textos impresos se recomiendan primero las angulares, luego las inglesas y en último lugar las simples: «Antonio me dijo: “Vaya ‘cacharro’…”».` },
    'comillas-punto': { t: 'Punto o coma antes de la comilla de cierre', fuente: `${OLE}, cap. III, § 3.4.8.3 a: el punto, la coma, el punto y coma y los dos puntos se escriben siempre después de las comillas de cierre.` },
    'comillas-punto-final': { t: 'Falta el punto después de las comillas', fuente: `${OLE}, cap. III, § 3.4.8.3 a (advertencia): aunque dentro haya un signo de interrogación, de exclamación o puntos suspensivos, el enunciado se cierra con punto detrás de las comillas: «¿Dónde te crees que vas?». Esa pregunta lo detuvo en seco.` },
    'signo-doble': { t: 'Signo de interrogación o exclamación sin su par', fuente: `${OLE}, cap. III, § 3.4.9: son signos dobles; el de apertura (¿ ¡) y el de cierre (? !) son obligatorios.` },
    'punto-tras-cierre': { t: 'Punto después de ? o !', fuente: `${OLE}, cap. III, § 3.4.9.3 a: si los signos de interrogación o exclamación cierran el enunciado, no se les agrega punto.` },
    'etc-suspensivos': { t: 'Etcétera y puntos suspensivos juntos', fuente: `${OLE}, cap. III, § 3.4.10.2 d: los puntos suspensivos al final de una enumeración valen lo mismo que etcétera; usar los dos es redundante.` },
    'suspensivos': { t: 'Puntos suspensivos mal formados', fuente: `${OLE}, cap. III, § 3.4.10: son tres puntos, sin espacio entre ellos; si cierran el enunciado no se les agrega otro punto (§ 3.4.10.3 a), salvo el de una abreviatura.` },
    'suspensivos-caracter': { t: 'Tres puntos en lugar del carácter de puntos suspensivos', fuente: `${MDS}: en un texto compuesto, los puntos suspensivos se escriben con el carácter propio (…), que no se separa al final del renglón. La RAE (${OLE}, cap. III, § 3.4.10) solo pide que sean tres, sin espacios.` },
    'espacio-antes': { t: 'Espacio antes de un signo', fuente: `${OLE}, cap. III, §§ 3.4.1 a 3.4.10: los signos de puntuación se escriben pegados a la palabra que los precede.` },
    'espacio-apertura': { t: 'Espacio después de un signo de apertura', fuente: `${OLE}, cap. III, §§ 3.4.5, 3.4.6, 3.4.8 y 3.4.9: los signos dobles se escriben pegados al primer carácter de lo que encierran.` },
    'falta-espacio': { t: 'Falta el espacio después del signo', fuente: `${OLE}, cap. III, §§ 3.4.1 a 3.4.10: los signos de puntuación van separados por un espacio de la palabra que los sigue.` },
    'espacio-doble': { t: 'Espacio doble', fuente: `${MDS}: entre palabras va un solo espacio. ${OLE}, cap. III, § 3.4: los signos se separan «por un espacio» de lo que sigue.` },
    'miles': { t: 'Separador de millares', fuente: `${OLE}, cap. VIII, § 2.2.1.1: los millares no se separan con punto ni con coma, sino con un espacio (fino, de no separación), y solo en números de más de cuatro cifras.` },
    'miles-serie': { t: 'Número de serie con separador', fuente: `${OLE}, cap. VIII, § 2.2.1.1 a–c: los números que identifican un elemento de una serie (años, páginas, versos, leyes, artículos) no se separan nunca: el año 2010, página 14881.` },
    'decimal': { t: 'Separador decimal', fuente: `${OLE}, cap. VIII, § 2.2.1.2: según la zona, el separador decimal es la coma (Argentina, Chile, Colombia, España, Uruguay…) o el punto (México, Centroamérica…); en un mismo texto, uno solo.` },
    'simbolo': { t: 'Símbolo mal escrito', fuente: `${OLE}, cap. V, § 4.4: los símbolos se escriben sin punto, con forma fija (kg, km, h) y separados de la cifra por un espacio (20 %, 5 km); § 4.3: no tienen plural (5 km, no kms).` },
    'simbolo-duro': { t: 'Espacio común antes de un símbolo', fuente: `${OLE}, cap. V, § 4.4 f y cap. VIII, § 2.2.1.1: entre la cifra y el símbolo, y entre los grupos de cifras, se recomienda un espacio fino; en el procesador de textos, el espacio duro evita que se separen al final del renglón.` },
    'abreviatura': { t: 'Abreviatura sin punto', fuente: `${OLE}, cap. V, § 3.2.5.1: las abreviaturas se cierran con punto (pág., etc., Sr.) y § 3.2.5.2: conservan la tilde de la palabra (pág., no pag.).` },
    'mayus-punto': { t: 'Minúscula después de punto', fuente: `${OLE}, cap. IV, § 4.1.1.1: después de un punto se escribe mayúscula.` },
    'mayus-cierre': { t: 'Minúscula después de ? o !', fuente: `${OLE}, cap. IV, § 4.1.1.3: si la pregunta o la exclamación cierra el enunciado, lo que sigue empieza con mayúscula; si no lo cierra, va una coma u otro signo después del ? o el !.` },
    'mayus-dos-puntos': { t: 'Mayúscula después de dos puntos', fuente: `${OLE}, cap. III, § 3.4.4: después de los dos puntos se escribe minúscula, salvo en los casos de cap. IV, § 4.1.1.4 (saludo de una carta, cita textual, epígrafes, palabras como «Advertencia:»).` },
  };
  const PRIORIDAD = Object.fromEntries(Object.keys(REGLAS).map((k, i) => [k, i]));

  const HOJAS = {
    rae: { t: 'RAE / Ortografía 2010', comillas: 'latinas', decimal: ',', miles: 'espacio' },
    inglesas: { t: 'RAE, con comillas inglesas', comillas: 'inglesas', decimal: ',', miles: 'espacio' },
    punto: { t: 'Decimales con punto', comillas: 'latinas', decimal: '.', miles: 'espacio' },
    ar: { t: 'Miles con punto (uso tradicional en la Argentina)', comillas: 'latinas', decimal: ',', miles: 'punto' },
  };
  const NIVELES_COMILLAS = { latinas: ['«»', '“”', '‘’'], inglesas: ['“”', '‘’', '‘’'] };

  const VERBOS = new Set(('dijo dije dice digo decía dijeron dijiste preguntó pregunté pregunta preguntaba preguntaron preguntaste respondió ' +
    'respondí responde respondieron contestó contesté contesta contestaron exclamó exclamé exclama exclamaron gritó grité grita gritaron ' +
    'murmuró murmuré murmura susurró susurré susurra añadió añadí agregó agregué afirmó replicó repuso insistió explicó aclaró comentó ' +
    'advirtió ordenó pidió suplicó repitió interrumpió continuó prosiguió concluyó admitió reconoció sugirió propuso protestó bromeó ' +
    'mintió confesó anunció declaró aseguró observó señaló musitó balbuceó masculló chilló vociferó rugió sentenció insinuó intervino ' +
    'objetó corrigió opinó terció apuntó recordó mencionó indicó gruñó contó respondía decían').split(' '));
  const CLITICOS = new Set(['me', 'te', 'se', 'le', 'les', 'lo', 'la', 'nos', 'os']);
  // Abreviaturas de cuatro letras o más que pueden ir seguidas de minúscula (las más cortas no se miran).
  const ABREV = new Set(('aprox admón pról trad coord coords comp comps ilustr edic secc cód ibíd ibid mín máx dcha izqda avda págs ' +
    'tels vols caps cols lám láms apdo depto dpto atte gral cnel sgto excmo ilmo srta reimpr párr fig figs sept etcét núms arts').split(' '));
  // Palabras que, después de dos puntos, casi nunca justifican la mayúscula (artículos, nexos, pronombres).
  const FUNCIONALES = new Set(('el la los las un una unos unas que y o en de del se no es por para con lo le les su sus al a mi tu este esta ' +
    'esto eso esa ese hay era fue son sin pero como cuando si ya muy más también nos me te').split(' '));
  const ANUNCIAN = new Set(('ejemplo ejemplos advertencia nota atención importante aviso posdata conclusión resumen pregunta respuesta ' +
    'objetivo consigna tema asunto título fecha lugar hora').split(' '));
  const SIMBOLOS_MAL = { kms: 'km', Km: 'km', KM: 'km', Kms: 'km', kgs: 'kg', Kg: 'kg', KG: 'kg', Kgs: 'kg', mts: 'm', mtrs: 'm', mt: 'm',
    grs: 'g', gr: 'g', lts: 'l', lt: 'l', hs: 'h', hrs: 'h', cms: 'cm', mms: 'mm', segs: 's', seg: 's' };
  const SIMBOLOS = 'kms|Kms|kgs|Kgs|Km|KM|Kg|KG|mtrs|mts|mt|grs|gr|lts|lt|hrs|hs|cms|mms|segs|seg|km|kg|cm|mm|mg|ml|min|kWh|kW|kHz|MHz|GHz|Hz|kB|KB|MB|GB|TB|°C|ºC|%|h|m|g|l';

  const esLetra = c => !!c && /\p{L}/u.test(c);
  const esMin = c => !!c && /\p{Ll}/u.test(c);
  const esMay = c => !!c && /\p{Lu}/u.test(c);
  const esDigito = c => !!c && c >= '0' && c <= '9';
  const blanco = c => c === ' ' || c === '\t' || c === DURO || c === ' ';
  const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
  const minuscula = s => s.charAt(0).toLowerCase() + s.slice(1);
  const agrupar = (e, sep) => e.replace(/\B(?=(\d{3})+(?!\d))/g, sep);

  function parrafos(t) {
    const r = [];
    let ini = 0;
    for (const p of t.split('\n')) { r.push({ o: ini, p }); ini += p.length + 1; }
    return r;
  }

  // Zonas que no se tocan: direcciones web, correos, dominios y código entre acentos graves.
  function protegidas(t) {
    const z = [];
    for (const re of [/(?<=^|\s)(?:[:;]-?[()DPp]|<3)(?=$|[\s.,!?])/gm, /\b(?:https?:\/\/|www\.)[^\s<>«»"“”]+/gi,/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, /`[^`\n]*`/g,
      /\b[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.(?:com|org|net|ar|es|edu|gob|gov|io|app|dev|info|uy|cl|mx)\b(?:\/\S*)?/giu]) {
      for (const m of t.matchAll(re)) z.push([m.index, m.index + m[0].length]);
    }
    return z;
  }

  // Qué palabras siguen a la raya: ¿un verbo de lengua (o clítico + verbo)?
  function verboDeLengua(s) {
    const m = /^(\p{L}+)(?:\s+(\p{L}+))?/u.exec(s);
    if (!m) return false;
    const a = m[1].toLowerCase(), b = (m[2] || '').toLowerCase();
    return VERBOS.has(a) || (CLITICOS.has(a) && VERBOS.has(b));
  }

  // ------------------------------------------------------------------ rayas
  function rayas(t, add) {
    for (const { o, p } of parrafos(t)) {
      if (/^[\s—–-]*$/.test(p)) continue;   // una línea hecha solo de guiones (el separador de Markdown)
      const m0 = /^([ \t]*)([—–-])([ \t]*)(?=\S)/.exec(p);
      let dialogo = false, desde = 0;
      if (m0) {
        const d = m0[2], resto = p.slice(m0[0].length);
        if (d === '—') dialogo = true;
        else if (!esDigito(resto[0])) dialogo = !m0[3] || /\s[—–-]\s?\p{Ll}/u.test(resto);
        if (dialogo) {
          desde = m0[0].length;
          const a = o + m0[1].length, b = o + m0[0].length;
          if (d !== '—') add('raya-guion', a, b, '—', 'error', 'La intervención de un personaje empieza con raya (—), pegada al texto.');
          else if (m0[3]) add('raya-espacio', a, b, '—', 'error', 'La raya que abre la intervención va pegada al texto.');
        }
      }
      const cand = [];
      for (let i = desde; i < p.length; i++) {
        const c = p[i];
        if (c !== '—' && c !== '–' && c !== '-') continue;
        if (!dialogo && !p.slice(0, i).trim()) continue;   // guion de lista al empezar el renglón
        if (c !== '—') {
          const spA = i === 0 || /\s/.test(p[i - 1]), spD = i === p.length - 1 || /\s/.test(p[i + 1]);
          const cierraSigno = dialogo && esLetra(p[i - 1]) && /[.,;:]/.test(p[i + 1] || '');   // —Hola -dijo-. (cierre antes de un signo)
          if (!spA && !spD && !cierraSigno) continue;       // compuestos (teórico-práctico) y rangos pegados
          if (c === '-' && esDigito(p[i + 1])) continue;     // número negativo
          const antes = p.slice(0, i).trimEnd().slice(-1), despues = p.slice(i + 1).trimStart()[0];
          if (esDigito(antes) && esDigito(despues)) continue; // 1990 - 2000
          if (!dialogo && !(spA && spD)) continue;
          if (cierraSigno) { cand.push(i); continue; }
          if (!spA && /^\s+[yoeu]\s/.test(p.slice(i + 1))) continue;   // pre- y posguerra
        }
        cand.push(i);
      }
      let n = cand.length;
      if (!dialogo && n % 2) {                               // una raya sin par: solo se avisa si es claramente de apertura
        const i = cand[n - 1];
        if (p[i] === '—' && /\s/.test(p[i - 1] || ' ') && !/\s/.test(p[i + 1] || ' '))
          add('raya-sin-cierre', o + i, o + i + 1, null, 'revisar', 'Este inciso abre con raya y no la cierra: la raya de cierre va aunque después venga un punto.');
        n--;
      }
      for (let k = 0; k < n; k++) {
        const i = cand[k], c = p[i], abre = k % 2 === 0;
        let j = i; while (j > 0 && blanco(p[j - 1])) j--;
        let e = i + 1; while (e < p.length && blanco(p[e])) e++;
        if (abre) {
          const sigue = p.slice(e);
          const antes = p[j - 1];
          if (dialogo && antes === '.' && p[j - 2] !== '.' && (esMin(sigue[0]) || verboDeLengua(sigue))) {
            add('raya-punto', o + j - 1, o + j, '', 'error', 'Ante el comentario del narrador con verbo de lengua, el parlamento no se cierra con punto: —Hola —dijo.');
          }
          if (dialogo && antes === ',' && esMin(sigue[0]) && k + 1 < n) {
            const ci = cand[k + 1];
            let cj = ci; while (cj > 0 && blanco(p[cj - 1])) cj--;
            if (!'.,;:'.includes(p[cj - 1])) {
              const tras = p[ci + 1];
              add('raya-punto', o + j - 1, o + ci + 1, ' —' + p.slice(e, cj) + '—' + (tras === ',' ? '' : ','), 'error',
                'La coma va después de la raya que cierra el comentario del narrador: —Bueno —dijo—, vamos.');
            }
          }
          if (dialogo && /[?!….]/.test(antes || '') && esMay(sigue[0]) && verboDeLengua(sigue)) {
            add('raya-verbo', o + e, o + e + 1, sigue[0].toLowerCase(), 'error', 'El comentario del narrador con verbo de lengua empieza con minúscula.');
          }
          const pega = j === 0 || /[([«“‘¿¡]/.test(antes);
          const esperado = (pega ? '' : ' ') + '—';
          const orig = p.slice(j, e);
          if (c !== '—') add('raya-guion', o + j, o + e, esperado, dialogo ? 'error' : 'revisar', dialogo
            ? 'Para un inciso se usa la raya (—), no el guion ni la semirraya; la de apertura va pegada a lo que sigue.'
            : 'Si es un inciso, va con raya (—), pegada a lo que sigue; si el guion separa (Buenos Aires - Córdoba), dejalo.');
          else if (orig !== esperado) add('raya-espacio', o + j, o + e, esperado, 'error', 'La raya de apertura va separada de lo anterior y pegada a lo que sigue.');
        } else {
          const resto = p.slice(i + 1);
          if (dialogo && /^[ \t]*\.?[ \t]*$/.test(resto)) {
            add('raya-cierre-final', o + j, o + i + 1, '', 'error', 'Si el personaje no sigue hablando después del comentario del narrador, no va raya de cierre: —Vamos —dijo.');
            continue;
          }
          const ant = p[j - 1];
          if ('.,;:'.includes(ant) && p[j - 2] !== '.' && !esAbreviatura(p, j - 1)) {
            const ya = '.,;:'.includes(p[e]);
            add('raya-punto', o + j - 1, o + i + 1, '—' + (ya ? '' : ant), 'error', 'El signo de puntuación va después de la raya de cierre: —No te creo —afirmó—. Por mucho que…');
            continue;
          }
          const nx = p[e];
          const esperado = '—' + (nx && !/[.,;:)\]»”’?!…—]/.test(nx) ? ' ' : '');
          const orig = p.slice(j, e);
          if (c !== '—') add('raya-guion', o + j, o + e, esperado, dialogo ? 'error' : 'revisar', 'Para cerrar un inciso se usa la raya (—), pegada a lo que encierra.');
          else if (orig !== esperado) add('raya-espacio', o + j, o + e, esperado, 'error', 'La raya de cierre va pegada a lo anterior y separada de lo que sigue (salvo un signo de puntuación).');
        }
      }
    }
  }

  // ¿El punto en esa posición es el de una abreviatura (etc., pág., Sr.)?
  function esAbreviatura(p, i) {
    const m = /(\p{L}+)$/u.exec(p.slice(0, i));
    if (!m) return false;
    const w = m[1];
    return w.length < 4 || ABREV.has(w.toLowerCase()) || /^etc$/i.test(w);
  }

  // ------------------------------------------------------------------ comillas
  function comillas(t, add, op) {
    const niveles = NIVELES_COMILLAS[op.comillas] || NIVELES_COMILLAS.latinas;
    for (const { o, p } of parrafos(t)) {
      const toks = [];
      for (let i = 0; i < p.length; i++) {
        const c = p[i], pr = p[i - 1], nx = p[i + 1];
        if (c === '«' || c === '“') toks.push({ i, c, tipo: 'a' });
        else if (c === '‘') { if (!esDigito(nx)) toks.push({ i, c, tipo: 'a' }); }
        else if (c === '»' || c === '”') toks.push({ i, c, tipo: 'c' });
        else if (c === '’') { if (!(esLetra(pr) && esLetra(nx)) && pr !== undefined && !/\s/.test(pr)) toks.push({ i, c, tipo: 'c' }); }
        else if (c === '"' || c === "'") {
          if (c === "'" && esLetra(pr) && esLetra(nx)) continue;   // apóstrofo
          const izq = pr === undefined || /[\s([¿¡—«“‘]/.test(pr), der = nx === undefined || /[\s.,;:!?)\]…»”’—]/.test(nx);
          if (izq && !der) toks.push({ i, c, tipo: 'a' });
          else if (!izq && der) toks.push({ i, c, tipo: 'c' });
          else if (c === '"') toks.push({ i, c, tipo: '?' });
        }
      }
      const pila = [];
      for (const tk of toks) {
        let tipo = tk.tipo;
        if (tipo === '?') tipo = pila.length && pila[pila.length - 1].c === '"' ? 'c' : 'a';
        if (tipo === 'a') { pila.push(tk); continue; }
        if (tk.c === "'" && !(pila.length && pila[pila.length - 1].c === "'")) continue;
        while (pila.length && pila[pila.length - 1].c === "'" && tk.c !== "'") pila.pop();   // simple recta sin cierre: no era comilla
        if (!pila.length) continue;
        const a = pila.pop();
        par(o, p, a, tk, Math.min(pila.length, 2));
      }
    }
    function par(o, p, a, c, nivel) {
      // Las simples rectas ('así') pasan a simples tipográficas: suelen marcar significados (§ 3.4.8.2), no citas.
      const esp = a.c === "'" && c.c === "'" ? '‘’' : niveles[nivel];
      const recta = '"\''.includes(a.c) || '"\''.includes(c.c);
      // Las simples tipográficas solas (‘discurso’) marcan un significado (§ 3.4.8.2): valen en cualquier nivel.
      if (a.c + c.c !== esp && !(a.c + c.c === '‘’')) {
        const cierreDe = { '«': '»', '“': '”', '‘': '’' };
        const regla = recta ? 'comillas-rectas' : cierreDe[a.c] !== c.c ? 'comillas-mezcla' : 'comillas-orden';
        const nv = regla === 'comillas-orden' ? 'hoja' : 'error';
        const msg = regla === 'comillas-orden' ? `En la hoja elegida, las comillas de ${['primer', 'segundo', 'tercer'][nivel]} nivel son ${esp[0]} ${esp[1]}.` :
          regla === 'comillas-rectas' ? `Comillas rectas: van las tipográficas (${esp[0]} ${esp[1]}).` : 'Se abre con un tipo de comillas y se cierra con otro.';
        if (a.c !== esp[0]) add(regla, o + a.i, o + a.i + 1, esp[0], nv, msg);
        if (c.c !== esp[1]) add(regla, o + c.i, o + c.i + 1, esp[1], nv, msg);
      }
      let e = a.i + 1; while (blanco(p[e])) e++;
      if (e > a.i + 1 && e < c.i) add('espacio-apertura', o + a.i + 1, o + e, '', 'error', 'La comilla de apertura va pegada a lo que encierra.');
      let j = c.i; while (j > a.i + 1 && blanco(p[j - 1])) j--;
      if (j < c.i && j > a.i + 1) add('espacio-antes', o + j, o + c.i, '', 'error', 'La comilla de cierre va pegada a lo que encierra.');
      const ant = p[c.i - 1], sig = p[c.i + 1];
      if ('.,;:'.includes(ant) && p[c.i - 2] !== '.' && !(ant === '.' && esAbreviatura(p, c.i - 1))) {
        const sigue = /^[ \t]+\p{Ll}/u.test(p.slice(c.i + 1));   // «ya vengo.» y se fue: el punto sobra
        add('comillas-punto', o + c.i - 1, o + c.i + 1, esp[1] + ((sig && '.,;:'.includes(sig)) || (ant === '.' && sigue) ? '' : ant), 'error',
          'El signo de puntuación de la oración va después de la comilla de cierre.');
      } else if ('?!…'.includes(ant || ' ') && nivel === 0 && a.i > 0) {
        const resto = p.slice(c.i + 1);
        if (!resto.trim() || /^[ \t]+\p{Lu}/u.test(resto))
          add('comillas-punto-final', o + c.i, o + c.i + 1, esp[1] + '.', 'revisar', 'Si el enunciado termina ahí, va un punto después de la comilla de cierre, aunque dentro haya ? o !.');
      }
    }
  }

  // ------------------------------------------------------------------ ¿? ¡!
  function dobles(t, add) {
    const par = { '?': '¿', '!': '¡' };
    for (const { o, p } of parrafos(t)) {
      const pila = { '¿': [], '¡': [] };
      const vaciar = () => {
        for (const k of ['¿', '¡']) for (const i of pila[k]) add('signo-doble', o + i, o + i + 1, null, 'revisar', `Se abre con ${k} y no se cierra: falta el ${k === '¿' ? '?' : '!'}.`);
        pila['¿'] = []; pila['¡'] = [];
      };
      for (let i = 0; i < p.length; i++) {
        const c = p[i];
        if (c === '¿' || c === '¡') { pila[c].push(i); while (p[i + 1] === c) i++; continue; }
        if (c === '?' || c === '!') {
          let j = i; while (p[j + 1] === '?' || p[j + 1] === '!') j++;
          if (p[i - 1] === '(' && p[j + 1] === ')') { i = j; continue; }   // (?) y (!): duda o asombro
          const tipos = [...new Set(p.slice(i, j + 1))];
          let ok = false;
          for (const k of tipos) if (pila[par[k]].length) { pila[par[k]].pop(); ok = true; }
          if (!ok) for (const k of tipos) { const otro = par[k] === '¿' ? '¡' : '¿'; if (pila[otro].length) { pila[otro].pop(); ok = true; break; } }
          if (!ok) {
            const ini = inicioOracion(p, i);
            const w = /^(?:\p{L}+|\S)/u.exec(p.slice(ini));
            const ap = tipos.map(k => par[k]).reverse().join('');
            if (w && ini < i) add('signo-doble', o + ini, o + ini + w[0].length, ap + w[0], 'revisar',
              `Falta el signo de apertura (${ap}). ¿Empieza acá la ${tipos[0] === '?' ? 'pregunta' : 'exclamación'}? Puede empezar más adelante (Diego, ¿venís?).`);
          }
          i = j;
          continue;
        }
        if (c === '.' && p[i - 1] !== '.' && p[i + 1] !== '.' && (/^\s+\p{Lu}/u.test(p.slice(i + 1)) || i === p.length - 1) && !esAbreviatura(p, i)) vaciar();
      }
      vaciar();
    }
  }
  function inicioOracion(p, i) {
    let k = i - 1;
    while (k >= 0 && !/[.!?…:;—«“(\[¿¡]/.test(p[k])) k--;
    k++;
    while (k < i && /[\s«“(]/.test(p[k])) k++;
    return k;
  }

  // ------------------------------------------------------------------ puntos suspensivos, etc., punto tras ? !
  function suspensivos(t, add, op) {
    const tres = op.elipsis ? '…' : '...';
    for (const m of t.matchAll(/(?<![\p{L}])(etc|etcétera)(\.?)(\.{2,}|…)/giu)) {
      const corto = m[1].toLowerCase() === 'etc';
      const sig = t.slice(m.index + m[0].length);
      const prop = corto ? m[1] + '.' : m[1] + (/^\s*[,;:)]|^\s+\p{Ll}/u.test(sig) ? '' : '.');
      add('etc-suspensivos', m.index, m.index + m[0].length, prop, 'error', 'Después de etcétera (o etc.) no van puntos suspensivos.');
    }
    for (const m of t.matchAll(/(\.{3}|…)(,?)(\s+)(?=etc\.?(?!\p{L})|etcétera)/giu)) {
      add('etc-suspensivos', m.index, m.index + m[1].length + m[2].length, ',', 'error', 'Puntos suspensivos y etcétera juntos: sobra uno.');
    }
    for (const m of t.matchAll(/\.(?: \.){2}(?! \.)|…\.+|\.{2,}/g)) {
      const s = m[0], a = m.index;
      if (/(?<![\p{L}])etc(?:étera)?\.?$/iu.test(t.slice(Math.max(0, a - 10), a))) continue;   // lo marca etc-suspensivos
      if (s === '..') { if (t[a + 2] !== '/' && t[a - 1] !== '.') add('suspensivos', a, a + 2, null, 'revisar', 'Dos puntos seguidos: ¿un punto o puntos suspensivos?'); continue; }
      if (s === '...') {
        if (op.elipsis) add('suspensivos-caracter', a, a + 3, '…', 'hoja', 'Tres puntos: en un texto compuesto va el carácter de puntos suspensivos (…).');
        continue;
      }
      if (s.includes(' ')) { add('suspensivos', a, a + s.length, tres, 'error', 'Los puntos suspensivos van sin espacios entre los puntos.'); continue; }
      if (s.startsWith('…')) { add('suspensivos', a, a + s.length, '…', 'error', 'Después de los puntos suspensivos no se agrega otro punto.'); continue; }
      if (s.length === 4 && !esAbreviatura(t, a)) add('suspensivos', a, a + 4, tres, 'error', 'Cuatro puntos: si los puntos suspensivos cierran el enunciado no se les agrega otro punto (salvo el de una abreviatura).');
    }
    for (const m of t.matchAll(/([?!])\.(?!\.)/g)) add('punto-tras-cierre', m.index, m.index + 2, m[1], 'error', 'El signo de cierre de interrogación o exclamación ya cierra el enunciado: no lleva punto.');
  }

  // ------------------------------------------------------------------ espacios
  function espacios(t, add, op) {
    for (const m of t.matchAll(/[  \t]{2,}/g)) {
      const a = m.index, b = a + m[0].length;
      if (a === 0 || t[a - 1] === '\n' || b === t.length || t[b] === '\n' || /^\t+$/.test(m[0])) continue;
      add('espacio-doble', a, b, m[0].includes(DURO) ? DURO : ' ', 'error', 'Hay más de un espacio seguido.');
    }
    const SEC = { '.': '§ 3.4.1', ',': '§ 3.4.2', ';': '§ 3.4.3', ':': '§ 3.4.4', ')': '§ 3.4.5', ']': '§ 3.4.6', '?': '§ 3.4.9', '!': '§ 3.4.9', '…': '§ 3.4.10', '»': '§ 3.4.8' };
    for (const m of t.matchAll(/([^\s])([  \t]+)([,;:.!?)\]…»])/g)) {
      const sig = m[3], a = m.index + m[1].length, b = a + m[2].length, d = t[b + 1];
      if ('—–-([¿¡«“'.includes(m[1])) continue;
      if ('.,:'.includes(sig) && esDigito(d)) continue;      // ,5  .5  :30
      if (sig === '.' && /^\.?\//.test(t.slice(b + 1))) continue;   // ../carpeta
      if (':;'.includes(sig) && d && ')(DPp-'.includes(d)) continue;   // emoticones
      add('espacio-antes', a, b, '', 'error', `El signo «${sig}» va pegado a la palabra anterior (cap. III, ${SEC[sig]}).`);
    }
    for (const m of t.matchAll(/([¿¡(\[«])([  \t]+)(?=\S)/g)) {
      if (m[1] === '(' && /[:;]-?$/.test(t.slice(0, m.index))) continue;   // emoticón :( o :-(
      add('espacio-apertura', m.index + 1, m.index + 1 + m[2].length, '', 'error', `El signo «${m[1]}» va pegado a lo que sigue.`);
    }
    // Falta el espacio después del signo.
    for (const m of t.matchAll(/[,;](?=[\p{L}¿¡«“(])/gu)) {
      if (m[0] === ';' && /&[a-z]+$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) continue;
      add('falta-espacio', m.index, m.index + 1, m[0] + ' ', 'error', `Después de «${m[0]}» va un espacio.`);
    }
    for (const m of t.matchAll(/(?<=[\p{L}\d)»”\]]):(?=[\p{L}¿¡«“])/gu)) {
      if (/(?:https?|ftp|mailto|tel|file|re|fw)$/i.test(t.slice(Math.max(0, m.index - 6), m.index))) continue;
      add('falta-espacio', m.index, m.index + 1, ': ', 'error', 'Después de los dos puntos va un espacio.');
    }
    for (const m of t.matchAll(/(?<=\p{L}\p{Ll}|[)»\]])\.(?=\p{Lu}\p{Ll}|[¿¡«“])/gu)) add('falta-espacio', m.index, m.index + 1, '. ', 'error', 'Después del punto va un espacio.');
    for (const m of t.matchAll(/[?!…»”)\]](?=\p{L})/gu)) {
      const c = m[0];
      if (c === ')' && /(?<=\p{L})\(\p{L}{1,3}$/u.test(t.slice(Math.max(0, m.index - 5), m.index))) continue;   // niño(a)s
      if (c === '”' || c === '’') continue;
      add('falta-espacio', m.index, m.index + 1, c + ' ', 'error', `Después de «${c}» va un espacio.`);
    }
    // Espacio duro antes de los símbolos y entre grupos de cifras (si la hoja lo pide).
    if (op.duro) {
      for (const m of t.matchAll(new RegExp(`(?<=\\d) (?=(?:${SIMBOLOS})(?![\\p{L}\\d]))`, 'gu'))) add('simbolo-duro', m.index, m.index + 1, DURO, 'hoja', 'Entre la cifra y el símbolo, espacio duro (no se separan al final del renglón).');
      for (const m of t.matchAll(/(?<![\d.,])\d{1,3}(?: \d{3})+(?![\d.,]\d)/g)) {
        for (let k = m[0].indexOf(' '); k >= 0; k = m[0].indexOf(' ', k + 1)) add('simbolo-duro', m.index + k, m.index + k + 1, DURO, 'hoja', 'Entre los grupos de cifras, espacio duro.');
      }
    }
  }

  // ------------------------------------------------------------------ cifras y símbolos
  function cifras(t, add, op) {
    const dec = op.decimal === '.' ? '.' : ',', mil = dec === ',' ? '.' : ',';
    const sepGrupo = DURO;
    for (const m of t.matchAll(/\d+(?:[.,]\d+)+/g)) {
      const s = m[0], a = m.index, b = a + s.length;
      if (/[\p{L}\d.,§]/u.test(t[a - 1] || '') || /[\p{L}\d]/u.test(t[b] || '')) continue;
      const antes = t.slice(Math.max(0, a - 16), a);
      if (/(?:§|cap\.|capítulo|apartado|sección|art\.|artículo|versión|v\.|ítem|punto|inciso|norma|ISO)\s*$/iu.test(antes) && !/\d[.,]\d{3}[.,]\d{3}/.test(s)) continue;
      const seps = s.match(/[.,]/g), g = s.split(/[.,]/);
      const serie = /(?:año|p\.|pp\.|pág\.|págs\.|página|páginas|ley|leyes|verso|versos|nro\.|n\.º|nº|CP|código postal)\s*$/iu.test(antes);
      const tres = (desde, hasta) => g.slice(desde, hasta).every(x => x.length === 3);
      const uniformes = seps.every(x => x === seps[0]);
      let entero = null, decimal = null;
      if (uniformes && g[0].length <= 3 && g[0] !== '0' && tres(1) && (seps[0] === mil || seps.length > 1)) entero = g.join('');
      else if (!uniformes && seps.length > 1 && seps.slice(0, -1).every(x => x === seps[0]) && seps[seps.length - 1] !== seps[0] && g[0].length <= 3 && tres(1, -1)) {
        entero = g.slice(0, -1).join(''); decimal = g[g.length - 1];
      } else if (seps.length === 1 && seps[0] === mil) {
        if (/^\s*(?:h|hs|horas?|hrs)(?!\p{L})/u.test(t.slice(b))) continue;   // 10.30 h: la hora puede ir con punto (cap. VIII, § 5.1.2)
        add('decimal', a, b, g[0] + dec + g[1], 'revisar', `Si es un número con decimales, en esta hoja el separador decimal es ${dec === ',' ? 'la coma' : 'el punto'}.`);
        continue;
      } else continue;
      if (op.miles === 'punto' && !serie && seps[0] === '.' && decimal === null) continue;
      if (op.miles === 'punto' && !serie) {
        const prop = agrupar(entero, '.') + (decimal !== null ? dec + decimal : '');
        if (prop !== s) add('miles', a, b, prop, 'hoja', 'En esta hoja, los millares van con punto y los decimales con coma.');
        continue;
      }
      const prop = (serie || entero.length <= 4 ? entero : agrupar(entero, sepGrupo)) + (decimal !== null ? dec + decimal : '');
      if (prop === s) continue;
      if (serie) add('miles-serie', a, b, prop, 'error', 'Los años, las páginas y los números de ley no llevan separador de millares.');
      else add('miles', a, b, prop, 'error', entero.length <= 4 ? 'Los números de cuatro cifras se escriben juntos.' :
        'Los millares se separan con un espacio (duro o fino), no con punto ni con coma.');
    }
    // Símbolos: pegados a la cifra, con punto, en plural o con mayúscula indebida.
    const re = new RegExp(`(?<![\\p{L}\\d.,])(\\d+(?:[.,]\\d+)*)([ \\u00A0\\u202F]?)(${SIMBOLOS})(\\.?)(?![\\p{L}\\d])`, 'gu');
    for (const m of t.matchAll(re)) {
      const [todo, num, esp, sim, punto] = m;
      const a = m.index + num.length, b = m.index + todo.length;
      const bueno = SIMBOLOS_MAL[sim] || sim;
      const sig = t.slice(b);
      const finOracion = !!punto && (!sig.trim() || /^\s*\n/.test(sig) || /^\s+[¿¡«“(]*\p{Lu}/u.test(sig));
      const sinEsp = !esp && sim !== '°C' && sim !== 'ºC' ? true : !esp;
      if (['h', 'm', 'g', 'l'].includes(sim) && !esp && !punto) continue;   // 5h, 3m: pueden ser otra cosa; no se marcan
      if (['h', 'm', 'g', 'l'].includes(sim) && esp && punto && !finOracion && /^\s+\p{Ll}/u.test(sig) === false && !/^\s*[,;:)]/.test(sig)) continue;
      const nuevoEsp = esp || (op.duro ? DURO : ' ');
      const prop = nuevoEsp + bueno + (punto && finOracion ? '.' : '');
      const orig = esp + sim + punto;
      if (prop === orig) continue;
      const motivos = [];
      if (sinEsp) motivos.push('va separado de la cifra por un espacio');
      if (bueno !== sim) motivos.push(`se escribe ${bueno}`);
      if (punto && !finOracion) motivos.push('no lleva punto');
      if (!motivos.length) continue;
      add('simbolo', a, b, prop, 'error', `El símbolo ${motivos.join(', ')}.`);
    }
  }

  // ------------------------------------------------------------------ abreviaturas
  function abreviaturas(t, add) {
    for (const m of t.matchAll(/(?<![\p{L}])(pag|pág|pags|págs)(\.?)(?=\s*\d)/giu)) {
      const w = m[1], bueno = w.toLowerCase().replace('pag', 'pág');
      const prop = (esMay(w[0]) ? mayuscula(bueno) : bueno) + '.';
      if (prop !== m[0]) add('abreviatura', m.index, m.index + m[0].length, prop, 'error', `La abreviatura es ${prop}, con tilde y punto.`);
    }
    for (const m of t.matchAll(/(?<![\p{L}])etc(?![\p{L}.…])/giu)) add('abreviatura', m.index, m.index + 3, m[0] + '.', 'error', 'La abreviatura de etcétera es etc., con punto.');
    for (const m of t.matchAll(/(?<![\p{L}])(Sr|Sra|Sres|Srta|Dr|Dra|Lic|Arq|Prof|Av)(?=[  ]+\p{Lu})/gu)) add('abreviatura', m.index, m.index + m[0].length, m[0] + '.', 'error', `La abreviatura lleva punto: ${m[0]}.`);
  }

  // ------------------------------------------------------------------ mayúsculas
  function mayusculas(t, add) {
    for (const m of t.matchAll(/(\p{L}+|[)»”\]])\.([  ]+)([¿¡«“(]*)(\p{Ll})/gu)) {
      const w = m[1];
      if (esLetra(w[0]) && (w.length < 4 || ABREV.has(w.toLowerCase()) || /^\p{Lu}+$/u.test(w))) continue;
      if (esLetra(w[0]) && t[m.index - 1] === '.') continue;
      const i = m.index + m[0].length - 1;
      add('mayus-punto', i, i + 1, m[4].toUpperCase(), 'error', 'Después de punto va mayúscula.');
    }
    for (const m of t.matchAll(/([?!]+)([  ]+)([«“(]*)(\p{Ll})/gu)) {
      if (t[m.index - 1] === '(') continue;
      const i = m.index + m[0].length - 1;
      // Si el ¿ o el ¡ se abrió a mitad de la oración (Gritó ¡ay! y se cayó), lo que sigue puede ir en minúscula: solo se avisa.
      const ab = Math.max(t.lastIndexOf('¿', m.index), t.lastIndexOf('¡', m.index));
      const previo = ab > 0 ? t.slice(0, ab).replace(/[«“(\s]+$/, '').slice(-1) : '';
      const medio = previo && /[\p{L}\d,;]/u.test(previo);
      add('mayus-cierre', i, i + 1, m[4].toUpperCase(), medio ? 'revisar' : 'error', medio
        ? 'Si la pregunta o la exclamación cierran el enunciado, lo que sigue va con mayúscula; como se abrieron a mitad de la oración, puede seguir en minúscula (Gritó ¡ay! y se cayó).'
        : 'El ? o el ! cierran el enunciado: lo que sigue va con mayúscula. Si la oración sigue, va una coma después del signo.');
    }
    for (const { o, p } of parrafos(t)) {
      for (const m of p.matchAll(/(\p{L}+):([  ]+)(\p{Lu}\p{Ll}*)/gu)) {
        const w = m[3].toLowerCase(), prev = m[1].toLowerCase();
        if (!FUNCIONALES.has(w) || ANUNCIAN.has(prev) || VERBOS.has(prev)) continue;
        const antes = p.slice(0, m.index + m[1].length);
        const sinAbrev = antes.replace(/(?<!\p{L})\p{L}{1,4}\./gu, '');
        if (!/[.;:!?]/.test(sinAbrev) && antes.trim().split(/\s+/).length <= 6) continue;   // encabezado, saludo, ítem de lista
        const i = o + m.index + m[1].length + 1 + m[2].length;
        add('mayus-dos-puntos', i, i + 1, p[i - o].toLowerCase(), 'revisar', 'Después de dos puntos va minúscula, salvo que siga una cita textual, el saludo de una carta o un epígrafe.');
      }
    }
  }

  // ------------------------------------------------------------------ armado
  function opciones(op) {
    const o = Object.assign({ hoja: 'rae', elipsis: true, duro: false }, op || {});
    const h = HOJAS[o.hoja] || HOJAS.rae;
    return Object.assign({ comillas: h.comillas, decimal: h.decimal, miles: h.miles }, o);
  }

  function revisar(texto, op) {
    const t = String(texto || '').normalize('NFC').replace(/\r\n?/g, '\n');
    const o = opciones(op);
    const zonas = protegidas(t);
    const todas = [];
    const add = (regla, ini, fin, prop, nivel, msg) => {
      if (zonas.some(([a, b]) => ini < b && fin > a)) return;
      todas.push({ regla, nivel, ini, fin, orig: t.slice(ini, fin), prop, msg });
    };
    // «--» o «---» como raya (no las líneas hechas solo de guiones, como el separador de Markdown): va primero, así el resto de las
    // reglas de rayas lo ve como una sola raya en la pasada siguiente.
    for (const m of t.matchAll(/(?<!-)-{2,3}(?!-)/g)) {
      const ini = t.lastIndexOf('\n', m.index) + 1, nl = t.indexOf('\n', m.index), fin = nl < 0 ? t.length : nl;
      if (/^[\s-]*$/.test(t.slice(ini, fin))) continue;
      add('raya-doble', m.index, m.index + m[0].length, '—', 'error', 'Los guiones dobles o triples reemplazan la raya (—): se escribe la raya.');
    }
    rayas(t, add); comillas(t, add, o); dobles(t, add); suspensivos(t, add, o); espacios(t, add, o); cifras(t, add, o); abreviaturas(t, add); mayusculas(t, add);
    // Si dos marcas se pisan, queda la de la regla con más prioridad (la otra aparece en la pasada siguiente).
    todas.sort((x, y) => PRIORIDAD[x.regla] - PRIORIDAD[y.regla] || x.ini - y.ini);
    const quedan = [];
    for (const m of todas) {
      if (m.prop !== null && m.prop === m.orig) continue;
      const pisa = quedan.some(q => (m.ini < q.fin && m.fin > q.ini) || (m.ini === q.ini && m.fin === q.fin));
      if (!pisa) quedan.push(m);
    }
    quedan.sort((x, y) => x.ini - y.ini || x.fin - y.fin);
    const cuenta = { error: 0, hoja: 0, revisar: 0 };
    for (const m of quedan) cuenta[m.nivel]++;
    return { texto: t, marcas: quedan, cuenta, opciones: o };
  }

  function aplicar(texto, marcas) {
    let t = String(texto || '');
    let tope = Infinity;
    for (const m of [...marcas].sort((x, y) => y.ini - x.ini || y.fin - x.fin)) {
      if (m.prop === null || m.prop === undefined || m.fin > tope) continue;
      t = t.slice(0, m.ini) + m.prop + t.slice(m.fin);
      tope = m.ini;
    }
    return t;
  }

  function corregir(texto, op) {
    let t = String(texto || '').normalize('NFC').replace(/\r\n?/g, '\n');
    for (let k = 0; k < 8; k++) {
      const ms = revisar(t, op).marcas.filter(m => m.nivel !== 'revisar' && m.prop !== null);
      if (!ms.length) break;
      t = aplicar(t, ms);
    }
    return t;
  }

  return { revisar, aplicar, corregir, REGLAS, HOJAS };
})();
if (typeof module !== 'undefined') module.exports = Ortotipo;
