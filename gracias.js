// Galera: lo que aparece después de descargar un apunte (v201): la invitación a pasarlo a la cursada y a aportar.
// Va en el grupo «gracias» de MARCO.carga (tools/armar.py): app.js lo pide apenas hay un bloque de descargas a la vista (cargarDescargas).
// Las acciones (mandarDescarga, aporteDescarga) están registradas en ACC de app.js. Al nivel superior solo hay declaraciones.
'use strict';
// Después de una descarga (v201): en el mismo lugar, sin ventana ni cartel encima, la invitación a pasarlo a la cursada y a aportar.
// Sale una vez por pantalla. El contador sale de datos/sostener-aportes.json y solo se muestra si ya hay aportes en el mes.
function graciasDescarga(item, alcance) {
  const caja = alcance === 'materia' ? $('.gl-desc--materia') : $('#desc-apunte');
  if (!caja || caja.querySelector('.gl-desc-gracias')) return;
  const [materia, apunte] = String(item).split('/'), ap = alcance === 'materia' ? '' : apunte || '';
  caja.insertAdjacentHTML('beforeend', `<div class="gl-desc-gracias" role="status"><p><b>¿Te sirvió?</b> Pasáselo a alguien de tu cursada: le sirve igual que a vos.</p>
    <div class="botones"><button class="gl-btn gl-btn--sec" type="button" data-clic="mandarDescarga" data-clic-a="[${arg(materia)},${arg(ap)}]">Mandar por WhatsApp</button>
    <a class="gl-btn gl-btn--ter" href="${urlSegura(DONAR.cafecito)}" target="_blank" rel="noopener" data-clic="aporteDescarga">Invitame un cafecito</a></div>
    <p class="gl-chico">Galera es gratis y sin publicidad, y la sostengo solo. <a href="/sostener/">Cómo ayudar</a><span class="gl-desc-cubre"></span></p></div>`);
  medir('gracias_ver', { origen: 'descarga', alcance });
  const poner = A => { const s = caja.querySelector('.gl-desc-cubre'), p = A && A.meta_ars > 0 && A.recibido_ars > 0 ? Math.min(100, Math.round(A.recibido_ars * 100 / A.meta_ars)) : 0; if (s && p) s.textContent = ` · Este mes, los aportes ya cubren el ${p} % de lo que cuesta.`; };
  // El pedido sale un momento después: si saliera junto con la descarga, Safari lo cancela. Si falla, se vuelve a pedir la próxima vez.
  if (D.aportesMes !== undefined) poner(D.aportesMes); else setTimeout(() => json('sostener-aportes.json').then(A => { D.aportesMes = A; poner(A); }, () => { }), 1500);
}
function mandarDescarga(materia, apunte) {
  const m = ((D.resumenes && D.resumenes.materias) || []).find(x => x.id === materia), a = apunte && D.apuntes ? D.apuntes[materia + '/' + apunte] : null;
  const txt = `Te paso ${a ? 'este apunte' : 'los apuntes'}${m ? ' de ' + m.nombre : ''}${a ? ': ' + a.titulo : ''}, para leer o descargar en PDF. Gratis y sin cuenta: ${urlRes(materia, a ? apunte : '')}`;
  medir('share', { method: 'whatsapp', content_type: a ? 'apunte' : 'materia', item_id: materia + (a ? '/' + apunte : ''), origen: 'descarga' });
  window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}
function aporteDescarga() { medir('aporte_clic', { escalon: 'unico', origen: 'descarga' }); }
