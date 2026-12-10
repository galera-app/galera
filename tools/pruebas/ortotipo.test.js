'use strict';
// Revisión ortotipográfica (ortotipo.js). Los textos correctos son ejemplos de la Ortografía de la lengua española
// (RAE y ASALE, 2010; cap. III §§ 3.4.7 a 3.4.10, cap. IV § 4.1.1, cap. V § 4.4, cap. VIII § 2.2.1) y textos de uso
// (diálogos de novela, notas de prensa, listas, citas APA, Markdown), que no tienen que dar falsas alarmas.
const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../../ortotipo.js');

const cor = (t, op) => O.corregir(t, op);
const reglas = (t, op) => O.revisar(t, op).marcas.map(m => m.regla);
const seguras = (t, op) => O.revisar(t, op).marcas.filter(m => m.nivel !== 'revisar');
const limpio = (t, op) => assert.deepEqual(O.revisar(t, op).marcas.map(m => `${m.regla}: «${m.orig}»`), [], t);

// ------------------------------------------------------------------ textos correctos
const RAE_DIALOGOS = [
  '—Espero que todo salga bien —dijo Azucena con gesto ilusionado.',
  '—Lo principal es sentirse viva —añadió Pilar—. Afortunada o desafortunada, pero viva.',
  '—¡Qué le vamos a hacer! —exclamó resignada doña Patro.',
  '—¿Ha llegado ya el presidente? —preguntó alarmado el embajador.',
  '—Si me hubieras hecho caso… —susurró mientras seguía con la mirada a su hijo, que se alejaba cabizbajo.',
  '—No te creo —afirmó tajante—. Por mucho que te esfuerces, ya no confío en ti.',
  '—Está bien —dijo Carlos—; lo haré, pero que sea la última vez que me lo pides.',
  '—Lo será —respondió agradecido—, te lo aseguro.',
  '—Te lo advierto —dijo amenazante—: no voy a consentir que te salgas con la tuya.',
  '—No se moleste. —Cerró la puerta y salió de mala gana.',
  '—¿Puedo irme ya? —Se puso en pie con gesto decidido—. No hace falta que me acompañe. Conozco el camino.',
  '—No te preocupes. —Le sostuvo la mirada, desafiante—. Sabré encontrar la solución sin tu ayuda.',
  '—¡Esto que has hecho —se dirigía hacia mí con el gesto descompuesto— es una auténtica locura!',
  'Esperaba a Emilio —un gran amigo—. Lamentablemente, no vino.',
  'La editorial ha publicado este año varias obras del autor —todas ellas de su primera época—.',
  'Venezuela —primer lugar de tierra firme avistado por Colón en su tercer viaje a América (1498)— tenía entonces unos 300 000 habitantes.',
  '«Es imprescindible —señaló el ministro— que se refuercen los controles».',
];
const RAE_COMILLAS = [
  'Antonio me dijo: «Vaya “cacharro” que se ha comprado Julián».',
  'Antonio me dijo: «Vaya “cacharro” que se ha comprado ‘el Flaco’»'.replace('‘el Flaco’', 'el Flaco'),
  'Según los estatutos, «cualquier miembro de la corporación puede ser elegido presidente». La realidad, sin embargo, parece contradecirlo.',
  '«No hay mal que por bien no venga», dice siempre que le sucede algo malo.',
  'Sus palabras fueron: «No lo haré»; pero al final nos ayudó.',
  '«¿Dónde te crees que vas?». Esa pregunta lo detuvo en seco.',
  'Le preguntó al conserje: «¿Dónde están los baños, por favor?».',
  '«¡Qué ganas tengo de que lleguen las vacaciones!», exclamó.',
  '¿De verdad ha dicho «hasta nunca»?',
  'La palabra «espiche» significa ‘discurso’ en algunas zonas.',
];
const RAE_SIGNOS = [
  'Diego, ¿puedes poner la lavadora? Pero ¡qué niño tan guapo! Eres arquitecta, ¿no?',
  '¿Quién era? ¿de dónde había salido? ¿te dijo lo que quería?',
  'Vamos a ver… ¡Caramba!, ¿son ya las tres?; se me ha hecho tardísimo.',
  'Estuvieron con nosotros Luis, María, Nieves… Todos preguntaron por ti.',
  'Es un tipo bastante… estúpido.',
  'Cuando decidas los colores, las telas, el tipo de mobiliario…, ven a verme.',
  'Algunas abreviaturas con tilde son pág., cód., admón.…',
  'Los rayos gamma producen alteraciones celulares (cáncer, mutaciones genéticas, etc.).',
  'Los rayos gamma producen alteraciones celulares —cáncer, mutaciones genéticas, etc.—.',
  'Dijo que vendría (?) a las diez.',
];
const RAE_CIFRAS = [
  'A principios de siglo Madrid tenía una población de 3 132 463 habitantes.',
  'El sumario judicial tiene más de 12500 páginas; la página 14881 y el verso 1756.',
  'Ley 15668, del 29 de octubre de 1965; artículo 1566 del Código Civil.',
  'Hace 40 000 años; el 987 d. C.; el año 2010.',
  'π = 3,1416 y 0,50 pesos.',
  'Son 33 dB, 125 m2, 20 %, 12°, 5 km, 20 °C y 3 h. Llegó a las 10.30 h.',
  'Es un número de cuatro cifras: 2458.',
];
const RAE_MAYUS = [
  'Estimado Sr. Lizcano: En respuesta a su carta del día…',
  'Hola, Marisa: No te olvides de pasar a recogerme.',
  'El senador afirmó: «No defraudaremos a los electores».',
  'ADVERTENCIA: Medicamento no indicado para menores de tres años.',
  'La arquitectura egipcia: El elemento más característico son las pirámides.',
  'Rebozuelo: Es una seta muy fácil de reconocer.',
  'Ejemplo: Los chicos llegaron tarde.',
  'Te digo una cosa: no vengas.',
];
const USO = [
  // Diálogo de novela, rioplatense
  `—¿Vos también te vas? —preguntó Inés, sin levantar la vista del mate.
—Mañana temprano —dijo él—. El micro sale a las seis.
—Ah. —Dejó el mate sobre la mesa—. Avisale a tu vieja, por lo menos.
Afuera, la lluvia seguía cayendo sobre el techo de chapa.
—¿Y qué querés que le diga? ¿Que me voy a buscar trabajo a Córdoba?
—Que te vas. Nada más.`,
  // Nota de prensa
  `La inflación de noviembre fue del 2,4 %, según el Instituto Nacional de Estadística y Censos (INDEC). En lo que va del año, el índice acumula un 31,3 %, y la canasta básica para una familia tipo llegó a 1 104 000 pesos.
El ministro de Economía dijo que «la tendencia es a la baja» y anticipó nuevas medidas para enero.`,
  // Lista y Markdown
  `# Lecturas para el parcial

- Bajtín, «El problema de los géneros discursivos».
- Coseriu, *Sistema, norma y habla*.
- Ítem con dos puntos: un detalle.

1. Leer los textos.
2. Hacer los resúmenes.

**Importante:** el parcial es el 12 de diciembre a las 18:30.`,
  // Cita APA
  'Según García Negroni (2011, p. 45), el corrector «trabaja sobre el texto ajeno» (pp. 45-48). Véase también Tosi et al. (2019).',
  // Direcciones, correos, código, apóstrofos
  'Escribime a hola@galera.com.ar o entrá a https://galera.com.ar/simuladores/?ver=1. Probá `a,b;c:d` en la consola. Me gusta el rock\'n\'roll de O’Brien.',
  // Guiones que no son rayas
  'El curso teórico-práctico, los años 1990-2000, el vuelo Madrid–Barcelona, el pre- y el posoperatorio, y −5 o -5 grados bajo cero.',
  // Títulos con una raya suelta
  'Galera — simuladores para estudiantes de Edición',
  // Números que no son millares ni decimales
  'La versión 2.1, el apartado 3.4.7, el § 2.2.1.1, la fecha 10.12.2026, el teléfono 4555-1234 y el 10/12/2026.',
  // Iniciales y siglas
  'Lo dijo J. R. R. Tolkien en EE. UU., y también la O.N.U.; son las 9 a. m.',
];

test('los ejemplos de la RAE no dan ninguna marca', () => {
  for (const t of [...RAE_DIALOGOS, ...RAE_COMILLAS, ...RAE_SIGNOS, ...RAE_CIFRAS, ...RAE_MAYUS]) limpio(t);
});

test('los textos de uso correctos (novela, prensa, listas, APA, Markdown) no dan marcas', () => {
  for (const t of USO) limpio(t);
});

// ------------------------------------------------------------------ diálogos
test('diálogos: guion o semirraya por raya, y espacios junto a la raya', () => {
  assert.equal(cor('-Hola -dijo Juan-. ¿Venís?'), '—Hola —dijo Juan—. ¿Venís?');
  assert.equal(cor('– Vamos – dijo ella.'), '—Vamos —dijo ella.');
  assert.equal(cor('— Vamos — dijo ella — . Ya es tarde.'), '—Vamos —dijo ella—. Ya es tarde.');
  assert.equal(cor('—Vamos—dijo ella—y se fue.'), '—Vamos —dijo ella— y se fue.');
  assert.equal(cor('- Hola - dijo.'), '—Hola —dijo.');
  assert.equal(cor('Para él la fidelidad - cualidad que valoraba - era sagrada.'), 'Para él la fidelidad - cualidad que valoraba - era sagrada.');   // fuera de diálogo puede ser un separador: solo «revisar»
  assert.ok(O.revisar('Para él la fidelidad - cualidad que valoraba - era sagrada.').marcas.some(m => m.regla === 'raya-guion' && m.nivel === 'revisar'));
  assert.equal(cor('Para él la fidelidad – cualidad que valoraba – era sagrada.'), 'Para él la fidelidad – cualidad que valoraba – era sagrada.');   // fuera de diálogo puede ser un separador: solo «revisar»
  assert.ok(O.revisar('Para él la fidelidad – cualidad que valoraba – era sagrada.').marcas.some(m => m.regla === 'raya-guion' && m.nivel === 'revisar'));
  assert.equal(cor('Para él la fidelidad — cualidad que valoraba — era sagrada.'), 'Para él la fidelidad —cualidad que valoraba— era sagrada.');
  assert.deepEqual(reglas('-Hola'), ['raya-guion']);
});

test('diálogos: la raya de cierre no va si el narrador termina el párrafo', () => {
  assert.equal(cor('—Vamos —dijo—.'), '—Vamos —dijo.');
  assert.equal(cor('—Vamos —dijo.—'), '—Vamos —dijo.');
  assert.equal(cor('—Vamos —dijo—'), '—Vamos —dijo');
  assert.deepEqual(reglas('—Bueno —contestó ella—.'), ['raya-cierre-final']);
});

test('diálogos: el punto y la coma van después de la raya de cierre', () => {
  assert.equal(cor('—No te creo —afirmó tajante.— Por mucho que te esfuerces.'), '—No te creo —afirmó tajante—. Por mucho que te esfuerces.');
  assert.equal(cor('—Bueno, —dijo— vamos.'), '—Bueno —dijo—, vamos.');
  assert.equal(cor('—Lo será —respondió—, te lo aseguro.'), '—Lo será —respondió—, te lo aseguro.');
  assert.equal(cor('—Está bien —dijo Carlos;— lo haré.'), '—Está bien —dijo Carlos—; lo haré.');
});

test('diálogos: sin punto antes del verbo de lengua, que va en minúscula', () => {
  assert.equal(cor('—No sé. —dijo él.'), '—No sé —dijo él.');
  assert.equal(cor('—No sé. —Dijo él.'), '—No sé —dijo él.');
  assert.equal(cor('—¿Venís? —Preguntó María.'), '—¿Venís? —preguntó María.');
  assert.equal(cor('—¡Basta! —Le gritó.'), '—¡Basta! —le gritó.');
  assert.equal(cor('—Si me hubieras hecho caso… —Susurró.'), '—Si me hubieras hecho caso… —susurró.');
  // Sin verbo de lengua, el punto y la mayúscula están bien (RAE, § 3.4.7.1.3 c).
  limpio('—No se moleste. —Cerró la puerta.');
  limpio('—¿Venís? —María se levantó.');
});

test('incisos: la raya de cierre que falta se avisa para revisar', () => {
  const r = O.revisar('Esperaba a Emilio —un gran amigo. Lamentablemente, no vino.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.nivel, m.prop]), [['raya-sin-cierre', 'revisar', null]]);
  assert.deepEqual(reglas('Vino con Ana —su hermana— y con Luis —su primo.'), ['raya-sin-cierre']);
});

test('listas con guion: no son diálogos', () => {
  limpio('- Comprar pan\n- Comprar leche\n- Pagar la luz');
  limpio('– Primer punto\n– Segundo punto');
  limpio('-5 grados y -10 grados.');
});

// ------------------------------------------------------------------ comillas
test('comillas rectas: pasan a las tipográficas según el nivel', () => {
  assert.equal(cor('Dijo "ya vengo" y se fue.'), 'Dijo «ya vengo» y se fue.');
  assert.equal(cor('Le dijo: "no "sé" nada".'), 'Le dijo: «no “sé” nada».');
  assert.equal(cor("Significa 'discurso'."), 'Significa ‘discurso’.');
  assert.equal(cor('Dijo "ya vengo" y se fue.', { hoja: 'inglesas' }), 'Dijo “ya vengo” y se fue.');
  assert.deepEqual(reglas('Dijo "ya vengo".'), ['comillas-rectas', 'comillas-rectas']);
  assert.deepEqual(O.revisar('Era un"tal"Pérez.').marcas.map(m => m.prop), ['«', '»']);   // rectas pegadas: se deciden por la pila
});

test('comillas: orden de anidamiento según la hoja', () => {
  assert.equal(cor('Antonio me dijo: “Vaya «cacharro»”.'), 'Antonio me dijo: «Vaya “cacharro”».');
  assert.equal(cor('Antonio me dijo: «Vaya «cacharro»».'), 'Antonio me dijo: «Vaya “cacharro”».');
  assert.equal(cor('«Me dijo: “Vaya “cacharro””».'), '«Me dijo: “Vaya ‘cacharro’”».');
  assert.equal(cor('Antonio me dijo: «Vaya “cacharro”».', { hoja: 'inglesas' }), 'Antonio me dijo: “Vaya ‘cacharro’”.');
  limpio('Antonio me dijo: “Vaya ‘cacharro’”.', { hoja: 'inglesas' });
  const m = O.revisar('Dijo “hola”.').marcas;
  assert.deepEqual(m.map(x => [x.regla, x.nivel]), [['comillas-orden', 'hoja'], ['comillas-orden', 'hoja']]);
  assert.deepEqual(reglas('Dijo «hola”.'), ['comillas-mezcla']);
});

test('comillas: el punto va después de la comilla de cierre', () => {
  assert.equal(cor('Dijo «ya vengo.»'), 'Dijo «ya vengo».');
  assert.equal(cor('Dijo «ya vengo,» y se fue.'), 'Dijo «ya vengo», y se fue.');
  assert.equal(cor('Dijo «ya vengo.» y se fue.'), 'Dijo «ya vengo» y se fue.');
  assert.equal(cor('Dijo «ya vengo.», y se fue.'), 'Dijo «ya vengo», y se fue.');
  assert.equal(cor('Dijo "ya vengo." Después se fue.'), 'Dijo «ya vengo». Después se fue.');
  limpio('Dijo «etc.» y se fue.');
  // Pregunta entre comillas que cierra el enunciado: falta el punto (para revisar).
  const r = O.revisar('Le preguntó: «¿Dónde está?» Y se fue.');
  assert.deepEqual(r.marcas.map(x => [x.regla, x.nivel, x.prop]), [['comillas-punto-final', 'revisar', '».']]);
  limpio('«¿Qué es Galera?»');
});

test('comillas: espacios dentro de las comillas y apóstrofos', () => {
  assert.equal(cor('Dijo « ya vengo » y se fue.'), 'Dijo «ya vengo» y se fue.');
  assert.equal(cor('Dijo “ ya vengo ” y se fue.'), 'Dijo «ya vengo» y se fue.');
  limpio('Los ’90 y el rock’n’roll de O’Higgins; l’amour.');
  limpio('Dijo: «ya vengo');   // comilla sin cerrar (cita de varios párrafos): no se toca
});

// ------------------------------------------------------------------ espacios
test('espacios: dobles, antes de signo y después de apertura', () => {
  assert.equal(cor('Hola  mundo.'), 'Hola mundo.');
  assert.equal(cor('Hola , mundo ; chau : ya . ¿ Qué ? ¡ Ay ! Bueno, ( sí ) [ no ]'), 'Hola, mundo; chau: ya. ¿Qué? ¡Ay! Bueno, (sí) [no]');
  assert.equal(cor('Y entonces ... nada.'), 'Y entonces… nada.');
  assert.deepEqual(reglas('Hola  ,mundo'), ['espacio-antes', 'falta-espacio']);
  limpio('    Sangría al empezar el renglón.\n\tY con tabulador.');
  limpio('Hola. ');   // espacio al final del renglón
  limpio('Un emoticón :) y otro ;) y nada más.');
});

test('espacios: los que faltan después de un signo', () => {
  assert.equal(cor('Uno,dos;tres:cuatro.Cinco'), 'Uno, dos; tres: cuatro. Cinco');
  assert.equal(cor('¿Venís?Sí.¡Ay!Bueno…pero «no»dijo.'), '¿Venís? Sí. ¡Ay! Bueno… pero «no» dijo.');
  assert.equal(cor('Bien (muy bien).Sí.'), 'Bien (muy bien). Sí.');
  limpio('Son 3,5 kg; a las 10:30; versículo 3:16; 1:1.');
  limpio('Niño(a)s, alumno(s) y www.galera.com.ar.');
  limpio('El sitio Galera.com.ar y el archivo datos.json.');
});

test('espacio duro: antes de los símbolos y entre grupos de cifras, solo si la hoja lo pide', () => {
  const D = ' ';
  limpio('El 25 % de 3 132 463 personas recorre 5 km.');
  assert.equal(cor('El 25 % de 3 132 463 personas recorre 5 km.', { duro: true }), `El 25${D}% de 3${D}132${D}463 personas recorre 5${D}km.`);
  assert.equal(cor('El 25% y 5km.', { duro: true }), `El 25${D}% y 5${D}km.`);
  assert.ok(seguras('El 25 %.', { duro: true }).every(m => m.nivel === 'hoja'));
});

// ------------------------------------------------------------------ signos dobles
test('¿? y ¡!: falta la apertura (para revisar) o el cierre', () => {
  let r = O.revisar('Qué hora es? No sé.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.nivel, m.orig, m.prop]), [['signo-doble', 'revisar', 'Qué', '¿Qué']]);
  r = O.revisar('Llegaste. Qué alegría! Pasá.');
  assert.deepEqual(r.marcas.map(m => [m.orig, m.prop]), [['Qué', '¡Qué']]);
  r = O.revisar('Llegó y dijo: qué hacés?');
  assert.deepEqual(r.marcas.map(m => m.prop), ['¿qué']);
  r = O.revisar('¿Venís mañana. Te espero.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.orig, m.prop]), [['signo-doble', '¿', null]]);
  r = O.revisar('—¿Qué es eso');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.orig]), [['signo-doble', '¿']]);
  assert.deepEqual(reglas('Qué es eso?!'), ['signo-doble']);
  assert.equal(O.revisar('Qué es eso?!').marcas[0].prop, '¡¿Qué');
  limpio('¡¿Qué es eso?! ¡¡¡Qué bueno!!! ¿¿En serio??');
  limpio('¿Qué estás diciendo!');   // la RAE admite mezclar apertura y cierre en este caso
});

test('punto después de ? o ! y puntos suspensivos', () => {
  assert.equal(cor('¡Qué alegría!. Pasá.'), '¡Qué alegría! Pasá.');
  assert.equal(cor('¿Venís?.'), '¿Venís?');
  assert.equal(cor('Y entonces.... nada.'), 'Y entonces… nada.');
  assert.equal(cor('Y entonces…. Nada.'), 'Y entonces… Nada.');
  assert.equal(cor('Y entonces . . . nada.'), 'Y entonces… nada.');
  assert.equal(cor('Y entonces... nada.', { elipsis: false }), 'Y entonces... nada.');
  assert.equal(cor('Y entonces . . . nada.', { elipsis: false }), 'Y entonces... nada.');
  assert.equal(cor('Y entonces.... nada.', { elipsis: false }), 'Y entonces... nada.');
  limpio('Y entonces... nada.', { elipsis: false });
  limpio('Una cita con omisión […] y otra (…).');
  limpio('Verde que te quiero verde.\n.............................................\nVerde viento.');
  const r = O.revisar('Fue así.. Después nada.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.nivel, m.prop]), [['suspensivos', 'revisar', null]]);
  limpio('Subí a ../carpeta.');
});

test('etcétera y puntos suspensivos juntos', () => {
  assert.equal(cor('Libros, revistas, diarios etc...'), 'Libros, revistas, diarios etc.');
  assert.equal(cor('Libros, revistas, diarios, etc…'), 'Libros, revistas, diarios, etc.');
  assert.equal(cor('Libros, revistas, diarios, etcétera... Todo.'), 'Libros, revistas, diarios, etcétera. Todo.');
  assert.equal(cor('Libros, revistas, etcétera..., y más.'), 'Libros, revistas, etcétera, y más.');
  assert.equal(cor('Libros, revistas, diarios..., etc.'), 'Libros, revistas, diarios, etc.');
  assert.equal(cor('Libros, revistas, diarios… etc.'), 'Libros, revistas, diarios, etc.');
});

// ------------------------------------------------------------------ cifras
test('millares: con espacio duro, y los de cuatro cifras juntos', () => {
  const D = ' ';
  assert.equal(cor('Tenía 3.132.463 habitantes.'), `Tenía 3${D}132${D}463 habitantes.`);
  assert.equal(cor('Son 4.500 pesos y 1.250.000,50 dólares.'), `Son 4500 pesos y 1${D}250${D}000,50 dólares.`);
  assert.equal(cor('Cuesta 12.500,75.'), `Cuesta 12${D}500,75.`);
  assert.equal(cor('Son 1,234,567 (en inglés).'), `Son 1${D}234${D}567 (en inglés).`);
  assert.equal(cor('Cuesta 1,234.56 dólares.'), 'Cuesta 1234,56 dólares.');
  assert.deepEqual(reglas('Son 4.500 pesos.'), ['miles']);
  limpio('Son 4500 pesos y 27315857 bacterias.');   // sin separar: la RAE lo admite
});

test('millares: años, páginas y leyes, sin separador', () => {
  assert.equal(cor('En el año 2.010, página 14.881, ley 15.668.'), 'En el año 2010, página 14881, ley 15668.');
  assert.equal(cor('Ver pág. 1.250 y pp. 1.250.'), 'Ver pág. 1250 y pp. 1250.');
  assert.deepEqual(reglas('El año 2.010.'), ['miles-serie']);
});

test('decimales: según la hoja (coma o punto), para revisar', () => {
  let r = O.revisar('Pesa 3.5 kilos.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.nivel, m.prop]), [['decimal', 'revisar', '3,5']]);
  r = O.revisar('Pesa 3,5 kilos y cuesta 1,25.', { hoja: 'punto' });
  assert.deepEqual(r.marcas.map(m => m.prop), ['3.5', '1.25']);
  limpio('Pesa 3.5 kilos y cuesta 1.25.', { hoja: 'punto' });
  assert.equal(cor('Son 3.132.463,5 litros.', { hoja: 'punto' }), 'Son 3 132 463.5 litros.');
  assert.equal(cor('Son 1,500 kilos.', { hoja: 'punto' }), 'Son 1500 kilos.');
  limpio('El 0,5 % y 0.5 en la versión 0.5.1.'.replace(' y 0.5 en', ' en'));
  assert.equal(O.revisar('Pesa 0.500 kilos.').marcas[0].prop, '0,500');
});

test('hoja con millares con punto (uso argentino)', () => {
  const op = { hoja: 'ar' };
  limpio('Son 4.500 pesos y 1.250.000,50 dólares.', op);
  assert.equal(cor('Son 1,250,000 y 3 132 463 personas en el año 2.010.', op), 'Son 1.250.000 y 3 132 463 personas en el año 2010.');
  assert.equal(cor('Cuesta 1,234.56.', op), 'Cuesta 1.234,56.');
});

// ------------------------------------------------------------------ símbolos y abreviaturas
test('símbolos: separados de la cifra, sin punto ni plural', () => {
  assert.equal(cor('Mide 5km y pesa 20 kgs. y sube un 25%.'), 'Mide 5 km y pesa 20 kg y sube un 25 %.');
  assert.equal(cor('Llega a las 18 hs. y se va a las 20 hs.'), 'Llega a las 18 h y se va a las 20 h.');
  assert.equal(cor('Corrió 10 Km, cargó 3 Kg y 2 lts de agua en 3 mts.'), 'Corrió 10 km, cargó 3 kg y 2 l de agua en 3 m.');
  assert.equal(cor('Pesa 300 grs. Es poco.'), 'Pesa 300 g. Es poco.');
  assert.equal(cor('Hace 20°C y un archivo de 2,5MB.'), 'Hace 20 °C y un archivo de 2,5 MB.');
  assert.equal(cor('Viaja a 100km/h.'), 'Viaja a 100 km/h.');
  limpio('Mide 5 km. Pesa 3 kg. Tarda 2 h.');
  limpio('Un ángulo de 45°, la PS5, el 5G, 4K y 1080p, 3D y 10x.');
  limpio('Sale 5h, 3m o 2g de lo que sea.');   // pegados: pueden ser otra cosa, no se marcan
});

test('abreviaturas: con punto y con su tilde', () => {
  assert.equal(cor('Ver pag 12 y pags. 13-14, etc y más.'), 'Ver pág. 12 y págs. 13-14, etc. y más.');
  assert.equal(cor('Lo atendió el Dr García en la Av Corrientes con la Sra López.'), 'Lo atendió el Dr. García en la Av. Corrientes con la Sra. López.');
  limpio('Ver pág. 12 y págs. 13-14, etc.');
});

// ------------------------------------------------------------------ mayúsculas
test('mayúscula después de punto y de ? o ! que cierran', () => {
  assert.equal(cor('Fue genial. después vino otro.'), 'Fue genial. Después vino otro.');
  assert.equal(cor('Fue genial. «después» vino otro.'), 'Fue genial. «Después» vino otro.');
  assert.equal(cor('¿Venís? te espero. ¡Qué lindo! vamos.'), '¿Venís? Te espero. ¡Qué lindo! Vamos.');
  limpio('Lo dijo el Dr. García y la Sra. López; ver pág. 3 y cap. 4; aprox. tres.');
  limpio('Aprox. cinco, etc. y otros.');
  limpio('Los EE. UU. y la O.N.U. firmaron.');
});

test('mayúscula después de dos puntos: para revisar, con excepciones', () => {
  const r = O.revisar('Lo que te digo es esto, y te lo repito: Que no vengas.');
  assert.deepEqual(r.marcas.map(m => [m.regla, m.nivel, m.prop]), [['mayus-dos-puntos', 'revisar', 'q']]);
  limpio('Lo que te digo es esto, y te lo repito: Juan no viene.');
  limpio('Me dijo, ya cansado de todo: El que viene paga.'.replace('Me dijo, ya cansado de todo', 'Él dijo'));
});

// ------------------------------------------------------------------ armado
test('aplicar: de a una, salteando las que se pisan y las que no tienen propuesta', () => {
  const t = 'Hola  , mundo';
  const r = O.revisar(t);
  assert.equal(O.aplicar(r.texto, [r.marcas[0]]), 'Hola, mundo');
  const pisadas = [{ ini: 0, fin: 4, prop: 'Chau' }, { ini: 2, fin: 6, prop: 'x' }, { ini: 6, fin: 7, prop: null }];
  assert.equal(O.aplicar('Hola  , mundo', pisadas), 'Hola  , mundo'.slice(0, 2) + 'x' + ', mundo');
  assert.equal(O.aplicar('', []), '');
  assert.equal(O.aplicar(null, []), '');
});

test('revisar: normaliza, cuenta por nivel y aguanta entradas vacías', () => {
  const r = O.revisar('Dijo "hola"\r\nQué tal? Pesa 3.5 kg. Dijo “hola”.');
  assert.equal(r.texto.includes('\r'), false);
  assert.deepEqual(r.cuenta, { error: 2, hoja: 2, revisar: 2 });
  assert.deepEqual(O.revisar('').marcas, []);
  assert.deepEqual(O.revisar(undefined).marcas, []);
  assert.equal(O.revisar('x', { hoja: 'no-existe' }).opciones.comillas, 'latinas');
  assert.equal(O.corregir(undefined), '');
  for (const k of Object.keys(O.REGLAS)) assert.ok(O.REGLAS[k].t && /Ortografía|Martínez de Sousa/.test(O.REGLAS[k].fuente), k);
});

test('corregir es estable: después de corregir no quedan errores ni marcas de la hoja', () => {
  const sucios = [
    '-Hola -dijo Juan-. ¿Venís?\n— Vamos — dijo ella.\n—No sé. —Dijo él—.\n—Bueno, —dijo— vamos.',
    'Dijo "ya vengo." y se fue. Le dijo: “no \'sé\' nada”.',
    'Hola  mundo , como estás ?Bien( muy bien ).Sí;no.',
    'La población es de 3.132.463 habitantes, en el año 2.010, son 4.500 pesos.',
    'Mide 5km y pesa 20 kgs. y 25% más, a las 18 hs. Sr Pérez, ver pag 12, etc y más.',
    'Fue genial. después vino otro. ¿Venís? te espero. Libros, etc... ¡Ay!.',
  ];
  for (const op of [{}, { hoja: 'inglesas' }, { hoja: 'punto' }, { hoja: 'ar' }, { elipsis: false, duro: true }]) {
    for (const t of sucios) {
      const c = cor(t, op);
      assert.deepEqual(seguras(c, op).map(m => `${m.regla}: «${m.orig}»`), [], `${JSON.stringify(op)} ${c}`);
      assert.equal(cor(c, op), c);
    }
  }
});

test('un texto largo se revisa rápido', () => {
  const t = (USO[0] + '\n' + USO[1] + '\nDijo "hola" y  se fue , etc...\n').repeat(60);
  const t0 = Date.now();
  const r = O.revisar(t);
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(r.cuenta.error + r.cuenta.hoja, 60 * 5);
});

test("guiones dobles, separadores de Markdown, emoticones y ¿? abiertos a mitad de oración", () => {
  assert.equal(cor('--Hola --dijo--. Ya.'), '—Hola —dijo—. Ya.');
  assert.equal(cor('--Hola --dijo.'), '—Hola —dijo.');
  limpio('---\n\nTexto.');
  assert.deepEqual(seguras('Buenos Aires - Córdoba - Rosario'), []);
  assert.equal(cor('Esto es :-) jeje'), 'Esto es :-) jeje');
  assert.equal(cor('Lo siento :( de verdad'), 'Lo siento :( de verdad');
  assert.equal(cor('Gritó ¡ay! y se cayó.'), 'Gritó ¡ay! y se cayó.');
  assert.ok(O.revisar('Es así ¿no? bueno.').marcas.some(m => m.regla === 'mayus-cierre' && m.nivel === 'revisar'));
  assert.equal(cor('¿Venís? dale.'), '¿Venís? Dale.');
});
