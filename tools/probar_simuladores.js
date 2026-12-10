#!/usr/bin/env node
// Prueba de humo de los simuladores: cargan sin DOM (como en el navegador, en un contexto aislado), exponen su API
// y calculan su ejemplo sin tirar errores ni devolver NaN/Infinity. Sin dependencias: node tools/probar_simuladores.js
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
const ctx = vm.createContext({ console });
const MODULOS = { num: 'Num', papel: 'Papel', paginacion: 'Paginacion', formatos: 'Formatos', proporcion: 'Proporcion', escansion: 'Escansion', silabas: 'Silabas', metrica: 'Metrica', ortotipo: 'Ortotipo', corte: 'Corte', biblio: 'Biblio', escandallo: 'Escandallo', leyes: 'Leyes',
  'isbn-rangos': 'IsbnRangos', isbn: 'Isbn',
  dominio: 'Dominio',
  contratos: 'Contratos', cronograma: 'Cronograma', ecosistema: 'Ecosistema', retos: 'Retos' };
const fallas = [];
const falla = m => fallas.push(m);
for (const f of Object.keys(MODULOS)) {
  try { vm.runInContext(fs.readFileSync(path.join(raiz, f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); }
  catch (e) { falla(`${f}.js no carga: ${e.message}`); }
}
const g = expr => vm.runInContext(expr, ctx);
function malos(v, ruta, out = []) {
  if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${ruta} = ${v}`);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) malos(v[k], `${ruta}.${k}`, out);
  return out;
}
function caso(nombre, expr, valida) {
  try {
    const r = g(expr);
    if (r == null) return falla(`${nombre}: devolvió ${r}`);
    const m = malos(r, nombre);
    if (m.length) return falla(`${nombre}: números inválidos (${m.slice(0, 3).join('; ')})`);
    if (valida) { const e = valida(r); if (e) falla(`${nombre}: ${e}`); }
  } catch (e) { falla(`${nombre}: ${e.message}`); }
}
for (const [f, nombre] of Object.entries(MODULOS)) {
  if (g(`typeof ${nombre}`) !== 'object') falla(`${nombre} no quedó definido (${f}.js)`);
}
if (!fallas.length) {
  caso('Num.parse', `[Num.parse('18.000'), Num.parse('4,6'), Num.parse('4.6'), Num.parse('x')]`,
    r => (r[0] === 18000 && r[1] === 4.6 && r[2] === 4.6 && r[3] === 0) ? '' : `lee mal los números (${JSON.stringify(r)})`);
  caso('Papel.calcular', 'Papel.calcular(Papel.EJEMPLO)', r => r.errores && r.errores.length ? `el ejemplo da errores: ${r.errores}` : '');
  caso('Escandallo.calcular', 'Escandallo.calcular(Escandallo.EJEMPLO)');
  caso('Paginacion.armar', 'Paginacion.armar(Paginacion.EJEMPLO)', r => (r.tramos && r.tramos.length) ? '' : 'sin tramos');
  caso('Cronograma.calcular', 'Cronograma.calcular(Cronograma.EJEMPLO)', r => (r.tareas && r.tareas.length) ? '' : 'sin tareas');
  caso('Formatos', 'Formatos.TODOS.map(x => Formatos.area(x))');
  caso('Proporcion.calcular', 'Proporcion.calcular(Proporcion.EJEMPLO)', r => r.error ? r.error : (r.lineas > 0 ? '' : 'sin renglones'));
  caso('Escansion.escandir', `Escansion.EJEMPLOS.map(e => Escansion.escandir(e.texto, e.metro))`,
    r => r.every(x => x.versos.length && x.versos.every(v => v && v.encaja && !v.forzado)) ? '' : 'algún ejemplo de la ficha no encaja');
  caso('Escansion: Eneida 1.1', `Escansion.escandir('Arma uirumque cano, Troiae qui primus ab oris', '')`,
    r => (r.titulo === 'hexámetro dactílico' && r.versos[0].esquema === '– ∪ ∪ | – ∪ ∪ | – || – | – – | – ∪ ∪ | – ×' && r.versos[0].cesura === 'pentemímera')
      ? '' : `escande mal el primer verso de la Eneida (${r.titulo}: ${r.versos[0] && r.versos[0].esquema})`);
  caso('Biblio: libro traducido', `Biblio.referencia('libro', { autores: 'Piaget, Jean; Inhelder, Bärbel', anio: '1969', titulo: 'The psychology of the child', traductor: 'Weaver, Helen', edicion: '2', editorial: 'Basic Books', original: '1966' })`,
    r => r.texto === 'Piaget, J. y Inhelder, B. (1969). The psychology of the child (H. Weaver, Trad.; 2.ª ed.). Basic Books. (Obra original publicada en 1966)' && r.cita.parentetica === '(Piaget y Inhelder, 1966/1969)' ? '' : 'arma mal la referencia: ' + r.texto);
  caso('Silabas: canción, país, prohíbe', `['cancion', 'país', 'prohíbe', 'jóven'].map(p => Silabas.analizar(p))`,
    r => r.map(x => x.separada + ':' + x.estado + ':' + x.correcta).join(' ') === 'can-cion:falta:canción pa-ís:bien:país pro-hí-be:bien:prohíbe jó-ven:sobra:joven' ? '' : 'silabea o tilda mal: ' + r.map(x => x.separada + ':' + x.estado).join(' '));
  caso('Isbn: Rayuela, El Aleph y un control mal', `Isbn.EJEMPLOS.slice(0, 3).map(e => Isbn.analizar(e[1]))`,
    r => r.map(x => x.guiones + ':' + x.valido + ':' + x.correcto).join(' ') === '978-987-738-257-0:true:0 950-04-2309-X:true:X 978-950-07-2824-8:false:9' ? '' : 'valida o separa mal: ' + r.map(x => x.guiones + ':' + x.valido).join(' '));
  caso('Corte: amable, desamparo, NASA', `['amable', 'desamparo', 'NASA'].map(p => Corte.palabra(p).cortes.filter(c => c.estado === 'bien').map(c => c.izq + c.der).join(' '))`,
    r => r.join('|') === 'ama-ble|de-samparo des-amparo desam-paro desampa-ro|' ? '' : 'corta mal: ' + r.join('|'));
  caso('Ortotipo: diálogo y comillas', `Ortotipo.corregir('-Hola -dijo-. Dijo "ya vengo".', {})`,
    r => r === '—Hola —dijo—. Dijo «ya vengo».' ? '' : 'corrige mal el diálogo o las comillas: ' + r);
  caso('Dominio: Borges, Lorca, EE. UU. 1930', `[{ pais: 'ar', tipo: 'autor', muerte: 1986 }, { pais: 'es', tipo: 'autor', muerte: 1936 }, { pais: 'us', tipo: 'autor', publicacion: 1930 }].map(d => Dominio.calcular(Object.assign({ hoy: new Date(2026, 11, 10) }, d)))`,
    r => r.map(x => x.estado + ':' + x.desde).join(' ') === 'protegida:2057 libre:2017 libre:2026' ? '' : 'calcula mal el dominio público: ' + r.map(x => x.estado + ':' + x.desde).join(' '));
  caso('Metrica: soneto XXIII de Garcilaso', `Metrica.analizar(Metrica.EJEMPLOS[0].texto, '')`,
    r => r.estrofa.nombre === 'soneto' && r.esquema === 'ABBA ABBA CDE DCE' && r.versos.every(v => v.medida === 11) ? '' : `mide mal el soneto (${r.esquema}: ${r.versos.map(v => v.medida).join(',')})`);
  caso('Contratos.generar', `Object.keys(Contratos.MODELOS).map(m => Contratos.generar(m, Contratos.defaults(m)))`);
  caso('Leyes.buscar', `Leyes.buscar('ley')`);
  caso('Ecosistema', `Ecosistema.ACTORES.map(a => Ecosistema.vecinos(a.id))`);
  for (const [n, expr] of [['Formatos.TODOS', 'Formatos.TODOS'], ['Leyes.NORMAS', 'Leyes.NORMAS'], ['Ecosistema.ACTORES', 'Ecosistema.ACTORES']])
    if (!(g(expr).length > 0)) falla(`${n} está vacío`);
}
if (fallas.length) { console.error('Simuladores: ' + fallas.length + ' falla(s)\n - ' + fallas.join('\n - ')); process.exit(1); }
console.log('Simuladores: carga y cuentas de ejemplo ok (' + Object.keys(MODULOS).length + ' módulos)');
