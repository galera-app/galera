// =====================================================================
// HISTORIA ACADÉMICA DEL SIU GUARANÍ (mejora 4): la persona pega lo que copió de «Historia académica» y Galera marca las materias
// aprobadas (con nota y fecha) y las regulares. El lector está en siu.js; todo pasa en el navegador, no se manda nada.
// Se baja con el grupo `siu` de CARGA, recién cuando alguien toca «Pegá tu historia académica» (acción siuAbrir en app.js).
// Sin probar todavía con una historia real de Filo: por eso se muestra la lista antes de aplicar y nada se pisa.
// =====================================================================
function siuDialogo() {
  V.siu = null;
  abrir(cab('Pegá tu historia académica') + `<ol class="u-mt0 chico">
      <li>Entrá al SIU Guaraní de la Facultad y abrí <b>Historia académica</b>.</li>
      <li>Seleccioná toda la tabla (o la página entera) y copiala.</li>
      <li>Pegala acá abajo y tocá <b>Leer</b>.</li></ol>
    <label class="chico" for="siu-t">Tu historia académica</label>
    <textarea id="siu-t" rows="8" spellcheck="false" autocomplete="off" placeholder="Corrección de Estilo (0911)  05/12/2025  Examen  8 (Ocho)  Aprobado"></textarea>
    <div class="botones"><button class="btn" data-clic="siuLeer">Leer</button><button class="btn lin" data-clic="cerrar">Cancelar</button></div>
    <div id="siu-r" aria-live="polite"></div>
    <p class="chico tenue">Lo que pegás no sale de tu navegador. Es nuevo y todavía no lo probamos con una historia real de Filo: mirá la lista antes de cargarla. Lo que ya tenés aprobado no se toca.</p>`, 'siu');
  setTimeout(() => { const t = $('#siu-t'); if (t) t.focus(); }, 50);
}
function siuLeer() {
  const texto = ($('#siu-t') || {}).value || '';
  const r = Siu.leer(texto, D.plan), cambia = Siu.aplicar(E.materias, r.filas).cambios;
  V.siu = r;
  const nAplazos = Object.keys(r.aplazos).reduce((a, k) => a + r.aplazos[k], 0);
  medir('siu_leido', { reconocidas: r.filas.length, nuevas: cambia.length });
  const caja = $('#siu-r');
  if (!r.filas.length) {
    caja.innerHTML = `<p class="chico">${texto.trim() ? 'No reconocí ninguna materia del plan aprobada o regular en lo que pegaste.' : 'Primero pegá tu historia académica.'}
      ${texto.trim() ? 'Si querés, <button class="enlace" data-clic="idea">mandame cómo se ve</button> (sin tus datos) y lo ajusto.' : ''}</p>`;
    return;
  }
  const fila = f => `<li><b>${esc(f.nombre)}</b>: ${f.estado === 'aprobada' ? 'aprobada' + (f.nota ? ' con ' + esc(f.nota) : '') + (f.fecha ? ', el ' + fmt(f.fecha) : '') : 'regular (te falta el final)'}${cambia.indexOf(f.id) < 0 ? ' <span class="tenue">(ya la tenías)</span>' : ''}</li>`;
  caja.innerHTML = `<p class="chico">Reconocí ${r.filas.length === 1 ? 'una materia' : r.filas.length + ' materias'}:</p><ul class="chico">${r.filas.map(fila).join('')}</ul>
    ${nAplazos ? `<p class="chico tenue">También vi ${nAplazos === 1 ? 'un aplazo' : nAplazos + ' aplazos'}. Los aplazos no se cargan solos: si querés contarlos en el promedio, sumalos en cada materia.</p>` : ''}
    ${cambia.length ? `<div class="botones"><button class="btn" data-clic="siuAplicar">Cargar ${cambia.length === 1 ? 'esta materia' : 'estas ' + cambia.length + ' materias'}</button></div>` : '<p class="chico">Ya tenías todo eso cargado.</p>'}`;
}
function siuAplicar() {
  if (!V.siu) return;
  const r = Siu.aplicar(E.materias, V.siu.filas);
  r.cambios.forEach(id => Object.assign(mat(id), r.materias[id]));
  V.siu = null;
  guardar(); medir('siu_cargado', { materias: r.cambios.length });
  cerrar(); render(); listoRapido();
  aviso(r.cambios.length === 1 ? 'Cargué una materia de tu historia académica' : `Cargué ${r.cambios.length} materias de tu historia académica`);
}
