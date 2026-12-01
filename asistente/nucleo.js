// Asistente de Galera: motor de respuestas por búsqueda sobre los datos del sitio. Sin modelo de lenguaje, sin red, sin costo.
// Puro (sin DOM): lo usa asistente.js en el navegador y tools/pruebas/asistente.test.js en Node.
// Entra una pregunta y los datos ya cargados (edicion, mesas, oferta, idiomas, calendario, preguntas, glosario, cuentas);
// sale { intencion, texto, filas, links, confianza, contexto }. `contexto` son fragmentos de texto para el respaldo LLM opcional.
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module !== 'undefined' && module.exports) module.exports = m; else raiz.Asistente = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const VACIAS = new Set(('el la los las un una unos unas de del al a en y o u que se me te mi tu su por para con sin sobre es son hay como cual cuales cuando donde ' +
    'quiero quisiera puedo podes saber decime dime dame dar quien quienes esta este esto ese esa eso ya mas muy lo le les nos si no ni ' +
    'materia materias catedra cursada cursar mesa mesas examen final finales horario horarios rendir rindo').split(' '));

  // minúsculas, sin tildes ni signos
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const sing = w => (w.length > 4 && /s$/.test(w)) ? w.slice(0, -1) : w;   // plural tosco: «mesas» ~ «mesa»
  const palabras = s => norm(s).split(' ').filter(Boolean);
  // las formas de «rendir» («rendía», «rindo», «rendiste») y «hoy», «mañana», «aula» dicen qué se pregunta, no de qué materia
  const significativas = s => palabras(s).filter(w => w.length > 2 && !VACIAS.has(w) && !/^(rend|rind|hoy$|manana$|aula)/.test(w)).map(sing);
  const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const tiene = (q, re) => re.test(q);
  const fechaCorta = iso => { const [, m, d] = iso.split('-').map(Number); return d + ' de ' + MESES[m - 1]; };
  const diaSemana = iso => { const d = new Date(iso + 'T12:00:00Z'); return DIAS[d.getUTCDay() === 0 ? 7 : d.getUTCDay()]; };
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const urlOk = u => typeof u === 'string' && (/^\/(?!\/)/.test(u) || /^https:\/\/[^\s]+$/.test(u));

  // ---- Materias ----
  // Devuelve la materia del plan que mejor calza con la pregunta, o null. Calza por nombre completo, por sigla (≥3 letras) o por palabras propias.
  function buscarMateria(q, datos) {
    const nq = norm(q);
    const palq = new Set(significativas(q));
    let mejor = null, mejorPuntaje = 0, empates = 0;
    for (const m of (datos.edicion && datos.edicion.materias) || []) {
      if (m.electiva) continue;   // las electivas («Seminario de grado», «Otro idioma») son demasiado genéricas
      let p = 0;
      const nombre = norm(m.nombre);
      if (nombre && (' ' + nq + ' ').includes(' ' + nombre + ' ')) p = 10;
      else {
        const sigla = norm(m.sigla);
        if (sigla.length >= 3 && sigla.indexOf(' ') < 0 && (' ' + nq + ' ').includes(' ' + sigla + ' ')) p = 8;
        const propias = significativas(m.nombre);
        if (propias.length) {
          const hit = propias.filter(w => palq.has(w));
          // basta una palabra si es larga y propia («marketing», «correccion»); si no, hace falta la mayoría
          if (hit.length && (hit.length / propias.length >= 0.5 || hit.some(w => w.length >= 8))) p = Math.max(p, 4 + 4 * hit.length / propias.length);
        }
      }
      if (p > mejorPuntaje) { mejorPuntaje = p; mejor = m; empates = 1; } else if (p === mejorPuntaje && p > 0) empates++;
    }
    // «inglés» calza igual con los tres niveles: si no hay un nombre completo y hay empate, la pregunta es ambigua
    if (mejorPuntaje < 10 && empates > 1) return null;
    return mejorPuntaje >= 4.5 ? mejor : null;
  }

  // ---- Respuestas por intención ----
  function respMesas(q, datos, hoy, materia) {
    const todas = (datos.mesas || []).flatMap(t => (t.mesas || []).map(x => Object.assign({ turno: t.nombre, fuente: t.fuente }, x)));
    let sel = todas;
    const palq = new Set(significativas(q));
    if (materia) {
      const nm = norm(materia.nombre);
      sel = todas.filter(x => x.materia === materia.id || norm(x.nombre) === nm);
    } else {
      // sin materia del plan: sirve nombre de cátedra de otra carrera o de idioma («mesas de inglés»)
      const conPalabra = todas.filter(x => { const pn = significativas(x.nombre); return pn.length && pn.some(w => w.length > 3 && palq.has(w)); });
      if (conPalabra.length) sel = conPalabra; else if (palq.size) sel = [];
    }
    const proximas = sel.filter(x => x.fecha >= hoy).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    const nq = norm(q), dia = /\bhoy\b/.test(nq) ? hoy : /\bmanana\b/.test(nq) ? sumarDias(hoy, 1) : '';   // «hoy» y «mañana» filtran por fecha
    const delDia = dia ? proximas.filter(x => x.fecha === dia) : [];
    const cuando = dia === hoy ? 'hoy' : 'mañana';
    const turno = (datos.mesas && datos.mesas[0]) || {};
    const links = turno.fuente ? [{ t: 'Planilla de la Facultad', url: turno.fuente }] : [];
    links.push({ t: 'Calendario con tus mesas', url: '/calendario/' });
    if (!sel.length) return { intencion: 'mesas', texto: materia ? 'No encuentro mesas cargadas de ' + materia.nombre + ' en este turno.' : 'Decime de qué materia querés ver las mesas.', filas: [], links, confianza: materia ? 0.5 : 0.3 };
    if (!proximas.length) return { intencion: 'mesas', texto: 'Las mesas cargadas de ' + (materia ? materia.nombre : 'esa materia') + ' ya pasaron. Cuando la Facultad publique el próximo turno, aparece solo.', filas: [], links, confianza: 0.6 };
    const lista = delDia.length ? delDia : proximas;
    const filas = lista.slice(0, 6).map(x => cap(diaSemana(x.fecha)) + ' ' + fechaCorta(x.fecha) + ', ' + (x.hora || 's/h') + ' · ' + (x.llamado || '') + (x.aula ? ' · aula ' + x.aula : '') + (x.catedra ? ' · cát. ' + x.catedra : '') + (materia ? '' : ' · ' + x.nombre));
    const de = materia ? ' de ' + materia.nombre : '';
    if (dia) return { intencion: 'mesas', texto: delDia.length ? 'Mesas de ' + cuando + ' (' + fechaCorta(dia) + ')' + de + ':' : 'No encuentro mesas ' + cuando + de + '. Las próximas son:', filas, links, confianza: 0.9, aviso: datos.mesas[0] && datos.mesas[0].nota };
    return { intencion: 'mesas', texto: (materia ? 'Mesas de ' + materia.nombre + ' (' + (turno.nombre || 'próximo turno') + '):' : 'Mesas que encontré (' + (turno.nombre || '') + '):'), filas, links, confianza: 0.9, aviso: datos.mesas[0] && datos.mesas[0].nota };
  }

  function bloquesTxt(b) { return (b || []).map(x => DIAS[x.dia] + ' ' + x.desde + '–' + x.hasta).join(', '); }

  function respHorarios(q, datos, materia) {
    const links = [{ t: 'Armá tus horarios sin superposiciones', url: '/horarios/' }];
    if (!materia) {
      // idiomas de Lenguas Modernas («horarios de francés»): se busca por las palabras del nombre del curso
      const palq = new Set(significativas(q));
      const com = ((datos.idiomas && datos.idiomas.comisiones) || []).filter(c => significativas(c.nombre).some(w => w.length > 3 && palq.has(w)));
      if (com.length) return { intencion: 'horarios', texto: 'Cursos de idiomas que encontré (' + ((datos.idiomas && datos.idiomas.nombre) || '') + '):', filas: com.slice(0, 8).map(c => [c.nombre, bloquesTxt(c.bloques), c.docente, c.aula ? 'aula ' + c.aula : c.modalidad].filter(Boolean).join(' · ')), links, confianza: 0.85, aviso: datos.idiomas && datos.idiomas.nota };
      return { intencion: 'horarios', texto: 'Decime de qué materia querés los horarios, por ejemplo «horarios de Corrección de Estilo».', filas: [], links, confianza: 0.3 };
    }
    const com = ((datos.oferta && datos.oferta.comisiones) || []).filter(c => c.materia === materia.id)
      .concat(((datos.idiomas && datos.idiomas.comisiones) || []).filter(c => c.materia === materia.id));
    if (!com.length) return { intencion: 'horarios', texto: materia.nombre + ' no figura en la oferta cargada (' + ((datos.oferta && datos.oferta.nombre) || 'cuatrimestre actual') + '). ' + (materia.cuat ? 'Según el plan se dicta en: ' + materia.cuat.join(', ') + '.' : ''), filas: [], links, confianza: 0.6 };
    const filas = com.slice(0, 8).map(c => [c.tipo || '', c.nombre || '', bloquesTxt(c.bloques), c.docente, c.aula ? 'aula ' + c.aula : c.modalidad].filter(Boolean).join(' · '));
    return { intencion: 'horarios', texto: 'Comisiones de ' + materia.nombre + ' (' + ((datos.oferta && datos.oferta.nombre) || '') + '):', filas, links, confianza: 0.9, aviso: datos.oferta && datos.oferta.nota };
  }

  function respFeriados(q, datos, hoy) {
    const f = (datos.calendario && datos.calendario.feriados) || [];
    const nq = norm(q);
    const mes = MESES.findIndex(m => nq.includes(m));
    let sel = f.filter(x => x.fecha >= hoy);
    if (mes >= 0) sel = f.filter(x => Number(x.fecha.slice(5, 7)) === mes + 1);
    sel = sel.slice(0, 6);
    const links = [{ t: 'Calendario académico', url: '/calendario/' }];
    if (!sel.length) return { intencion: 'feriados', texto: 'No tengo más feriados cargados' + (mes >= 0 ? ' para ' + MESES[mes] : ' de este año') + '.', filas: [], links, confianza: 0.5 };
    return { intencion: 'feriados', texto: mes >= 0 ? 'Feriados de ' + MESES[mes] + ':' : 'Próximos feriados:', filas: sel.map(x => cap(diaSemana(x.fecha)) + ' ' + fechaCorta(x.fecha) + ': ' + x.t), links, confianza: 0.9 };
  }

  function respCalendario(q, datos, hoy) {
    const ev = ((datos.calendario && datos.calendario.eventos) || []);
    const nq = norm(q);
    const palq = significativas(q);
    let sel = ev.filter(e => (e.hasta || e.desde) >= hoy);
    let sinInsc = false;
    if (/inscri|suiga|siu|guarani/.test(nq)) { const ins = sel.filter(e => e.tipo === 'inscripcion'); if (ins.length) sel = ins; else sinInsc = true; }
    const porPalabra = sel.filter(e => palq.some(w => w.length > 3 && norm(e.t).includes(w)));
    if (porPalabra.length) sel = porPalabra;
    sel = sel.sort((a, b) => a.desde.localeCompare(b.desde)).slice(0, 5);
    const links = [{ t: 'Calendario académico', url: '/calendario/' }];
    if (datos.calendario && datos.calendario.fuente) links.push({ t: datos.calendario.fuente.t, url: datos.calendario.fuente.url });
    if (!sel.length) return { intencion: 'calendario', texto: 'No encuentro fechas próximas cargadas para eso.', filas: [], links, confianza: 0.4 };
    return { intencion: 'calendario', texto: sinInsc ? 'No hay inscripciones próximas cargadas todavía. Estas son las próximas fechas del calendario:' : 'Próximas fechas del calendario:', filas: sel.map(e => e.t + ': ' + fechaCorta(e.desde) + (e.hasta && e.hasta !== e.desde ? ' al ' + fechaCorta(e.hasta) : '')), links, confianza: 0.8, aviso: datos.calendario && datos.calendario.nota };
  }

  function respPrograma(q, datos, materia) {
    if (!materia) return { intencion: 'programa', texto: 'Decime de qué materia querés el programa o la bibliografía.', filas: [], links: [], confianza: 0.3 };
    const links = [];
    if (materia.programa) links.push({ t: 'Programa de ' + materia.sigla + (materia.programa_anio ? ' (' + materia.programa_anio + ')' : ''), url: materia.programa });
    (materia.programas || []).forEach(p => links.push({ t: p.t, url: p.url }));
    return { intencion: 'programa', texto: links.length ? 'Programa de ' + materia.nombre + (materia.regimen ? ' · régimen: ' + materia.regimen.toLowerCase() : '') + '.' : 'No tengo un programa cargado de ' + materia.nombre + '.', filas: [], links, confianza: links.length ? 0.9 : 0.4, aviso: materia.regimen_nota };
  }

  function respInstagram(q, datos, materia) {
    const cuentas = (datos.cuentas && datos.cuentas.cuentas) || [];
    const links = [];
    let sel = materia ? cuentas.filter(c => (c.materias || []).includes(materia.id)) : cuentas.filter(c => c.tipo === 'edicion' || c.tipo === 'galera' || c.tipo === 'facultad');
    sel.forEach(c => links.push({ t: '@' + c.usuario + (c.nombre ? ' · ' + c.nombre : ''), url: c.url || 'https://www.instagram.com/' + c.usuario + '/' }));
    if (!sel.length) return { intencion: 'instagram', texto: 'No tengo una cuenta de Instagram cargada' + (materia ? ' de ' + materia.nombre : '') + '. Si conocés una, mandala por el buzón de «Sugerencias» y la sumamos.', filas: [], links: [{ t: 'Sugerencias', url: '/#sugerencias' }], confianza: 0.6 };
    return { intencion: 'instagram', texto: (materia ? 'Cuentas de ' + materia.nombre : 'Cuentas para seguir las novedades') + ' (las novedades las publican ellas, no Galera: yo solo te llevo hasta ahí):', filas: [], links, confianza: 0.85 };
  }

  // Ficha corta de una materia cuando la pregunta no dice qué se quiere saber
  function respMateria(q, datos, materia, hoy) {
    const h = respHorarios(q, datos, materia), m = respMesas(q, datos, hoy, materia), pr = respPrograma(q, datos, materia);
    return { intencion: 'materia', texto: materia.nombre + ' (' + materia.sigla + ') · ' + (materia.cuat || []).join(' y ') + (materia.regimen ? ' · ' + materia.regimen.toLowerCase() : '') + '. ' + (h.filas.length ? 'Horarios:' : h.texto),
      filas: h.filas.slice(0, 4).concat(m.filas.length ? ['Próxima mesa: ' + m.filas[0]] : []), links: pr.links.concat(h.links), confianza: 0.7 };
  }

  function respGlosario(q, datos) {
    const nq = ' ' + norm(q) + ' ';
    let mejor = null, mejorLargo = 0;
    for (const t of (datos.glosario && datos.glosario.terminos) || []) {
      for (const nombre of [t.t].concat(t.alias || [])) {
        const n = norm(nombre);
        if (n.length >= 4 && nq.includes(' ' + n + ' ') && n.length > mejorLargo) { mejor = t; mejorLargo = n.length; }
      }
    }
    if (!mejor) return null;
    const def = (mejor.acepciones && mejor.acepciones[0] && mejor.acepciones[0].def) || '';
    return { intencion: 'glosario', texto: mejor.t + ': ' + def, filas: [], links: [{ t: 'Glosario completo', url: '/glosario/' }], confianza: 0.85 };
  }

  // Preguntas frecuentes: puntaje por palabras compartidas con la pregunta y sus variantes.
  function respPreguntas(q, datos) {
    const qs = new Set(significativas(q));
    if (!qs.size) return null;
    let mejor = null, mejorP = 0;
    for (const tema of (datos.preguntas && datos.preguntas.temas) || []) {
      for (const p of tema.preguntas || []) {
        for (const txt of [p.pregunta].concat(p.variantes || [])) {
          const ps = new Set(significativas(txt));
          if (!ps.size) continue;
          let comunes = 0; qs.forEach(w => { if (ps.has(w)) comunes++; });
          const puntaje = comunes / Math.sqrt(qs.size * ps.size);   // coseno de conjuntos
          if (puntaje > mejorP) { mejorP = puntaje; mejor = { p, tema }; }
        }
      }
    }
    if (!mejor || mejorP < 0.34) return null;
    const texto = String(mejor.p.respuesta).replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');   // los links de markdown pasan a texto plano; van abajo
    const links = []; String(mejor.p.respuesta).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => { if (urlOk(u)) links.push({ t, url: u }); return ''; });
    links.push({ t: 'Preguntas frecuentes', url: '/preguntas/' });
    return { intencion: 'preguntas', texto, filas: [], links, confianza: Math.min(0.95, 0.4 + mejorP), titulo: mejor.p.pregunta };
  }

  // Fragmentos de texto para el respaldo LLM (recuperación): las mismas fuentes, resumidas.
  function contexto(q, datos, hoy) {
    const out = [];
    const mat = buscarMateria(q, datos);
    if (mat) {
      out.push('Materia: ' + mat.nombre + ' (' + mat.sigla + '), ' + (mat.cuat || []).join('/') + (mat.regimen ? ', régimen ' + mat.regimen : '') + '.');
      const h = respHorarios(q, datos, mat); if (h.filas.length) out.push(h.texto + ' ' + h.filas.join(' | '));
      const m = respMesas(q, datos, hoy, mat); if (m.filas.length) out.push(m.texto + ' ' + m.filas.join(' | '));
    }
    const p = respPreguntas(q, datos); if (p) out.push('FAQ: ' + p.titulo + ' → ' + p.texto);
    const g = respGlosario(q, datos); if (g) out.push('Glosario: ' + g.texto);
    return out.map(s => s.slice(0, 700)).slice(0, 5);
  }

  // ---- Entrada principal ----
  function responder(pregunta, datos, hoy) {
    const q = String(pregunta || '').slice(0, 300);
    const nq = norm(q);
    hoy = hoy || new Date().toISOString().slice(0, 10);
    datos = datos || {};
    if (!nq) return { intencion: 'vacio', texto: 'Escribime una pregunta, por ejemplo «¿cuándo rindo Corrección de Estilo?».', filas: [], links: [], confianza: 0, contexto: [] };
    const materia = buscarMateria(q, datos);
    const A = re => tiene(nq, re);
    let r = null;

    if (A(/\b(hola|buenas|buen dia|buenas tardes|buenas noches|que tal)\b/) && nq.split(' ').length <= 3) r = { intencion: 'saludo', texto: 'Hola. Preguntame por mesas, horarios, programas, feriados, fechas del calendario o términos del glosario.', filas: [], links: [], confianza: 1 };
    else if (A(/\b(instagram|insta|ig|redes|cuenta de|novedades de)\b/)) r = respInstagram(q, datos, materia);
    else if (A(/\b(feriado|feriados|fin de semana largo|puente|no laborable)\b/)) r = respFeriados(q, datos, hoy);
    else if (A(/\b(programa|programas|bibliografia|contenidos|regimen|promocion)\b/) && materia) r = respPrograma(q, datos, materia);
    else if (A(/\b(mesa|mesas|final|finales|examen|examenes|rend\w*|rind\w*|llamado|llamados)\b/)) r = respMesas(q, datos, hoy, materia);
    else if (A(/\b(horario|horarios|comision|comisiones|docente|docentes|profe|profesor|aula|aulas|quien da|quienes dan|a que hora|que dias|cursar|cursada|dicta|dictan)\b/)) r = respHorarios(q, datos, materia);
    else if (A(/\b(inscripcion|inscripciones|inscribir|inscribo|suiga|siu|guarani|receso|cuatrimestre|empiezan las clases|comienzo|inicio)\b/)) r = respCalendario(q, datos, hoy);

    if (!r && materia) r = respMateria(q, datos, materia, hoy);   // nombró una materia y nada más: ficha corta
    if (!r || r.confianza < 0.45) {
      const alt = respGlosario(q, datos) || respPreguntas(q, datos);
      if (alt) r = alt;
    }
    if (!r) {
      const q2 = encodeURIComponent(q.slice(0, 80));
      r = { intencion: 'nada', texto: 'No encontré una respuesta segura en los datos de Galera. Probá con otras palabras, o buscalo en el sitio.', filas: [], links: [{ t: 'Buscar «' + q.slice(0, 40) + '» en Galera', url: '/buscar/?q=' + q2 }], confianza: 0 };
    }
    r.contexto = contexto(q, datos, hoy);
    r.links = (r.links || []).filter(l => urlOk(l.url));
    return r;
  }

  // Baja los datos que el motor necesita, a partir de datos/indice.json. `json(nombre)` devuelve la promesa del archivo (la pone quien llama:
  // fetch en el navegador, lectura de disco en las pruebas). Un archivo opcional que falla no tira todo: queda vacío.
  async function cargarDatos(json) {
    const ind = await json('indice.json');
    const ultimo = a => (a && a[0]) ? json(a[0].archivo) : Promise.resolve(null);
    const [edicion, calendario, oferta, mesas, idiomas, preguntas, glosario, cuentas] = await Promise.all([
      ultimo(ind.carreras), ultimo(ind.calendarios), ultimo(ind.ofertas), ultimo(ind.mesas), ultimo(ind.idiomas),
      json('preguntas.json'), json('glosario.json'), json('cuentas-ig.json').catch(() => ({ cuentas: [] }))]);
    return { edicion, calendario, oferta, mesas: mesas ? [mesas] : [], idiomas, preguntas, glosario, cuentas };
  }

  return { responder, cargarDatos, buscarMateria, norm, contexto, respMesas, respHorarios, respFeriados, respCalendario };
});
