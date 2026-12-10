'use strict';
// Métrica castellana (metrica.js): versos de medida conocida (Navarro Tomás, Métrica española; Quilis, Métrica española)
// y los ejemplos del simulador, todos de dominio público.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../metrica.js');

const uno = (v, medida) => M.analizar(v, medida).versos[0];
const med = (v, medida) => uno(v, medida).medida;

test('cuenta con sinalefa y ley del acento final', () => {
  const casos = {
    'Volverán las oscuras golondrinas': 11,          // Bécquer, llana
    'Del salón en el ángulo oscuro': 10,             // Bécquer, sinalefa lo‿os
    'Yo soy un hombre sincero': 8,                   // Martí
    'de donde crece la palma': 8,
    'Juventud, divino tesoro': 9,                    // Darío
    'ya te vas para no volver': 9,                   // aguda: 8 + 1
    'Hombres necios que acusáis': 8,                 // aguda
    'La princesa está pálida': 7,                    // esdrújula: 8 − 1
    'Verde que te quiero verde': 8,                  // Lorca
    'Era un aire suave, de pausados giros': 12,      // Darío, sinalefa a‿un, ai-re, sua-ve
    'cubra de nieve la hermosa cumbre': 10,          // sin licencia: la‿her
    'Fue': 2,
  };
  for (const [v, n] of Object.entries(casos)) assert.equal(med(v), n, v);
});

test('la y entre vocales va con la que sigue; la h de hie- y la y inicial impiden la sinalefa', () => {
  assert.equal(uno('En tanto que de rosa y azucena').escansion, 'En tan-to que de ro-sa y‿a-zu-ce-na');
  assert.equal(uno('goza cuello, cabello, labio y frente').escansion, 'go-za cue-llo ca-be-llo la-bio‿y fren-te');
  assert.equal(med('la hierba verde'), 5);
  assert.equal(med('la yegua blanca'), 5);
  assert.equal(med('hoy es el día'), 5);   // y final: consonante ante vocal
  assert.equal(uno('Y no hallé cosa en que poner los ojos').escansion.slice(0, 6), 'Y no‿h');
});

test('licencias: dialefa, sinéresis, diéresis (marcada o propuesta) y sinalefa con la y', () => {
  let v = uno('por no hacer mudanza en su costumbre', '11');
  assert.deepEqual(v.licencias.map(l => l.tipo), ['dialefa']);
  assert.match(v.licencias[0].por, /h/);
  assert.equal(v.escansion, 'por no | ha-cer mu-dan-za‿en su cos-tum-bre');
  v = uno('un poeta que canta', '6');
  assert.deepEqual(v.licencias.map(l => l.tipo + ' ' + l.txt), ['sinéresis poe-ta']);
  v = uno('con un manso ruido', '7');
  assert.deepEqual(v.licencias.map(l => l.tipo + ' ' + l.txt), ['diéresis ru-i-do']);
  assert.match(v.licencias[0].por, /ruïdo/);
  v = uno('con un manso ruïdo');
  assert.equal(v.medida, 7);
  assert.equal(v.licencias[0].por, 'marcada en el texto');
  assert.equal(uno('la süave brisa').medida, 6);
  v = uno('la rosa y amapola', '6');
  assert.deepEqual(v.licencias.map(l => l.tipo), ['sinalefa con la y']);
  v = uno('cuando hace la calor', '8');
  assert.equal(v.licencias[0].txt, 'cuando | hace');
  assert.ok(v.alternativas.length >= 1);
  v = uno('la la la', '9');
  assert.equal(v.encaja, false);
  assert.match(v.error, /no llega a 9/);
});

test('la medida esperada sale de los versos del poema y se ajustan los que no la dan', () => {
  const r = M.analizar('Marchitará la rosa el viento helado,\ntodo lo mudará la edad ligera\npor no hacer mudanza en su costumbre.');
  assert.deepEqual(r.metas, [11]);
  assert.equal(r.detectada, true);
  assert.deepEqual(r.versos.map(v => v.medida), [11, 11, 11]);
  assert.equal(r.versos[2].licencias[0].tipo, 'dialefa');
  assert.deepEqual(M.analizar('dos versos\nmuy distintos entre sí').metas.length, 1);
  assert.equal(M.analizar('').error, 'Escribí o pegá versos: uno por renglón.');
  assert.equal(M.analizar('123 456').error, 'Escribí o pegá versos: uno por renglón.');
});

test('tipos de endecasílabo y acentos', () => {
  assert.equal(uno('En tanto que de rosa y azucena').tipo, 'heroico');
  assert.deepEqual(uno('En tanto que de rosa y azucena').acentos, [2, 6, 10]);
  assert.equal(uno('Miré los muros de la patria mía').tipo, 'sáfico');
  assert.equal(uno('y del monte quejosos los ganados').tipo, 'melódico');
  assert.equal(uno('todo lo mudará la edad ligera').tipo, 'enfático');
  assert.equal(M.tipoEndecasilabo([4, 6, 10]).tipo, 'a maiore');
  assert.equal(M.tipoEndecasilabo([4, 7, 10]).tipo, 'dactílico');
  assert.equal(M.tipoEndecasilabo([3, 10]).tipo, '');
  assert.equal(uno('En tanto que de rosa y azucena').esquema, '○●○○○●○○○●○');
  assert.equal(M.nombre(14), 'alejandrino');
  assert.equal(M.nombre(22), 'de 22 sílabas');
  assert.equal(M.arte(8), 'arte menor');
  assert.equal(M.arte(9), 'arte mayor');
});

test('alejandrino: dos hemistiquios de 7, cada uno con su ley del acento final', () => {
  const r = M.analizar(M.EJEMPLOS.find(e => e.id === 'dario').texto);
  assert.deepEqual(r.metas, [14]);
  assert.ok(r.versos.every(v => v.medida === 14 && v.compuesto));
  const v = r.versos[3];
  assert.deepEqual(v.hemistiquios.map(h => [h.medida, h.final]), [[7, 'esdrújula'], [7, 'llana']]);
  assert.equal(v.licencias[0].txt, 'de | oro');
  assert.match(v.escansion, / ‖ /);
  assert.equal(r.versos[2].hemistiquios[1].final, 'aguda');
  assert.equal(uno('que ha perdido la risa, que ha perdido el color', '14').compuesto, true);
  const d = uno('Era un aire suave, de pausados giros', '12');
  assert.equal(d.medida, 12);
});

test('rima: consonante y asonante desde la vocal tónica', () => {
  assert.equal(M.fonetica('ece'), 'eze');
  assert.equal(M.fonetica('ogen'), 'ojen');
  assert.equal(M.fonetica('aque'), 'ake');
  assert.equal(M.fonetica('egue'), 'ege');
  assert.equal(M.fonetica('aba'), 'aba');
  assert.equal(M.fonetica('ey'), 'ei');
  assert.equal(uno('el lilio bello').rima.cons, 'ello');
  assert.equal(uno('del luciente cristal tu gentil cuello').rima.ason, 'eo');
  assert.equal(uno('al pie del lirio').rima.ason, 'io');
  assert.equal(uno('la diosa Venus').rima.ason, 'eo');   // u final vale o
  assert.equal(uno('era tan fácil').rima.ason, 'ae');    // i final vale e
  assert.equal(uno('la pálida').rima.ason, 'aa');        // esdrújula: se saltea la penúltima
  assert.equal(uno('en el mar').rima.ason, 'a');
});

test('estrofas de los ejemplos', () => {
  const nombres = Object.fromEntries(M.EJEMPLOS.map(e => [e.id, M.analizar(e.texto, e.medida)]));
  const esperado = {
    garcilaso: ['soneto', 'ABBA ABBA CDE DCE'], gongora: ['soneto', 'ABBA ABBA CDC DCD'], quevedo: ['soneto', 'ABBA ABBA CDE CDE'],
    romance: ['romance', '-a-a-a-a-a-a-a-a'], sorjuana: ['redondillas', 'abba cddc'], frayluis: ['lira', 'aBabB'],
    calderon: ['décima (espinela)', 'abbaaccddc'], ercilla: ['octava real', 'ABABABCC'], dario: ['sexteto', 'AABCCB'],
    machado: ['romance', '-a-a-a-a-a'], storni: ['romancillo', 'a-a-a-a'],
  };
  for (const [id, [nombre, esquema]] of Object.entries(esperado)) {
    const r = nombres[id];
    assert.equal(r.estrofa.nombre, nombre, id);
    assert.equal(r.esquema, esquema, id);
    assert.ok(r.versos.every(v => v.encaja), id + ': ' + r.versos.filter(v => !v.encaja).map(v => v.texto).join(' / '));
    assert.ok(M.EJEMPLOS.find(e => e.id === id).fuente.length > 20);
  }
  assert.deepEqual(nombres.garcilaso.versos.map(v => v.licencias.length), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual(nombres.frayluis.metas.sort(), [11, 7]);
  assert.equal(nombres.frayluis.versos[3].licencias[0].tipo, 'diéresis');
  assert.equal(nombres.romance.rima, 'asonante');
  assert.equal(nombres.romance.alterna, 'pares');
  assert.equal(nombres.storni.alterna, 'impares');
  assert.equal(nombres.gongora.versos[12].rima.desde, 'ente');   // juntamente: el acento del verso cae en -men-
});

test('estrofas sueltas, verso blanco y verso libre', () => {
  const e = (t, m) => M.analizar(t, m).estrofa.nombre;
  // cuarteto, serventesio, redondilla, cuarteta
  const A = 'el viento sopla fuerte en la ladera', B = 'y el río baja lento hacia la mar', A2 = 'la tarde cae dorada en la pradera', B2 = 'la noche llega pronto a descansar';
  assert.equal(e([A, B, B2, A2].join('\n')), 'cuarteto');
  assert.equal(e([A, B, A2, B2].join('\n')), 'serventesio');
  const a = 'la luna sale callada', b = 'por detrás del olivar', a2 = 'la noche queda dorada', b2 = 'y se oye cantar el mar';
  assert.equal(e([a, b, b2, a2].join('\n')), 'redondilla');
  assert.equal(e([a, b, a2, b2].join('\n')), 'cuarteta');
  assert.equal(e(['la luna sale callada', 'por detrás del olivar', 'y el agua corre en el río', 'buscando la oscuridad'].join('\n')), 'copla');
  assert.equal(e(['La luna está en el cielo', 'y el río canta', 'la noche viene lenta', 'sobre la playa'].join('\n')), 'seguidilla');
  assert.equal(e([A, B, A2].join('\n')), 'terceto');
  assert.equal(e(['la luna sale callada', 'la noche queda dorada'].join('\n')), 'pareado');
  assert.equal(e([A, 'el agua corre clara en el arroyo', A2, 'y el pájaro se duerme en el apoyo', 'la noche llega pronto al viejo puerto', 'la piedra rueda sola por el hoyo', 'mientras la luna mira el mar abierto'].join('\n')), 'tercetos encadenados');
  assert.equal(e(['la luna sale clara', 'y el viento sopla fuerte en la ladera', 'la noche se declara', 'sobre la verde y húmeda pradera', 'y el río baja lento hacia la mar', 'se escucha su cantar'].join('\n')), 'silva');
  assert.equal(e('el viento sopla fuerte en la montaña\ny baja lento el agua hacia el poniente\nla tarde cae dorada sobre el monte'), 'verso blanco');
  assert.equal(e('el viento\ny baja lento el agua hacia el poniente sin parar\nla tarde cae'), 'verso libre');
  const dist = M.analizar([a, b, b2, a2].join('\n') + '\n\nel agua corre en el río\nque se lleva el desvarío').estrofa;
  assert.equal(dist.nombre, 'estrofas distintas');
  assert.equal(dist.nota, '1: redondilla · 2: pareado');
  assert.equal(M.analizar([a, b, b2, a2, '', a, b, b2, a2].join('\n')).estrofa.nota, '2 estrofas iguales');
});

test('alejandrinos con hemistiquio agudo: la medida es 14, no 15 (Darío, «Caupolicán»)', () => {
  const r = M.analizar('Es algo formidable que vio la vieja raza:\nrobusto tronco de árbol al hombro de un campeón\nsalvaje y aguerrido, cuya fornida maza\nblandiera el brazo de Hércules, o el brazo de Sansón.');
  assert.deepEqual(r.metas, [14]);
  assert.ok(r.versos.every(v => v.medida === 14), JSON.stringify(r.versos.map(v => v.medida)));
});
