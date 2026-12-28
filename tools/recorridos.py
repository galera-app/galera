#!/usr/bin/env python3
"""Recorridos punta a punta en navegador real (Playwright, paso 20 del plan).

Dos cosas, sobre el sitio ARMADO (dist/):
  1. Los 7 recorridos de riesgo (cargar y reabrir, exportar, borrar todo, importar, traspaso por link, compartir y consentimiento
     de Analytics), en Chromium y en WebKit, con las mismas condiciones de falla de navegador.py (consola, excepción, CSP, 404 propio).
  2. Un trinquete de acciones: cada acción registrada en ACC (`controlar_acciones.py --listar`) tiene que ejecutarse al menos una vez
     (en los recorridos o en el barrido) o figurar en tools/acciones-sin-recorrido.json. La lista solo se achica.

Cómo se sabe qué acción se ejecutó sin tocar app.js: un init script escucha los mismos 8 eventos que el despachador de app.js
(click→clic, change→cambio, input→entra, keydown→tecla, submit→envia, focusin→foco, toggle→abre, error→falla) y lee data-<evento>
con la misma regla que correr(): los cinco primeros en el elemento y sus ancestros, los otros tres solo en el elemento.

    python tools/armar.py --salida dist
    python tools/recorridos.py --navegador chromium|webkit|todos [--dist dist] [--actualizar] [--sin-barrido]
    python tools/recorridos.py --autoprueba        (casos de la lógica del trinquete; el CI la corre antes)

El trinquete se evalúa solo en Chromium (el barrido corre solo ahí); WebKit corre los recorridos de riesgo.
"""
import argparse
import json
import re
import subprocess
import sys
import tempfile
import time
import unicodedata
from pathlib import Path
from urllib.parse import unquote, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import navegador as N  # noqa: E402  (se reusa: servir, preparar_contexto, observar, IPHONE, ESTADO_EJEMPLO, comparar_estado…)

RAIZ = N.RAIZ
LISTA = Path(__file__).resolve().parent / "acciones-sin-recorrido.json"
# Rutas que abre algún recorrido o el barrido (lo que mapa_pruebas.py usa como nivel «recorrido»). Se escribe con --rutas.
VISITADAS = set()


def ir(page, ses, ruta):
    page.goto(ses.origen + ruta, wait_until="networkidle", timeout=30000)
    VISITADAS.add(ruta.split("#", 1)[0])  # se anota solo si el goto llegó
TOPE_SEGUNDOS = 4 * 60          # por navegador: si se pasa, se recorta el barrido, no los recorridos de riesgo
CONSENTIMIENTO = "fc-consent"

# Acciones que el barrido NO toca: borran, recargan, imprimen, descargan o sacan del sitio.
NO_TOCAR = {
    "borrarTodo": "borra todo lo que cargó la persona (lo cubre el recorrido 3)",
    "borrarTodoYa": "borra sin preguntar",
    "recargar": "recarga la página y corta el barrido",
    "imprimirPagina": "abre el diálogo de imprimir del navegador",
    "imprimir": "abre el diálogo de imprimir del navegador",
    "exportar": "descarga (lo cubre el recorrido 2)",
    "exportarCerrar": "descarga y cierra",
    "exportarIcs": "descarga un archivo",
    "aceptarTraspaso": "reemplaza los datos (lo cubre el recorrido 5)",
}

TRACKER_JS = """
(() => {
  const EVENTOS = [['click', 'clic', true], ['change', 'cambio', true], ['input', 'entra', true], ['keydown', 'tecla', true], ['submit', 'envia', true],
    ['focusin', 'foco', false], ['toggle', 'abre', false], ['error', 'falla', false]];
  const avisar = n => { try { window.__galeraAccion(n); } catch (e) { } };
  EVENTOS.forEach(([tipo, at, burbujea]) => document.addEventListener(tipo, e => {
    if (!burbujea) { const el = e.target; if (el && el.nodeType === 1 && el.hasAttribute('data-' + at)) avisar(el.getAttribute('data-' + at)); return; }
    for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) if (el.hasAttribute('data-' + at)) avisar(el.getAttribute('data-' + at));
  }, true));
})();
"""

# Registra lo que el sitio le pide al sistema para compartir (no abre nada). `sin_share` lo deja sin navigator.share.
COMPARTIR_JS = """
window.__comp = { share: [], clip: [] };
// Que el sitio use el menú nativo también en WebKit: compartir() pide (pointer: coarse).
const __mm = window.matchMedia.bind(window);
window.matchMedia = (q) => /pointer:\\s*coarse/.test(q) ? { matches: true, media: q, onchange: null, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } } : __mm(q);
try { Object.defineProperty(navigator, 'share', { configurable: true, value: SIN_SHARE ? undefined : (d) => { window.__comp.share.push(d); return Promise.resolve(); } }); } catch (e) { }
try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__comp.clip.push(String(t)); return Promise.resolve(); } } }); } catch (e) { }
"""


# ---------- lógica pura del trinquete (con sus casos en --autoprueba) ----------

def evaluar_trinquete(registradas, vistas, lista):
    """Devuelve las fallas del trinquete. `registradas`, `vistas` y `lista`: colecciones de nombres de acción."""
    registradas, vistas, lista = set(registradas), set(vistas), set(lista)
    fallas = []
    for a in sorted(registradas - vistas - lista):
        fallas.append(f"la acción «{a}» está registrada y ningún recorrido la ejecutó: sumale un recorrido (o, si no se puede, anotala en tools/acciones-sin-recorrido.json)")
    for a in sorted((lista & vistas) & registradas):
        fallas.append(f"la acción «{a}» ya se ejecuta en los recorridos: sacala de tools/acciones-sin-recorrido.json (la lista solo se achica)")
    for a in sorted(lista - registradas):
        fallas.append(f"tools/acciones-sin-recorrido.json nombra «{a}», que ya no existe en ACC: sacala")
    return fallas


def lista_nueva(registradas, vistas, lista_actual):
    """Lo que `--actualizar` escribe: las acciones sin recorrido, ordenadas. Solo puede achicarse: si habría que sumar una, es None."""
    sin = set(registradas) - set(vistas)
    if lista_actual is not None and not sin <= set(lista_actual):
        return None
    return sorted(sin)


def autoprueba():
    reg = {"a", "b", "c", "d"}
    casos = [
        ("todo cubierto", evaluar_trinquete(reg, {"a", "b", "c", "d"}, []), 0),
        ("lista que cubre lo no visto", evaluar_trinquete(reg, {"a", "b"}, ["c", "d"]), 0),
        ("acción nueva sin recorrido", evaluar_trinquete(reg, {"a", "b"}, ["c"]), 1),
        ("una de la lista sí se ejecutó", evaluar_trinquete(reg, {"a", "b", "c"}, ["c", "d"]), 1),
        ("la lista nombra una que ya no existe", evaluar_trinquete(reg, {"a", "b", "c", "d"}, ["zzz"]), 1),
        ("una vista que no está registrada no cuenta", evaluar_trinquete(reg, {"a", "b", "c", "d", "x"}, []), 0),
    ]
    mal = 0
    for nombre, fallas, esperadas in casos:
        ok = len(fallas) == esperadas
        mal += not ok
        print(f"  {'ok  ' if ok else 'FALLA'} {nombre} ({len(fallas)} fallas, esperaba {esperadas})")
    # --actualizar: solo se achica
    for nombre, res, esperado in [
        ("actualizar achica", lista_nueva(reg, {"a", "b", "c"}, ["c", "d"]), ["d"]),
        ("actualizar no suma", lista_nueva(reg, {"a"}, ["d"]), None),
        ("actualizar crea la primera vez", lista_nueva(reg, {"a", "b"}, None), ["c", "d"]),
    ]:
        ok = res == esperado
        mal += not ok
        print(f"  {'ok  ' if ok else 'FALLA'} {nombre}")
    print("autoprueba ok" if not mal else f"autoprueba: {mal} casos mal")
    return 1 if mal else 0


def acciones_registradas():
    out = subprocess.run([sys.executable, str(Path(__file__).resolve().parent / "controlar_acciones.py"), "--listar"],
                         capture_output=True, text=True, encoding="utf-8", cwd=str(RAIZ), check=True).stdout
    return set(json.loads(out))


# ---------- contexto con seguimiento ----------

class Sesion:
    """Un navegador, un origen y el conjunto de acciones vistas (se acumula entre contextos y páginas)."""

    def __init__(self, browser, origen):
        self.browser, self.origen = browser, origen
        self.vistas = set()

    def contexto(self, siembra=None, consentimiento="denied", init=None, extra_init=()):
        """Contexto del celular de navegador.py + el rastreador de acciones. `consentimiento`: lo que ya eligió en el banner de
        cookies (None = no eligió, sale el banner)."""
        ctx = N.preparar_contexto(self.browser, self.origen, siembra)
        ctx.expose_binding("__galeraAccion", lambda source, nombre: self.vistas.add(nombre))
        ctx.add_init_script(TRACKER_JS)
        if consentimiento:
            ctx.add_init_script("try { localStorage.setItem('%s', '%s'); } catch (e) { }" % (CONSENTIMIENTO, consentimiento))
        for js in extra_init:
            ctx.add_init_script(js)
        return ctx


def correr_recorrido(nombre, fn, ses):
    """Corre un recorrido, devuelve sus fallas. Cualquier excepción corta el recorrido y cuenta como falla."""
    fallas = []
    t0 = time.perf_counter()
    try:
        fn(ses, fallas)
    except Exception as e:  # tiempo agotado, selector que no aparece…
        fallas.append(f"se cortó el recorrido: {(str(e).splitlines() or [repr(e)])[0][:220]}")
    print(f"  {'ok  ' if not fallas else 'FALLA'} {nombre} ({time.perf_counter() - t0:.1f} s)")
    fallas = N.sin_repetidos(fallas)
    for x in fallas:
        print(f"        - {x}")
    return fallas


def abrir_carrera(ses, fallas, siembra, **kw):
    ctx = ses.contexto(siembra, **kw)
    page = ctx.new_page()
    N.observar(page, fallas, ses.origen)
    ir(page, ses, "/carrera/")
    N.esperar_h1(page, fallas)
    return ctx, page


VACIO = {"v": 1, "perfil": "estudiante", "materias": {}}
MATERIA, NOTA, NOMBRE = "0911", "9", "Corrección de Estilo"
ESPERADO = {"materias": {MATERIA: {"estado": "aprobada", "nota": NOTA}}}


def guardado(page):
    return page.evaluate("JSON.parse(localStorage.getItem('cursada.v1') || 'null')")


def tiene_materia(est):
    m = ((est or {}).get("materias") or {}).get(MATERIA) or {}
    return m.get("estado") == "aprobada" and str(m.get("nota")) == NOTA


def cargar_materia(page, fallas):
    """Desde la pantalla: «Marcar las materias que ya aprobé» → casilla de la materia → su nota."""
    page.get_by_role("button", name="Marcar las materias que ya aprobé").click()
    page.locator(f'[data-f="ra-{MATERIA}"]').check()
    page.keyboard.press("Escape")
    # En el celular la nota de la lista está escondida: se carga desde «Cargar nota», que abre la ficha de la materia.
    page.locator(f"button[data-clic='abrirMateria'][data-clic-a='[\"{MATERIA}\"]']").filter(has_text="Cargar nota").click()
    campo = page.locator('#dlg[open] input[data-cambio="setNota"]')
    campo.fill(NOTA)
    campo.blur()  # dispara el change (más firme que Tab en WebKit)
    espera = "([id, n]) => { const m = (JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {}; return !!m[id] && String(m[id].nota) === n; }"
    try:
        page.wait_for_function(espera, arg=[MATERIA, NOTA], timeout=2500)
    except Exception:
        campo.dispatch_event("change")   # el navegador no lo mandó con el blur
    page.keyboard.press("Escape")
    page.wait_for_function("([id, n]) => { const m = (JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {}; return !!m[id] && String(m[id].nota) === n; }",
                           arg=[MATERIA, NOTA], timeout=10000)


def abrir_datos(page):
    """El diálogo «Tus datos» (exportar, cargar una copia, pasar a otro dispositivo, borrar todo)."""
    page.get_by_role("button", name="Tus datos", exact=True).click()
    page.locator("#dlg[open]").wait_for(state="visible", timeout=10000)


def descargar_json(page, boton):
    with page.expect_download(timeout=15000) as d:
        boton.click()
    return d.value.suggested_filename, Path(d.value.path()).read_text(encoding="utf-8")


# ---------- los 7 recorridos de riesgo ----------

def r1_cargar_y_reabrir(ses, fallas):
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        cargar_materia(page, fallas)
        if not tiene_materia(guardado(page)):
            fallas.append(f"cursada.v1 no tiene {MATERIA} aprobada con nota {NOTA} después de cargarla")
        page.reload(wait_until="networkidle")
        N.esperar_h1(page, fallas)
        if not tiene_materia(guardado(page)):
            fallas.append("después de recargar, cursada.v1 perdió la materia o la nota")
        valor = page.locator(f'input[aria-label="Nota de {NOMBRE}"]').input_value()
        if valor != NOTA:
            fallas.append(f"después de recargar, la pantalla muestra la nota {valor!r} y debía ser {NOTA!r}")
        N.csp(page, fallas)
    finally:
        ctx.close()


def r2_exportar(ses, fallas, salida=None):
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        cargar_materia(page, fallas)
        nombre, texto = descargar_json(page, page.get_by_role("button", name="Guardar una copia").first)
        try:
            copia = json.loads(texto)
        except ValueError:
            return fallas.append(f"la descarga {nombre} no es JSON")
        if not nombre.endswith(".json"):
            fallas.append(f"la descarga se llama {nombre}")
        if not tiene_materia(copia):
            fallas.append("la copia descargada no trae la materia cargada con su nota")
        if salida is not None:
            salida["texto"] = texto
        N.csp(page, fallas)
    finally:
        ctx.close()


def r3_borrar_todo(ses, fallas):
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        cargar_materia(page, fallas)
        abrir_datos(page)
        page.get_by_role("button", name="Borrar todo lo que cargué").click()
        page.locator('dialog.conf [data-r="1"]').click()   # confirmar() es un diálogo propio
        page.wait_for_function("() => { const m = (JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {}; return Object.keys(m).length === 0; }", timeout=10000)
        est = guardado(page)
        if est.get("materias") or est.get("horarios"):
            fallas.append(f"después de borrar todo quedó: {list((est.get('materias') or {}))}")
        if page.locator(f'input[aria-label="Nota de {NOMBRE}"]').input_value() != "":
            fallas.append("después de borrar todo la pantalla sigue mostrando la nota")
        page.reload(wait_until="networkidle")
        N.esperar_h1(page, fallas)
        if (guardado(page) or {}).get("materias"):
            fallas.append("después de borrar todo y recargar volvieron materias")
        N.csp(page, fallas)
    finally:
        ctx.close()


def r4_importar(ses, fallas):
    """Importa el archivo del recorrido 2 en un navegador sin datos."""
    salida = {}
    r2_exportar(ses, fallas, salida)
    if "texto" not in salida:
        return fallas.append("no hay archivo del recorrido 2 para importar")
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        abrir_datos(page)
        page.locator('input[type="file"][data-cambio="importar"]').set_input_files(
            files=[{"name": "galera-copia.json", "mimeType": "application/json", "buffer": salida["texto"].encode("utf-8")}])
        page.wait_for_function("() => { const m = (JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {}; return Object.keys(m).length > 0; }", timeout=10000)
        fallas += N.comparar_estado(page, ESPERADO, None)
        if page.locator(f'input[aria-label="Nota de {NOMBRE}"]').input_value() != NOTA:
            fallas.append("después de importar la pantalla no muestra la nota")
        N.csp(page, fallas)
    finally:
        ctx.close()


def r5_traspaso(ses, fallas):
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        cargar_materia(page, fallas)
        abrir_datos(page)
        page.get_by_role("button", name="Pasar a otro dispositivo").click()
        page.locator("#tr-link").wait_for(state="attached", timeout=15000)
        link = page.evaluate("document.querySelector('#tr-link').value")
        if "#datos=" not in link:
            return fallas.append(f"el link de traspaso no lleva #datos=: {link[:80]}")
        page.get_by_role("button", name="Copiar el link").click()
    finally:
        ctx.close()
    ctx2 = ses.contexto(None)     # contexto nuevo, sin datos
    try:
        p2 = ctx2.new_page()
        N.observar(p2, fallas, ses.origen)
        ir(p2, ses, urlparse(link).path + "#" + link.split("#", 1)[1])
        p2.get_by_role("button", name="Cargar estos datos").click(timeout=15000)
        p2.wait_for_function("() => { const m = (JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {}; return Object.keys(m).length > 0; }", timeout=10000)
        fallas += N.comparar_estado(p2, ESPERADO, None)
        N.csp(p2, fallas)
    finally:
        ctx2.close()


def r6_compartir(ses, fallas):
    ruta = N.apunte_de_r(Path(ses.dist))
    for sin_share, donde in ((False, "navigator.share"), (True, "navigator.clipboard.writeText")):
        ctx = ses.contexto(None, extra_init=(COMPARTIR_JS.replace("SIN_SHARE", "true" if sin_share else "false"),))
        try:
            page = ctx.new_page()
            N.observar(page, fallas, ses.origen)
            ir(page, ses, ruta)
            N.esperar_h1(page, fallas)
            page.get_by_role("button", name="Compartir", exact=True).first.click()
            page.wait_for_function("k => window.__comp[k].length > 0", arg="clip" if sin_share else "share", timeout=5000)
            comp = page.evaluate("window.__comp")
            llamadas = comp["clip"] if sin_share else comp["share"]
            otras = comp["share"] if sin_share else comp["clip"]
            if len(llamadas) != 1 or otras:
                fallas.append(f"con {donde}: se llamó {len(llamadas)} vez/veces y la otra vía {len(otras)} (debía ser 1 y 0)")
            direccion = llamadas[0] if sin_share else (llamadas[0] or {}).get("url", "")
            if not str(direccion).endswith(ruta):
                fallas.append(f"con {donde}: la dirección compartida es {direccion!r} y debía terminar en {ruta}")
            N.csp(page, fallas)
        finally:
            ctx.close()


def r6b_despues_de_descargar(ses, fallas):
    """v201: al descargar un apunte aparece la invitación (gracias.js, que se baja con el clic), y sus dos botones andan.
    La descarga y los sitios de afuera no se piden de verdad: la descarga vuelve como adjunto y WhatsApp y Cafecito se cortan."""
    ctx = ses.contexto(None, extra_init=("window.__abiertos = []; window.open = u => { window.__abiertos.push(String(u)); return null; };",))
    ctx.route("https://descargas.galera.com.ar/**", lambda r: r.fulfill(status=200, headers={"content-type": "application/pdf", "content-disposition": "attachment"}, body="%PDF"))
    ctx.route(re.compile(r"https://(wa\.me|cafecito\.app)/"), lambda r: r.abort())
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ruta = N.apunte_de_r(Path(ses.dist))
        ir(page, ses, ruta)
        N.esperar_h1(page, fallas)
        page.wait_for_selector("#desc-apunte .gl-btn", timeout=10000)
        page.wait_for_function("typeof graciasDescarga === 'function'", timeout=10000)   # app.js lo pide con el bloque a la vista
        page.locator("#desc-apunte .gl-btn").first.click()
        page.wait_for_selector(".gl-desc-gracias", timeout=5000)
        page.locator(".gl-desc-gracias [data-clic=mandarDescarga]").click()
        abiertos = page.evaluate("window.__abiertos")
        if len(abiertos) != 1 or not abiertos[0].startswith("https://wa.me/?text=") or ruta not in unquote(abiertos[0]):
            fallas.append(f"«Mandar por WhatsApp» abrió {abiertos!r}; debía abrir una vez wa.me con el link a {ruta}")
        with ctx.expect_page(timeout=5000) as nueva:
            page.locator(".gl-desc-gracias [data-clic=aporteDescarga]").click()
        nueva.value.close()
        page.locator("#desc-apunte .gl-btn").first.click()
        page.wait_for_timeout(300)
        if page.locator(".gl-desc-gracias").count() != 1:
            fallas.append("la invitación después de descargar debía salir una sola vez por pantalla")
        N.csp(page, fallas)
    finally:
        ctx.close()


def pidio_analytics(pedidos):
    return [u for u in pedidos if "googletagmanager.com" in (urlparse(u).hostname or "")]


def r7_consentimiento(ses, fallas):
    def abrir(ctx):
        pedidos = []
        ctx.on("request", lambda r: pedidos.append(r.url))   # también salen los que la red corta
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/")
        N.esperar_h1(page, fallas)
        page.wait_for_timeout(800)
        return page, pedidos

    # Antes de elegir: el cartel está y no sale ningún pedido. Con «Rechazar», tampoco; y el cartel no vuelve al recargar.
    ctx = ses.contexto(None, consentimiento=None)
    try:
        page, pedidos = abrir(ctx)
        if not page.locator("#galletas.on").count():
            fallas.append("sin elegir, no aparece el cartel de cookies")
        if pidio_analytics(pedidos):
            fallas.append(f"antes de elegir salió un pedido a Google: {pidio_analytics(pedidos)[0]}")
        page.locator("#galletas button[data-v='denied']").click()
        page.wait_for_timeout(800)
        if page.evaluate(f"localStorage.getItem('{CONSENTIMIENTO}')") != "denied":
            fallas.append("«Rechazar» no guardó fc-consent=denied")
        page.reload(wait_until="networkidle")
        N.esperar_h1(page, fallas)
        page.wait_for_timeout(800)
        if page.locator("#galletas.on").count():
            fallas.append("después de rechazar, el cartel vuelve al recargar")
        if pidio_analytics(pedidos):
            fallas.append(f"con «Rechazar» salió un pedido a Google: {pidio_analytics(pedidos)[0]}")
    finally:
        ctx.close()
    # Con «Aceptar», en un contexto nuevo: el pedido se intenta (la red lo corta).
    ctx = ses.contexto(None, consentimiento=None)
    try:
        page, pedidos = abrir(ctx)
        if pidio_analytics(pedidos):
            fallas.append("en el contexto nuevo salió un pedido a Google antes de aceptar")
        page.locator("#galletas button[data-v='granted']").click()
        deadline = time.time() + 8
        while time.time() < deadline and not pidio_analytics(pedidos):
            page.wait_for_timeout(200)
        if not pidio_analytics(pedidos):
            fallas.append("con «Aceptar» no se intentó el pedido a googletagmanager.com")
        if page.evaluate(f"localStorage.getItem('{CONSENTIMIENTO}')") != "granted":
            fallas.append("«Aceptar» no guardó fc-consent=granted")
    finally:
        ctx.close()


def r8_directorio(ses, fallas):
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        N.recorrer_directorio(page, ses.origen, fallas)
    finally:
        ctx.close()


def r22_textos(ses, fallas):
    """Tablero de la bibliografía: filtrar por «Faltan», buscar sin tildes y pedir el mail de un texto (la navegación a mailto: se corta)."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        page.goto(ses.origen + "/textos/", wait_until="networkidle", timeout=30000)
        page.click('[data-f="tx-f"]')
        page.wait_for_timeout(200)
        if page.locator("#tx-lista .gl-chip--ok").count():
            fallas.append("con «Faltan» siguen apareciendo textos resumidos")
        page.fill("#tx-q", "chartíer")
        page.wait_for_timeout(200)
        filas = page.locator("#tx-lista .gl-tx-fila")
        if not filas.count() or "Chartier" not in filas.first.inner_text():
            fallas.append("buscar «chartíer» no encuentra a Chartier")
        page.evaluate("window.mailTexto = (...a) => { window.__mail = a; }")
        page.locator('[data-clic="txMandar"]').first.click()
        if "Chartier" not in str(page.evaluate("window.__mail || ''")):
            fallas.append("«Tengo este texto» no arma el mail con la cita")
        page.click('[data-clic="txCompartir"]')
    finally:
        ctx.close()


def r9_escansion(ses, fallas):
    """Escansión latina: se escribe un verso, se elige el metro y se apaga el ictus; el resultado sigue al texto."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/escansion.html")
        page.locator("#escl-txt").wait_for(timeout=10000)
        page.locator("#escl-txt").fill("Arma uirumque cano, Troiae qui primus ab oris")
        page.wait_for_function("() => (document.querySelector('#escl-res') || {}).textContent.includes('hexámetro')", timeout=5000)
        res = page.locator("#escl-res").inner_text()
        if "Ā́rmă uĭ|rū́mquĕ că|nṓ" not in res:
            fallas.append("la Eneida 1.1 no sale escandida como en la ficha: " + res[:120])
        page.locator("#escl-metro").select_option("pentametro")
        page.wait_for_timeout(300)
        page.locator("#escl-metro").select_option("hexametro")
        page.locator(".escl-ictus input").uncheck(force=True)
        page.wait_for_timeout(300)
        versos = page.locator("#escl-res .escl-txt").all_inner_texts()   # solo el latín escandido: el castellano del resto lleva tildes
        if not versos or any("́" in unicodedata.normalize("NFD", v) for v in versos):   # NFD: también la tilde de ṓ (precompuesta)
            fallas.append("sin ictus, la escansión sigue llevando tildes")
    finally:
        ctx.close()


def r10_silabeo(ses, fallas):
    """Silabeo: se escribe una palabra sin tilde, se elige otra vocal tónica y se pega un texto con errores."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/silabeo.html")
        page.locator("#sil-txt").wait_for(timeout=10000)
        page.locator("#sil-txt").fill("termino")
        page.wait_for_function("() => (document.querySelector('#sil-res') || {}).textContent.includes('ter-mi-no')", timeout=5000)
        page.locator("#sil-res [data-clic='acentoSil']").last.click()
        page.wait_for_timeout(200)
        if "terminó" not in page.locator("#sil-res").inner_text():
            fallas.append("con el acento en la última vocal, «termino» no da «terminó»")
        page.locator("#sil-txt").fill("El jóven fué a buscar el exámen.")
        page.wait_for_timeout(400)
        res = page.locator("#sil-res").inner_text()
        if "Para revisar (3)" not in res:
            fallas.append("el texto de prueba no marca las tres tildes de más: " + res[:160])
    finally:
        ctx.close()


def r_isbn(ses, fallas):
    """ISBN: se pega un ISBN-10 con el control mal y se calcula el control de un ISBN-13 con el generador."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/isbn.html")
        page.locator("#isbn-txt").wait_for(timeout=10000)
        page.locator("#isbn-txt").fill("ISBN 950-04-2309-1\n9789877382570")
        page.wait_for_function("() => (document.querySelector('#isbn-res') || {}).textContent.includes('978-987-738-257-0')", timeout=5000)
        res = page.locator("#isbn-res").inner_text()
        if "1 de 2 válidos" not in res or "la cuenta da X" not in res:
            fallas.append("no marca el control mal de 950-04-2309-1: " + res[:160])
        page.locator("#isbn-gen").fill("978-950-07-2824")
        page.wait_for_timeout(200)
        gen = page.locator("#isbn-gen-res").inner_text()
        if "978-950-07-2824-9" not in gen or "9500728249" not in gen:
            fallas.append("el generador no da 978-950-07-2824-9: " + gen[:160])
    finally:
        ctx.close()


def r11_biblio(ses, fallas):
    """Bibliografía: se elige artículo, se escriben los datos, se suma a la lista con otra obra del mismo autor y año (2020a, 2020b)."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/biblio.html")
        page.locator("#bib-tipo").wait_for(timeout=10000)
        page.locator("#bib-tipo").select_option("articulo")
        page.locator("#bib-autores").wait_for(timeout=5000)
        page.locator("#bib-autores").fill("Pérez, Juan Carlos")
        page.locator("#bib-anio").fill("2020")
        page.locator("#bib-titulo").fill("Zeta")
        page.locator("#bib-revista").fill("Revista de Letras")
        page.locator("#bib-volumen").fill("8")
        page.locator("#bib-enlace").fill("10.1037/abc")
        page.wait_for_function("() => (document.querySelector('#bib-res') || {}).textContent.includes('Pérez, J. C. (2020). Zeta. Revista de Letras, 8. https://doi.org/10.1037/abc')", timeout=5000)
        if page.locator("#bib-res .bib-ref i").count() != 2:
            fallas.append("la revista y el volumen no salen en cursiva")
        page.locator("[data-clic='sumarBib']").click()
        page.locator("#bib-titulo").fill("Alfa")
        page.locator("[data-clic='sumarBib']").click()
        page.wait_for_timeout(300)
        lista = page.locator("#bib-lista").inner_text()
        if "(2020a). Alfa" not in lista or "(2020b). Zeta" not in lista:
            fallas.append("la lista no ordena ni pone letras al mismo autor y año: " + lista[:200])
        page.locator("[data-clic='editarBib']").first.click()   # Corregir: vuelve a cargar los datos en el formulario
        page.wait_for_timeout(300)
        if page.locator("#bib-titulo").input_value() not in ("Alfa", "Zeta"):
            fallas.append("Corregir no vuelve a cargar los datos de la referencia")
        page.locator("[data-clic='quitarBib']").first.click()
        page.wait_for_timeout(300)
        if page.locator("#bib-lista li").count() != 1:
            fallas.append("Quitar no saca la referencia de la lista")
        page.locator("[data-clic='vaciarBib']").click()
        page.locator('dialog.conf [data-r="1"]').click()   # confirmar() es un diálogo propio
        page.wait_for_timeout(300)
        if page.locator("#bib-lista li").count():
            fallas.append("Vaciar no deja la lista vacía")
    finally:
        ctx.close()


def r11_corte(ses, fallas):
    """Corte de palabras: se escribe una palabra, se compone el texto de ejemplo con otro ancho y se revisa un texto cortado."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/corte.html")
        page.locator("#cor-pal").wait_for(timeout=10000)
        page.locator("#cor-pal").fill("amable")
        page.wait_for_function("() => (document.querySelector('#cor-res') || {}).textContent.includes('ama-/ble')", timeout=5000)
        if "a-/mable" not in page.locator("#cor-res").inner_text():
            fallas.append("«amable» no muestra el corte descartado a-/mable")
        page.locator("[data-clic='modoCor']").nth(1).click()
        page.locator("[data-clic='ejemploCor']").first.click()
        page.locator("#cor-ancho").wait_for(timeout=5000)
        page.locator("#cor-ancho").fill("40")
        page.locator("#cor-ancho").dispatch_event("change")
        page.wait_for_timeout(300)
        caja = page.locator("#cor-res .corte-caja").first.inner_text().split("\n")
        if not caja or max(len(x) for x in caja) != 40:
            fallas.append("con ancho 40, los renglones compuestos no miden 40: " + repr(caja[:2]))
        page.locator("[data-clic='modoCor']").nth(2).click()
        page.locator("#cor-rev").wait_for(timeout=5000)
        page.locator("#cor-rev").fill("Tampoco se dejan vocales so-\nlas: a-\nmistad.")
        page.wait_for_timeout(400)
        res = page.locator("#cor-res").inner_text()
        if "1 corte mal hecho de 2" not in res:
            fallas.append("la revisión no marca el corte a-/mistad: " + res[:160])
    finally:
        ctx.close()


def r11_ortotipo(ses, fallas):
    """Revisión ortotipográfica: se pega un diálogo con guiones y comillas rectas, se cambia la hoja y se aplican las correcciones seguras."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/ortotipo.html")
        page.locator("#ort-txt").wait_for(timeout=10000)
        page.locator("#ort-txt").fill('-Hola -dijo-. Dijo "ya vengo".')
        page.wait_for_function("() => (document.querySelector('#ort-res') || {}).textContent.includes('Para corregir')", timeout=5000)
        page.locator("#ort-hoja").select_option("inglesas")
        page.wait_for_timeout(300)
        page.locator("#ort-res [data-clic='todasOrt']").click()
        page.wait_for_timeout(300)
        valor = page.locator("#ort-txt").input_value()
        if valor != "—Hola —dijo—. Dijo “ya vengo”.":
            fallas.append("con comillas inglesas, «Aplicar las seguras» no deja el diálogo corregido: " + valor[:120])
    finally:
        ctx.close()


def r11_dominio(ses, fallas):
    """Dominio público: se carga un año de muerte, se cambia de país y se calcula lo que se paga al FNA."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/dominio.html")
        page.locator("#dom-muerte").wait_for(timeout=10000)
        page.locator("#dom-muerte").fill("1942")
        page.wait_for_function("() => (document.querySelector('#dom-res') || {}).textContent.includes('2013')", timeout=5000)
        page.locator("#dom-pvp").fill("10000")
        page.locator("#dom-tirada").fill("1000")
        page.wait_for_timeout(400)
        if "100.000" not in page.locator("#dom-fna").inner_text():
            fallas.append("el FNA de 1000 ejemplares a $ 10.000 no da $ 100.000: " + page.locator("#dom-fna").inner_text()[:120])
        page.locator("#dom-pais").select_option("cl")
        page.locator("#dom-muerte").wait_for(timeout=5000)
        page.locator("#dom-muerte").fill("1957")
        page.wait_for_timeout(400)
        res = page.locator("#dom-res").inner_text()
        if "2027" not in res or "17.336" not in res:
            fallas.append("Mistral en Chile no da 2027 con la Ley 17.336: " + res[:160])
    finally:
        ctx.close()


def r11_metrica(ses, fallas):
    """Métrica: se pega un verso que pide dialefa, se elige la medida y se carga el soneto de Garcilaso."""
    ctx = ses.contexto(None)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/metrica.html")
        page.locator("#met-txt").wait_for(timeout=10000)
        page.locator("#met-txt").fill("por no hacer mudanza en su costumbre")
        page.wait_for_function("() => (document.querySelector('#met-res') || {}).textContent.includes('decasílabo')", timeout=5000)
        page.locator("#met-medida").select_option("11")
        page.wait_for_function("() => (document.querySelector('#met-res') || {}).textContent.includes('dialefa')", timeout=5000)
        if "no | ha" not in page.locator("#met-res").inner_text():
            fallas.append("con la medida 11, «por no hacer mudanza en su costumbre» no marca la dialefa no | hacer")
        page.locator("[data-clic='ejemploMet']").first.click()
        page.wait_for_function("() => (document.querySelector('#met-res') || {}).textContent.includes('ABBA ABBA CDE DCE')", timeout=5000)
        if "soneto" not in page.locator("#met-res").inner_text():
            fallas.append("el ejemplo de Garcilaso no se reconoce como soneto")
    finally:
        ctx.close()


def oferta_de_prueba(dist):
    """La última oferta de Edición del sitio armado y una materia con teórico y al menos dos prácticos (los datos se actualizan solos)."""
    idx = json.loads((Path(dist) / "datos" / "indice.json").read_text(encoding="utf-8"))
    meta = [o for o in idx.get("ofertas", []) if o.get("carrera") == "edicion"][-1]
    of = json.loads((Path(dist) / "datos" / meta["archivo"]).read_text(encoding="utf-8"))
    por = {}
    for c in of["comisiones"]:
        por.setdefault((c["materia"], c["tipo"]), []).append(c)
    for (m, t), cs in por.items():
        teo = [c for c in cs if c["tipo"] == "Teórico"] if t == "Teórico" else []
        pra = [c for (m2, t2), x in por.items() if m2 == m and t2 != "Teórico" for c in x]
        if teo and len(pra) >= 2 and all(c["tipo"] == pra[0]["tipo"] for c in pra[:2]):
            return of["id"], m, teo[0], pra[0], pra[1]
    return None


def r17_cursar_juntos(ses, fallas):
    """Cursar juntos: llega un horario compartido (teórico + práctico) a quien ya eligió otro práctico de esa materia. Ve el cruce,
    suma lo que le falta y su práctico queda como estaba."""
    datos = oferta_de_prueba(ses.dist)
    if not datos:
        return fallas.append("no hay en la oferta una materia con teórico y dos prácticos para probar")
    of, mat, teo, pra, otro = datos
    siembra = {"v": 1, "perfil": "estudiante", "materias": {}, "horarios": {of: {"materias": [mat], "elegidas": {f"{mat}|{otro['tipo']}": otro["id"]},
                                                                                  "propias": [], "bloqueos": [], "sinSabado": False, "listo": True}}}
    ctx = ses.contexto(siembra)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/horarios/#horario=" + "~".join([of, teo["id"], pra["id"]]))
        page.locator("#dlg[open] .hor-cruce").wait_for(timeout=10000)
        if "Todavía no coinciden" not in page.locator("#dlg[open] .hor-cruce").inner_text():
            fallas.append("con otro práctico elegido, el cruce no dice que todavía no coinciden")
        page.locator("#dlg[open] [data-clic='sumarSemanaCompartida']").click()
        page.wait_for_function("([of, k]) => { const h = ((JSON.parse(localStorage.getItem('cursada.v1')) || {}).horarios || {})[of] || {}; return !!(h.elegidas || {})[k]; }",
                               arg=[of, f"{mat}|Teórico"], timeout=10000)
        h = (guardado(page).get("horarios") or {}).get(of) or {}
        el = h.get("elegidas") or {}
        if el.get(f"{mat}|Teórico") != teo["id"]:
            fallas.append(f"no se sumó el teórico compartido: {el}")
        if el.get(f"{mat}|{otro['tipo']}") != otro["id"]:
            fallas.append(f"se pisó el práctico que la persona ya tenía elegido: {el}")
        N.csp(page, fallas)
    finally:
        ctx.close()


def r18_invitacion_tras_listo(ses, fallas):
    """Paso 36: quien hace su primera carga rápida y toca «Listo» ve enseguida la invitación a las novedades; «No, gracias» la apaga."""
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        page.get_by_role("button", name="Marcar las materias que ya aprobé").click()
        page.locator(f'[data-f="ra-{MATERIA}"]').check()
        page.locator("#dlg[open] [data-clic='cerrarListo']").click()
        page.locator(".gl-invita").wait_for(state="visible", timeout=10000)
        if (guardado(page) or {}).get("invitacion") != "vista":
            fallas.append("la invitación se vio pero no quedó anotada como vista")
        page.locator(".gl-invita [data-clic='invitacionCerrar']").click()
        page.locator(".gl-invita").wait_for(state="detached", timeout=10000)
        if (guardado(page) or {}).get("invitacion") != "cerrada":
            fallas.append("«No, gracias» no apagó la invitación")
        N.csp(page, fallas)
    finally:
        ctx.close()


UA_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
             "Version/18.0 Mobile/15E148 Safari/604.1")


def r19_verano_iphone(ses, fallas):
    """Datos del verano: el 20/12, con materias cargadas y la última copia de noviembre, Mi carrera pide una copia; en un iPhone con
    Safari (sin Galera en el inicio) explica que Safari puede borrar los datos y «Cómo agregarla al inicio» muestra los pasos."""
    siembra = {"v": 1, "perfil": "estudiante", "copia": "2026-11-01", "modif": "2026-11-01",
               "materias": {m: {"estado": "aprobada", "nota": "8"} for m in ("0902", "0911", "0913")}}
    ua = "Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => %r });" % UA_IPHONE
    ctx = ses.contexto(siembra, extra_init=[ua])
    try:
        page = ctx.new_page()
        page.clock.set_fixed_time("2026-12-20T12:00:00")
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/carrera/")
        N.esperar_h1(page, fallas)
        tarjeta = page.locator(".gl-verano")
        tarjeta.wait_for(state="visible", timeout=10000)
        if "Safari borra" not in tarjeta.inner_text():
            fallas.append("en el iPhone, la tarjeta del verano no explica que Safari puede borrar los datos")
        tarjeta.locator("[data-clic='instalarApp']").click()
        page.locator("#dlg[open]").filter(has_text="Agregar a inicio").wait_for(state="visible", timeout=10000)
        N.csp(page, fallas)
    finally:
        ctx.close()


HISTORIA_SIU = "\n".join([
    "Historia académica", "Actividad\tFecha\tTipo\tNota\tResultado",
    "Corrección de Estilo (0911)\t05/12/2025\tExamen\t8 (Ocho)\tAprobado",
    "Edición Editorial (0914)\t30/11/2025\tRegularidad\t\tAprobado",
])


def r20_historia_siu(ses, fallas):
    """Mejora 4: desde la portada de Mi carrera, pegar la historia académica del SIU Guaraní, leerla y cargarla."""
    ctx, page = abrir_carrera(ses, fallas, VACIO)
    try:
        page.locator("[data-clic='siuAbrir']").first.click()
        page.locator("#dlg[open] #siu-t").fill(HISTORIA_SIU)
        page.locator("#dlg[open] [data-clic='siuLeer']").click()
        page.locator("#dlg[open] [data-clic='siuAplicar']").click()
        page.wait_for_function("() => ((JSON.parse(localStorage.getItem('cursada.v1')) || {}).materias || {})['0911']", timeout=10000)
        m = (guardado(page) or {}).get("materias") or {}
        if (m.get("0911") or {}).get("estado") != "aprobada" or str((m.get("0911") or {}).get("nota")) != "8":
            fallas.append(f"Corrección de Estilo no quedó aprobada con 8: {m.get('0911')}")
        if (m.get("0914") or {}).get("estado") != "regular":
            fallas.append(f"Edición Editorial no quedó regular: {m.get('0914')}")
        N.csp(page, fallas)
    finally:
        ctx.close()


def r21_puerta_simulador(ses, fallas):
    """Mejora 5: quien llega a un simulador sin nada cargado ve qué más tiene Galera y llega a Mi carrera con un clic."""
    ctx = ses.contexto(VACIO)
    try:
        page = ctx.new_page()
        N.observar(page, fallas, ses.origen)
        ir(page, ses, "/simuladores/escandallo.html")
        puerta = page.locator(".gl-puerta")
        puerta.wait_for(state="visible", timeout=15000)
        puerta.locator("[data-clic='puertaClic']").first.click()
        page.wait_for_url("**/carrera/", timeout=10000)
        N.esperar_h1(page, fallas)
        N.csp(page, fallas)
    finally:
        ctx.close()


RECORRIDOS = [
    ("1 · cargar y volver a abrir", r1_cargar_y_reabrir),
    ("2 · exportar", r2_exportar),
    ("3 · borrar todo", r3_borrar_todo),
    ("4 · importar la copia", r4_importar),
    ("5 · traspaso por link", r5_traspaso),
    ("6 · compartir un apunte", r6_compartir),
    ("6b · después de descargar", r6b_despues_de_descargar),
    ("7 · consentimiento de Analytics", r7_consentimiento),
    ("8 · Directorio por páginas", r8_directorio),
    ("9 · escansión latina", r9_escansion),
    ("10 · silabeo y tildación", r10_silabeo),
    ("11 · validador de ISBN", r_isbn),
    ("12 · bibliografía en APA 7", r11_biblio),
    ("13 · corte de palabras", r11_corte),
    ("14 · revisión ortotipográfica", r11_ortotipo),
    ("15 · dominio público", r11_dominio),
    ("16 · métrica castellana", r11_metrica),
    ("17 · cursar juntos (horario compartido)", r17_cursar_juntos),
    ("18 · invitación a las novedades tras la primera carga", r18_invitacion_tras_listo),
    ("19 · datos del verano en el iPhone", r19_verano_iphone),
    ("20 · historia académica del SIU Guaraní", r20_historia_siu),
    ("21 · el simulador como puerta de entrada", r21_puerta_simulador),
    ("22 · tablero de la bibliografía", r22_textos),
]


# ---------- barrido (solo Chromium) ----------

def pantallas_barrido(dist):
    sitio = json.loads((RAIZ / "marco" / "sitio.json").read_text(encoding="utf-8"))
    rutas = [p["url"] for p in sitio["pantallas"].values() if isinstance(p, dict) and p.get("url")]
    rutas += [f"/simuladores/{s['id']}.html" for s in sitio.get("simuladores", []) if (dist / "simuladores" / f"{s['id']}.html").is_file()]
    rutas.append(N.apunte_de_r(dist))
    # /buscar/ queda afuera siempre: sin Pagefind (local) tendría otras acciones que en el CI y la lista dejaría de ser igual en los dos.
    return [r for r in dict.fromkeys(rutas) if r != "/buscar/"]


CANDIDATAS_JS = """(vistas) => {
  const hechas = new Set(vistas), vis = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  return [...new Set([...document.querySelectorAll('[data-clic]')].filter(vis).map(el => el.getAttribute('data-clic')).filter(n => !hechas.has(n)))];
}"""


# Toca el primer elemento visible de la acción con element.click() (un clic de verdad para el despachador: sube por el DOM igual);
# no espera a que el elemento sea «tocable», así que un cartel encima no frena el barrido.
TOCAR_JS = """(n) => {
  const vis = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  const el = [...document.querySelectorAll('[data-clic]')].find(e => e.getAttribute('data-clic') === n && vis(e));
  if (!el) return false;
  el.click();
  return true;
}"""


def cerrar_dialogos(page):
    page.evaluate("() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (e) { } })")


def barrer(ses, dist, hasta, fallas, cortado):
    """En cada pantalla, toca el primer elemento visible de cada acción de clic que todavía no se vio."""
    ctx = ses.contexto(N.ESTADO_EJEMPLO)
    # Reloj fijo: calendario, mesas y cuatrimestre dependen de la fecha y cambiarían los botones de un día al otro.
    ctx.clock.set_fixed_time('2026-11-16T12:00:00')
    # Un clic que descarga o abre algo del sistema no debe colgar el barrido.
    ctx.on("dialog", lambda d: d.dismiss())
    page = ctx.new_page()
    errores = []
    N.observar(page, errores, ses.origen)
    tocadas = 0
    try:
        for ruta in pantallas_barrido(dist):
            if time.time() > hasta:
                cortado.append(ruta)
                break
            try:
                ir(page, ses, ruta)
                try:   # el apunte y otras pantallas se arman cuando llegan sus datos: sin esto, lo que se ve depende del momento
                    page.wait_for_function("() => !document.querySelector('.cargando')", timeout=5000)
                except Exception:
                    pass
                page.wait_for_timeout(300)
            except Exception:
                continue
            for _pasada in range(4):   # cada pasada recoge lo que apareció con los clics de la anterior (hasta que no quede nada nuevo)
                page.wait_for_timeout(200)
                try:
                    nombres = [n for n in page.evaluate(CANDIDATAS_JS, sorted(ses.vistas)) if n not in NO_TOCAR]
                except Exception:
                    break
                if not nombres:
                    break
                for n in nombres:
                    if time.time() > hasta:
                        break
                    if n in ses.vistas:
                        continue
                    try:
                        cerrar_dialogos(page)
                        antes = len(errores)
                        if page.evaluate(TOCAR_JS, n):
                            tocadas += 1
                        page.wait_for_timeout(60)
                        for i in range(antes, len(errores)):   # qué clic dejó el error
                            errores[i] = f"{ruta} tras «{n}»: {errores[i]}"
                        if urlparse(page.url).path != urlparse(ses.origen + ruta).path:
                            ir(page, ses, ruta)
                    except Exception:
                        pass   # la página se rompió o cambió: queda en la lista del trinquete
                    finally:
                        try:
                            cerrar_dialogos(page)
                        except Exception:
                            pass
    finally:
        ctx.close()
    fallas += [f"barrido: {x}" for x in N.sin_repetidos(errores)]
    return tocadas


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--navegador", choices=["chromium", "webkit", "todos"], default="chromium")
    ap.add_argument("--dist", default=str(RAIZ / "dist"))
    ap.add_argument("--actualizar", action="store_true", help="achica tools/acciones-sin-recorrido.json a lo que quedó sin ejecutar (solo puede achicarse; crea la lista si no existe)")
    ap.add_argument("--sin-barrido", action="store_true", help="solo los recorridos de riesgo (sin el barrido ni el trinquete)")
    ap.add_argument("--autoprueba", action="store_true", help="casos de la lógica del trinquete, sin navegador")
    ap.add_argument("--rutas", help="escribe en este JSON las rutas que abrieron los recorridos y el barrido (lo lee tools/mapa_pruebas.py)")
    a = ap.parse_args()
    if a.autoprueba:
        return autoprueba()
    dist = Path(a.dist).resolve()
    if not (dist / "index.html").is_file():
        sys.exit(f"{dist} no es un sitio armado: python tools/armar.py --salida dist")
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("Falta Playwright: pip install playwright && python -m playwright install chromium webkit")

    registradas = acciones_registradas()
    lista = json.loads(LISTA.read_text(encoding="utf-8")) if LISTA.is_file() else None
    srv, origen = N.servir(dist)
    motores = ["chromium", "webkit"] if a.navegador == "todos" else [a.navegador]
    todas = []
    with sync_playwright() as p:
        for m in motores:
            print(f"== {m} · iPhone 390 x 844 · {origen}")
            inicio = time.time()
            try:
                browser = getattr(p, m).launch()
            except Exception as e:
                print(f"  no se pudo lanzar {m}: {(str(e).splitlines() or [repr(e)])[0]}")
                todas.append(f"{m}: no se pudo lanzar")
                continue
            ses = Sesion(browser, origen)
            ses.dist = str(dist)
            for nombre, fn in RECORRIDOS:
                todas += [f"{m} · recorrido {nombre}: {x}" for x in correr_recorrido(nombre, fn, ses)]
            if m == "chromium" and not a.sin_barrido:
                fallas = []
                cortado = []
                tocadas = barrer(ses, dist, inicio + TOPE_SEGUNDOS, fallas, cortado)
                print(f"  barrido: {tocadas} clics; en total {len(ses.vistas & registradas)} de {len(registradas)} acciones ejecutadas ({time.time() - inicio:.0f} s)")
                for x in fallas:
                    print(f"        - {x}")
                todas += [f"{m} · {x}" for x in fallas]
                if cortado:
                    # Con el barrido a medias el trinquete daría falsas «acciones nuevas»: no se evalúa.
                    todas.append(f"{m} · el barrido se cortó por tiempo (tope {TOPE_SEGUNDOS} s) en {cortado[0]}: no se evaluó el trinquete")
                    print(f"  FALLA el barrido se cortó por tiempo en {cortado[0]}")
                    browser.close()
                    continue
                if a.actualizar:
                    nueva = lista_nueva(registradas, ses.vistas, lista)
                    if nueva is None:
                        todas.append("--actualizar: habría que sumar acciones a la lista; la lista solo se achica (editá el JSON a mano y explicalo en el commit)")
                    else:
                        LISTA.write_text(json.dumps(nueva, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
                        print(f"  tools/acciones-sin-recorrido.json: {len(nueva)} acciones sin recorrido")
                        lista = nueva
                tr = evaluar_trinquete(registradas, ses.vistas, lista if lista is not None else [])
                print(f"  {'ok  ' if not tr else 'FALLA'} trinquete de acciones ({len(lista or [])} sin recorrido en la lista)")
                for x in tr:
                    print(f"        - {x}")
                todas += [f"{m} · {x}" for x in tr]
            browser.close()
    srv.shutdown()
    if a.rutas:
        Path(a.rutas).write_text(json.dumps(sorted(VISITADAS), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"\n{'FALLARON ' + str(len(todas)) + ' controles' if todas else 'recorridos ok'}")
    return 1 if todas else 0


if __name__ == "__main__":
    sys.exit(main())
