"""Prueba de humo: las pantallas clave responden y sus CSS y JS locales existen.
Uso: python tools/humo.py https://galera.com.ar"""
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

RUTAS = ["/", "/legal/", "/guias/registrar-una-editorial/", "/guias/registrar-un-libro/", "/glosario/", "/preguntas/", "/lecturas/", "/antes-de-imprimir/", "/imprenta/", "/lecturas/argentina-siglo-xix/", "/biblioteca/", "/simuladores/",
         "/datos/indice.json", "/datos/novedades.json", "/sitemap.xml"]


# Recién desplegado, GitHub Pages a veces contesta 503 unos segundos (pasó el 15/12/2026 con /marco.js en el
# despliegue de datos: el sitio estaba bien y el trabajo quedó en rojo). Un 5xx o un corte se reintenta;
# un 404 no, porque ese sí es un error del sitio.
ESPERAS = (5, 15, 30)


def pedir_una(url):
    req = urllib.request.Request(url, headers={"User-Agent": "galera-humo"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        return str(getattr(e, "reason", e)), ""


_sin_reintentos = False  # si una URL sigue mal después de todas las esperas, el sitio está caído: no se espera más


def pedir(url, esperas=ESPERAS, dormir=time.sleep):
    global _sin_reintentos
    estado, cuerpo = pedir_una(url)
    for s in () if _sin_reintentos else esperas:
        if isinstance(estado, int) and estado < 500:
            break
        dormir(s)
        estado, cuerpo = pedir_una(url)
    if not (isinstance(estado, int) and estado < 500):
        _sin_reintentos = True
    return estado, cuerpo


def main(base):
    fallas = []
    for ruta in RUTAS:
        estado, cuerpo = pedir(base + ruta)
        if estado != 200:
            fallas.append(f"{ruta}: {estado}")
        elif "Directory listing for" in cuerpo:  # http.server del CI lista carpetas sin index.html; en producción son 404
            fallas.append(f"{ruta}: sin index.html")
        for rec in re.findall(r'(?:src|href)="([^"#]+\.(?:js|css)(?:\?[^"]*)?)"', cuerpo):
            url = urllib.parse.urljoin(base + ruta, rec)
            if url.startswith(base):
                estado, _ = pedir(url)
                if estado != 200:
                    fallas.append(f"{ruta} pide {rec}: {estado}")
    fallas = sorted(set(fallas))
    print("\n".join(fallas) or f"humo ok: {len(RUTAS)} rutas en {base}")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1].rstrip("/")))
