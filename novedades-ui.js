// Galera: pantalla de Novedades (/novedades/): el registro de lo publicado, por perfil, y lo que se pidió por el buzón.
// Va en el grupo «novedades» de MARCO.carga (tools/armar.py): app.js lo baja recién al abrir esa pantalla.
// En app.js quedan cargarNovedades (la usa también el inicio), el plan breve (lo comparte Cómo ayudar) y fmtLarga.
// Al nivel superior solo hay declaraciones.
'use strict';
// PEDIDOS: lo que se pidió por 💡, resumido y sin datos personales (datos/pedidos.json lo baja cursada_datos.py de la planilla del buzón).
async function cargarPedidos() {
  if (D.pedidos || cargarPedidos.va) return;
  cargarPedidos.va = true;
  try { D.pedidos = await json('pedidos.json'); } catch (e) { D.pedidos = { pedidos: [], error: true }; }
  if (V.tab === 'novedades') render();
}
const ESTADO_PEDIDO = { nuevo: ['Recibido', ''], proceso: ['En proceso', 'mos'], hecho: ['Hecho', 'ok'], no: ['No por ahora', 'tin'] };
function verNov(modo) { V.nov = modo; history.replaceState(null, '', rutaActual()); render(); }
function verVersionNov(v) {
  V.nov = ''; history.replaceState(null, '', rutaActual()); render();
  const el = document.getElementById('nov-v' + v); if (el) el.scrollIntoView({ block: 'start' });
}
// Cada novedad lleva su perfil: estudiante (por defecto), profesional o todos. Cada perfil ve las suyas y las de todos.
const perfilNovVisible = x => { const p = x.perfil || 'estudiante'; return p === 'todos' || p === (esPro() ? 'profesional' : 'estudiante'); };
const filtroNov = () => `<div class="gl-barra"><div class="gl-filtros" role="group" aria-label="Qué ver en Novedades">${[['', 'Todo'], ['pedidos', 'Lo que pidieron']].map(([k, t]) =>
  `<button type="button" aria-pressed="${V.nov === k}" data-clic="verNov" data-clic-a="[${arg(k)}]">${t}</button>`).join('')}</div></div>`;
const CHIP_PEDIDO = { '': 'gl-chip--neutro', mos: 'gl-chip--aviso', ok: 'gl-chip--ok', tin: 'gl-chip--neutro' };
const cabNov = '<div class="gl-cab"><h2 class="gl-display">Novedades</h2></div><p class="gl-baja">Lo último que se publicó en el sitio, de lo más nuevo a lo más viejo.</p>';
function vPedidos() {
  if (!D.pedidos || !D.novedades) { cargarPedidos(); cargarNovedades(); return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}<p class="gl-vacio" role="status">Cargando los pedidos…</p></div>`; }
  if (D.pedidos.error) return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}<p class="gl-vacio" role="alert">No pude cargar esto. Puede ser la conexión. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>`;
  const vers = new Set(D.novedades.novedades.map(x => x.v)), orden = { nuevo: 0, proceso: 0, hecho: 1, no: 2 };
  const L = D.pedidos.pedidos.filter(p => ESTADO_PEDIDO[p.estado]).sort((a, b) => (orden[a.estado] - orden[b.estado]) || (a.fecha < b.fecha ? 1 : -1));
  const tarjeta = p => { const [t, c] = ESTADO_PEDIDO[p.estado];
    return `<li><div class="gl-tarjeta"><span class="gl-chip ${CHIP_PEDIDO[c] || 'gl-chip--neutro'}">${t}</span><p class="gl-nov-tx">${esc(p.resumen)}</p>
      <p class="meta">Pedido el ${fmtLarga(p.fecha)}${p.estado === 'hecho' && Number.isInteger(p.v) && vers.has(p.v) ? ` · <a href="/novedades/" data-clic="verVersionNov" data-clic-a="[${arg(p.v)}]" data-clic-pd>Salió en v${p.v}</a>` : ''}</p></div></li>`; };
  return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}
    <p class="gl-baja">Lo que se pidió con «Contame qué falta», resumido y sin datos de quien lo mandó: primero lo que sigue pendiente, después lo que ya salió.</p>
    <p class="gl-nov-acc"><button class="gl-btn gl-btn--sec" type="button" data-clic="idea">Pedir algo</button></p>` +
    (L.length ? `<ul class="gl-rejilla gl-rejilla--2">${L.map(tarjeta).join('')}</ul>` : '<p class="gl-vacio">Todavía nadie pidió nada. Estrenalo vos.</p>') + '</div>';
}
function vNovedades() {
  if (V.nov === 'pedidos') return vPedidos();
  cargarSostener();   // el plan (planBreve) vive en plan.json
  cargarPedidos();   // para marcar en cada novedad los pedidos que respondió (el vínculo vive en pedidos.json: estado hecho + v)
  if (!D.novedades) { cargarNovedades(); return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}<p class="gl-vacio" role="status">Cargando las novedades…</p></div>`; }
  if (D.novedades.error) return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}<p class="gl-vacio" role="alert">No pude cargar esto. Puede ser la conexión. <button class="gl-btn gl-btn--sec" type="button" data-clic="recargar">Probar de nuevo</button></p></div>`;
  const N = D.novedades.novedades.filter(x => Number.isInteger(x.v) && perfilNovVisible(x)), vers = [...new Set(N.map(x => x.v))].sort((a, b) => b - a);
  const hechos = (D.pedidos && D.pedidos.pedidos || []).filter(p => p.estado === 'hecho' && Number.isInteger(p.v));
  const tarjeta = x => { const tm = (TEMAS_NOV.find(t => t[0] === x.tipo) || ['', ''])[1], meta = [tm, x.para ? 'Para: ' + esc(x.para) : ''].filter(Boolean).join(' · ');
    return `<div class="gl-nov-item"><h3 class="gl-nov-t">${esc(x.titulo)}</h3>
    ${x.texto ? `<p class="gl-nov-tx">${esc(x.texto)}</p>` : ''}
    ${hechos.filter(p => p.v === x.v).map(p => `<p class="meta"><span class="gl-chip gl-chip--ok">Lo pidieron</span> «${esc(p.resumen)}» <a href="/novedades/?ver=pedidos" data-clic="verNov" data-clic-a="[&quot;pedidos&quot;]" data-clic-pd>Ver pedidos</a></p>`).join('')}
    ${(meta || enlaceNov(x.url)) ? `<p class="meta">${meta}${enlaceNov(x.url).replace(/^ · /, meta ? ' · ' : '')}</p>` : ''}</div>`; };
  return `<div class="gl-v gl-nov">${cabNov}${filtroNov()}<div class="gl-nov-pag"><aside class="gl-lateral" aria-label="Avisos"><div class="gl-tarjeta"><p class="gl-rotulo">Mail de los lunes</p><p>Las novedades y las mesas de la semana, en tu correo. Sin cuenta.</p>
    <button class="gl-btn" type="button" data-clic="avisame">Recibir novedades por mail</button></div>${planBreve(D.sostener && D.sostener.plan)}</aside><section class="gl-nov-lista" aria-label="Versiones">` +
    vers.map(v => { const L = N.filter(x => x.v === v).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
      return `<article class="gl-nov-fila" id="nov-v${v}"><div class="gl-nov-ver"><b>v${v}</b>${v === vers[0] ? '<span class="gl-chip gl-chip--ok">Última</span>' : ''}<span>${fmtLarga(L[0].fecha)}</span></div><div>${L.map(tarjeta).join('')}</div></article>`; }).join('') + '</section></div></div>';
}
const enlaceNov = u => { const r = typeof u === 'string' && /^https:\/\/ficha\.github\.io\/cursada\/(#[a-z]+)?$/.test(u) ? u.replace(/^https:\/\/ficha\.github\.io\/cursada\//, '') : ''; return r && r !== '#donar' ? ` · <a href="${esc(r)}">Verlo en Galera →</a>` : ''; };
