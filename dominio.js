// ¿Está en dominio público? Calcula desde cuándo una obra se puede usar sin permiso, país por país, con la regla y el artículo.
// Sin DOM: lo usa dominio-ui.js y lo prueba tools/pruebas/dominio.test.js. Orientativo: no es asesoramiento legal.
//   Dominio.calcular(d)        d = { pais, tipo, muerte, vive, publicacion, identificado, origen, traductorMuerte, traductorVive, publicacionTrad, hoy }
//   Dominio.fna(pvp, tirada, clase)   lo que se paga al Fondo Nacional de las Artes por una edición argentina (Res. FNA 15.850/77, rubro 12.1)
// Cada plazo se leyó en el texto de la ley (diciembre de 2026): InfoLEG, IMPO, BCN, BOE, Planalto, EUR-Lex, OMPI (WIPO Lex) y el
// U.S. Code. Lo que no se pudo verificar en una fuente primaria no se calcula: queda como «sin dato» y se pide chequear la ley.
// Cuenta de los plazos: «enero» = desde el 1.º de enero del año siguiente al hecho (muerte o publicación) más los años del plazo;
// «dia» = la ley cuenta desde el hecho mismo, así que la obra se libera en el aniversario, durante el año que se informa.
const Dominio = (() => {
  const TIPOS = [
    ['autor', 'Obra de un autor conocido'], ['colaboracion', 'Obra en colaboración'], ['anonima', 'Anónima o con seudónimo'],
    ['postuma', 'Obra póstuma'], ['colectiva', 'Obra colectiva o de una persona jurídica'], ['foto', 'Fotografía'],
    ['cine', 'Obra cinematográfica'], ['traduccion', 'Traducción']
  ];

  const F = {
    l11723: ['Ley 11.723 (texto actualizado, InfoLEG)', 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42755/texact.htm'],
    l24870: ['Ley 24.870 (InfoLEG)', 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/45000-49999/45758/norma.htm'],
    dl1224: ['Decreto-Ley 1224/58 (OMPI, WIPO Lex)', 'https://www.wipo.int/wipolex/es/text/224750'],
    d6255: ['Decreto 6255/58 (OMPI, WIPO Lex)', 'https://www.wipo.int/wipolex/es/text/479650'],
    r15850: ['Res. FNA 15.850/77, t. o. con la Res. 662/2022', 'https://www.argentina.gob.ar/sites/default/files/2023/02/resolucion-ndeg-15.850-77-y-modificatorias-y-complementarias.pdf'],
    uy: ['Ley 9.739 (IMPO)', 'https://www.impo.com.uy/bases/leyes/9739-1937'],
    uy19857: ['Ley 19.857 (IMPO)', 'https://www.impo.com.uy/bases/leyes/19857-2019'],
    cl: ['Ley 17.336 (BCN, Ley Chile)', 'https://www.bcn.cl/leychile/navegar?idNorma=28933'],
    mx: ['Ley Federal del Derecho de Autor, reforma DOF 14-05-2026 (OMPI, WIPO Lex)', 'https://www.wipo.int/wipolex/es/legislation/details/23966'],
    es: ['Texto refundido de la Ley de Propiedad Intelectual (BOE)', 'https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930'],
    co: ['Ley 23 de 1982, con la Ley 1915 de 2018 (OMPI, WIPO Lex)', 'https://www.wipo.int/wipolex/es/legislation/details/21317'],
    pe: ['Decreto Legislativo 822 (OMPI, WIPO Lex)', 'https://www.wipo.int/wipolex/es/legislation/details/23888'],
    br: ['Lei 9.610/1998 (Planalto)', 'https://www.planalto.gov.br/ccivil_03/leis/l9610.htm'],
    us: ['17 U.S.C. §§ 302 y 304 (LII, Cornell)', 'https://www.law.cornell.edu/uscode/text/17/302'],
    usTabla: ['Copyright Term and the Public Domain (Cornell University Library)', 'https://guides.library.cornell.edu/copyright/publicdomain'],
    ue: ['Directiva 2006/116/CE (EUR-Lex)', 'https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:32006L0116'],
    berna: ['Convenio de Berna, Acta de París 1971 (OMPI)', 'https://www.wipo.int/wipolex/es/text/283700']
  };
  const fuente = k => ({ t: F[k][0], url: F[k][1] });

  // Reglas por país y tipo de obra. base: de qué fecha se cuenta; n: años; cuenta: enero | dia.
  // Un texto en lugar de la regla = no se puede calcular (sin dato verificado, o la ley no da un plazo).
  const R = (base, n, cuenta, art, texto, notas) => ({ base, n, cuenta, art, texto, notas: notas || [] });
  const SIN = t => ({ sin: t });
  const SIN_FOTO_CINE = 'No encontré en esta ley un plazo propio para este tipo de obra que haya podido verificar. Revisá el texto de la ley o consultá a un profesional.';

  const PAISES = {
    ar: {
      t: 'Argentina', ley: 'Ley 11.723', fuentes: ['l11723', 'l24870'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'Ley 11.723, art. 5', 'Toda la vida del autor y 70 años más, contados desde el 1.º de enero del año siguiente al de su muerte.'),
        colaboracion: R('muerte', 70, 'enero', 'Ley 11.723, art. 5 (2.º párrafo)', 'En las obras en colaboración, los 70 años se cuentan desde el 1.º de enero del año siguiente al de la muerte del último colaborador.',
          ['No toda obra con varios autores es «en colaboración»: lo es cuando la propiedad no puede dividirse sin alterar la obra. En una canción, la música y la letra son dos obras distintas (art. 17).']),
        postuma: R('muerte', 70, 'enero', 'Ley 11.723, arts. 5 y 7', 'Para las obras póstumas, los 70 años corren desde el 1.º de enero del año siguiente al de la muerte del autor, igual que para las demás.',
          ['Póstuma es la obra que no se publicó en vida del autor, o la que dejó tan corregida o aumentada que vale como obra nueva (art. 7).']),
        anonima: SIN('La ley no fija un plazo propio para la obra anónima o seudónima de una persona: mientras el autor no se dé a conocer, el editor ejerce sus derechos (art. 3), y el plazo es el del art. 5, que se cuenta desde la muerte del autor. Si sabés quién es, marcalo y cargá el año de su muerte. Si la obra anónima pertenece a una institución o a una persona jurídica, elegí «Obra colectiva o de una persona jurídica» (art. 8).'),
        colectiva: R('publicacion', 50, 'dia', 'Ley 11.723, art. 8', 'Las obras anónimas que pertenecen a instituciones, corporaciones o personas jurídicas están protegidas 50 años contados desde su publicación.',
          ['En una compilación colectiva, los colaboradores anónimos no conservan derechos sobre su contribución de encargo y los representa el editor (art. 16). Si los autores están identificados, cada aporte sigue la regla general.']),
        foto: R('publicacion', 20, 'dia', 'Ley 11.723, art. 34 (1.er párrafo)', 'Las obras fotográficas están protegidas 20 años desde la fecha de su primera publicación.',
          ['Para publicar un retrato no hace falta el consentimiento de la persona retratada pasados 20 años de su muerte (art. 35): es otro permiso, aparte del derecho de autor de quien sacó la foto.']),
        cine: R('muerte', 50, 'dia', 'Ley 11.723, art. 34 (2.º párrafo)', 'Las obras cinematográficas están protegidas 50 años desde la muerte del último de los colaboradores del art. 20: el autor del argumento, el productor y el director (y el compositor, si es una obra musical).',
          ['Las películas que habían pasado al dominio público antes de cumplirse ese plazo volvieron al dominio privado, sin perjuicio del uso lícito de las copias hecho mientras estuvieron libres (art. 34 bis, Ley 25.006).'])
      },
      comparacion: { aplica: true, art: 'Ley 11.723, art. 15', texto: 'La protección que la ley argentina da a los autores extranjeros no puede durar más que la que reconocen las leyes del país donde se publicó la obra (art. 15).' }
    },
    uy: {
      t: 'Uruguay', ley: 'Ley 9.739', fuentes: ['uy', 'uy19857'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'Ley 9.739, arts. 14 y 17; plazo de la Ley 19.857', 'Toda la vida del autor y 70 años desde su muerte, contados desde el 1.º de enero del año siguiente. La Ley 19.857 (2019) llevó el plazo a 70 años.'),
        colaboracion: R('muerte', 70, 'enero', 'Ley 9.739, art. 15; Ley 19.857', 'En las obras en colaboración, el plazo se cuenta desde la muerte del último coautor.'),
        postuma: R('muerte', 70, 'enero', 'Ley 9.739, art. 14; Ley 19.857', 'Para las obras póstumas, el plazo corre desde la muerte del autor.'),
        anonima: R('publicacion', 70, 'enero', 'Ley 9.739, art. 17; Ley 19.857', 'Las obras anónimas o seudónimas están protegidas 70 años desde que se hicieron lícitamente accesibles al público. Si el autor se da a conocer, rige el plazo general.'),
        colectiva: R('publicacion', 70, 'enero', 'Ley 9.739, art. 17; Ley 19.857', 'En las obras colectivas, el derecho se extingue a los 70 años de su primera publicación.'),
        foto: SIN(SIN_FOTO_CINE), cine: SIN(SIN_FOTO_CINE)
      }
    },
    cl: {
      t: 'Chile', ley: 'Ley 17.336', fuentes: ['cl'],
      reglas: {
        autor: R('muerte', 70, 'dia', 'Ley 17.336, art. 10', 'Toda la vida del autor y 70 años más, contados desde la fecha de su fallecimiento (Ley 19.914, de 2003).'),
        colaboracion: R('muerte', 70, 'dia', 'Ley 17.336, art. 12', 'En las obras en colaboración, los 70 años corren desde la muerte del último coautor.'),
        postuma: R('muerte', 70, 'dia', 'Ley 17.336, art. 10', 'La ley no tiene un plazo aparte para las obras póstumas: rige el general, 70 años desde la muerte del autor.'),
        anonima: R('publicacion', 70, 'dia', 'Ley 17.336, art. 13', 'La obra anónima o seudónima está protegida 70 años desde su primera publicación. Si antes el autor se da a conocer, rige el art. 10.'),
        colectiva: R('publicacion', 70, 'dia', 'Ley 17.336, art. 10 (2.º inciso)', 'Si la obra la hicieron empleados de una persona jurídica que es la titular, la protección es de 70 años desde la primera publicación.'),
        foto: R('muerte', 70, 'dia', 'Ley 17.336, arts. 3 y 10', 'La fotografía es una obra protegida (art. 3) y la ley no le da un plazo propio: rige el general, 70 años desde la muerte del autor.'),
        cine: SIN('En Chile el derecho de autor de la obra cinematográfica corresponde al productor (art. 25) y no encontré un plazo propio verificable. Revisá el texto de la ley.')
      }
    },
    mx: {
      t: 'México', ley: 'Ley Federal del Derecho de Autor', fuentes: ['mx'],
      reglas: {
        autor: R('muerte', 100, 'dia', 'LFDA, art. 29, fracción I', 'La vida del autor y, a partir de su muerte, cien años más (reforma de 2003).',
          ['La reforma de 2003 (DOF 23-07-2003) llevó el plazo a 100 años. Si el autor murió hace mucho, chequeá qué plazo regía cuando la obra pudo haber pasado al dominio público.']),
        colaboracion: R('muerte', 100, 'dia', 'LFDA, art. 29, fracción I', 'Si la obra pertenece a varios coautores, los cien años se cuentan desde la muerte del último.'),
        postuma: R('muerte', 100, 'dia', 'LFDA, art. 29, fracción I', 'Rige el plazo general: cien años desde la muerte del autor.'),
        anonima: SIN('Es libre el uso de la obra de un autor anónimo mientras no se dé a conocer o no haya un titular de los derechos identificado (LFDA, art. 153). Si el autor se conoce, marcalo y cargá el año de su muerte.'),
        colectiva: SIN(SIN_FOTO_CINE), foto: SIN(SIN_FOTO_CINE), cine: SIN(SIN_FOTO_CINE)
      }
    },
    es: {
      t: 'España', ley: 'Ley de Propiedad Intelectual (texto refundido de 1996)', fuentes: ['es'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'TRLPI, arts. 26 y 30', 'Toda la vida del autor y 70 años después de su muerte, contados desde el 1.º de enero del año siguiente.'),
        colaboracion: R('muerte', 70, 'enero', 'TRLPI, arts. 28.1 y 30', 'En las obras en colaboración, 70 años desde la muerte del último coautor superviviente.'),
        postuma: R('muerte', 70, 'enero', 'TRLPI, arts. 26 y 30', 'Rige el plazo general: 70 años desde la muerte del autor.'),
        anonima: R('publicacion', 70, 'enero', 'TRLPI, arts. 27.1 y 30', 'Las obras anónimas o seudónimas están protegidas 70 años desde su divulgación lícita, contados desde el 1.º de enero del año siguiente.'),
        colectiva: R('publicacion', 70, 'enero', 'TRLPI, arts. 28.2 y 30', 'Las obras colectivas están protegidas 70 años desde su divulgación lícita.'),
        foto: R('muerte', 70, 'enero', 'TRLPI, arts. 26 y 30', 'La obra fotográfica sigue el plazo general.',
          ['Si es una «mera fotografía» (una foto que no llega a ser obra original), el derecho dura 25 años (TRLPI, art. 128).']),
        cine: SIN(SIN_FOTO_CINE)
      },
      comparacion: { aplica: 'ue', art: 'TRLPI, art. 199.4', texto: 'Si el país de origen de la obra está fuera de la Unión Europea y el autor no es ciudadano de la UE, el plazo es el del país de origen, sin pasar nunca el de la ley española (art. 199.4).' }
    },
    co: {
      t: 'Colombia', ley: 'Ley 23 de 1982', fuentes: ['co'],
      reglas: {
        autor: R('muerte', 80, 'dia', 'Ley 23 de 1982, art. 21', 'Durante la vida del autor y, después de su muerte, por 80 años.',
          ['Si el autor no dejó herederos ni causahabientes, la obra es de dominio público desde su muerte (art. 23).']),
        colaboracion: R('muerte', 80, 'dia', 'Ley 23 de 1982, art. 21', 'En una colaboración debidamente establecida, los 80 años se cuentan desde la muerte del último coautor.'),
        postuma: R('muerte', 80, 'dia', 'Ley 23 de 1982, art. 21', 'Rige el plazo general: 80 años desde la muerte del autor.'),
        anonima: R('publicacion', 80, 'enero', 'Ley 23 de 1982, arts. 25 y 28', 'Las obras anónimas están protegidas 80 años desde su publicación, a favor del editor; el plazo termina el 31 de diciembre del año que corresponde (art. 28).'),
        colectiva: R('publicacion', 70, 'enero', 'Ley 23 de 1982, art. 27 (Ley 1915 de 2018)', 'Si el titular es una persona jurídica, el plazo es de 70 años desde el final del año calendario de la primera publicación autorizada.',
          ['Las compilaciones, diccionarios, enciclopedias y otras obras colectivas cuyo titular no es una persona jurídica están protegidas 80 años desde la publicación, a favor de sus directores (art. 24).']),
        foto: R('muerte', 80, 'dia', 'Ley 23 de 1982, art. 21', 'La ley no le da a la fotografía un plazo propio: rige el general.'),
        cine: R('publicacion', 80, 'enero', 'Ley 23 de 1982, arts. 26 y 28', 'Las obras cinematográficas están protegidas 80 años desde su primera comunicación al público. Si el titular es una persona jurídica, rige el art. 27 (70 años).')
      }
    },
    pe: {
      t: 'Perú', ley: 'Decreto Legislativo 822', fuentes: ['pe'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'D. Leg. 822, arts. 52 y 56', 'Toda la vida del autor y 70 años después de su muerte, contados desde el 1.º de enero del año siguiente.'),
        colaboracion: R('muerte', 70, 'enero', 'D. Leg. 822, arts. 52 y 56', 'En las obras en colaboración, el plazo se cuenta desde la muerte del último coautor.'),
        postuma: R('muerte', 70, 'enero', 'D. Leg. 822, arts. 52 y 56', 'Rige el plazo general: 70 años desde la muerte del autor.'),
        anonima: R('publicacion', 70, 'enero', 'D. Leg. 822, arts. 53 y 56', 'En las obras anónimas y seudónimas, 70 años desde su divulgación, salvo que antes el autor revele su identidad.'),
        colectiva: R('publicacion', 70, 'enero', 'D. Leg. 822, arts. 54 y 56', 'En las obras colectivas, el derecho se extingue a los 70 años de su primera publicación.'),
        foto: R('muerte', 70, 'enero', 'D. Leg. 822, arts. 52 y 56', 'La ley no le da a la fotografía un plazo propio: rige el general.'),
        cine: R('publicacion', 70, 'enero', 'D. Leg. 822, arts. 54 y 56', 'En las obras audiovisuales, el derecho se extingue a los 70 años de su primera publicación.')
      },
      comparacion: { aplica: false, art: 'D. Leg. 822, art. 52', texto: 'Perú da el mismo plazo cualquiera que sea el país de origen de la obra (art. 52): no compara plazos.' }
    },
    br: {
      t: 'Brasil', ley: 'Lei 9.610/1998', fuentes: ['br'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'Lei 9.610, art. 41', 'Setenta años contados desde el 1.º de enero del año siguiente al de la muerte del autor.'),
        colaboracion: R('muerte', 70, 'enero', 'Lei 9.610, art. 42', 'En la coautoría indivisible, el plazo se cuenta desde la muerte del último coautor.'),
        postuma: R('muerte', 70, 'enero', 'Lei 9.610, art. 41 (párrafo único)', 'A las obras póstumas se les aplica el mismo plazo.'),
        anonima: R('publicacion', 70, 'enero', 'Lei 9.610, art. 43', 'Las obras anónimas o seudónimas están protegidas 70 años desde el 1.º de enero del año siguiente al de su primera publicación.'),
        colectiva: SIN(SIN_FOTO_CINE),
        foto: R('publicacion', 70, 'enero', 'Lei 9.610, art. 44', 'Las obras fotográficas están protegidas 70 años desde el 1.º de enero del año siguiente al de su divulgación.'),
        cine: R('publicacion', 70, 'enero', 'Lei 9.610, art. 44', 'Las obras audiovisuales están protegidas 70 años desde el 1.º de enero del año siguiente al de su divulgación.')
      }
    },
    us: { t: 'Estados Unidos', ley: '17 U.S.C.', fuentes: ['us', 'usTabla'] },
    ue: {
      t: 'Unión Europea', ley: 'Directiva 2006/116/CE', fuentes: ['ue'],
      reglas: {
        autor: R('muerte', 70, 'enero', 'Directiva 2006/116/CE, arts. 1.1 y 8', 'La vida del autor y 70 años después de su muerte, contados desde el 1.º de enero del año siguiente.'),
        colaboracion: R('muerte', 70, 'enero', 'Directiva 2006/116/CE, arts. 1.2 y 8', 'En las obras en colaboración, 70 años desde la muerte del último coautor superviviente.'),
        postuma: R('muerte', 70, 'enero', 'Directiva 2006/116/CE, arts. 1.1 y 8', 'Rige el plazo general.',
          ['Quien publica por primera vez una obra inédita cuyo plazo ya venció obtiene 25 años de derechos sobre esa publicación (art. 4).']),
        anonima: R('publicacion', 70, 'enero', 'Directiva 2006/116/CE, arts. 1.3 y 8', 'Las obras anónimas o seudónimas están protegidas 70 años desde que se hicieron lícitamente accesibles al público.'),
        colectiva: R('publicacion', 70, 'enero', 'Directiva 2006/116/CE, arts. 1.4, 1.3 y 8', 'Las obras colectivas o con una persona jurídica como titular siguen la regla de las anónimas: 70 años desde que se hicieron accesibles al público.'),
        foto: R('muerte', 70, 'enero', 'Directiva 2006/116/CE, arts. 6 y 1', 'Las fotografías que son creaciones originales del autor siguen el plazo general.'),
        cine: R('muerte', 70, 'enero', 'Directiva 2006/116/CE, arts. 2.2 y 8', 'Las obras cinematográficas están protegidas 70 años desde la muerte del último de estos: el director principal, el autor del guion, el de los diálogos y el compositor de la música hecha para la obra.')
      },
      comparacion: { aplica: 'ue', art: 'Directiva 2006/116/CE, art. 7.1', texto: 'Si el país de origen de la obra no es de la Unión Europea y el autor no es ciudadano de la UE, la protección termina, como mucho, cuando termina en el país de origen (art. 7.1).' }
    }
  };
  const ORDEN = ['ar', 'uy', 'cl', 'mx', 'es', 'co', 'pe', 'br', 'us', 'ue'];
  const UE = new Set(['es', 'ue']);

  // Año de liberación: con «enero», el 1.º de enero de (hecho + n + 1); con «dia», durante el año (hecho + n), en el aniversario.
  const liberacion = (r, anio) => anio + r.n + (r.cuenta === 'enero' ? 1 : 0);
  const anioOk = (a, hoy) => Number.isInteger(a) && a >= 1 && a <= hoy;

  function estadoDe(desde, cuenta, hoy) {
    if (hoy > desde || (hoy === desde && cuenta === 'enero')) return 'libre';
    return hoy === desde ? 'depende' : 'protegida';
  }

  // Estados Unidos: por año de publicación (17 U.S.C. § 304 y tabla de Cornell) o, desde 1978 o si no se publicó, vida + 70 (§ 302).
  function reglaUS(tipo, d, hoy) {
    const pub = d.publicacion, an = tipo === 'anonima' || tipo === 'colectiva';
    if (anioOk(pub, hoy) && pub < 1978) {
      const desde = pub + 96;
      const notas = desde <= hoy ? [] : [pub <= 1963
        ? 'Las obras publicadas entre ' + (hoy - 95) + ' y 1963 solo siguen protegidas si se publicaron con aviso de copyright y se renovó el registro: si no, ya están en dominio público.'
        : 'Las obras publicadas entre 1964 y 1977 sin aviso de copyright están en dominio público.'];
      return { r: { base: 'publicacion', n: 95, cuenta: 'enero', art: '17 U.S.C. § 304', texto: `Las obras publicadas antes de 1978 están protegidas 95 años desde su publicación, hasta el 31 de diciembre del último año: hoy, todo lo publicado hasta ${hoy - 96} está en dominio público.`, notas }, anio: pub };
    }
    if (an) {
      if (!anioOk(pub, hoy)) return { falta: ['publicacion'] };
      return { r: { base: 'publicacion', n: 95, cuenta: 'enero', art: '17 U.S.C. § 302(c)', texto: 'Las obras anónimas, seudónimas y las hechas por encargo para una empresa (work made for hire) están protegidas 95 años desde su primera publicación o 120 desde su creación, lo que termine antes.', notas: ['Si sabés el año de creación y pasaron más de 120 años, la obra ya puede estar libre.'] }, anio: pub };
    }
    const notas = anioOk(pub, hoy) ? [] : ['Si la obra se publicó antes de 1978, el plazo depende del año de publicación: cargalo.'];
    const n = tipo === 'cine' ? 'Las películas siguen las mismas reglas que las demás obras.' : '';
    return { r: { base: 'muerte', n: 70, cuenta: 'enero', art: '17 U.S.C. § 302(a)', texto: `Las obras creadas desde 1978 (y las anteriores que no se publicaron) están protegidas toda la vida del autor y 70 años después de su muerte, hasta el 31 de diciembre del último año.${n ? ' ' + n : ''}`, notas } };
  }

  // Una obra en un país, sin comparar plazos.
  function uno(pais, tipoPedido, d, hoy) {
    const P = PAISES[pais], tipo = tipoPedido === 'anonima' && d.identificado ? 'autor' : tipoPedido;
    let r, base;
    if (pais === 'us') {
      const u = reglaUS(tipo, d, hoy);
      if (u.falta) return { estado: 'falta', pide: u.falta };
      r = u.r; base = u.anio;
    } else {
      r = P.reglas[tipo];
      if (r.sin) return { estado: 'sin-dato', texto: r.sin };
    }
    if (base === undefined) {
      if (r.base === 'muerte' && d.vive) return { estado: 'protegida', vive: true, regla: r };
      base = r.base === 'muerte' ? d.muerte : d.publicacion;
      if (!anioOk(base, hoy)) return { estado: 'falta', pide: [r.base], regla: r };
    }
    const desde = liberacion(r, base);
    return { estado: estadoDe(desde, r.cuenta, hoy), desde, cuenta: r.cuenta, faltan: Math.max(0, desde - hoy), regla: r };
  }

  // Notas que dependen de las fechas: obras que volvieron al dominio privado y los plazos viejos.
  function notasDe(pais, tipo, d, res) {
    const n = [];
    const m = d.muerte;
    const porMuerte = res.regla && res.regla.base === 'muerte' && Number.isInteger(m) && !d.vive;
    // Argentina: plazos anteriores más cortos (30 años desde 1933; 50 desde el Decreto-Ley 12.063/57): antes del 16/9/1997 solo habían vencido las de autores muertos hasta 1946.
    if (pais === 'ar' && porMuerte && tipo !== 'cine' && m >= 1927 && m <= 1946)
      n.push('Si con el plazo anterior a 1997 la obra ya había pasado al dominio público, volvió al dominio privado hasta cumplir los 70 años: la Ley 24.870 cambió el art. 84 para que esas obras «volverán automáticamente al dominio privado», sin perjuicio de los derechos de terceros sobre las reproducciones hechas mientras estuvieron libres. No alcanza con que una obra haya sido libre alguna vez: hay que hacer la cuenta con la ley de hoy.');
    if (pais === 'uy' && porMuerte && m >= 1950 && m <= 1968)
      n.push('Si con el plazo anterior (50 años) la obra ya estaba en dominio público, volvió al dominio privado: la Ley 19.857 (2019) dispone que esas obras volverán automáticamente, sin perjuicio de los derechos de terceros sobre las reproducciones ya hechas.');
    if (pais === 'us' && porMuerte && m < 1978 && Number.isInteger(d.publicacion) && d.publicacion >= 1978 && d.publicacion <= 2002)
      n.push('Obra creada antes de 1978 y publicada por primera vez entre 1978 y 2002: no pasa al dominio público antes del 1 de enero de 2048 (17 U.S.C. § 303(a)).');
    if (pais === 'es' && porMuerte && m === 1987)
      n.push('Si el autor murió antes del 7 de diciembre de 1987, el plazo es de 80 años, no de 70 (TRLPI, disposición transitoria 4.ª).');
    return n;
  }

  // España: autores muertos antes del 7 de diciembre de 1987, 80 años (DT 4.ª, Ley de 1879).
  function ajusteES(res, d, hoy) {
    if (!res.regla || res.regla.base !== 'muerte' || !Number.isInteger(d.muerte) || d.muerte >= 1987 || d.vive) return res;
    const r = Object.assign({}, res.regla, { n: 80, art: res.regla.art + '; disposición transitoria 4.ª',
      texto: res.regla.texto + ' Pero como el autor murió antes del 7 de diciembre de 1987, rige la ley de 1879: 80 años en lugar de 70.' });
    const desde = liberacion(r, d.muerte);
    return { estado: estadoDe(desde, r.cuenta, hoy), desde, cuenta: r.cuenta, faltan: Math.max(0, desde - hoy), regla: r };
  }

  function enPais(pais, tipo, d, hoy) {
    let res = uno(pais, tipo, d, hoy);
    if (pais === 'es') res = ajusteES(res, d, hoy);
    res.notas = (res.regla ? res.regla.notas.slice() : []).concat(notasDe(pais, tipo, d, res));
    return res;
  }

  // Comparación de plazos (Berna, art. 7.8): el país donde se pide la protección puede limitarla al plazo del país de origen.
  function comparar(pais, tipo, d, hoy, res) {
    const o = d.origen;
    if (!o || o === pais || !PAISES[o]) return null;
    const c = PAISES[pais].comparacion;
    const berna = 'El Convenio de Berna (art. 7.8) dice que el plazo es el del país donde se reclama la protección, pero que, salvo que su ley diga otra cosa, no puede pasar el del país de origen de la obra.';
    if (!c) return { aplica: null, texto: `${berna} No verifiqué cómo lo resuelve la ley de ${PAISES[pais].t}: chequealo antes de usar una obra extranjera.` };
    if (c.aplica === false) return { aplica: false, art: c.art, texto: c.texto };
    if (c.aplica === 'ue' && UE.has(o)) return { aplica: false, art: c.art, texto: c.texto + ' Acá el origen es de la Unión Europea, así que no se compara.' };
    const ro = enPais(o, tipo, d, hoy);
    const out = { aplica: true, art: c.art, texto: c.texto, origen: PAISES[o].t, origenId: o, res: ro };
    out.gana = ro.desde !== undefined && res.desde !== undefined && ro.desde < res.desde;
    return out;
  }

  function sumarFuentes(pais, comp) {
    const k = PAISES[pais].fuentes.slice();
    if (comp) { k.push('berna'); if (comp.origenId) PAISES[comp.origenId].fuentes.forEach(x => k.includes(x) || k.push(x)); }
    if (pais === 'ar') k.push('dl1224', 'd6255', 'r15850');
    return k.map(fuente);
  }

  function calcular(d) {
    const hoy = (d.hoy || new Date()).getFullYear();
    const pais = PAISES[d.pais] ? d.pais : 'ar';
    const tipo = TIPOS.some(t => t[0] === d.tipo) ? d.tipo : 'autor';
    let res;
    if (tipo === 'traduccion') {
      const orig = enPais(pais, 'autor', { muerte: d.muerte, vive: d.vive, publicacion: d.publicacion }, hoy);
      const trad = enPais(pais, 'autor', { muerte: d.traductorMuerte, vive: d.traductorVive, publicacion: d.publicacionTrad }, hoy);
      const ambos = [orig, trad];
      const falta = ambos.find(x => x.estado === 'falta' || x.estado === 'sin-dato');
      if (falta) res = { estado: falta.estado, pide: falta.pide, texto: falta.texto };
      else if (ambos.some(x => x.vive)) res = { estado: 'protegida', vive: true };
      else {
        const desde = Math.max(orig.desde, trad.desde), cuenta = (orig.desde >= trad.desde ? orig : trad).cuenta;
        res = { estado: estadoDe(desde, cuenta, hoy), desde, cuenta, faltan: Math.max(0, desde - hoy) };
      }
      res.partes = { original: orig, traduccion: trad };
      res.regla = Object.assign({}, orig.regla || trad.regla, {
        art: pais === 'ar' ? 'Ley 11.723, arts. 4, 5 y 24' : (orig.regla || trad.regla || {}).art,
        texto: 'Una traducción es una obra en sí misma: para editar una traducción ya hecha tienen que estar libres el original y la traducción. Si el original está libre, podés encargar una traducción nueva.' });
      res.notas = pais === 'ar' ? ['El traductor de una obra que ya está en dominio público solo es dueño de su versión y no puede oponerse a que otros la traduzcan de nuevo (art. 24).'] : [];
    } else res = enPais(pais, tipo, d, hoy);
    res.pais = pais; res.tipo = tipo; res.hoy = hoy;
    res.comparacion = tipo === 'traduccion' ? null : comparar(pais, tipo, d, hoy, res);
    if (res.comparacion && res.comparacion.gana) {
      const ro = res.comparacion.res;
      res.antes = { desde: res.desde, cuenta: res.cuenta };
      Object.assign(res, { estado: ro.estado, desde: ro.desde, cuenta: ro.cuenta, faltan: ro.faltan });
    }
    res.fuentes = sumarFuentes(pais, res.comparacion);
    return res;
  }

  // Lo que se paga al FNA por una edición en papel (Res. FNA 15.850/77, rubro 12.1, sustituido por la Res. 662/2022):
  // 1 % del PVP por ejemplar; 0,80 % si es una obra derivada (traducción, adaptación…); 0,50 % si además es literatura infantil
  // producida en el país. Impresión a pedido: se calcula sobre 200 ejemplares.
  const TASA_FNA = { obra: 0.01, derivada: 0.008, infantil: 0.005 };
  function fna(pvp, tirada, clase, aPedido) {
    const p = Number(pvp), t = aPedido ? 200 : Number(tirada), tasa = TASA_FNA[clase] || TASA_FNA.obra;
    if (!(p > 0) || !(t > 0)) return null;
    return { tasa, ejemplares: t, porEjemplar: p * tasa, total: p * tasa * t };
  }

  // Qué datos hay que pedir para este país y tipo de obra (la interfaz muestra solo esos campos).
  function campos(pais, tipo, identificado) {
    if (tipo === 'traduccion') return ['muerte', 'traductorMuerte'].concat(pais === 'us' ? ['publicacion', 'publicacionTrad'] : []);
    const c = tipo === 'anonima' ? ['identificado'] : [];
    const t = tipo === 'anonima' && identificado ? 'autor' : tipo;
    if (pais === 'us') return c.concat(['publicacion'], t === 'anonima' || t === 'colectiva' ? [] : ['muerte'], ['origen']);
    const r = (PAISES[pais] || PAISES.ar).reglas[t] || {};
    return c.concat(r.base ? [r.base] : [], ['origen']);
  }

  return { calcular, campos, fna, TIPOS, PAISES, ORDEN, TASA_FNA, F };
})();
if (typeof module !== 'undefined') module.exports = Dominio;
