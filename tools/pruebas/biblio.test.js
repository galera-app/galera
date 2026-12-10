'use strict';
// Bibliografía en APA 7 (biblio.js). Los casos son los ejemplos de la guía oficial (apastyle.apa.org, «Reference examples», y el
// Publication Manual, 7.ª ed., caps. 8-11) pasados a las convenciones en castellano: «y» por «&», «s. f.», «Trad.», «Eds.», «pp.»,
// «(Obra original publicada en…)», «Recuperado el… de», fechas «(2019, 22 de marzo)» y el punto fuera de las comillas.
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../../biblio.js');

const ref = (t, d, l) => B.referencia(t, d, l);
const txt = (t, d) => ref(t, d).texto;
const avisos = (t, d) => ref(t, d).avisos.map(a => a.t).join(' | ');

test('libro: edición, DOI, traducción y obra original (apastyle: Jackson, 2019; Piaget e Inhelder, 1966/1969)', () => {
  assert.equal(txt('libro', { autores: 'Jackson, Lynne M.', anio: '2019', titulo: 'The psychology of prejudice: From attitudes to social action', edicion: '2', editorial: 'American Psychological Association', enlace: 'https://doi.org/10.1037/0000168-000' }),
    'Jackson, L. M. (2019). The psychology of prejudice: From attitudes to social action (2.ª ed.). American Psychological Association. https://doi.org/10.1037/0000168-000');
  const r = ref('libro', { autores: 'Piaget, Jean\nInhelder, Bärbel', anio: '1969', titulo: 'The psychology of the child', traductor: 'Weaver, Helen', edicion: '2.ª ed.', editorial: 'Basic Books', original: '1966' });
  assert.equal(r.texto, 'Piaget, J. y Inhelder, B. (1969). The psychology of the child (H. Weaver, Trad.; 2.ª ed.). Basic Books. (Obra original publicada en 1966)');
  assert.deepEqual([r.cita.parentetica, r.cita.narrativa], ['(Piaget y Inhelder, 1966/1969)', 'Piaget y Inhelder (1966/1969)']);
  // La cursiva: solo el título.
  assert.equal(r.html, 'Piaget, J. y Inhelder, B. (1969). <i>The psychology of the child</i> (H. Weaver, Trad.; 2.ª ed.). Basic Books. (Obra original publicada en 1966)');
  assert.match(avisos('libro', { autores: 'Freud, S.', anio: '1953', titulo: 'La interpretación de los sueños', editorial: 'Amorrortu', original: '1900' }), /los dos años/);
});

test('libro editado, compilado, varios traductores, volumen y primera edición (que no se indica)', () => {
  assert.equal(txt('libro', { autores: 'Kesharwani, P.', rol: 'ed', anio: '2020', titulo: 'Nanotechnology based approaches for tuberculosis treatment', editorial: 'Academic Press' }),
    'Kesharwani, P. (Ed.). (2020). Nanotechnology based approaches for tuberculosis treatment. Academic Press.');
  assert.equal(txt('libro', { autores: 'Sarlo, Beatriz\nAltamirano, Carlos', rol: 'comp', anio: '1997', titulo: 'Ensayos argentinos', editorial: 'Ariel' }),
    'Sarlo, B. y Altamirano, C. (Comps.). (1997). Ensayos argentinos. Ariel.');
  assert.equal(txt('libro', { autores: 'Pérez, J.', rol: 'coord', anio: '2001', titulo: 'T', editorial: 'E' }), 'Pérez, J. (Coord.). (2001). T. E.');
  assert.equal(txt('libro', { autores: 'Pérez, J.\nGómez, A.', rol: 'dir', anio: '2001', titulo: 'T', editorial: 'E' }), 'Pérez, J. y Gómez, A. (Dirs.). (2001). T. E.');
  assert.equal(txt('libro', { autores: 'Kant, Immanuel', anio: '2009', titulo: 'Crítica de la razón pura', traductor: 'Ribas, Pedro\nCaimi, Mario', volumen: '1', edicion: '1', editorial: 'Colihue', original: '1781' }),
    'Kant, I. (2009). Crítica de la razón pura (P. Ribas y M. Caimi, Trads.; Vol. 1). Colihue. (Obra original publicada en 1781)');
  assert.equal(txt('libro', { autores: 'A, B.', anio: '2000', titulo: 'T', volumen: '1-3', edicion: 'ed. revisada', editorial: 'E' }), 'A, B. (2000). T (ed. revisada, Vols. 1–3). E.');
  assert.equal(txt('libro', { autores: 'A, B.', anio: '2000', titulo: 'T', volumen: 'Vol. 2', edicion: '3a edición', editorial: 'E' }), 'A, B. (2000). T (3.ª ed., Vol. 2). E.');
  assert.equal(B.edicion('Edición aumentada'), 'ed. aumentada');
  assert.equal(B.edicion('bilingüe'), 'bilingüe ed.');
  assert.equal(B.edicion(''), '');
});

test('capítulo de libro editado (apastyle: Aron et al., 2019)', () => {
  assert.equal(txt('capitulo', { autores: 'Aron, L.\nBotella, M.\nLubart, T.', anio: '2019', titulo: 'Culinary arts: Talent and their development', editores: 'Subotnik, R. F.\nOlszewski-Kubilius, P.\nWorrell, F. C.', libro: 'The psychology of high performance: Developing human potential into domain-specific talent', paginas: '345-359', editorial: 'American Psychological Association', enlace: 'https://doi.org/10.1037/0000120-016' }),
    'Aron, L., Botella, M. y Lubart, T. (2019). Culinary arts: Talent and their development. En R. F. Subotnik, P. Olszewski-Kubilius y F. C. Worrell (Eds.), The psychology of high performance: Developing human potential into domain-specific talent (pp. 345–359). American Psychological Association. https://doi.org/10.1037/0000120-016');
  const r = ref('capitulo', { autores: 'Rivera, J.', anio: '1998', titulo: 'El escritor y la industria cultural', editores: 'Sarlo, Beatriz', rolEd: 'comp', libro: 'Capítulo', edicion: '2', volumen: '3', paginas: '12', editorial: 'CEAL' });
  assert.equal(r.texto, 'Rivera, J. (1998). El escritor y la industria cultural. En B. Sarlo (Comp.), Capítulo (2.ª ed., Vol. 3, p. 12). CEAL.');
  assert.equal(r.html, 'Rivera, J. (1998). El escritor y la industria cultural. En B. Sarlo (Comp.), <i>Capítulo</i> (2.ª ed., Vol. 3, p. 12). CEAL.');
  const sin = ref('capitulo', { autores: 'Rivera, J.', anio: '1998', titulo: 'X' });
  assert.equal(sin.texto, 'Rivera, J. (1998). X. En [título del libro].');
  assert.match(sin.avisos.map(a => a.t).join(' '), /editores.*título del libro.*páginas.*editorial/);
});

test('artículo de revista: DOI, número de artículo, sin DOI (apastyle: Grady et al., 2019; Jerrentrup et al., 2018)', () => {
  assert.equal(txt('articulo', { autores: 'Grady, J. S.\nHer, M.\nMoreno, G.\nPerez, C.\nYelinek, J.', anio: '2019', titulo: 'Emotions in storybooks: A comparison of storybooks that represent ethnic and racial groups in the United States', revista: 'Psychology of Popular Media Culture', volumen: '8', numero: '3', paginas: '207-217', enlace: 'http://dx.doi.org/10.1037/ppm0000185' }),
    'Grady, J. S., Her, M., Moreno, G., Perez, C. y Yelinek, J. (2019). Emotions in storybooks: A comparison of storybooks that represent ethnic and racial groups in the United States. Psychology of Popular Media Culture, 8(3), 207–217. https://doi.org/10.1037/ppm0000185');
  const r = ref('articulo', { autores: 'Jerrentrup, A.\nMueller, T.\nGlowalla, U.\nHerder, M.\nHenrichs, N.\nNeubauer, A.\nSchaefer, J. R.', anio: '2018', titulo: 'Teaching medicine with the help of “Dr. House”', revista: 'PLoS ONE', volumen: '13', numero: '3', paginas: 'e0193972', enlace: 'doi:10.1371/journal.pone.0193972' });
  assert.equal(r.texto, 'Jerrentrup, A., Mueller, T., Glowalla, U., Herder, M., Henrichs, N., Neubauer, A. y Schaefer, J. R. (2018). Teaching medicine with the help of “Dr. House”. PLoS ONE, 13(3), Artículo e0193972. https://doi.org/10.1371/journal.pone.0193972');
  assert.equal(r.cita.parentetica, '(Jerrentrup et al., 2018)');
  // Revista y volumen en cursiva; el número, no.
  assert.equal(r.html.match(/<i>[^<]*<\/i>/g).join(''), '<i>PLoS ONE</i><i>13</i>');
  assert.equal(txt('articulo', { autores: 'A, B.', anio: '2000', titulo: 'T', revista: 'R', volumen: '4', paginas: 'Artículo 12' }), 'A, B. (2000). T. R, 4, Artículo 12.');
  assert.equal(txt('articulo', { autores: 'A, B.', anio: '2000', titulo: 'T', revista: 'R', numero: '4', paginas: '1-2', enlace: 'www.revista.org/x' }), 'A, B. (2000). T. R, (4), 1–2. https://www.revista.org/x');
  const sinDoi = avisos('articulo', { autores: 'A, B.', anio: '2000', titulo: 'T', revista: 'R', volumen: '1', paginas: '1' });
  assert.match(sinDoi, /Sin DOI/);
  assert.match(avisos('articulo', { autores: 'A, B.', anio: '2000', titulo: 'T' }), /revista.*volumen.*páginas/);
  assert.match(avisos('articulo', { autores: 'A, B.', anio: '2000', titulo: 'T', revista: 'R', volumen: '1', paginas: '1', enlace: 'https://doi.org/xx' }), /10\.xxxx/);
  assert.equal(B.enlace('10.1037/ppm0000185').url, 'https://doi.org/10.1037/ppm0000185');
  assert.equal(B.enlace('https://doi.org/10.1037/a').doi, true);
});

test('artículo de diario: en línea y en papel (apastyle: Carey, 2019; Reynolds, 2019)', () => {
  assert.equal(txt('diario', { autores: 'Carey, Benedict', anio: '2019', mes: '3', dia: '22', titulo: 'Can we get better at forgetting?', diario: 'The New York Times', enlace: 'https://www.nytimes.com/2019/03/22/health/memory-forgetting-psychology.html' }),
    'Carey, B. (2019, 22 de marzo). Can we get better at forgetting? The New York Times. https://www.nytimes.com/2019/03/22/health/memory-forgetting-psychology.html');
  const r = ref('diario', { autores: 'Reynolds, G.', anio: '2019', mes: '4', dia: '9', titulo: 'Different strokes for athletic hearts', diario: 'The New York Times', paginas: 'D4' });
  assert.equal(r.texto, 'Reynolds, G. (2019, 9 de abril). Different strokes for athletic hearts. The New York Times, D4.');
  assert.equal(r.html, 'Reynolds, G. (2019, 9 de abril). Different strokes for athletic hearts. <i>The New York Times</i>, D4.');
  assert.match(avisos('diario', { anio: '2019', titulo: 'Nota' }), /diario.*fecha.*URL/);
});

test('página web: autor institucional igual al sitio, sin fecha y fecha de consulta (apastyle: WHO, 2018; U.S. Census Bureau, s. f.)', () => {
  const who = ref('web', { autores: 'World Health Organization', anio: '2018', mes: '5', dia: '24', titulo: 'The top 10 causes of death', sitio: 'World Health Organization', enlace: 'https://www.who.int/news-room/fact-sheets/detail/the-top-10-causes-of-death' });
  assert.equal(who.texto, 'World Health Organization. (2018, 24 de mayo). The top 10 causes of death. https://www.who.int/news-room/fact-sheets/detail/the-top-10-causes-of-death');
  assert.equal(who.avisos.length, 0);
  const census = ref('web', { autores: 'U.S. Census Bureau', titulo: 'U.S. and world population clock', sitio: 'U.S. Department of Commerce', enlace: 'https://www.census.gov/popclock/', consulta: '2019-07-03' });
  assert.equal(census.texto, 'U.S. Census Bureau. (s. f.). U.S. and world population clock. U.S. Department of Commerce. Recuperado el 3 de julio de 2019 de https://www.census.gov/popclock/');
  assert.equal(census.cita.parentetica, '(U.S. Census Bureau, s. f.)');
  assert.equal(txt('web', { autores: 'Bologna, Caroline', anio: '2019', mes: '10', dia: '31', titulo: 'Why some people with anxiety love watching horror movies', sitio: 'HuffPost', enlace: 'https://www.huffpost.com/entry/x' }),
    'Bologna, C. (2019, 31 de octubre). Why some people with anxiety love watching horror movies. HuffPost. https://www.huffpost.com/entry/x');
  assert.equal(txt('web', { autores: 'A, B.', titulo: 'T', enlace: 'https://x.org', consulta: 'ayer' }), 'A, B. (s. f.). T. Recuperado el ayer de https://x.org');
  assert.match(avisos('web', { autores: 'A, B.', titulo: 'T' }), /URL.*fecha de consulta/);
});

test('tesis publicada en un repositorio e inédita (apastyle: Harris, 2014)', () => {
  assert.equal(txt('tesis', { autores: 'Harris, L.', anio: '2014', titulo: 'Instructional leadership perceptions and practices of elementary school leaders', grado: 'doctorado', institucion: 'University of Virginia' }),
    'Harris, L. (2014). Instructional leadership perceptions and practices of elementary school leaders [Tesis de doctorado inédita]. University of Virginia.');
  const r = ref('tesis', { autores: 'Gómez, Ana', anio: '2021', titulo: 'La edición independiente en Buenos Aires', grado: 'maestría', institucion: 'Universidad de Buenos Aires', repositorio: 'Repositorio Digital Institucional de la UBA', enlace: 'http://repositorio.filo.uba.ar/x' });
  assert.equal(r.texto, 'Gómez, A. (2021). La edición independiente en Buenos Aires [Tesis de maestría, Universidad de Buenos Aires]. Repositorio Digital Institucional de la UBA. http://repositorio.filo.uba.ar/x');
  assert.ok(r.html.startsWith('Gómez, A. (2021). <i>La edición independiente en Buenos Aires</i> [Tesis'));
  assert.match(avisos('tesis', { autores: 'A, B.', anio: '2000', titulo: 'T', enlace: 'https://x' }), /universidad.*repositorio/);
});

test('ponencia: días del congreso, sufijo Jr. y lugar (apastyle: Evans et al., 2019)', () => {
  const r = ref('ponencia', { autores: 'Evans, Arthur C., Jr.\nGarbarino, J.\nBocanegra, E.\nKinscherff, R. T.\nMárquez-Greene, N.', anio: '2019', mes: '8', dia: '8-11', titulo: 'Gun violence: An event on the power of community', modalidad: 'Ponencia', congreso: 'APA 2019 Convention', lugar: 'Chicago, IL, Estados Unidos', enlace: 'https://convention.apa.org/2019-video' });
  assert.equal(r.texto, 'Evans, A. C., Jr., Garbarino, J., Bocanegra, E., Kinscherff, R. T. y Márquez-Greene, N. (2019, 8–11 de agosto). Gun violence: An event on the power of community [Ponencia]. APA 2019 Convention, Chicago, IL, Estados Unidos. https://convention.apa.org/2019-video');
  assert.equal(r.cita.parentetica, '(Evans et al., 2019)');
  assert.equal(txt('ponencia', { autores: 'A, B.', anio: '2020', mes: '11', titulo: 'T', modalidad: 'Póster', congreso: 'Jornadas' }), 'A, B. (2020, noviembre). T [Póster]. Jornadas.');
  assert.match(avisos('ponencia', { autores: 'A, B.', anio: '2020', titulo: 'T' }), /congreso.*ciudad.*fecha/);
});

test('película y video de YouTube (apastyle: Forman, 1975; Harvard University, 2019)', () => {
  assert.equal(txt('pelicula', { autores: 'Forman, Milos', anio: '1975', titulo: 'One flew over the cuckoo\'s nest', productora: 'United Artists' }),
    'Forman, M. (Director). (1975). One flew over the cuckoo\'s nest [Película]. United Artists.');
  assert.equal(txt('pelicula', { autores: 'Martel, Lucrecia', genero: 'a', anio: '2001', titulo: 'La ciénaga', productora: '4K Films; Wanda Visión' }),
    'Martel, L. (Directora). (2001). La ciénaga [Película]. 4K Films; Wanda Visión.');
  assert.equal(txt('pelicula', { autores: 'Coen, Joel\nCoen, Ethan', anio: '1996', titulo: 'Fargo', productora: 'PolyGram' }), 'Coen, J. y Coen, E. (Directores). (1996). Fargo [Película]. PolyGram.');
  assert.equal(txt('pelicula', { autores: 'A, B.\nC, D.', genero: 'a', anio: '1996', titulo: 'F', productora: 'P' }), 'A, B. y C, D. (Directoras). (1996). F [Película]. P.');
  assert.match(avisos('pelicula', { anio: '1996', titulo: 'F' }), /dirigió.*productora/);
  const v = ref('video', { autores: 'Harvard University', anio: '2019', mes: '8', dia: '28', titulo: 'Soft robotic gripper for jellyfish', enlace: 'https://www.youtube.com/watch?v=guRoWTYfxMs' });
  assert.equal(v.texto, 'Harvard University. (2019, 28 de agosto). Soft robotic gripper for jellyfish [Video]. YouTube. https://www.youtube.com/watch?v=guRoWTYfxMs');
  assert.equal(v.html.includes('<i>Soft robotic gripper for jellyfish</i> [Video]'), true);
  assert.equal(txt('video', { autores: 'Pigna, Felipe', canal: 'FelipePignaOK', anio: '2020', titulo: '¿Quién fue Belgrano?', enlace: 'https://youtu.be/x' }),
    'Pigna, F. [FelipePignaOK]. (2020). ¿Quién fue Belgrano? [Video]. YouTube. https://youtu.be/x');
  assert.match(avisos('video', { anio: '2020', titulo: 'T' }), /subió.*URL/);
});

test('legislación argentina: ley con número, fecha y Boletín Oficial', () => {
  const r = ref('ley', { norma: 'Ley', nro: '11723', anio: '1933', titulo: 'Régimen legal de la propiedad intelectual', mes: '9', dia: '30', boletin: '11799', enlace: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42755/texact.htm' });
  assert.equal(r.texto, 'Ley 11.723 de 1933. Régimen legal de la propiedad intelectual. 30 de septiembre de 1933. Boletín Oficial N.º 11.799. https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42755/texact.htm');
  assert.deepEqual([r.cita.parentetica, r.cita.narrativa], ['(Ley 11.723, 1933)', 'Ley 11.723 (1933)']);
  assert.equal(txt('ley', { norma: 'Decreto', nro: '1234/2020', anio: '2020', titulo: 'T', mes: '1', boletin: 'N.º 34.000' }), 'Decreto 1234/2020 de 2020. T. enero de 2020. Boletín Oficial N.º 34.000.');
  const vacia = ref('ley', {});
  assert.equal(vacia.texto, 'Ley [número] de [año].');
  assert.match(vacia.avisos.map(a => a.t).join(' '), /número.*año.*fecha.*Boletín/);
});

test('comunicación personal: solo cita (APA 7, § 8.9)', () => {
  const r = ref('comunicacion', { autores: 'Robinson, E.', anio: '2019', mes: '1', dia: '4' });
  assert.equal(r.sinReferencia, true);
  assert.equal(r.texto, '');
  assert.deepEqual([r.cita.parentetica, r.cita.narrativa], ['(E. Robinson, comunicación personal, 4 de enero de 2019)', 'E. Robinson (comunicación personal, 4 de enero de 2019)']);
  const s = ref('comunicacion', { anio: '2019', mes: '3' });
  assert.equal(s.cita.parentetica, '(Persona, comunicación personal, marzo de 2019)');
  assert.match(s.avisos.map(a => a.t).join(' '), /persona.*fecha completa/);
  assert.equal(ref('comunicacion', {}).cita.narrativa, 'Persona (comunicación personal, s. f.)');
});

test('autores: iniciales, guiones, partículas, sufijos e institución con sigla', () => {
  assert.equal(B.autor('García Márquez, Gabriel José').ref, 'García Márquez, G. J.');
  assert.equal(B.autor('Sartre, Jean-Paul').ref, 'Sartre, J.-P.');
  assert.equal(B.autor('Helmholtz, Hermann Ludwig Ferdinand von').ref, 'Helmholtz, H. L. F. von');
  assert.equal(B.autor('Helmholtz, Hermann von').ini, 'H. von Helmholtz');
  assert.equal(B.autor('van Dijk, Teun A.').ref, 'van Dijk, T. A.');
  assert.equal(B.autor('King, Martin Luther, jr').ref, 'King, M. L., Jr.');
  assert.equal(B.autor('Platón').grupo, true);
  assert.equal(B.autor('Borges,').ref, 'Borges');
  const oms = B.autor('Organización Mundial de la Salud [OMS]');
  assert.deepEqual([oms.ref, oms.abrev, oms.persona], ['Organización Mundial de la Salud', 'OMS', false]);
  assert.equal(B.autores('A, B.; C, D.').length, 2);
  // Un nombre de persona sin coma se avisa.
  assert.match(avisos('libro', { autores: 'Gabriel García Márquez', anio: '1967', titulo: 'Cien años de soledad', editorial: 'Sudamericana' }), /autor institucional/);
  assert.doesNotMatch(avisos('libro', { autores: 'Universidad de Buenos Aires', anio: '1967', titulo: 'T', editorial: 'E' }), /autor institucional/);
});

test('cantidad de autores: uno, dos, de tres a veinte y más de veinte (apastyle: Kalnay et al., 1996)', () => {
  const nombres = n => Array.from({ length: n }, (_, i) => `Autor${String.fromCharCode(65 + i)}, ${String.fromCharCode(65 + i)}.`).join('\n');
  const r20 = ref('libro', { autores: nombres(20), anio: '2000', titulo: 'T', editorial: 'E' });
  assert.match(r20.texto, /AutorS, S\. y AutorT, T\. \(2000\)/);
  const r21 = ref('libro', { autores: nombres(21), anio: '2000', titulo: 'T', editorial: 'E' });
  assert.match(r21.texto, /AutorS, S\., … AutorU, U\. \(2000\)/);
  assert.doesNotMatch(r21.texto, /AutorT/);
  assert.equal(r21.cita.parentetica, '(AutorA et al., 2000)');
  assert.match(r21.avisos.map(a => a.t).join(' '), /diecinueve/);
});

test('citas: institución con sigla, dos autores con sigla, sin autor y página de la cita textual', () => {
  const r = ref('web', { autores: 'National Institute of Mental Health [NIMH]', anio: '2020', titulo: 'Depression', enlace: 'https://x' });
  assert.deepEqual([r.cita.parentetica, r.cita.narrativa], ['(National Institute of Mental Health [NIMH], 2020)', 'National Institute of Mental Health (NIMH, 2020)']);
  assert.deepEqual([r.cita.luego.parentetica, r.cita.luego.narrativa], ['(NIMH, 2020)', 'NIMH (2020)']);
  const dos = ref('libro', { autores: 'Organización Mundial de la Salud [OMS]\nPérez, J.', anio: '2020', titulo: 'T', editorial: 'E', pagCita: '45-46' });
  assert.deepEqual([dos.cita.parentetica, dos.cita.narrativa], ['(Organización Mundial de la Salud [OMS] y Pérez, 2020, pp. 45–46)', 'Organización Mundial de la Salud y Pérez (2020) (pp. 45–46)']);
  assert.equal(dos.cita.luego.parentetica, '(OMS y Pérez, 2020, pp. 45–46)');
  assert.equal(dos.cita.luego.narrativa, 'OMS y Pérez (2020) (pp. 45–46)');
  // Sin autor: el título pasa adelante (APA 7, § 9.12); en la cita, en cursiva o entre comillas, sin el subtítulo (§ 8.14).
  const dicc = ref('libro', { titulo: 'Merriam-Webster\'s collegiate dictionary', edicion: '11', anio: '2003', editorial: 'Merriam-Webster' });
  assert.equal(dicc.texto, 'Merriam-Webster\'s collegiate dictionary (11.ª ed.). (2003). Merriam-Webster.');
  assert.equal(dicc.cita.cursiva, 'Merriam-Webster\'s collegiate dictionary');
  const nota = ref('diario', { anio: '2021', mes: '6', dia: '1', titulo: 'La feria del libro vuelve: qué hay que saber', diario: 'Clarín', enlace: 'https://x', pagCita: '3' });
  assert.equal(nota.texto, 'La feria del libro vuelve: qué hay que saber. (2021, 1 de junio). Clarín. https://x');
  assert.deepEqual([nota.cita.parentetica, nota.cita.narrativa], ['(“La feria del libro vuelve”, 2021, p. 3)', '“La feria del libro vuelve” (2021) (p. 3)']);
  assert.match(nota.avisos.map(a => a.t).join(' '), /Sin autor/);
  assert.equal(txt('capitulo', { anio: '2000', titulo: 'C', editores: 'A, B.', libro: 'L', paginas: '1-2', editorial: 'E' }), 'C. (2000). En B. A (Ed.), L (pp. 1–2). E.');
  assert.equal(txt('articulo', { anio: '2000', titulo: 'C', revista: 'R', volumen: '1', paginas: '1' }), 'C. (2000). R, 1, 1.');
  assert.equal(txt('web', { titulo: 'W', sitio: 'S', enlace: 'https://x' }), 'W. (s. f.). S. https://x');
  assert.equal(txt('tesis', { titulo: 'T', anio: '2000', institucion: 'U' }), 'T [Tesis de doctorado inédita]. (2000). U.');
  assert.equal(txt('ponencia', { titulo: 'T', anio: '2000', congreso: 'C', lugar: 'L' }), 'T [Ponencia]. (2000). C, L.');
  assert.equal(txt('pelicula', { titulo: 'T', anio: '2000', productora: 'P' }), 'T [Película]. (2000). P.');
  assert.equal(txt('video', { titulo: 'T', anio: '2000', plataforma: 'Vimeo', formato: 'Pódcast', enlace: 'https://x' }), 'T [Pódcast]. (2000). Vimeo. https://x');
  assert.equal(ref('libro', {}).cita.parentetica, '([título], s. f.)');
});

test('años: s. f., en prensa, letras y avisos', () => {
  assert.equal(txt('libro', { autores: 'A, B.', anio: 'en prensa', titulo: 'T', editorial: 'E' }), 'A, B. (en prensa). T. E.');
  assert.equal(txt('libro', { autores: 'A, B.', anio: 's.f.', titulo: 'T', editorial: 'E' }), 'A, B. (s. f.). T. E.');
  assert.equal(ref('libro', { autores: 'A, B.', titulo: 'T', editorial: 'E' }, 'b').cita.parentetica, '(A, s. f.-b)');
  assert.equal(ref('web', { autores: 'A, B.', anio: '2020', mes: '2', titulo: 'T', enlace: 'x' }, 'a').texto, 'A, B. (2020a, febrero). T. x');
  assert.match(avisos('libro', { autores: 'A, B.', anio: '20', titulo: 'T', editorial: 'E' }), /cuatro cifras/);
  assert.match(avisos('libro', { autores: 'A, B.', anio: '2000' }), /título.*editorial/);
  // La editorial que es el mismo autor institucional no se repite (APA 7, § 9.29).
  assert.equal(txt('libro', { autores: 'American Psychological Association', anio: '2020', titulo: 'Publication manual of the American Psychological Association', edicion: '7', editorial: 'American Psychological Association', enlace: 'https://doi.org/10.1037/0000165-000' }),
    'American Psychological Association. (2020). Publication manual of the American Psychological Association (7.ª ed.). https://doi.org/10.1037/0000165-000');
});

test('lista: orden letra por letra, nada antes que algo, autor solo primero, años y letras (APA 7, §§ 9.44-9.47)', () => {
  const L = B.lista([
    { id: 1, tipo: 'libro', datos: { autores: 'Browning, A. R.', anio: '2010', titulo: 'X', editorial: 'E' } },
    { id: 2, tipo: 'libro', datos: { autores: 'Brown, J. R.', anio: '2010', titulo: 'X', editorial: 'E' } },
    { id: 3, tipo: 'libro', datos: { autores: 'Singh, Y.\nBhalla, A.', anio: '2010', titulo: 'X', editorial: 'E' } },
    { id: 4, tipo: 'libro', datos: { autores: 'Singh, Y.', anio: '2016', titulo: 'X', editorial: 'E' } },
    { id: 5, tipo: 'libro', datos: { autores: 'Judd, C.', anio: '2020', titulo: 'La zeta', editorial: 'E' } },
    { id: 6, tipo: 'libro', datos: { autores: 'Judd, C.', anio: '2020', titulo: 'El alfa', editorial: 'E' } },
    { id: 7, tipo: 'libro', datos: { autores: 'Judd, C.', titulo: 'Sin fecha', editorial: 'E' } },
    { id: 8, tipo: 'libro', datos: { autores: 'Judd, C.', anio: 'en prensa', titulo: 'Futuro', editorial: 'E' } },
    { id: 9, tipo: 'libro', datos: { autores: 'Muñoz, A.', anio: '2020', titulo: 'x', editorial: 'E' } },
    { id: 10, tipo: 'libro', datos: { autores: 'Munoz, B.', anio: '2020', titulo: 'x', editorial: 'E' } },
    { id: 11, tipo: 'articulo', datos: { anio: '2001', titulo: 'El manual de estilo', revista: 'R', volumen: '1', paginas: '1' } },
    { id: 12, tipo: 'comunicacion', datos: { autores: 'X, Y.' } },
    { id: 13, tipo: 'ley', datos: { nro: '26061', anio: '2005' } },
    { id: 14, tipo: 'libro', datos: { autores: 'Singh, Y.', anio: '2016', titulo: 'X', editorial: 'E', rol: 'ed' } },
  ]);
  assert.deepEqual(L.map(r => r.id), [2, 1, 7, 6, 5, 8, 13, 11, 10, 9, 4, 14, 3]);
  assert.deepEqual(L.filter(r => r.letra).map(r => r.cita.parentetica), ['(Judd, 2020a)', '(Judd, 2020b)', '(Singh, 2016a)', '(Singh, 2016b)']);
  assert.equal(L[3].texto, 'Judd, C. (2020a). El alfa. E.');
  assert.equal(B.lista().length, 0);
  // Mismo autor, mismo año y mismo título (copia): las letras siguen.
  const dup = B.lista(Array.from({ length: 27 }, (_, i) => ({ id: i, tipo: 'libro', datos: { autores: 'A, B.', anio: '2000', titulo: 'T', editorial: 'E' } })));
  assert.equal(dup[26].letra, '27');
  const c = B.copia(L.slice(0, 2));
  assert.equal(c.texto, 'Brown, J. R. (2010). X. E.\nBrowning, A. R. (2010). X. E.');
  assert.match(c.html, /text-indent:-1\.27cm[^>]*>Brown, J\. R\. \(2010\)\. <i>X<\/i>\. E\.<\/p>/);
  assert.equal(B.compara(L[0], L[0]), 0);
});

test('el formulario: cada tipo tiene campos conocidos y los escapes del HTML', () => {
  for (const t of B.TIPOS) for (const c of t.campos) assert.ok(B.CAMPOS[Array.isArray(c) ? c[0] : c], t.id + ': ' + c);
  assert.equal(B.TIPOS.length, 11);
  assert.equal(B.MESES[11], 'diciembre');
  assert.equal(ref('libro', { autores: 'A <b>, B.', anio: '2000', titulo: 'T & <i>', editorial: 'E' }).html, 'A &lt;b&gt;, B. (2000). <i>T &amp; &lt;i&gt;</i>. E.');
  assert.equal(ref('nada', { autores: 'A, B.', anio: '2000', titulo: 'T', editorial: 'E' }).texto, 'A, B. (2000). T. E.');
});
