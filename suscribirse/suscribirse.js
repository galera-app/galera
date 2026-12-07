// Suscribirse · Galera. Dos escenas de three.js:
// 1. Portada: el título va en la caja de un marco de hiedra dibujado y animado en canvas 2D (portadaPropia; portada() es el marco de libro de horas, CC0). El marco tiene ancho fijo (--f en el CSS)
//    alrededor de la caja del texto y la imagen no se estira: lo que no entra se corta.
// 2. El libro: arranca cerrado, con la tapa de Galera; al abrirlo, cada sección es una página con su grabado.
// Los colores salen de tokens.css (se leen en vivo, así sigue al modo oscuro). Sin WebGL todo funciona: las escenas son
// decoración (aria-hidden) y la lista de secciones está en texto.
import * as THREE from './vendor/three.module.min.js';

const SITIO = 'https://galera.com.ar';
const BUZON = 'https://script.google.com/macros/s/AKfycby-TbCIhqczXLYYUZXjagKyphO9sNYmZvTakpeUW_iI3lqSmahk_nUjBLJMBpFDkW5m/exec';
const CONTACTO = document.querySelector('.pie a[href^="mailto:"]');   // el mail de contacto vive en el pie del HTML
// Borrador: fuera de galera.com.ar (también en la vista local), el formulario no manda nada: lo simula y lo dice.
const BORRADOR = !/(^|\.)galera\.com\.ar$/.test(location.hostname);
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tok = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
const css = (el, n) => parseFloat(getComputedStyle(el).getPropertyValue('--' + n)) || 0;

// Grupos del menú (marco/sitio.json) y el grabado de cada sección (img/grabados/, máscaras de datos/grabados.json).
// fy: dónde se centra el recorte en vertical (0 arriba, 1 abajo).
const GRUPOS = {
  planificar: { t: 'Planificar', items: [
    ['Mi carrera', '/carrera/', 'Notas, promedio con y sin CBC, lo que falta.', 'encuadernador', .45],
    ['Horarios', '/horarios/', 'Armá el cuatrimestre sin superposiciones.', 'diderot-caja', .4],
    ['Calendario', '/calendario/', 'Inscripciones, cursada, mesas y feriados.', 'cordero', .5]] },
  estudiar: { t: 'Estudiar', items: [
    ['Resúmenes', '/r/', '119 apuntes y 1293 preguntas de 10 materias.', 'mielot', .5],
    ['Biblioteca', '/biblioteca/', 'Libros y revistas del sector, con su link oficial.', 'monje', .5],
    ['Glosario', '/glosario/', '210 términos y un grafo de conceptos.', 'adan', .12]] },
  producir: { t: 'Producir', items: [
    ['Simuladores', '/simuladores/', 'Papel, formatos, paginación, escandallo y más.', 'fundidor', .45],
    ['Antes de imprimir', '/antes-de-imprimir/', 'Revisá tu PDF e imponé tu fanzine.', 'imprenta', .5],
    ['Imprenta', '/imprenta/', 'De tu texto a un fanzine listo para imprimir.', 'stradanus', .42]] },
  descubrir: { t: 'Descubrir', items: [
    ['Eventos', '/eventos/', 'Ferias, convocatorias y subsidios del libro.', 'briefmaler', .45],
    ['Directorio', '/directorio/', 'Editoriales, imprentas y librerías de Argentina.', 'papelero', .45],
    ['Links útiles', '/links/', 'Los sitios oficiales que más se usan.', 'grabador', .45],
    ['Mapas de lectura', '/lecturas/', 'Qué se lee en Letras, materia por materia.', 'dibujante', .4]] },
  galera: { t: 'Galera', items: [
    ['Novedades', '/novedades/', 'Lo último que se publicó.', 'pantera', .5],
    ['Preguntas frecuentes', '/preguntas/', 'Sobre la carrera y sobre Galera.', 'basilisco', .5],
    ['Arcade', '/arcade/', 'Juegos del oficio para desafiar a alguien.', 'dragon', .5],
    ['Cómo ayudar', '/sostener/', 'Horas, costos y aportes.', 'caballero', .3]] },
};
const ORDEN = { estudiante: ['planificar', 'estudiar', 'producir', 'descubrir', 'galera'], profesional: ['producir', 'descubrir', 'estudiar', 'galera', 'planificar'] };
const TEMAS = { estudiante: ['herramientas', 'resumenes', 'fechas'], profesional: ['herramientas', 'profesional'] };

// ---------------- perfil ----------------
let perfil = 'estudiante';
try { perfil = localStorage.getItem('galera.suscribirse.perfil') === 'profesional' ? 'profesional' : 'estudiante'; } catch (e) {}
const tocados = new Set();   // los temas que la persona tocó a mano no se pisan al cambiar de perfil
let libro = null;
function ponerPerfil(p, guardar) {
  perfil = p; document.body.dataset.perfil = p;
  document.querySelectorAll('button[data-perfil]').forEach(b => {
    const si = b.dataset.perfil === p; b.classList.toggle('on', si);
    if (b.getAttribute('role') === 'radio') { b.setAttribute('aria-checked', si); b.tabIndex = si ? 0 : -1; }
    else b.setAttribute('aria-pressed', si);
  });
  document.querySelectorAll('input[name="tema"]').forEach(i => { if (!tocados.has(i.value)) i.checked = TEMAS[p].includes(i.value); });
  listaGrupos(); if (libro) libro.armar();
  if (guardar) try { localStorage.setItem('galera.suscribirse.perfil', p); } catch (e) {}
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-perfil]'); if (b) ponerPerfil(b.dataset.perfil, true); });
document.querySelectorAll('input[name="tema"]').forEach(i => i.addEventListener('change', () => tocados.add(i.value)));
document.querySelector('.gl-perfiles').addEventListener('keydown', e => {   // radiogroup: las flechas cambian y mueven el foco
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault(); const p = perfil === 'estudiante' ? 'profesional' : 'estudiante';
  ponerPerfil(p, true); document.querySelector(`.gl-perfil[data-perfil="${p}"]`).focus();
});

function secciones() { return ORDEN[perfil].flatMap(k => GRUPOS[k].items.map(it => ({ t: it[0], url: SITIO + it[1], ruta: it[1], d: it[2], img: it[3], fy: it[4], g: GRUPOS[k] }))); }
function listaGrupos() {
  document.getElementById('grupos').innerHTML = ORDEN[perfil].map(k => {
    const g = GRUPOS[k];
    return `<div class="grupo"><h4>${g.t}</h4><ul>${g.items.map(([t, u, d]) =>
      `<li><a href="${SITIO}${u}"><b>${t}</b><span>${d}</span></a></li>`).join('')}</ul></div>`;
  }).join('');
}

// ---------------- formulario (mismo buzón y acción que «Avisame» en app.js) ----------------
const abierto = Date.now();
const mailValido = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const campoMail = document.getElementById('mail');
campoMail.addEventListener('input', () => campoMail.removeAttribute('aria-invalid'));
document.getElementById('form').addEventListener('submit', async e => {
  e.preventDefault();
  const nota = document.getElementById('nota'), boton = document.getElementById('enviar');
  const email = campoMail.value.trim();
  const temas = [...document.querySelectorAll('input[name="tema"]:checked')].map(i => i.value);
  if (!mailValido(email)) { campoMail.setAttribute('aria-invalid', 'true'); nota.innerHTML = '<span class="alerta">Revisá el mail: parece que tiene un error.</span>'; return campoMail.focus(); }
  if (!temas.length) { nota.innerHTML = '<span class="alerta">Elegí al menos un tema.</span>'; return document.querySelector('input[name="tema"]').focus(); }
  boton.disabled = true; boton.textContent = 'Enviando…';
  try {
    if (BORRADOR) { await new Promise(ok => setTimeout(ok, 700)); return listo(email, true); }
    const r = await fetch(BUZON, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ sitio: 'cursada', accion: 'suscribir', email, temas, materias: [], perfil, origen: 'suscribirse',
        web: document.getElementById('web').value, ms: Date.now() - abierto }) });
    const j = await r.json(); if (!j.ok) throw new Error(j.error || 'No se pudo completar');
    listo(email, false);
  } catch (err) {
    boton.disabled = false; boton.textContent = 'Suscribirme';
    nota.innerHTML = `<span class="alerta">${esc(err.message || 'Sin conexión')}.</span> Probá de nuevo en un rato` +
      (CONTACTO ? `, o escribime a <a href="${esc(CONTACTO.href)}">${esc(CONTACTO.textContent)}</a>.` : '.');
  }
});
function listo(email, simulado) {
  const papel = document.querySelector('.suma-papel');
  papel.innerHTML = `<div class="listo" role="status" tabindex="-1">${simulado ? '<p class="gl-rotulo">Borrador: no se mandó nada</p>' : ''}<h3>Revisá tu mail</h3>
    <p>Te mandé un mail a <b>${esc(email)}</b> para que confirmes. Llega de <b>Galera</b> con el asunto <b>«Confirmá tu suscripción a Galera»</b>: tocá el botón y desde el próximo lunes te llegan las novedades.</p>
    <p class="gl-chico">Si no lo ves en unos minutos, mirá en Spam o Promociones. El link sirve por 7 días; si te equivocaste de mail, no lo confirmes y se borra solo.</p>
    <p><a class="gl-btn" href="${SITIO}/">Ir a Galera</a></p></div>`;
  papel.querySelector('.listo').focus();
}

function hayWebGL() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } }
const GL = hayWebGL();
const visibleCuando = (el, fn) => new IntersectionObserver(([e]) => fn(e.isIntersecting)).observe(el);
const oscuro = matchMedia('(prefers-color-scheme: dark)');
const vec3 = s => { const c = new THREE.Color(s).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };   // el shader del marco escribe sRGB tal cual

// =====================================================================
// 1. PORTADA: el marco iluminado
// =====================================================================
// Marco propio (hiedra): se dibuja en un canvas 2D transparente, sin imagen, directo sobre el fondo.
// Todo se recorta a la banda (entre la caja del texto y el filete de afuera). El dibujo se desliza por el perímetro; se pausa
// fuera de pantalla y, con «reducir movimiento», queda quieto. Colores en vivo desde tokens.css.
function portadaPropia() {
  const canvas = document.getElementById('marco'), fija = document.querySelector('.portada-fija'), texto = document.querySelector('.portada-texto');
  const credito = document.getElementById('marco-credito');
  const c2 = canvas.getContext('2d'), TAU = Math.PI * 2;
  let W = 0, H = 0, dpr = 1, F = 100, pts = null, P = 100, N = 1, caja = null, visible = true, raf = 0, actual = 'a'; const t0 = performance.now();
  // Perímetro (sentido horario) de la línea media de la banda, con esquinas redondeadas, muestreado cada ~2 px.
  function perimetro(x0, y0, x1, y1, r) {
    const out = [], paso = 2, seg = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / paso));
      for (let i = 0; i < n; i++) out.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
    const arco = (cx, cy, a0) => { const n = Math.max(2, Math.round(r * Math.PI / 2 / paso));
      for (let i = 0; i < n; i++) { const a = a0 + (Math.PI / 2) * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    seg(x0 + r, y0, x1 - r, y0); arco(x1 - r, y0 + r, -Math.PI / 2);
    seg(x1, y0 + r, x1, y1 - r); arco(x1 - r, y1 - r, 0);
    seg(x1 - r, y1, x0 + r, y1); arco(x0 + r, y1 - r, Math.PI / 2);
    seg(x0, y1 - r, x0, y0 + r); arco(x0 + r, y0 + r, Math.PI);
    return out.map((q, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d; return { x: q[0], y: q[1], tx, ty, nx: ty, ny: -tx }; });
  }
  const en = i => pts[((Math.round(i) % pts.length) + pts.length) % pts.length];
  const at = (s, d) => { const q = en(s); return [q.x + q.nx * d, q.y + q.ny * d, q]; };   // punto del perímetro en s, corrido d hacia afuera
  function linea(s0, s1, paso, d, ancho, color, alpha) {
    c2.beginPath(); for (let s = s0, i = 0; s <= s1; s += paso, i++) { const p = at(s, d(s)); i ? c2.lineTo(p[0], p[1]) : c2.moveTo(p[0], p[1]); }
    c2.strokeStyle = color; c2.lineWidth = ancho; c2.globalAlpha = alpha == null ? 1 : alpha; c2.stroke(); c2.globalAlpha = 1;
  }
  function hoja(x, y, ang, largo, ancho, tinta, relleno) {
    c2.save(); c2.translate(x, y); c2.rotate(ang);
    c2.beginPath(); c2.moveTo(0, 0); c2.quadraticCurveTo(largo * .45, -ancho, largo, 0); c2.quadraticCurveTo(largo * .45, ancho, 0, 0); c2.closePath();
    c2.fillStyle = relleno; c2.fill(); c2.strokeStyle = tinta; c2.lineWidth = 1.1; c2.stroke();
    c2.beginPath(); c2.moveTo(largo * .08, 0); c2.lineTo(largo * .82, 0); c2.lineWidth = .8; c2.stroke(); c2.restore();
  }

  // Hiedra: dos tallos trenzados con hojas mecidas
  function dibA(t, fase, col) {
    const A = F * .2;
    for (const signo of [1, -1]) linea(0, pts.length, 2, s => signo * A * Math.sin(TAU * s / P - fase), 1.8, col.tinta);
    for (let k = 0; k < N * 2; k++) {
      const s = (fase / TAU + .25 + k / 2) * P, signo = k % 2 ? -1 : 1, [bx, by, q] = at(s, signo * A), base = Math.atan2(q.ty, q.tx);
      const mece = .16 * Math.sin(t * 1.3 + k * 1.7) * (QUIETO ? 0 : 1), largo = F * (.46 + (QUIETO ? 0 : .03 * Math.sin(t * 1.1 + k)));
      hoja(bx, by, base - signo * .95 + mece, largo, largo * .26, col.tinta, col.marca + '33');
      hoja(bx, by, base + signo * .55 - mece, largo * .62, largo * .17, col.tinta, col.marca + '22');
    }
    for (let k = 0; k < N * 2; k++) { const q = en((fase / TAU + k / 2) * P); c2.beginPath(); c2.arc(q.x, q.y, 2.6, 0, 7); c2.fillStyle = col.tinta; c2.fill(); }
  }

  const VAR = { a: { k: 2.4, dib: dibA } };

  function geometria() {
    const v = VAR[actual]; L = pts.length * 2; N = Math.max(4, Math.round(pts.length * 2 / (F * v.k))); P = pts.length / N;
  }
  let L = 1;
  function medir() {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const a = canvas.getBoundingClientRect(), b = texto.getBoundingClientRect(), pad = css(fija, 'pad'); F = css(fija, 'f');
    caja = { x0: b.left - a.left - pad, y0: b.top - a.top - pad, x1: b.right - a.left + pad, y1: b.bottom - a.top + pad };
    pts = perimetro(caja.x0 - F / 2, caja.y0 - F / 2, caja.x1 + F / 2, caja.y1 + F / 2, Math.max(F * .5, 8));
    geometria(); dibujar(performance.now());
  }
  function dibujar(ahora) {
    if (!pts) return;
    const t = (ahora - t0) / 1000, fase = QUIETO ? 0 : t * .55, col = { tinta: tok('tinta'), marca: tok('marca'), texto2: tok('texto2'), bg: tok('bg') };
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, W, H); c2.lineCap = c2.lineJoin = 'round';
    c2.strokeStyle = col.texto2; c2.globalAlpha = .55; c2.lineWidth = 1;   // filetes: uno pegado a la caja y otro en el borde de afuera
    c2.strokeRect(caja.x0 - 1, caja.y0 - 1, caja.x1 - caja.x0 + 2, caja.y1 - caja.y0 + 2);
    c2.strokeRect(caja.x0 - F, caja.y0 - F, caja.x1 - caja.x0 + 2 * F, caja.y1 - caja.y0 + 2 * F); c2.globalAlpha = 1;
    c2.save(); c2.beginPath();   // recorte a la banda
    c2.rect(caja.x0 - F, caja.y0 - F, caja.x1 - caja.x0 + 2 * F, caja.y1 - caja.y0 + 2 * F); c2.rect(caja.x0, caja.y0, caja.x1 - caja.x0, caja.y1 - caja.y0);
    c2.clip('evenodd'); VAR[actual].dib(t, fase, col); c2.restore();
  }
  function cuadro(ahora) { raf = 0; dibujar(ahora); if (visible && !QUIETO) raf = requestAnimationFrame(cuadro); }
  const arrancar = () => { if (!raf && visible && !QUIETO) raf = requestAnimationFrame(cuadro); };

  credito.textContent = '';

  new ResizeObserver(medir).observe(fija);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) arrancar(); }).observe(fija);
  oscuro.addEventListener('change', () => dibujar(performance.now()));
  medir(); arrancar();
}

// =====================================================================
// 2. EL LIBRO
// =====================================================================
// Página de 1 × 1,33; la textura, de 768 × 1021. Todas las páginas usan la misma caja: el grabado arriba, siempre del mismo
// tamaño y a la misma altura en el recto y en el verso; el texto abajo, en lugares fijos y achicado si no entra.
const PW = 1, PH = 1.33, SEG = 30, EPS = .0035, TW = 768, TH = 1021, TAPA = .022, VUELO = .025;
const M = { arr: 76, abajo: 84, lomo: 84, afuera: 60 }, CAJA_H = 404;
const imgs = {};
function cargarImg(id) { if (!imgs[id]) { imgs[id] = new Image(); imgs[id].src = `/img/grabados/${id}.webp`; } return imgs[id].decode().catch(() => {}); }

function partir(c, t, ancho) {
  const out = []; let l = '';
  t.split(' ').forEach(p => { const k = l ? l + ' ' + p : p; if (c.measureText(k).width > ancho && l) { out.push(l); l = p; } else l = k; });
  if (l) out.push(l); return out;
}
function colores() { return { bg: tok('bg'), sup2: tok('sup2'), borde: tok('borde'), texto: tok('texto'), texto2: tok('texto2'), tenue: tok('tenue-2'),
  tinta: tok('tinta'), marca: tok('marca'), suave: tok('tinta-suave'), sobre: tok('sobre-color'), click: tok('gl-click') || tok('tinta'), sobreMarca: tok('gl-on-mark') || tok('sobre-color') }; }
// Papel con la sombra del lomo (a la izquierda en el recto, a la derecha en el verso). x: el borde de la caja del lado del lomo.
function hoja(C, lado) {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const c = cv.getContext('2d');
  c.fillStyle = C.bg; c.fillRect(0, 0, TW, TH);
  const x0 = lado === 'recto' ? 0 : TW, g = c.createLinearGradient(x0, 0, lado === 'recto' ? 90 : TW - 90, 0);
  g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, TW, TH);
  const x = lado === 'recto' ? M.lomo : M.afuera;
  return { cv, c, x, ancho: TW - M.lomo - M.afuera, y: M.arr };
}
// Caja del grabado: recorte «cover» del grabado, teñido con el azul de marca sobre Plata.
function cajaGrabado(C, p, id, fy) {
  const { c, x, ancho, y } = p, im = imgs[id];
  c.fillStyle = C.sup2; c.fillRect(x, y, ancho, CAJA_H);
  if (!im || !im.naturalWidth) return;
  const e = Math.max(ancho / im.naturalWidth, CAJA_H / im.naturalHeight), w = im.naturalWidth * e, h = im.naturalHeight * e;
  const t = document.createElement('canvas'); t.width = ancho; t.height = CAJA_H; const k = t.getContext('2d');
  k.drawImage(im, (ancho - w) / 2, (CAJA_H - h) * fy, w, h);
  k.globalCompositeOperation = 'source-in'; k.fillStyle = C.marca; k.fillRect(0, 0, ancho, CAJA_H);
  c.drawImage(t, x, y);
}
// Caja tipográfica (portadilla, «Dejame tu mail», colofón): mismo tamaño y lugar que la del grabado.
function cajaLetra(C, p, fondo, color, letra, fuente) {
  const { c, x, ancho, y } = p;
  c.fillStyle = fondo; c.fillRect(x, y, ancho, CAJA_H);
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = fuente;
  c.fillText(letra, x + ancho / 2, y + CAJA_H / 2); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}
// Texto de la página, en lugares fijos: rótulo, título (hasta 2 renglones, se achica si no entra), bajada (hasta 3), enlace.
function textoPagina(C, p, rotulo, titulo, bajada, enlace) {
  const { c, x, ancho } = p; let y = M.arr + CAJA_H + 64;
  c.font = '600 20px "Instrument Sans"'; c.letterSpacing = '2px'; c.fillStyle = C.texto2; c.fillText(rotulo.toUpperCase(), x, y); c.letterSpacing = '0px';
  let px = 64, lineas;
  do { c.font = `600 ${px}px "Instrument Sans"`; lineas = partir(c, titulo, ancho); px -= 2; } while ((lineas.length > 2 || lineas.some(l => c.measureText(l).width > ancho)) && px > 30);
  px += 2; y += 22 + px;
  c.fillStyle = C.texto; lineas.forEach((l, i) => c.fillText(l, x, y + i * px * 1.08));
  y += (lineas.length - 1) * px * 1.08 + 52;
  c.font = 'italic 400 29px Literata'; c.fillStyle = C.texto2;
  const b = partir(c, bajada, ancho); if (b.length > 3) { b.length = 3; b[2] += '…'; }
  b.forEach((l, i) => c.fillText(l, x, y + i * 42));
  if (enlace) { c.font = '600 26px "Instrument Sans"'; c.fillStyle = C.tinta; c.fillText(enlace, x, TH - M.abajo - 28); }
}
function folioN(C, p, n, lado) {
  const { c } = p; c.font = '500 22px "Instrument Sans"'; c.fillStyle = C.tenue; c.textAlign = lado === 'recto' ? 'right' : 'left';
  c.fillText(String(n), lado === 'recto' ? TW - M.afuera : M.afuera, TH - 36); c.textAlign = 'left';
}
function textura(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function paginaSeccion(C, s, lado, n) {
  const p = hoja(C, lado);
  cajaGrabado(C, p, s.img, s.fy);
  textoPagina(C, p, s.g.t, s.t, s.d, 'Abrir ' + s.ruta + ' →');
  folioN(C, p, n, lado); return textura(p.cv);
}
function portadilla(C) {
  const p = hoja(C, 'verso');
  cajaLetra(C, p, C.marca, C.sobre, 'g', '400 300px UnifrakturMaguntia');
  const { c, x } = p; let y = M.arr + CAJA_H + 150;
  c.font = '400 112px UnifrakturMaguntia'; const g = c.measureText('g').width;
  c.fillStyle = C.marca; c.fillText('g', x, y); c.fillStyle = C.texto; c.fillText('alera', x + g, y);
  c.font = 'italic 400 29px Literata'; c.fillStyle = C.texto2;
  partir(c, 'Herramientas abiertas para quienes hacen libros', p.ancho).forEach((l, i) => c.fillText(l, x, y + 70 + i * 42));
  c.font = '600 26px "Instrument Sans"'; c.fillStyle = C.tinta; c.fillText('Pasá la hoja →', x, TH - M.abajo - 28);
  return textura(p.cv);
}
function paginaSuscribir(C, n) {
  const p = hoja(C, 'verso');
  cajaLetra(C, p, C.suave, C.click, 'Lunes, 8:00', '600 84px "Instrument Sans"');
  textoPagina(C, p, 'Novedades', 'Dejame tu mail', 'Te llega solo lo nuevo que te importa. Gratis, y te das de baja en un toque.', 'Ir al formulario →');
  folioN(C, p, n, 'verso'); return textura(p.cv);
}
function colofon(C) {
  const p = hoja(C, 'recto');
  cajaLetra(C, p, C.sup2, C.marca, 'g', '400 300px UnifrakturMaguntia');
  textoPagina(C, p, 'Colofón', 'Fin', 'Galera se compone en Instrument Sans y Literata, con capitulares en UnifrakturMaguntia. Se actualiza los lunes.', 'Volver a la tapa ↺');
  return textura(p.cv);
}
// Tapa: dos colores, los del par de marca del sistema (--marca de fondo y --gl-on-mark encima: blanco en claro, casi negro
// en oscuro), como el ícono de la app. La g sola va como en el ícono (diseno/marca.md); el logo entero está en la portadilla.
function tapa(C) {
  const W = Math.round(TW * (PW + VUELO) / PW), H = Math.round(TH * (PH + 2 * VUELO) / PH);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = C.marca; c.fillRect(0, 0, W, H);
  c.fillStyle = C.sobreMarca; c.strokeStyle = C.sobreMarca;
  c.fillRect(64, 0, 3, H);                                   // el filete del lomo
  c.lineWidth = 3; c.strokeRect(110, 64, W - 174, H - 128);  // el recuadro
  const cx = 64 + (W - 64) / 2;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = '400 440px UnifrakturMaguntia'; c.fillText('g', cx, 560);
  c.font = '600 34px "Instrument Sans"';
  partir(c, 'Herramientas abiertas para quienes hacen libros', W - 300).forEach((l, i) => c.fillText(l, cx, 720 + i * 46));
  c.font = '600 24px "Instrument Sans"'; c.letterSpacing = '4px'; c.fillText('ABRIR EL LIBRO →', cx + 2, H - 120);
  c.letterSpacing = '0px'; c.textAlign = 'left';
  return textura(cv);
}

// Papel: la textura va también como emisiva, así la página conserva su color y la luz solo agrega la sombra de la curva.
const papelMat = (map, side) => new THREE.MeshLambertMaterial({ map: map || null, emissiveMap: map || null, emissive: 0xffffff, emissiveIntensity: .62, side: side || THREE.FrontSide });

function libroEscena() {
  const canvas = document.getElementById('libro'), escenaEl = canvas.parentElement;
  const ant = document.getElementById('hoja-ant'), sig = document.getElementById('hoja-sig'), rotulo = document.getElementById('hoja-n');
  if (!GL) { canvas.remove(); document.querySelector('.libro-ctl').hidden = true; document.getElementById('libro-ayuda').hidden = true; return; }
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputColorSpace = THREE.SRGBColorSpace;
  const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 50);
  escena.add(new THREE.AmbientLight(0xffffff, .5));
  const sol = new THREE.DirectionalLight(0xffffff, .55); sol.position.set(-1.2, 1.5, 3); escena.add(sol);
  const libroG = new THREE.Group(); libroG.rotation.x = -.6; escena.add(libroG);

  const tela = new THREE.MeshLambertMaterial({ color: 0xffffff }), canto = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const TB = { w: PW + VUELO, h: PH + 2 * VUELO };
  // contratapa: fija abajo a la derecha; arriba lleva el colofón
  const contra = new THREE.Mesh(new THREE.BoxGeometry(TB.w, TB.h, TAPA), tela);
  contra.position.set(TB.w / 2, 0, -.006 - TAPA / 2); libroG.add(contra);
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH).translate(PW / 2, 0, -.0052), papelMat()); libroG.add(fin);
  // tapa: gira sobre el lomo; afuera la tapa, adentro la portadilla
  const tapaG = new THREE.Group(); libroG.add(tapaG);
  const tapaFrente = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .55 });
  const tapaM = new THREE.Mesh(new THREE.BoxGeometry(TB.w, TB.h, TAPA), [tela, tela, tela, tela, tapaFrente, tela]);
  tapaM.position.x = TB.w / 2; tapaG.add(tapaM);
  const guarda = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH).rotateY(Math.PI).translate(PW / 2, 0, -TAPA / 2 - .0008), papelMat()); tapaG.add(guarda);
  // bloques de páginas a cada lado (el canto)
  const bloqueI = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 1), canto), bloqueD = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 1), canto);
  libroG.add(bloqueI, bloqueD);

  let hojas = [], k = 0, paginas = [], tapaTh = 0, camX = PW / 2;
  const total = () => hojas.length + 1;   // k: 0 cerrado; 1 tapa abierta; 1 + j: j hojas pasadas

  function curvar(h) {
    const pos = h.geo.attributes.position, th = h.th, cola = .95 * Math.sin(th);
    let x = 0, z = 0; const xs = [0], zs = [0];
    for (let i = 1; i <= SEG; i++) {
      const u = (i - .5) / SEG, a = Math.min(Math.PI, Math.max(0, th - cola * u * u));   // la punta va atrás: la hoja se curva
      x += Math.cos(a) * PW / SEG; z += Math.sin(a) * PW / SEG; xs.push(x); zs.push(z);
    }
    const p = th / Math.PI, z0 = (1 - p) * (hojas.length - h.i) * EPS + p * (h.i + 1) * EPS;
    for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix <= SEG; ix++) {
      const j = iy * (SEG + 1) + ix; pos.setX(j, xs[ix]); pos.setZ(j, zs[ix] + z0);
    }
    pos.needsUpdate = true; h.geo.computeVertexNormals();
  }
  // la tapa es rígida: gira entera y sube o baja para quedar arriba del bloque cerrado o abajo de las hojas pasadas
  function girarTapa() {
    const p = tapaTh / Math.PI, arriba = hojas.length * EPS + TAPA / 2 + .002, abajo = -.006 - TAPA / 2;
    tapaG.rotation.y = -tapaTh; tapaG.position.z = (1 - p) * arriba + p * abajo + Math.sin(tapaTh) * .02;
  }
  function pintarFijas(C) {
    const poner = (mat, t) => { if (mat.map) mat.map.dispose(); mat.map = mat.emissiveMap = t; mat.needsUpdate = true; };
    poner(tapaFrente, tapa(C)); poner(guarda.material, portadilla(C)); poner(fin.material, colofon(C));
    tela.color.set(C.marca).multiplyScalar(.8); canto.color.set(C.sup2);
    guarda.userData = { t: 'Portadilla', url: SITIO + '/' }; fin.userData = { t: 'Colofón', vuelta: true }; tapaM.userData = { t: 'Tapa', abrir: true };
  }
  function armar() {
    hojas.forEach(h => { libroG.remove(h.frente, h.dorso); h.geo.dispose(); h.frente.material.map.dispose(); h.dorso.material.map.dispose(); });
    const C = colores(); pintarFijas(C);
    const ss = secciones();
    // páginas: secciones de a dos (recto y verso); la última, «Dejame tu mail»
    paginas = ss.map(s => ({ t: s.t, url: s.url, s })).concat([{ t: 'Dejame tu mail', url: '#suma' }]);
    hojas = [];
    for (let i = 0; i < paginas.length / 2; i++) {
      const pr = paginas[2 * i], pv = paginas[2 * i + 1];
      const geo = new THREE.PlaneGeometry(PW, PH, SEG, 1); geo.translate(PW / 2, 0, 0);
      const tr = paginaSeccion(C, pr.s, 'recto', 2 * i + 1);
      const tv = pv.s ? paginaSeccion(C, pv.s, 'verso', 2 * i + 2) : paginaSuscribir(C, 2 * i + 2);
      tv.wrapS = THREE.RepeatWrapping; tv.repeat.x = -1; tv.offset.x = 1;   // el dorso se ve desde atrás: se espeja
      const frente = new THREE.Mesh(geo, papelMat(tr, THREE.FrontSide));
      const dorso = new THREE.Mesh(geo, papelMat(tv, THREE.BackSide));
      frente.userData = pr; dorso.userData = pv;
      const h = { i, geo, frente, dorso, th: i < k - 1 ? Math.PI : 0 }; libroG.add(frente, dorso); hojas.push(h);
    }
    hojas.forEach(curvar);
    k = Math.min(k, total()); tapaTh = k > 0 ? Math.PI : 0; girarTapa(); ponerBloques(); rotular();
  }
  function ponerBloques() {
    const nI = Math.max(0, k - 1), nD = hojas.length - nI;
    bloqueI.scale.z = Math.max(.0001, nI * EPS); bloqueI.position.set(-PW / 2, 0, -.006 + nI * EPS / 2); bloqueI.visible = nI > 0;
    bloqueD.scale.z = Math.max(.0001, nD * EPS); bloqueD.position.set(PW / 2, 0, -.006 + nD * EPS / 2);
  }
  function rotular() {
    if (k === 0) rotulo.textContent = 'Tapa';
    else {
      const i = k === 1 ? guarda.userData : hojas[k - 2].dorso.userData, d = k === total() ? fin.userData : hojas[k - 1].frente.userData;
      rotulo.textContent = `${i.t} · ${d.t}`;
    }
    ant.disabled = k === 0; sig.disabled = k === total();
    ant.setAttribute('aria-label', k === 1 ? 'Cerrar el libro' : 'Hoja anterior');
    sig.setAttribute('aria-label', k === 0 ? 'Abrir el libro' : 'Hoja siguiente');
  }
  let ultimaAccion = 0;
  const ir = n => { n = Math.max(0, Math.min(total(), n)); if (n === k) return; k = n; ultimaAccion = performance.now(); ponerBloques(); rotular(); };
  const pasar = d => ir(k + d);
  ant.addEventListener('click', () => pasar(-1)); sig.addEventListener('click', () => pasar(1));
  document.querySelector('.libro-ctl').addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); pasar(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); pasar(1); }
  });
  libro = { armar };
  oscuro.addEventListener('change', () => armar());

  // arrastre: más de 40 px pasa la hoja; un toque sin arrastre abre la página tocada (o la tapa)
  const rc = new THREE.Raycaster(), pt = new THREE.Vector2(9, 9); let arr = null;
  const puntero = e => { const b = canvas.getBoundingClientRect(); pt.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1)); };
  const tocado = () => { rc.setFromCamera(pt, cam); const objs = [tapaM, guarda, fin]; hojas.forEach(h => objs.push(h.frente, h.dorso)); return rc.intersectObjects(objs)[0]; };
  canvas.addEventListener('pointerdown', e => { arr = { x: e.clientX, hecho: false }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('arrastrando'); });
  canvas.addEventListener('pointermove', e => {
    puntero(e);
    if (arr && !arr.hecho && Math.abs(e.clientX - arr.x) > 40) { arr.hecho = true; pasar(e.clientX < arr.x ? 1 : -1); }
  });
  canvas.addEventListener('pointerup', e => {
    canvas.classList.remove('arrastrando'); const a = arr; arr = null;
    if (!a || a.hecho || Math.abs(e.clientX - a.x) >= 6) return;
    puntero(e); const t = tocado(); if (!t) return; const u = t.object.userData;
    if (u.abrir) ir(1); else if (u.vuelta) ir(0); else if (u.url) location.href = u.url;
  });
  canvas.addEventListener('pointerleave', () => pt.set(9, 9));

  let angosto = false;
  function tam() {
    const w = canvas.clientWidth, h = canvas.clientHeight; r.setSize(w, h, false); cam.aspect = w / h;
    angosto = cam.aspect < 1.1;   // en celular la cámara mira la página derecha y la izquierda queda cortada
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.userData.d = Math.max((angosto ? .62 : 1.14) / (t * cam.aspect), .8 / t);
  }
  new ResizeObserver(tam).observe(escenaEl);
  let visible = false; visibleCuando(canvas, v => { visible = v; });
  const ids = [...new Set(Object.values(GRUPOS).flatMap(g => g.items.map(it => it[3])))];
  Promise.all([document.fonts.load('600 60px "Instrument Sans"'), document.fonts.load('500 20px "Instrument Sans"'), document.fonts.load('italic 400 28px Literata'),
    document.fonts.load('400 120px UnifrakturMaguntia'), ...ids.map(cargarImg)]).then(armar, armar);

  let antes = performance.now();
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const dt = Math.min(.1, (ahora - antes) / 1000); antes = ahora;
    if (!visible || !hojas.length) return;
    // pista: si nadie tocó el libro, la tapa (o la hoja de arriba) levanta la punta cada tanto
    const pista = !QUIETO && ahora - ultimaAccion > 4000 && k < total() ? Math.pow(Math.max(0, Math.sin(ahora / 900)), 6) : 0;
    const f = 1 - Math.exp(-dt * 5.5), suave = (v, obj) => QUIETO || Math.abs(obj - v) < .0005 ? obj : v + (obj - v) * f;   // por tiempo, no por cuadro
    const objTapa = k > 0 ? Math.PI : pista * .3;
    if (tapaTh !== objTapa) { tapaTh = suave(tapaTh, objTapa); girarTapa(); }
    hojas.forEach(h => {
      const obj = h.i < k - 1 ? Math.PI : (h.i === k - 1 ? pista * .22 : 0);
      if (h.th === obj) return; h.th = suave(h.th, obj); curvar(h);
    });
    // cerrado, el libro queda centrado; abierto, se ve el pliego (en celular, la página derecha)
    const objX = k === 0 || angosto ? PW / 2 + VUELO / 2 : 0;
    camX = suave(camX, objX);
    cam.position.set(camX, .05, cam.userData.d || 4); cam.lookAt(camX, 0, 0); cam.updateProjectionMatrix();
    const t = tocado(); canvas.style.cursor = arr ? 'grabbing' : t ? 'pointer' : 'grab';
    r.render(escena, cam);
  }
  requestAnimationFrame(cuadro);
}

ponerPerfil(perfil, false);
portadaPropia();
libroEscena();
