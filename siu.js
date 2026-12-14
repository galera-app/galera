'use strict';
// Lector de la «Historia académica» del SIU Guaraní (autogestión de la Facultad), pegada como texto. Sin DOM: lo usa siu-ui.js.
// Nada sale del navegador: se lee el texto que la persona pegó y se devuelve qué materias del plan reconoce, con su nota y su fecha.
// Sin probar todavía con una historia real de Filo: el formato se toma del Guaraní 3 (cada actividad con su nombre y su código entre
// paréntesis, la fecha dd/mm/aaaa, el tipo —Examen, Promoción, Equivalencia, Regularidad— la nota con su texto y el resultado),
// pero se lee renglón por renglón y de forma tolerante: el nombre o el código de 4 cifras alcanza para reconocer la materia.
const Siu = (() => {
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
  // Del plan (datos/edicion.json): por código y por nombre, también las opciones (una materia del plan con varias posibles).
  function indice(plan) {
    const codigos = {}, nombres = [];
    (plan.materias || []).forEach(m => {
      const anotar = (o, opcion) => {
        const ref = { id: m.id, opcion, nombre: o.nombre };
        if (o.codigo) codigos[String(o.codigo)] = ref;
        const n = norm(o.nombre); if (n.length >= 6) nombres.push([n, ref]);
      };
      anotar(m, '');
      (m.opciones || []).forEach(o => anotar(o, o.id));
    });
    nombres.sort((a, b) => b[0].length - a[0].length);   // el nombre más largo primero: «Inglés, nivel 2» antes que «Inglés»
    return { codigos, nombres };
  }
  function materiaDe(linea, ix) {
    for (const c of linea.match(/\b\d{4}\b/g) || []) if (ix.codigos[c]) return ix.codigos[c];   // los años (20xx) no son códigos del plan
    const n = ' ' + norm(linea) + ' ';
    const hit = ix.nombres.find(([nom]) => n.indexOf(' ' + nom + ' ') >= 0);
    return hit ? hit[1] : null;
  }
  const NUMEROS = { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  function fecha(t) {
    const m = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
    if (!m) return '';
    const d = +m[1], mes = +m[2];
    return d >= 1 && d <= 31 && mes >= 1 && mes <= 12 ? `${m[3]}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
  }
  // La nota: «8 (Ocho)», «7,50», «10». Se descartan antes las fechas y los códigos, para no tomar el día o el año por la nota.
  function nota(t) {
    const s = ' ' + t.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, ' ').replace(/\(\s*\d{4}\s*\)|\b\d{4,}\b/g, ' ') + ' ';
    const conTexto = s.match(/(?:^|\s)(10|[1-9])(?:[.,](\d{1,2}))?\s*\(\s*([a-záéíóú]+)/i);
    if (conTexto && NUMEROS[norm(conTexto[3])] === +conTexto[1]) return conTexto[1] + (conTexto[2] && +conTexto[2] ? ',' + conTexto[2].replace(/0$/, '') : '');
    const suelta = s.match(/(?:^|\s)(10|[1-9])(?:[.,](\d{1,2}))?(?=\s)/);
    return suelta ? suelta[1] + (suelta[2] && +suelta[2] ? ',' + suelta[2].replace(/0$/, '') : '') : '';
  }
  const valor = n => n ? Number(n.replace(',', '.')) : 0;
  // Qué fue: aprobada (examen, promoción, equivalencia), regular (cursada aprobada, sin final), aplazo, ausente o no se sabe.
  function resultado(t, n) {
    const x = norm(t);
    if (/\bausente\b/.test(x)) return 'ausente';
    if (/\b(reprobad[oa]|desaprobad[oa]|insuficiente|aplazad[oa]|aplazo)\b/.test(x)) return 'aplazo';
    const regular = /\bregular(idad)?\b|\bcursada\b/.test(x) && !/\b(examen|promocion|promocionad[oa]|equivalencia|final)\b/.test(x);
    if (regular && !/\blibre\b/.test(x)) return 'regular';
    if (/\b(aprobad[oa]|promocion|promocionad[oa]|equivalencia)\b/.test(x)) return n && valor(n) < 4 ? 'aplazo' : 'aprobada';
    if (n) return valor(n) >= 4 ? 'aprobada' : 'aplazo';
    return '';
  }
  // Agrupa los renglones: cada vez que aparece una materia del plan empieza un bloque, y los renglones siguientes sin materia se le suman
  // (al copiar de la página, la fecha, la nota y el resultado pueden quedar en renglones aparte).
  function bloques(texto, ix) {
    const out = []; let actual = null, sueltos = 0;
    String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
      const m = materiaDe(l, ix);
      if (m) { actual = { materia: m, texto: l }; out.push(actual); }
      else if (actual && actual.texto.split('\n').length < 6) actual.texto += '\n' + l;
      else sueltos++;
    });
    return { lista: out, sueltos };
  }
  const RANGO = { aprobada: 3, regular: 2, aplazo: 1, ausente: 0, '': 0 };
  // Lo que se reconoce, una fila por materia del plan: la mejor actuación (aprobada > regular > aplazo) y, entre iguales, la más reciente.
  // aplazos: cuántos aplazos hay de cada materia (se informan; no se cargan solos).
  function leer(texto, plan) {
    const ix = indice(plan), { lista, sueltos } = bloques(texto, ix), por = {}, aplazos = {};
    lista.forEach(b => {
      const n = nota(b.texto), r = resultado(b.texto, n), f = fecha(b.texto);
      if (r === 'aplazo') aplazos[b.materia.id] = (aplazos[b.materia.id] || 0) + 1;
      const fila = { id: b.materia.id, opcion: b.materia.opcion, nombre: b.materia.nombre, estado: r, nota: r === 'aprobada' ? n : '', fecha: f };
      const ya = por[fila.id];
      if (!ya || RANGO[r] > RANGO[ya.estado] || (RANGO[r] === RANGO[ya.estado] && f > ya.fecha)) por[fila.id] = fila;
    });
    const filas = Object.keys(por).map(k => por[k]).filter(f => f.estado === 'aprobada' || f.estado === 'regular');
    return { filas, aplazos, reconocidos: lista.length, sueltos };
  }
  // Cómo queda cada materia si se aplica: no se pisa nada mejor ni lo que ya tiene nota o fecha.
  function aplicar(materias, filas) {
    const out = {}, cambios = [];
    filas.forEach(f => {
      const e = materias[f.id] || {};
      if (e.estado === 'aprobada' || (f.estado === 'regular' && e.estado === 'regular')) return;
      const nueva = Object.assign({}, e, { estado: f.estado });
      if (f.opcion && !e.opcion) nueva.opcion = f.opcion;
      if (f.estado === 'aprobada') { if (f.nota && !e.nota) nueva.nota = f.nota; if (f.fecha && !e.aprobada) nueva.aprobada = f.fecha; }
      out[f.id] = nueva; cambios.push(f.id);
    });
    return { materias: out, cambios };
  }
  return { leer, aplicar, norm, nota, fecha, resultado };
})();
if (typeof module !== 'undefined') module.exports = Siu;
