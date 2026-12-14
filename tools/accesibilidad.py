#!/usr/bin/env python3
"""Accesibilidad en las pruebas de navegador (mejora 7): lo que se puede controlar sin un lector de pantalla ni dependencias nuevas.

En cada pantalla que abre tools/navegador.py corre ACCESIBILIDAD_JS en la página ya renderizada y anota:
  contraste   texto visible con contraste menor a 4,5:1 (3:1 si es grande: 24 px, o 18,66 px en negrita), WCAG 1.4.3
  nombre      botón o enlace sin nombre accesible (texto, aria-label, aria-labelledby, title o alt de su imagen), WCAG 4.1.2
  etiqueta    campo de formulario sin etiqueta (label, aria-label, aria-labelledby o title), WCAG 1.3.1 y 3.3.2
  alt         imagen sin atributo alt (alt="" vale para las decorativas), WCAG 1.1.1
  idioma      <html> sin lang, WCAG 3.1.1
  id          id repetido en la página (rompe label for= y aria-labelledby)

Trinquete: tools/accesibilidad-base.json guarda, por pantalla, los problemas («regla · elemento») que ya había cuando se sumó
el control. Uno que no está en la base hace fallar la prueba; uno de la base que ya no aparece se avisa para sacarlo
(la base solo se achica). Si la base de una pantalla es null, los problemas se imprimen (línea «ACCESIBILIDAD-BASE»)
y no frenan: así se arma la base la primera vez desde el log del CI.

    python tools/accesibilidad.py --autoprueba     casos de la lógica pura (sin navegador)
"""
import json
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent / "accesibilidad-base.json"

ACCESIBILIDAD_JS = r"""() => {
  const out = [];
  const anotar = (regla, el, detalle) => out.push({ regla, el: clave(el), detalle: ((detalle || '') + ' ' + muestra(el)).trim() });
  // La clave no lleva texto (cambia con los datos y las fechas): etiqueta, id o dos clases, y la acción; el texto va en el detalle.
  const clave = el => {
    if (!el || !el.tagName) return '?';
    const t = el.tagName.toLowerCase(), id = el.id ? '#' + el.id : '';
    const cl = !id && typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(c => '.' + c).join('') : '';
    return t + id + cl + (el.getAttribute('data-clic') ? '[' + el.getAttribute('data-clic') + ']' : '');
  };
  const muestra = el => '«' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '»';
  const visible = el => { if (!el.getClientRects().length) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[aria-hidden="true"]'); };
  const texto = el => (el.textContent || '').trim();
  const porId = ids => (ids || '').split(/\s+/).map(i => document.getElementById(i)).filter(Boolean).map(texto).join(' ').trim();
  const nombre = el => (el.getAttribute('aria-label') || '').trim() || porId(el.getAttribute('aria-labelledby')) || texto(el) || (el.getAttribute('title') || '').trim()
    || [...el.querySelectorAll('img[alt], svg[aria-label]')].map(i => i.getAttribute('alt') || i.getAttribute('aria-label')).join(' ').trim() || (el.value || '').trim();
  if (!(document.documentElement.getAttribute('lang') || '').trim()) out.push({ regla: 'idioma', el: 'html', detalle: '' });
  const ids = {}; document.querySelectorAll('[id]').forEach(e => { ids[e.id] = (ids[e.id] || 0) + 1; });
  Object.keys(ids).filter(i => ids[i] > 1).forEach(i => out.push({ regla: 'id', el: '#' + i, detalle: ids[i] + ' veces' }));
  document.querySelectorAll('img').forEach(i => { if (!i.hasAttribute('alt') && !i.closest('[aria-hidden="true"]')) anotar('alt', i); });
  document.querySelectorAll('button, a[href], [role="button"], input[type="button"], input[type="submit"]').forEach(el => { if (visible(el) && !nombre(el)) anotar('nombre', el); });
  document.querySelectorAll('input, select, textarea').forEach(el => {
    if (/^(hidden|button|submit|reset|image)$/.test(el.type || '') || !visible(el)) return;
    if (!(el.labels && el.labels.length) && !(el.getAttribute('aria-label') || '').trim() && !porId(el.getAttribute('aria-labelledby')) && !(el.getAttribute('title') || '').trim()) anotar('etiqueta', el);
  });
  // Contraste: color del texto contra el primer fondo opaco de sus ancestros; si en el camino hay una imagen o un degradé, no se sabe y se saltea.
  const rgba = c => { const m = (c || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const sobre = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const fondo = el => {
    const capas = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null;
      const c = rgba(s.backgroundColor); if (c && c[3] > 0) { capas.push(c); if (c[3] >= 1) break; }
    }
    let b = [255, 255, 255, 1]; for (let i = capas.length - 1; i >= 0; i--) b = sobre(capas[i], b);
    return b;
  };
  const conTexto = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: t => t.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  while (w.nextNode()) { const p = w.currentNode.parentElement; if (p && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(p.tagName)) conTexto.add(p); }
  conTexto.forEach(el => {
    if (!visible(el) || el.closest(':disabled, [aria-disabled="true"], .sr-only, .u-oculto')) return;
    const s = getComputedStyle(el), fg = rgba(s.color), bg = fondo(el);
    if (!fg || !bg || parseFloat(s.opacity) === 0) return;
    const c = sobre(fg, bg), L1 = lum(c), L2 = lum(bg), r = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && (parseInt(s.fontWeight, 10) >= 700));
    const min = grande ? 3 : 4.5;
    if (r < min - 0.005) anotar('contraste', el, r.toFixed(2) + ':1 (mínimo ' + min + ')');
  });
  return out;
}"""


def claves(problemas):
    """Lo que se compara con la base: qué «regla · elemento» aparecen. No cuántas veces: una lista de fechas o de materias cambia con
    los datos, y el arreglo de un problema de contraste es uno solo para toda la clase."""
    return sorted({f"{p['regla']} · {p['el']}" for p in problemas})


def comparar(pantalla, problemas, base):
    """Función pura. Devuelve (fallas, sobrantes, sin_base): fallas = lo que aparece y no está en la base de la pantalla;
    sobrantes = entradas de la base que ya no aparecen (sacarlas: la base solo se achica); sin_base = True si la base es null."""
    pant = base.get("pantallas") or {}
    if pantalla in pant and pant[pantalla] is None:
        return [], [], True
    previas, hoy = set(pant.get(pantalla) or []), claves(problemas)
    ejemplo = {}
    for p in problemas:
        ejemplo.setdefault(f"{p['regla']} · {p['el']}", p.get("detalle", ""))
    fallas = [f"accesibilidad: {k}" + (f" ({ejemplo[k]})" if ejemplo.get(k) else "") for k in hoy if k not in previas]
    return fallas, sorted(previas - set(hoy)), False


def leer_base():
    try:
        return json.loads(BASE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"pantallas": {}}


def revisar(page, pantalla, base=None):
    """Corre el control en la página abierta y devuelve las fallas (lista de textos)."""
    base = leer_base() if base is None else base
    problemas = page.evaluate(ACCESIBILIDAD_JS)
    fallas, sobrantes, sin_base = comparar(pantalla, problemas, base)
    if sin_base:
        print("      ACCESIBILIDAD-BASE " + json.dumps({pantalla: claves(problemas)}, ensure_ascii=False))
        for p in problemas:
            print(f"      (sin base) {p['regla']} · {p['el']} {p.get('detalle', '')}")
    for s in sobrantes:
        print(f"      ya no aparece, sacalo de tools/accesibilidad-base.json: {pantalla}: {s}")
    return fallas


PLANTA_JS = r"""() => {
  const caja = document.createElement('div'); caja.id = 'a11y-prueba';
  const gris = document.createElement('p'); gris.textContent = 'Texto gris claro'; gris.style.color = '#aaaaaa'; gris.style.background = '#ffffff';
  const boton = document.createElement('button'); boton.className = 'a11y-vacio';
  const campo = document.createElement('input'); campo.className = 'a11y-campo';
  const img = document.createElement('img'); img.className = 'a11y-img'; img.width = 10; img.height = 10;
  const d1 = document.createElement('span'); d1.id = 'a11y-doble'; d1.textContent = 'uno';
  const d2 = document.createElement('span'); d2.id = 'a11y-doble'; d2.textContent = 'dos';
  [gris, boton, campo, img, d1, d2].forEach(e => caja.appendChild(e));
  document.body.appendChild(caja);
}"""


def control_del_control(page):
    """Planta un problema de cada regla en la página abierta y controla que ACCESIBILIDAD_JS los encuentre: si el control no ve
    nada, que sea porque no hay nada. Devuelve las fallas (lista de textos)."""
    page.evaluate(PLANTA_JS)
    hay = set(claves(page.evaluate(ACCESIBILIDAD_JS)))
    page.evaluate("() => document.getElementById('a11y-prueba').remove()")
    esperadas = ["contraste · p", "nombre · button.a11y-vacio", "etiqueta · input.a11y-campo", "alt · img.a11y-img", "id · #a11y-doble"]
    return [f"el control de accesibilidad no detectó «{e}» (plantado a propósito)" for e in esperadas if e not in hay]


def autoprueba():
    P = lambda r, e, d="": {"regla": r, "el": e, "detalle": d}
    base = {"pantallas": {"carrera": ["contraste · span.tenue"], "nueva": None}}
    casos = [
        ("lo de la base no falla, aunque aparezca más veces", comparar("carrera", [P("contraste", "span.tenue", "3.9:1")] * 3, base) == ([], [], False)),
        ("lo nuevo falla, con el detalle", comparar("carrera", [P("nombre", "button.x", "«»")], base) == (["accesibilidad: nombre · button.x («»)"], ["contraste · span.tenue"], False)),
        ("pantalla con base null: no falla y avisa", comparar("nueva", [P("alt", "img")], base) == ([], [], True)),
        ("pantalla que no está en la base: base vacía", comparar("otra", [P("alt", "img")], base)[0] == ["accesibilidad: alt · img"]),
        ("claves sin repetir y ordenadas", claves([P("id", "#a"), P("id", "#a"), P("alt", "img")]) == ["alt · img", "id · #a"]),
        ("sin problemas, sin fallas", comparar("otra", [], {"pantallas": {}}) == ([], [], False)),
    ]
    for n, ok in casos:
        print(f"  {'ok  ' if ok else 'FALLA'} {n}")
    return 0 if all(ok for _, ok in casos) else 1


if __name__ == "__main__":
    if "--autoprueba" in sys.argv:
        sys.exit(autoprueba())
    sys.exit(__doc__)
