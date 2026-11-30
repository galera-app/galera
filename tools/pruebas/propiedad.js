'use strict';
// Pruebas de propiedad sin dependencias: generadores con semilla fija, N casos por propiedad y, si una falla, se achica
// el caso hasta uno mínimo y se informa la semilla para repetirlo.
//
//   const { propiedad, g } = require('./propiedad.js');
//   test('v170: …', () => propiedad(g.tupla(g.entero(1, 999), g.entero(0, 999)), ([a, b]) => { assert…(…); }));
//
// Opciones (tercer argumento): { n: 300, semilla: 0x6a1e7a }. Variables de entorno para repetir o estirar una corrida:
//   GALERA_SEMILLA=123  fija la semilla de las propiedades que no traen una propia
//   GALERA_N=5000       cambia la cantidad de casos de todas
// Un generador es { gen(rnd) → valor, achicar(valor) → [candidatos más chicos] }; achicar es opcional.

const mulberry32 = semilla => {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Un azar con ayudas: rnd() en [0, 1), rnd.entero(a, b) inclusive, rnd.elegir(lista).
const azar = semilla => {
  const r = mulberry32(semilla);
  const f = () => r();
  f.entero = (a, b) => a + Math.floor(r() * (b - a + 1));
  f.elegir = xs => xs[Math.floor(r() * xs.length)];
  f.moneda = (p = 0.5) => r() < p;
  return f;
};

const sinAchicar = () => [];
const gen = (gen, achicar = sinAchicar) => ({ gen, achicar });

const g = {
  constante: v => gen(() => v),
  booleano: () => gen(r => r.moneda(), v => (v ? [false] : [])),
  entero: (min, max) => gen(r => r.entero(min, max), v => {
    const ancla = min <= 0 && max >= 0 ? 0 : min;
    if (v === ancla) return [];
    const out = [ancla];
    const medio = Math.trunc((v + ancla) / 2);
    if (medio !== ancla && medio !== v) out.push(medio);
    const paso = v > ancla ? v - 1 : v + 1;
    if (paso !== ancla && paso !== medio) out.push(paso);
    return out;
  }),
  // Decimal con `dec` cifras decimales como máximo (sin errores de coma flotante en el valor generado).
  decimal: (min, max, dec = 2) => gen(r => {
    const k = 10 ** r.entero(0, dec);
    return Math.round((min + r() * (max - min)) * k) / k;
  }, v => {
    const out = [];
    if (v !== Math.trunc(v) && Math.trunc(v) >= min && Math.trunc(v) <= max) out.push(Math.trunc(v));
    if (v !== 0 && min <= 0 && max >= 0) out.unshift(0);
    return out;
  }),
  elegir: xs => gen(r => r.elegir(xs), v => { const i = xs.indexOf(v); return i > 0 ? [xs[0]] : []; }),
  unoDe: (...gs) => gen(r => r.elegir(gs).gen(r)),
  // Texto con caracteres de `alfabeto` (string o lista de trozos).
  texto: (alfabeto, min = 0, max = 12) => {
    const xs = typeof alfabeto === 'string' ? [...alfabeto] : alfabeto;
    return gen(r => { let s = ''; const n = r.entero(min, max); for (let i = 0; i < n; i++) s += r.elegir(xs); return s; },
      s => { const cs = [...s]; if (cs.length <= min) return []; const out = [cs.slice(0, min).join('')]; for (let i = 0; i < cs.length && out.length < 8; i++) out.push(cs.slice(0, i).concat(cs.slice(i + 1)).join('')); return out; });
  },
  lista: (g1, min = 0, max = 8) => gen(r => { const n = r.entero(min, max); const xs = []; for (let i = 0; i < n; i++) xs.push(g1.gen(r)); return xs; },
    xs => {
      const out = [];
      if (xs.length > min) { out.push(xs.slice(0, min)); out.push(xs.slice(0, Math.max(min, xs.length >> 1))); for (let i = 0; i < xs.length; i++) out.push(xs.slice(0, i).concat(xs.slice(i + 1))); }
      xs.forEach((x, i) => (g1.achicar(x) || []).slice(0, 3).forEach(y => { const c = xs.slice(); c[i] = y; out.push(c); }));
      return out;
    }),
  tupla: (...gs) => gen(r => gs.map(x => x.gen(r)),
    vs => { const out = []; vs.forEach((v, i) => (gs[i].achicar(v) || []).forEach(y => { const c = vs.slice(); c[i] = y; out.push(c); })); return out; }),
  objeto: forma => {
    const ks = Object.keys(forma);
    return gen(r => { const o = {}; for (const k of ks) o[k] = forma[k].gen(r); return o; },
      o => { const out = []; for (const k of ks) for (const y of forma[k].achicar(o[k]) || []) out.push({ ...o, [k]: y }); return out; });
  },
  // Transforma lo generado (no se puede achicar a través de f, salvo que se pase `achicar`).
  mapear: (g1, f, achicar) => gen(r => f(g1.gen(r)), achicar),
  // Valores de cualquier tipo de JSON y algunos más, para pasar basura a una función que debe aguantarla.
  cualquiera: (prof = 2) => gen(r => cualquiera(r, prof)),
};

const BASURA = [null, undefined, true, false, 0, -1, 1, 0.5, NaN, Infinity, -Infinity, '', ' ', '0', '1', 'abc', '<b>', '__proto__', [], {}];
function cualquiera(r, prof) {
  const t = r.entero(0, prof > 0 ? 5 : 3);
  if (t <= 1) return r.elegir(BASURA);
  if (t === 2) return r.entero(-1e6, 1e6);
  if (t === 3) { let s = ''; const n = r.entero(0, 8); for (let i = 0; i < n; i++) s += String.fromCharCode(r.entero(32, 0x2fff)); return s; }
  if (t === 4) { const n = r.entero(0, 4); const xs = []; for (let i = 0; i < n; i++) xs.push(cualquiera(r, prof - 1)); return xs; }
  const o = {}; const n = r.entero(0, 4);
  for (let i = 0; i < n; i++) o[r.elegir(['a', 'b', 'id', 'nota', 'estado', 'x', 'materias', 'v'])] = cualquiera(r, prof - 1);
  return o;
}

const mostrar = v => {
  try { return JSON.stringify(v, (k, x) => (x === undefined ? '«undefined»' : typeof x === 'number' && !isFinite(x) ? String(x) : x)); } catch { return String(v); }
};

// Corre `prop` contra `n` casos de `generador`. prop falla tirando (assert) o devolviendo false.
function propiedad(generador, prop, opciones = {}) {
  const n = Number(process.env.GALERA_N) || opciones.n || 300;
  const semilla = opciones.semilla || Number(process.env.GALERA_SEMILLA) || 0x6a1e7a;   // una semilla fija en la prueba manda sobre la del entorno
  const r = azar(semilla);
  const falla = v => { try { return prop(v) === false ? new Error('la propiedad devolvió false') : null; } catch (e) { return e; } };
  for (let i = 0; i < n; i++) {
    const v = generador.gen(r);
    let err = falla(v);
    if (!err) continue;
    // Achicar: se toma el primer candidato que sigue fallando, hasta que ninguno falle (con tope de pasos).
    let min = v;
    for (let pasos = 0; pasos < 500; pasos++) {
      let mejor = null;
      for (const c of generador.achicar(min) || []) { const e = falla(c); if (e) { mejor = [c, e]; break; } }
      if (!mejor) break;
      [min, err] = mejor;
    }
    const e = new Error(`propiedad falsa en el caso ${i + 1} de ${n} (semilla ${semilla}; repetir con GALERA_SEMILLA=${semilla})\n` +
      `  caso original: ${mostrar(v)}\n  caso mínimo:   ${mostrar(min)}\n  ${err && err.message}`);
    e.caso = min; e.semilla = semilla; e.cause = err;
    throw e;
  }
  return n;
}

module.exports = { propiedad, g, azar, mulberry32 };
