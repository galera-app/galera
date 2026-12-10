'use strict';
// ¿Está en dominio público? (dominio.js): casos conocidos contra el texto de cada ley (Ley 11.723 y 24.870, TRLPI, Ley 17.336,
// D. Leg. 822, Lei 9.610, Ley 23 de 1982, LFDA, Ley 9.739 y 19.857, 17 U.S.C., Directiva 2006/116/CE). «Hoy» fijo: 10/12/2026.
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../dominio.js');

const HOY = new Date(2026, 11, 10);
const calc = d => D.calcular(Object.assign({ hoy: HOY }, d));
const ver = (d, estado, desde) => { const r = calc(d); assert.equal(r.estado, estado, JSON.stringify(d)); if (desde !== undefined) assert.equal(r.desde, desde, JSON.stringify(d)); return r; };

test('Argentina: 70 años desde el 1.º de enero siguiente a la muerte (Ley 11.723, art. 5)', () => {
  const borges = ver({ pais: 'ar', tipo: 'autor', muerte: 1986 }, 'protegida', 2057);
  assert.equal(borges.faltan, 31);
  assert.equal(borges.regla.art, 'Ley 11.723, art. 5');
  ver({ pais: 'ar', tipo: 'autor', muerte: 1984 }, 'protegida', 2055);          // Cortázar
  ver({ pais: 'ar', tipo: 'autor', muerte: 1955 }, 'libre', 2026);              // libre desde el 1.º de enero de este año
  ver({ pais: 'ar', tipo: 'autor', muerte: 1956 }, 'protegida', 2027);
  ver({ pais: 'ar', tipo: 'postuma', muerte: 1942 }, 'libre', 2013);
  const colab = ver({ pais: 'ar', tipo: 'colaboracion', muerte: 1999 }, 'protegida', 2070);   // Bioy Casares, último de Bustos Domecq
  assert.match(colab.notas[0], /art\. 17/);
});

test('Argentina: las obras que habían vencido con el plazo viejo volvieron al dominio privado (Ley 24.870, art. 84)', () => {
  for (const m of [1942, 1938]) {   // Arlt, Storni
    const r = ver({ pais: 'ar', tipo: 'autor', muerte: m }, 'libre', m + 71);
    assert.match(r.notas.join(' '), /volverán automáticamente al dominio privado/);
  }
  assert.equal(calc({ pais: 'ar', tipo: 'autor', muerte: 1910 }).notas.length, 0);
  assert.equal(calc({ pais: 'ar', tipo: 'autor', muerte: 1986 }).notas.length, 0);
});

test('Argentina: fotografía, cine, persona jurídica y anónimas (arts. 3, 8 y 34)', () => {
  ver({ pais: 'ar', tipo: 'foto', publicacion: 2000 }, 'libre', 2020);
  ver({ pais: 'ar', tipo: 'foto', publicacion: 2006 }, 'depende', 2026);         // se cuenta desde la fecha de publicación
  ver({ pais: 'ar', tipo: 'foto', publicacion: 2010 }, 'protegida', 2030);
  const cine = ver({ pais: 'ar', tipo: 'cine', muerte: 1980 }, 'protegida', 2030);
  assert.match(cine.notas[0], /34 bis/);
  ver({ pais: 'ar', tipo: 'colectiva', publicacion: 1960 }, 'libre', 2010);
  const an = ver({ pais: 'ar', tipo: 'anonima' }, 'sin-dato');
  assert.match(an.texto, /art\. 3/);
  ver({ pais: 'ar', tipo: 'anonima', identificado: true, muerte: 1950 }, 'libre', 2021);
});

test('vive el autor, faltan datos y valores por defecto', () => {
  const r = ver({ pais: 'ar', tipo: 'autor', vive: true }, 'protegida');
  assert.equal(r.vive, true);
  assert.deepEqual(calc({ pais: 'ar', tipo: 'autor' }).pide, ['muerte']);
  assert.deepEqual(calc({ pais: 'ar', tipo: 'foto', publicacion: 2999 }).pide, ['publicacion']);
  const def = D.calcular({ pais: 'zz', tipo: 'zz', muerte: 1900 });
  assert.equal(def.pais, 'ar'); assert.equal(def.tipo, 'autor'); assert.equal(def.estado, 'libre');
});

test('España: 70 años, u 80 si el autor murió antes del 7 de diciembre de 1987 (TRLPI, art. 26 y DT 4.ª)', () => {
  const lorca = ver({ pais: 'es', tipo: 'autor', muerte: 1936 }, 'libre', 2017);
  assert.match(lorca.regla.art, /transitoria 4\.ª/);
  ver({ pais: 'es', tipo: 'autor', muerte: 1984 }, 'protegida', 2065);           // Cortázar en España
  ver({ pais: 'es', tipo: 'autor', muerte: 1988 }, 'protegida', 2059);
  const r87 = ver({ pais: 'es', tipo: 'autor', muerte: 1987 }, 'protegida', 2058);
  assert.match(r87.notas.join(' '), /7 de diciembre de 1987/);
  ver({ pais: 'es', tipo: 'anonima', publicacion: 1950 }, 'libre', 2021);
  ver({ pais: 'es', tipo: 'colectiva', publicacion: 1990 }, 'protegida', 2061);
  assert.match(calc({ pais: 'es', tipo: 'foto', muerte: 2000 }).notas[0], /art\. 128/);
  ver({ pais: 'es', tipo: 'cine', muerte: 1950 }, 'sin-dato');
  ver({ pais: 'es', tipo: 'anonima', publicacion: 1950, vive: true }, 'libre', 2021);   // vive no cambia un plazo que no se cuenta desde la muerte
});

test('Chile: 70 años desde la fecha de la muerte (Ley 17.336, art. 10)', () => {
  const neruda = ver({ pais: 'cl', tipo: 'autor', muerte: 1973 }, 'protegida', 2043);
  assert.equal(neruda.cuenta, 'dia');
  ver({ pais: 'cl', tipo: 'autor', muerte: 1957 }, 'protegida', 2027);           // Mistral: el 10 de enero de 2027
  ver({ pais: 'cl', tipo: 'autor', muerte: 1956 }, 'depende', 2026);
  ver({ pais: 'cl', tipo: 'anonima', publicacion: 1940 }, 'libre', 2010);
  ver({ pais: 'cl', tipo: 'colectiva', publicacion: 1990 }, 'protegida', 2060);
  ver({ pais: 'cl', tipo: 'foto', muerte: 1950 }, 'libre', 2020);
  ver({ pais: 'cl', tipo: 'cine', muerte: 1950 }, 'sin-dato');
});

test('Uruguay (Ley 9.739 y 19.857), México (LFDA, art. 29), Colombia (Ley 23), Perú (D. Leg. 822) y Brasil (Lei 9.610)', () => {
  ver({ pais: 'uy', tipo: 'autor', muerte: 1937 }, 'libre', 2008);              // Quiroga
  assert.match(calc({ pais: 'uy', tipo: 'autor', muerte: 1964 }).notas.join(' '), /19\.857/);   // Felisberto Hernández
  ver({ pais: 'uy', tipo: 'colectiva', publicacion: 1950 }, 'libre', 2020);
  ver({ pais: 'uy', tipo: 'foto', muerte: 1950 }, 'sin-dato');
  ver({ pais: 'mx', tipo: 'autor', muerte: 1986 }, 'protegida', 2086);          // Rulfo
  ver({ pais: 'mx', tipo: 'anonima' }, 'sin-dato');
  ver({ pais: 'mx', tipo: 'anonima', identificado: true, muerte: 1900 }, 'libre', 2000);
  ver({ pais: 'co', tipo: 'autor', muerte: 2014 }, 'protegida', 2094);          // García Márquez
  ver({ pais: 'co', tipo: 'anonima', publicacion: 1940 }, 'libre', 2021);
  ver({ pais: 'co', tipo: 'colectiva', publicacion: 1960 }, 'protegida', 2031);   // persona jurídica: 70 años (art. 27)
  ver({ pais: 'co', tipo: 'cine', publicacion: 1950 }, 'protegida', 2031);
  ver({ pais: 'pe', tipo: 'autor', muerte: 1938 }, 'libre', 2009);              // Vallejo
  ver({ pais: 'pe', tipo: 'cine', publicacion: 1950 }, 'libre', 2021);
  ver({ pais: 'br', tipo: 'autor', muerte: 1908 }, 'libre', 1979);              // Machado de Assis
  ver({ pais: 'br', tipo: 'foto', publicacion: 1970 }, 'protegida', 2041);
  ver({ pais: 'br', tipo: 'colectiva', publicacion: 1970 }, 'sin-dato');
  ver({ pais: 'ue', tipo: 'cine', muerte: 1950 }, 'libre', 2021);
  ver({ pais: 'ue', tipo: 'anonima', publicacion: 1970 }, 'protegida', 2041);
});

test('Estados Unidos: por año de publicación (17 U.S.C. § 304) o vida + 70 (§ 302)', () => {
  ver({ pais: 'us', tipo: 'autor', publicacion: 1929 }, 'libre', 2025);
  const r30 = ver({ pais: 'us', tipo: 'autor', publicacion: 1930 }, 'libre', 2026);
  assert.match(r30.regla.texto, /hasta 1930/);
  const r31 = ver({ pais: 'us', tipo: 'autor', publicacion: 1931 }, 'protegida', 2027);
  assert.match(r31.notas[0], /renovó/);
  assert.match(calc({ pais: 'us', tipo: 'autor', publicacion: 1970 }).notas[0], /sin aviso/);
  // el año límite se mueve con la fecha de hoy
  assert.equal(D.calcular({ pais: 'us', tipo: 'autor', publicacion: 1931, hoy: new Date(2027, 0, 1) }).estado, 'libre');
  ver({ pais: 'us', tipo: 'autor', publicacion: 1990, muerte: 2000 }, 'protegida', 2071);
  const sinPub = ver({ pais: 'us', tipo: 'cine', muerte: 1950 }, 'libre', 2021);
  assert.match(sinPub.notas[0], /antes de 1978/);
  assert.match(sinPub.regla.texto, /películas/);
  assert.deepEqual(calc({ pais: 'us', tipo: 'colectiva' }).pide, ['publicacion']);
  ver({ pais: 'us', tipo: 'anonima', publicacion: 1990 }, 'protegida', 2086);
  ver({ pais: 'us', tipo: 'anonima', identificado: true, publicacion: 1990, muerte: 1995 }, 'protegida', 2066);
});

test('comparación de plazos (Berna, art. 7.8; Ley 11.723, art. 15; TRLPI, art. 199.4; Directiva, art. 7)', () => {
  // obra publicada en EE. UU. en 1927 de un autor muerto en 1960: en la Argentina rige el plazo más corto
  const r = calc({ pais: 'ar', tipo: 'autor', muerte: 1960, publicacion: 1927, origen: 'us' });
  assert.equal(r.comparacion.gana, true); assert.equal(r.estado, 'libre'); assert.equal(r.desde, 2023); assert.equal(r.antes.desde, 2031);
  assert.ok(r.fuentes.some(f => /Berna/.test(f.t)) && r.fuentes.some(f => /U\.S\.C\./.test(f.t)));
  // origen con plazo más largo: no cambia
  const mx = calc({ pais: 'ar', tipo: 'autor', muerte: 1960, origen: 'mx' });
  assert.equal(mx.comparacion.gana, false); assert.equal(mx.desde, 2031);
  // origen donde no se puede calcular
  assert.equal(calc({ pais: 'ar', tipo: 'foto', publicacion: 1990, origen: 'uy' }).comparacion.gana, false);
  // España y la UE: solo con origen fuera de la UE
  assert.equal(calc({ pais: 'es', tipo: 'autor', muerte: 1960, origen: 'ue' }).comparacion.aplica, false);
  assert.equal(calc({ pais: 'ue', tipo: 'autor', muerte: 1960, publicacion: 1925, origen: 'us' }).comparacion.gana, true);
  // Perú no compara; Chile: sin verificar
  assert.equal(calc({ pais: 'pe', tipo: 'autor', muerte: 1960, origen: 'us' }).comparacion.aplica, false);
  assert.equal(calc({ pais: 'cl', tipo: 'autor', muerte: 1960, origen: 'us' }).comparacion.aplica, null);
  assert.equal(calc({ pais: 'ar', tipo: 'autor', muerte: 1960, origen: 'ar' }).comparacion, null);
  assert.equal(calc({ pais: 'ar', tipo: 'autor', muerte: 1960, origen: 'xx' }).comparacion, null);
});

test('traducción: tienen que estar libres el original y la traducción (Ley 11.723, arts. 4, 5 y 24)', () => {
  const r = ver({ pais: 'ar', tipo: 'traduccion', muerte: 1900, traductorMuerte: 1980 }, 'protegida', 2051);
  assert.equal(r.partes.original.estado, 'libre'); assert.match(r.notas[0], /art\. 24/);
  ver({ pais: 'ar', tipo: 'traduccion', muerte: 1940, traductorMuerte: 1900 }, 'libre', 2011);
  assert.equal(calc({ pais: 'ar', tipo: 'traduccion', muerte: 1900, traductorVive: true }).vive, true);
  ver({ pais: 'ar', tipo: 'traduccion', muerte: 1900 }, 'falta');
  assert.equal(calc({ pais: 'es', tipo: 'traduccion', muerte: 1900, traductorMuerte: 1950 }).notas.length, 0);
});

test('lo que se paga al Fondo Nacional de las Artes (Res. FNA 15.850/77, rubro 12.1)', () => {
  assert.deepEqual(D.fna(10000, 1000, 'obra'), { tasa: 0.01, ejemplares: 1000, porEjemplar: 100, total: 100000 });
  assert.equal(D.fna(10000, 1000, 'derivada').total, 80000);
  assert.equal(D.fna(10000, 1000, 'infantil').total, 50000);
  assert.equal(D.fna(10000, '', 'zz', true).ejemplares, 200);      // impresión a pedido: 200 ejemplares
  assert.equal(D.fna('', 100, 'obra'), null);
});

test('campos que pide cada caso', () => {
  assert.deepEqual(D.campos('ar', 'autor'), ['muerte', 'origen']);
  assert.deepEqual(D.campos('ar', 'foto'), ['publicacion', 'origen']);
  assert.deepEqual(D.campos('ar', 'anonima', false), ['identificado', 'origen']);
  assert.deepEqual(D.campos('ar', 'anonima', true), ['identificado', 'muerte', 'origen']);
  assert.deepEqual(D.campos('ar', 'traduccion'), ['muerte', 'traductorMuerte']);
  assert.deepEqual(D.campos('us', 'traduccion'), ['muerte', 'traductorMuerte', 'publicacion', 'publicacionTrad']);
  assert.deepEqual(D.campos('us', 'autor'), ['publicacion', 'muerte', 'origen']);
  assert.deepEqual(D.campos('us', 'colectiva'), ['publicacion', 'origen']);
  assert.deepEqual(D.campos('zz', 'zz'), ['origen']);
  for (const p of D.ORDEN) for (const [t] of D.TIPOS) assert.ok(Array.isArray(D.campos(p, t)), p + ' ' + t);
});
