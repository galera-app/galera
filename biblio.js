// Referencias bibliográficas en APA 7 (Publication Manual of the American Psychological Association, 7.ª ed., 2020, caps. 8-11,
// y apastyle.apa.org), con las adaptaciones al castellano de la traducción oficial (Manual de publicaciones de la APA, 4.ª ed. en
// español, El Manual Moderno, 2021) y de las guías universitarias (Normas APA, 7.ª ed., Centro de Escritura Javeriano, 2020):
// «y» en lugar de «&», «s. f.», «Trad.», «Ed./Eds.», «Comp.», «(Obra original publicada en…)», «Recuperado el… de» solo para
// páginas que cambian. Sin DOM: lo usa el simulador de bibliografía.
//   Biblio.referencia(tipo, datos, letra)  { partes, texto, html, cita, avisos, orden }   (letra: la de 2020a, si hace falta)
//   Biblio.lista(entradas)                 las entradas [{ id, tipo, datos }] con su letra y en el orden de la lista de referencias
//   Biblio.autores(texto)                  un autor por renglón: «Apellido, Nombre» (persona) o el nombre entero (institución)
const Biblio = (() => {
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Partículas que, si están al final del nombre de pila, van detrás de las iniciales (APA 7, § 9.45: «Helmholtz, H. L. F. von»).
  const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'da', 'das', 'do', 'dos', 'di', 'du', 'le', 'van', 'von', 'der', 'den', 'ten', 'ter', 'y', 'e']);
  const SUFIJOS = /^(jr\.?|sr\.?|h\.?|hijo|ii|iii|iv)$/i;
  const ARTICULOS = /^(el|la|los|las|lo|un|una|unos|unas|the|a|an)\s+/i;
  const INSTITUCION = /\b(universidad|ministerio|instituto|organizaci[oó]n|asociaci[oó]n|consejo|secretar[ií]a|banco|fundaci[oó]n|centro|sociedad|comisi[oó]n|direcci[oó]n|biblioteca|editorial|facultad|academia|c[aá]mara|naciones|nacional|programa|gobierno|congreso|senado|observatorio|red|colegio|federaci[oó]n|agencia|oficina|departamento|unesco|unicef|cepal|conicet|indec|organization|university|association|institute|department|bureau|society|council|center|centre|foundation|agency|office|ministry|school|college)\b/i;
  const ROLES = { ed: ['Ed.', 'Eds.'], comp: ['Comp.', 'Comps.'], coord: ['Coord.', 'Coords.'], dir: ['Dir.', 'Dirs.'] };

  // Los campos de cada tipo, en el orden del formulario. [clave, etiqueta propia del tipo (si cambia)].
  const CAMPOS = {
    autores: ['Autores', 'area', 'Pérez, Juan Carlos\nOrganización Mundial de la Salud [OMS]'],
    rol: ['Los autores son', 'sel', [['', 'autores'], ['ed', 'editores (Ed.)'], ['comp', 'compiladores (Comp.)'], ['coord', 'coordinadores (Coord.)'], ['dir', 'directores (Dir.)']]],
    anio: ['Año', 'texto', '2020'], mes: ['Mes', 'mes'], dia: ['Día', 'texto', '5'],
    titulo: ['Título', 'texto', 'Título: subtítulo'], edicion: ['Edición', 'texto', '2'], volumen: ['Volumen', 'texto', '3'],
    editores: ['Editores', 'area', 'Pérez, Juan'], rolEd: ['Los editores son', 'sel', [['ed', 'editores (Ed.)'], ['comp', 'compiladores (Comp.)'], ['coord', 'coordinadores (Coord.)'], ['dir', 'directores (Dir.)']]],
    traductor: ['Traducción', 'area', 'Pérez, Juan'], libro: ['Título del libro', 'texto', 'Título del libro'],
    paginas: ['Páginas', 'texto', '45-67'], editorial: ['Editorial', 'texto', 'Siglo XXI'], original: ['Año de la obra original', 'texto', '1900'],
    revista: ['Revista', 'texto', 'Revista de Estudios Sociales'], numero: ['Número', 'texto', '2'],
    diario: ['Diario', 'texto', 'Página/12'], sitio: ['Sitio', 'texto', 'Nombre del sitio'],
    enlace: ['DOI o URL', 'texto', 'https://doi.org/10.1037/…'], consulta: ['Fecha de consulta', 'fecha'],
    grado: ['Tesis de', 'sel', [['doctorado', 'doctorado'], ['maestría', 'maestría'], ['licenciatura', 'licenciatura'], ['especialización', 'especialización']]],
    institucion: ['Universidad', 'texto', 'Universidad de Buenos Aires'], repositorio: ['Repositorio o base de datos', 'texto', 'Repositorio Digital Institucional de la UBA'],
    modalidad: ['Presentación', 'sel', [['Ponencia', 'ponencia'], ['Póster', 'póster'], ['Conferencia', 'conferencia'], ['Presentación en mesa redonda', 'mesa redonda'], ['Discurso principal', 'discurso principal']]],
    congreso: ['Congreso o jornada', 'texto', 'IV Jornadas de Edición'], lugar: ['Ciudad y país', 'texto', 'Buenos Aires, Argentina'],
    norma: ['Norma', 'sel', [['Ley', 'ley'], ['Decreto', 'decreto'], ['Decreto de Necesidad y Urgencia', 'DNU'], ['Resolución', 'resolución']]],
    nro: ['Número de la norma', 'texto', '11.723'], boletin: ['Boletín Oficial N.º', 'texto', '11.799'],
    productora: ['Productora', 'texto', 'Historias Cinematográficas'], genero: ['Dirección', 'sel', [['o', 'director o directores'], ['a', 'directora o directoras']]],
    canal: ['Usuario o canal (si es otro)', 'texto', 'NombreDelCanal'], plataforma: ['Plataforma', 'texto', 'YouTube'], formato: ['Formato', 'sel', [['Video', 'video'], ['Película', 'película'], ['Pódcast', 'pódcast'], ['Serie de televisión', 'serie']]],
    pagCita: ['Página de la cita textual', 'texto', '45'],
  };
  const TIPOS = [
    { id: 'libro', t: 'Libro', campos: ['autores', 'rol', 'anio', 'titulo', 'edicion', 'volumen', 'traductor', 'editorial', 'enlace', 'original'] },
    { id: 'capitulo', t: 'Capítulo de libro editado', campos: ['autores', 'anio', ['titulo', 'Título del capítulo'], 'editores', 'rolEd', 'libro', 'edicion', 'volumen', 'paginas', 'editorial', 'enlace', 'original'] },
    { id: 'articulo', t: 'Artículo de revista', campos: ['autores', 'anio', ['titulo', 'Título del artículo'], 'revista', 'volumen', 'numero', ['paginas', 'Páginas o n.º de artículo'], 'enlace'] },
    { id: 'diario', t: 'Artículo de diario', campos: ['autores', 'anio', 'mes', 'dia', ['titulo', 'Título de la nota'], 'diario', 'paginas', ['enlace', 'URL']] },
    { id: 'web', t: 'Página web', campos: ['autores', 'anio', 'mes', 'dia', ['titulo', 'Título de la página'], 'sitio', ['enlace', 'URL'], 'consulta'] },
    { id: 'tesis', t: 'Tesis', campos: ['autores', 'anio', 'titulo', 'grado', 'institucion', 'repositorio', ['enlace', 'URL']] },
    { id: 'ponencia', t: 'Ponencia o póster', campos: ['autores', 'anio', 'mes', ['dia', 'Día o días'], 'titulo', 'modalidad', 'congreso', 'lugar', ['enlace', 'URL']] },
    { id: 'ley', t: 'Ley, decreto o resolución (Argentina)', campos: ['norma', 'nro', ['anio', 'Año de publicación'], ['titulo', 'Nombre o asunto'], ['mes', 'Mes de publicación'], ['dia', 'Día de publicación'], 'boletin', ['enlace', 'URL (InfoLEG o Boletín Oficial)']] },
    { id: 'pelicula', t: 'Película', campos: [['autores', 'Dirección'], 'genero', 'anio', 'titulo', 'productora', ['enlace', 'URL (solo si es la única forma de verla)']] },
    { id: 'video', t: 'Video (YouTube) o pódcast', campos: [['autores', 'Autor o canal'], 'canal', 'anio', 'mes', 'dia', 'titulo', 'formato', 'plataforma', ['enlace', 'URL']] },
    { id: 'comunicacion', t: 'Entrevista o comunicación personal', campos: [['autores', 'Persona'], 'anio', 'mes', 'dia'] },
  ];
  const TIPO = Object.fromEntries(TIPOS.map(x => [x.id, x]));

  const limpio = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const renglones = s => String(s == null ? '' : s).split(/\n|;\s*(?=\S)/).map(limpio).filter(Boolean);
  const fin = s => /[.?!…]$/.test(s);
  const rango = s => limpio(s).replace(/\s*[-–—]+\s*/g, '–');
  const miles = s => { const x = limpio(s).replace(/^n\.?\s*º?\s*/i, ''); return /^\d{4,}$/.test(x) ? x.replace(/\B(?=(\d{3})+$)/g, '.') : x; };
  const clave = s => limpio(s).toLowerCase().normalize('NFD').replace(/ñ/g, 'n~').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9~]/g, '');

  // ---------- autores ----------
  const inicial = tok => {
    const t = tok.replace(/\.$/, '');
    return t.split('-').filter(Boolean).map(p => p[0].toUpperCase() + '.').join('-');
  };
  function autor(linea) {
    const l = limpio(linea);
    const ab = l.match(/^(.*?)\s*\[([^\]]+)\]$/);
    if (!l.includes(',') || ab) {
      const nombre = ab ? limpio(ab[1]) : l;
      const persona = !ab && /^\p{Lu}[\p{L}'’-]*(\s+(de|del|la|y|van|von)?\s*\p{Lu}[\p{L}'’.-]*){1,3}$/u.test(nombre) && !INSTITUCION.test(nombre);
      return { grupo: true, nombre, abrev: ab ? limpio(ab[2]) : '', ref: nombre, ini: nombre, cita: nombre, clave: clave(nombre), persona };
    }
    const [ape, ...resto] = l.split(',').map(limpio);
    let sufijo = '';
    if (resto.length > 1 && SUFIJOS.test(resto[resto.length - 1])) sufijo = resto.pop();
    const toks = resto.join(' ').split(' ').filter(Boolean);
    const part = [];
    while (toks.length && PARTICULAS.has(toks[toks.length - 1])) part.unshift(toks.pop());
    const ini = toks.map(inicial).join(' ');
    const p = part.join(' ');
    if (sufijo && /^jr$|^sr$/i.test(sufijo)) sufijo = sufijo[0].toUpperCase() + sufijo.slice(1).toLowerCase() + '.';
    const suf = sufijo ? ', ' + sufijo : '';
    return {
      grupo: false, apellido: ape, iniciales: ini, particula: p,
      ref: ape + (ini ? ', ' + ini : '') + (p ? ' ' + p : '') + suf,
      ini: [ini, p, ape].filter(Boolean).join(' ') + suf,   // con las iniciales primero (editores, traductores, comunicación personal)
      cita: ape, clave: clave(ape) + '\u0001' + clave(ini + p),
    };
  }
  const autores = t => renglones(t).map(autor);

  const unirY = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  function listaRef(as) {
    const r = as.map(a => a.ref);
    if (r.length > 20) return r.slice(0, 19).join(', ') + ', … ' + r[r.length - 1];
    return unirY(r);
  }
  // En la cita: uno, dos (con «y») o el primero y «et al.» (APA 7, § 8.17). Con abreviatura: la primera vez, entera y entre corchetes.
  function nombresCita(as, primera, narrativa) {
    const n = a => a.grupo && a.abrev ? (primera ? (narrativa ? a.nombre : `${a.nombre} [${a.abrev}]`) : a.abrev) : a.cita;
    if (as.length === 1) return n(as[0]);
    if (as.length === 2) return n(as[0]) + ' y ' + n(as[1]);
    return n(as[0]) + ' et al.';
  }

  // ---------- piezas ----------
  function enlace(s) {
    const x = limpio(s);
    if (!x) return { url: '', doi: false };
    const m = x.match(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i);
    if (m) return { url: 'https://doi.org/' + m[1], doi: true };
    return { url: /^www\./i.test(x) ? 'https://' + x : x, doi: false };
  }
  const edicion = s => {
    const x = limpio(s);
    if (!x) return '';
    const m = x.match(/^(\d+)\s*(?:\.?\s*[ªa]|º|o)?\.?\s*(?:ed\.?|edici[oó]n)?$/i);
    if (m) return m[1] === '1' ? '' : m[1] + '.ª ed.';
    return /(^|\s)ed\.|edici[oó]n/i.test(x) ? x.replace(/edici[oó]n/i, 'ed.') : x + ' ed.';
  };
  const volumen = s => { const x = limpio(s); return !x ? '' : /^vols?\./i.test(x) ? x : (/[-–,]/.test(x) ? 'Vols. ' : 'Vol. ') + rango(x); };
  const paginas = s => { const x = rango(s); return !x ? '' : /^pp?\.\s/.test(x) ? x : (/[–,]/.test(x) ? 'pp. ' : 'p. ') + x; };
  const mesN = m => MESES[Number(m) - 1] || '';
  function fechaLarga(iso) {
    const m = limpio(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${Number(m[3])} de ${mesN(m[2])} de ${m[1]}` : limpio(iso);
  }
  const roles = (as, rol, fem) => {
    if (rol === 'director') return as.length > 1 ? (fem ? 'Directoras' : 'Directores') : (fem ? 'Directora' : 'Director');
    const r = ROLES[rol] || ROLES.ed;
    return as.length > 1 ? r[1] : r[0];
  };
  // El año como va en la referencia y en la cita: 2020a, s. f.-a, en prensa-a.
  function anioDe(d, letra) {
    const a = limpio(d.anio);
    const base = !a ? 's. f.' : /prensa/i.test(a) ? 'en prensa' : /^s\.?\s*f\.?$/i.test(a) ? 's. f.' : a;
    return { base, conLetra: letra ? (/^\d+$/.test(base) ? base + letra : base + '-' + letra) : base };
  }

  // ---------- referencia ----------
  function referencia(tipo, d0, letra) {
    const d = d0 || {}, T = TIPO[tipo] || TIPO.libro;
    tipo = T.id;
    const P = [], avisos = [];
    const ojo = t => avisos.push({ nivel: 'ojo', t }), falta = t => avisos.push({ nivel: 'falta', t }), info = t => avisos.push({ nivel: 'info', t });
    const pon = (t, i) => { if (t) P.push({ t, i: !!i }); };
    const texto = () => P.map(p => p.t).join('');
    const punto = () => { if (P.length && !fin(texto().replace(/[\s”»]+$/, ''))) pon('.'); };
    const esp = () => { if (P.length && !/\s$/.test(texto())) pon(' '); };
    const as = autores(d.autores);
    const titulo = limpio(d.titulo), { base, conLetra } = anioDe(d, letra);
    const en = enlace(d.enlace);
    const mes = mesN(d.mes), dia = rango(d.dia);
    const fechaRef = conLetra + (mes ? ', ' + (dia ? dia + ' de ' : '') + mes : '');
    const original = limpio(d.original);

    if (!titulo && tipo !== 'comunicacion') falta('Falta el título.');
    if (!limpio(d.anio) && tipo !== 'ley') ojo('Sin año: va «s. f.» (sin fecha). Si lo encontrás, completalo.');
    if (d.anio && !/^(\d{4}|s\.?\s*f\.?|en prensa)$/i.test(limpio(d.anio))) ojo('El año tiene que ser un número de cuatro cifras, «s. f.» o «en prensa».');
    if (as.length > 20) info(`Son ${as.length} autores: en la referencia van los diecinueve primeros, puntos suspensivos y el último (APA 7, § 9.8).`);
    as.filter(a => a.persona).forEach(a => ojo(`«${a.nombre}» va como autor institucional. Si es una persona, escribilo «Apellido, Nombre».`));

    // Comunicación personal: solo se cita en el texto (APA 7, § 8.9).
    if (tipo === 'comunicacion') {
      const fecha = (dia && mes ? `${dia} de ${mes} de ` : mes ? `${mes} de ` : '') + (limpio(d.anio) || '');
      if (!as.length) falta('Falta la persona.');
      if (!mes || !dia || !limpio(d.anio)) ojo('Falta la fecha completa (día, mes y año) de la comunicación.');
      const quien = as.length ? as[0].ini : 'Persona';
      info('La comunicación personal (entrevista propia, mail, charla) no va en la lista de referencias: solo se cita en el texto.');
      const cita = { parentetica: `(${quien}, comunicación personal, ${fecha || 's. f.'})`, narrativa: `${quien} (comunicación personal, ${fecha || 's. f.'})` };
      return { partes: [], texto: '', html: '', cita, avisos, orden: null, sinReferencia: true };
    }

    // Título en cursiva o no, con el corchete de la descripción ([Película], [Tesis de…]).
    const cursivaTitulo = ['libro', 'web', 'tesis', 'ponencia', 'pelicula', 'video'].includes(tipo);
    const ponTitulo = (desc) => { esp(); pon(titulo, cursivaTitulo); if (desc) { esp(); pon(`[${desc}]`); } punto(); };

    // Autor. (Fecha). — o, sin autor, el título en su lugar (APA 7, § 9.12).
    let sinAutor = !as.length;
    const ponFecha = () => { esp(); pon(`(${fechaRef}).`); };
    if (tipo === 'ley') {
      const norma = limpio(d.norma) || 'Ley', nro = miles(d.nro);
      if (!nro) falta('Falta el número de la norma.');
      if (!limpio(d.anio)) falta('Falta el año.');
      pon(`${norma} ${nro || '[número]'} de ${limpio(d.anio) || '[año]'}.`);
      if (titulo) { esp(); pon(titulo); punto(); }
      if (mes) { esp(); pon(`${dia ? dia + ' de ' : ''}${mes} de ${limpio(d.anio)}.`); } else ojo('Falta la fecha de publicación en el Boletín Oficial.');
      const bo = miles(d.boletin);
      if (bo) { esp(); pon(`Boletín Oficial N.º ${bo}.`); } else ojo('Falta el número del Boletín Oficial.');
      if (en.url) { esp(); pon(en.url); }
      info('APA no trae un formato para normas argentinas: se sigue la adaptación de las guías en castellano (norma, número y año; nombre; fecha; boletín). Chequeá la pauta de tu cátedra.');
      const n = `${norma} ${nro || '[número]'}`;
      return armar({ parentetica: `(${n}, ${limpio(d.anio) || 's. f.'})`, narrativa: `${n} (${limpio(d.anio) || 's. f.'})` }, [clave(n)], base);
    }
    if (!sinAutor) {
      pon(listaRef(as));
      if (tipo === 'libro' && d.rol) { esp(); pon(`(${roles(as, d.rol)}).`); }
      else if (tipo === 'pelicula') { esp(); pon(`(${roles(as, 'director', d.genero === 'a')}).`); }
      else if (tipo === 'video' && limpio(d.canal)) { esp(); pon(`[${limpio(d.canal)}].`); }
      else punto();
      ponFecha();
    } else {
      if (['pelicula', 'video'].includes(tipo)) falta('Falta quién lo dirigió o lo subió.');
      else ojo('Sin autor: el título pasa al lugar del autor. Si lo firma una institución, ponela como autor.');
    }

    // El cuerpo de cada tipo.
    const traductores = autores(d.traductor), editores = autores(d.editores);
    const ponEditorial = () => {
      const eds = renglones(d.editorial).filter(e => !(as.length === 1 && as[0].grupo && clave(e) === as[0].clave));
      if (eds.length) { esp(); pon(eds.join('; ')); punto(); } else if (!limpio(d.editorial)) falta('Falta la editorial.');
    };
    const ponEnlace = () => { if (en.url) { esp(); pon(en.url); } };
    const ponOriginal = () => { if (original) { esp(); pon(`(Obra original publicada en ${original})`); } };

    if (tipo === 'libro') {
      const dentro = [];
      const quienes = traductores.length ? `${unirY(traductores.map(a => a.ini))}, ${traductores.length > 1 ? 'Trads.' : 'Trad.'}` : '';
      const ev = [edicion(d.edicion), volumen(d.volumen)].filter(Boolean).join(', ');
      if (quienes) dentro.push(quienes);
      if (ev) dentro.push(ev);
      esp(); pon(titulo, true);
      if (dentro.length) { esp(); pon(`(${dentro.join('; ')})`); }
      punto();
      if (sinAutor) ponFecha();
      ponEditorial(); ponEnlace(); ponOriginal();
      if (original && !traductores.length) info('Con la fecha original, la cita lleva los dos años: original/edición consultada.');
    } else if (tipo === 'capitulo') {
      esp(); pon(titulo); punto();
      if (sinAutor) ponFecha();
      esp(); pon('En ');
      if (editores.length) pon(`${unirY(editores.map(a => a.ini))} (${roles(editores, d.rolEd || 'ed')}), `);
      else ojo('Faltan los editores o compiladores del libro.');
      const libro = limpio(d.libro);
      if (!libro) falta('Falta el título del libro.');
      pon(libro || '[título del libro]', true);
      const pp = paginas(d.paginas);
      if (!pp) ojo('Faltan las páginas del capítulo.');
      const ev = [edicion(d.edicion), volumen(d.volumen), pp].filter(Boolean).join(', ');
      if (ev) { esp(); pon(`(${ev})`); }
      punto(); ponEditorial(); ponEnlace(); ponOriginal();
    } else if (tipo === 'articulo') {
      esp(); pon(titulo); punto();
      if (sinAutor) ponFecha();
      const rev = limpio(d.revista);
      if (!rev) falta('Falta el nombre de la revista.');
      esp(); pon(rev || '[revista]', true);
      const vol = limpio(d.volumen), num = limpio(d.numero), pg = limpio(d.paginas);
      if (vol) { pon(', '); pon(vol, true); }
      if (num) pon(vol ? `(${num})` : `, (${num})`);
      if (!vol) ojo('Falta el volumen de la revista.');
      if (pg) {
        const art = pg.match(/^(?:art[ií]culo|art\.?|article)\s*(.+)$/i) || pg.match(/^(e\d+)$/i);
        pon(', ' + (art ? 'Artículo ' + art[1] : rango(pg)));
      } else ojo('Faltan las páginas (o el número de artículo).');
      punto();
      if (!en.url) ojo('Sin DOI: si el artículo tiene, ponelo (se busca en crossref.org). Si no tiene y está en línea, poné la URL; si es de una base de datos o en papel, no va nada.');
      else if (!en.doi && /doi/i.test(en.url)) ojo('El DOI no tiene la forma 10.xxxx/…: revisalo.');
      ponEnlace();
    } else if (tipo === 'diario') {
      esp(); pon(titulo); punto();
      if (sinAutor) ponFecha();
      const dr = limpio(d.diario);
      if (!dr) falta('Falta el nombre del diario.');
      esp(); pon(dr || '[diario]', true);
      const pg = limpio(d.paginas);
      if (pg) pon(', ' + rango(pg));
      punto();
      if (!mes) ojo('Falta la fecha (día y mes) de la nota.');
      if (!en.url && !pg) ojo('Falta la URL (o, en papel, la página).');
      ponEnlace();
    } else if (tipo === 'web') {
      esp(); pon(titulo, true); punto();
      if (sinAutor) ponFecha();
      const sitio = limpio(d.sitio);
      if (sitio && !(as.length === 1 && as[0].grupo && clave(sitio) === as[0].clave)) { esp(); pon(sitio); punto(); }
      if (!en.url) falta('Falta la URL.');
      const cons = limpio(d.consulta);
      if (cons && en.url) { esp(); pon(`Recuperado el ${fechaLarga(cons)} de ${en.url}`); }
      else ponEnlace();
      if (!cons && base === 's. f.') info('Si la página cambia con el tiempo y no tiene fecha, sumá la fecha de consulta («Recuperado el… de»).');
    } else if (tipo === 'tesis') {
      const inst = limpio(d.institucion), repo = limpio(d.repositorio), grado = limpio(d.grado) || 'doctorado';
      if (!inst) falta('Falta la universidad.');
      const publicada = !!(repo || en.url);
      ponTitulo(publicada ? `Tesis de ${grado}, ${inst || '[universidad]'}` : `Tesis de ${grado} inédita`);
      if (sinAutor) ponFecha();
      if (publicada) { if (repo) { esp(); pon(repo); punto(); } else ojo('Falta el nombre del repositorio o de la base de datos.'); }
      else if (inst) { esp(); pon(inst); punto(); }
      ponEnlace();
    } else if (tipo === 'ponencia') {
      ponTitulo(limpio(d.modalidad) || 'Ponencia');
      if (sinAutor) ponFecha();
      const cg = limpio(d.congreso), lu = limpio(d.lugar);
      if (!cg) falta('Falta el nombre del congreso o la jornada.');
      if (!lu) ojo('Falta la ciudad y el país.');
      if (cg || lu) { esp(); pon([cg, lu].filter(Boolean).join(', ')); punto(); }
      if (!mes) ojo('Falta la fecha (días y mes) del congreso.');
      ponEnlace();
    } else if (tipo === 'pelicula') {
      ponTitulo('Película');
      if (sinAutor) ponFecha();
      const pr = renglones(d.productora);
      if (pr.length) { esp(); pon(pr.join('; ')); punto(); } else falta('Falta la productora.');
      ponEnlace();
    } else if (tipo === 'video') {
      ponTitulo(limpio(d.formato) || 'Video');
      if (sinAutor) ponFecha();
      const pl = limpio(d.plataforma) || 'YouTube';
      esp(); pon(pl); punto();
      if (!en.url) falta('Falta la URL.');
      ponEnlace();
    }

    // La cita: autores (o título) y año. Sin autor, el título abreviado: en cursiva si va en cursiva en la referencia; si no, entre comillas.
    const anioCita = original ? `${original}/${conLetra}` : conLetra;
    let primera, luego;
    if (sinAutor) {
      const corto = titulo.split(/:\s|\.\s/)[0] || '[título]';
      const t = cursivaTitulo ? corto : `“${corto}”`;
      primera = { parentetica: `(${t}, ${anioCita})`, narrativa: `${t} (${anioCita})`, cursiva: cursivaTitulo ? corto : '' };
    } else {
      const ab = as[0].grupo && as[0].abrev && as.length < 3;
      primera = { parentetica: `(${nombresCita(as, true, false)}, ${anioCita})`, narrativa: ab && as.length === 1 ? `${as[0].nombre} (${as[0].abrev}, ${anioCita})` : `${nombresCita(as, true, true)} (${anioCita})` };
      if (ab) luego = { parentetica: `(${nombresCita(as, false)}, ${anioCita})`, narrativa: `${nombresCita(as, false)} (${anioCita})` };
    }
    const pc = limpio(d.pagCita);
    if (pc) {
      const pp = paginas(pc);
      primera.parentetica = primera.parentetica.replace(/\)$/, `, ${pp})`);
      primera.narrativa += ` (${pp})`;
      if (luego) { luego.parentetica = luego.parentetica.replace(/\)$/, `, ${pp})`); luego.narrativa += ` (${pp})`; }
    }
    if (luego) primera.luego = luego;
    const claveAut = sinAutor ? [clave(titulo.replace(/^[¿¡«“"'(]+/, '').replace(ARTICULOS, ''))] : as.map(a => a.clave);
    return armar(primera, claveAut, base);

    function armar(cita, claveAut, base) {
      const t = texto().trim();
      const html = P.map(p => p.i ? `<i>${escH(p.t)}</i>` : escH(p.t)).join('').trim();
      const ordenAnio = base === 's. f.' ? -1 : base === 'en prensa' ? 1e6 : (parseInt(base, 10) || 0);
      return {
        partes: P, texto: t, html, cita, avisos,
        orden: { autores: claveAut, anio: ordenAnio, titulo: clave(titulo.replace(/^[¿¡«“"'(]+/, '').replace(ARTICULOS, '')), grupo: claveAut.join('|') + '|' + base },
      };
    }
  }
  const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ---------- la lista ----------
  // Orden (APA 7, §§ 9.44-9.47): letra por letra («nada antes que algo»: Brown antes que Browning), autor solo antes que con
  // coautores, mismos autores por año (s. f. primero, en prensa al final) y, en el mismo año, por título; ahí van las letras a, b, c.
  function compara(a, b) {
    const x = a.orden, y = b.orden;
    for (let i = 0; i < Math.min(x.autores.length, y.autores.length); i++) {
      if (x.autores[i] !== y.autores[i]) return x.autores[i] < y.autores[i] ? -1 : 1;
    }
    if (x.autores.length !== y.autores.length) return x.autores.length - y.autores.length;
    if (x.anio !== y.anio) return x.anio - y.anio;
    return x.titulo < y.titulo ? -1 : x.titulo > y.titulo ? 1 : 0;
  }
  function lista(entradas) {
    const r0 = (entradas || []).map(e => ({ e, r: referencia(e.tipo, e.datos) })).filter(x => !x.r.sinReferencia);
    const grupos = {};
    r0.forEach(x => { (grupos[x.r.orden.grupo] = grupos[x.r.orden.grupo] || []).push(x); });
    Object.values(grupos).filter(g => g.length > 1).forEach(g => {
      g.sort((a, b) => compara(a.r, b.r));
      g.forEach((x, i) => { x.letra = 'abcdefghijklmnopqrstuvwxyz'[i] || String(i + 1); x.r = referencia(x.e.tipo, x.e.datos, x.letra); });
    });
    return r0.sort((a, b) => compara(a.r, b.r)).map(x => Object.assign({ id: x.e.id, tipo: x.e.tipo, letra: x.letra || '' }, x.r));
  }
  // La lista para el portapapeles: HTML con sangría francesa (Word y Docs la respetan al pegar) y texto plano.
  function copia(refs) {
    const html = refs.map(r => `<p style="margin:0 0 0 1.27cm;text-indent:-1.27cm;line-height:2">${r.html}</p>`).join('\n');   // estilos-ok: va al portapapeles, no a la página
    return { html: `<div>${html}</div>`, texto: refs.map(r => r.texto).join('\n') };
  }

  return { TIPOS, TIPO, CAMPOS, MESES, referencia, lista, copia, autores, autor, enlace, edicion, compara };
})();
if (typeof module !== 'undefined') module.exports = Biblio;
