'use strict';
// Lector de la historia académica del SIU Guaraní (siu.js). Textos armados con el formato del Guaraní 3; falta una historia real de Filo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { cargar, raiz } = require('./cargar.js');
const Siu = cargar('siu');
const plan = JSON.parse(fs.readFileSync(path.join(raiz, 'datos', 'edicion.json'), 'utf8'));
const por = r => Object.fromEntries(r.filas.map(f => [f.id, f]));

test('una fila por renglón, con código entre paréntesis, fecha, tipo, nota con texto y resultado', () => {
  const r = Siu.leer([
    'Introducción a la Actividad Editorial (0902)\t10/07/2024\tExamen\t9 (Nueve)\tAprobado',
    'Corrección de Estilo (0911)\t05/12/2025\tPromoción\t8 (Ocho)\tPromocionado',
    'Marketing Editorial (0918)\t20/02/2025\tExamen\t2 (Dos)\tReprobado',
    'Marketing Editorial (0918)\t03/03/2025\tExamen\t\tAusente',
    'Edición Editorial (0914)\t30/11/2025\tRegularidad\t\tAprobado',
  ].join('\n'), plan);
  const f = por(r);
  assert.deepEqual(f['0902'], { id: '0902', opcion: '', nombre: 'Introducción a la Actividad Editorial', estado: 'aprobada', nota: '9', fecha: '2024-07-10' });
  assert.equal(f['0911'].estado, 'aprobada'); assert.equal(f['0911'].nota, '8');
  assert.equal(f['0914'].estado, 'regular'); assert.equal(f['0914'].nota, '');
  assert.equal(f['0918'], undefined, 'un aplazo y un ausente no son una materia aprobada ni regular');
  assert.deepEqual(r.aplazos, { '0918': 1 });
  assert.equal(r.reconocidos, 5);
});

test('copiado de la página: nombre, fecha, nota y resultado en renglones aparte; cabeceras y renglones sueltos se ignoran', () => {
  const r = Siu.leer([
    'Historia académica', 'Actividad\tFecha\tTipo\tNota\tResultado',
    'Fundamentos de Diseño Gráfico para Editores (0920)', '14/07/2025', 'Examen', '7,50 (Siete)', 'Aprobado',
    'Derechos Editoriales y del Autor', '01/12/2025', '6', 'Aprobado',
  ].join('\n'), plan);
  const f = por(r);
  assert.equal(f['0920'].nota, '7,5');
  assert.equal(f['0920'].fecha, '2025-07-14');
  assert.equal(f['0919'].nota, '6');
  assert.equal(r.sueltos, 2);
});

test('opciones del plan por código (Teoría y Análisis Literario de Letras, 0554) y por nombre (Edición de Publicaciones Periódicas)', () => {
  const f = por(Siu.leer('Teoría y Análisis Literario (Letras) 0554 12/12/2024 Examen 10 (Diez) Aprobado\nEDICIÓN DE PUBLICACIONES PERIÓDICAS 22/07/2025 Promoción 9 Aprobado', plan));
  assert.equal(f.literaria.opcion, 'tal');
  assert.equal(f.literaria.nota, '10');
  assert.equal(f.digital.opcion, '0922');
});

test('la mejor actuación gana: aprobada sobre regular, y entre dos aprobadas la más reciente', () => {
  const f = por(Siu.leer([
    'Edición Editorial (0914) 30/11/2024 Regularidad Aprobado',
    'Edición Editorial (0914) 20/02/2025 Examen 7 (Siete) Aprobado',
    'Edición Editorial (0914) 10/12/2025 Examen 8 (Ocho) Aprobado',
    'Edición Editorial (0914) 01/01/2026 Regularidad Aprobado',
  ].join('\n'), plan));
  assert.equal(f['0914'].estado, 'aprobada');
  assert.equal(f['0914'].nota, '8');
});

test('nota, fecha y resultado por separado', () => {
  assert.equal(Siu.nota('0911 10/07/2024 Examen 4 (Cuatro) Aprobado'), '4');
  assert.equal(Siu.nota('Examen 10 Aprobado'), '10');
  assert.equal(Siu.nota('6,00 (Seis)'), '6');
  assert.equal(Siu.nota('Aprobado'), '');
  assert.equal(Siu.nota('3 (Ocho)'), '3', 'si el texto no coincide con el número, vale el número suelto');
  assert.equal(Siu.fecha('31/13/2024'), '');
  assert.equal(Siu.fecha('sin fecha'), '');
  assert.equal(Siu.fecha('1/3/2025'), '2025-03-01');
  assert.equal(Siu.resultado('Examen Ausente', ''), 'ausente');
  assert.equal(Siu.resultado('Examen Aprobado', '2'), 'aplazo');
  assert.equal(Siu.resultado('Examen', '5'), 'aprobada');
  assert.equal(Siu.resultado('Examen', '3'), 'aplazo');
  assert.equal(Siu.resultado('Equivalencia', ''), 'aprobada');
  assert.equal(Siu.resultado('Regularidad Libre', ''), '');
  assert.equal(Siu.resultado('Examen', ''), '');
});

test('aplicar: suma lo nuevo sin pisar lo que ya está aprobado ni la nota o la fecha cargadas', () => {
  const filas = [
    { id: '0902', opcion: '', estado: 'aprobada', nota: '9', fecha: '2024-07-10' },
    { id: '0911', opcion: '', estado: 'aprobada', nota: '8', fecha: '2025-12-05' },
    { id: '0914', opcion: '', estado: 'regular', nota: '', fecha: '' },
    { id: '0918', opcion: '', estado: 'regular', nota: '', fecha: '' },
    { id: 'literaria', opcion: 'tal', estado: 'aprobada', nota: '10', fecha: '' },
  ];
  const actual = { '0902': { estado: 'aprobada', nota: '10' }, '0911': { estado: 'cursando', nota: '7' }, '0918': { estado: 'regular' } };
  const r = Siu.aplicar(actual, filas);
  assert.deepEqual(r.cambios, ['0911', '0914', 'literaria']);
  assert.deepEqual(r.materias['0911'], { estado: 'aprobada', nota: '7', aprobada: '2025-12-05' });
  assert.deepEqual(r.materias['0914'], { estado: 'regular' });
  assert.deepEqual(r.materias.literaria, { estado: 'aprobada', opcion: 'tal', nota: '10' });
});

test('texto vacío o sin materias del plan', () => {
  assert.deepEqual(Siu.leer('', plan), { filas: [], aplazos: {}, reconocidos: 0, sueltos: 0 });
  assert.equal(Siu.leer('Hola\nnada que ver', plan).sueltos, 2);
  assert.equal(Siu.norm('Edición, Editorial!'), 'edicion editorial');
  assert.deepEqual(Siu.leer('x', {}).filas, []);
});
