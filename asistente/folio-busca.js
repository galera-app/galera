// Folio en el buscador: responde primero, con los datos de Galera, cuando la búsqueda es una pregunta concreta (mesas, horarios, programa, feriados, fechas, glosario o la ficha de una materia).
// Lo baja app.js recién cuando alguien busca (junto con nucleo.js); si algo falla devuelve null y la búsqueda sigue sola.
(function () {
  'use strict';
  let datos = null;
  const SIN_CARD = new Set(['nada', 'vacio', 'saludo', 'preguntas']);   // «preguntas» ya sale como «Respuesta rápida» del buscador
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  window.FolioBusca = {
    responder(q) {
      datos = datos || window.Asistente.cargarDatos(async f => { const r = await fetch('/datos/' + f); if (!r.ok) throw new Error(f); return r.json(); });
      return datos.then(d => {
        const r = window.Asistente.responder(q, d, hoy());
        return r.confianza >= 0.6 && !SIN_CARD.has(r.intencion) ? r : null;
      }).catch(() => { datos = null; return null; });
    },
  };
})();
