"""Control del CI: cada apunte publicado tiene sus descargas, y cada descarga apunta a un apunte que existe.

Mira r/<materia>/<slug>.html (sin index.html) contra datos/descargas/<materia>.json (apuntes[].id) y falla con la lista de lo que
sobra o falta. Una materia con páginas y sin manifiesto también falla.
Para generar y subir lo que falta: publicar_descargas.py (en 104-edicion-cursada, propuestas/2026-10-27-inicio/noche/latex).
Uso: python tools/controlar_descargas.py [raíz del sitio, por defecto .]
"""
import json
import re
import sys
from pathlib import Path

# Excepciones explícitas, p. ej. un simulacro que no se descarga: "<materia>/<slug>" (sin .html).
SIN_DESCARGA = set()
# TEMPORAL (31/12/2026, decisión de Fidel): apuntes nuevos, o corregidos cuya descarga vieja se ocultó, hasta que se generen y suban
# las descargas. Si uno de estos ya las tiene, el control falla y pide sacarlo de la lista. Cuando quede vacía, borrarla.
PENDIENTES = {
    "0902/e10-kelly-scan-this-book",
    "0902/e11-vandendorpe-del-papiro-al-hipertexto",
    "0902/e12-ley-25542-precio-uniforme",
    "0902/e13-epstein-decadencia-y-auge-de-las-editoriales",
    "0905/00-repaso-final",
    "0905/c-calculos",
    "0905/e1-planificacion-y-presupuesto",
    "0905/e2-soportes-y-papel",
    "0905/e3-tipografia-y-archivos",
    "0905/e4a-color-tintas-y-tramas",
    "0905/e4b-preprensa-flujos-y-calidad",
    "0905/e5-sistemas-de-impresion",
    "0905/e6-postprensa-y-encuadernacion",
    "0905/z-simulacro-respuestas",
    "0905/z-simulacro",
    "0911/00-repaso-final-2do-parcial",
    "0911/c-complementarios-resumenes",
    "0911/d-determinativos-subjetivemas-y-convenciones-editoriales",
    "0911/e1-clases-de-palabras",
    "0911/e10-tipos-de-correccion-y-oficio",
    "0911/e11a-enunciacion-correlacion-de-tiempos-aspecto-lexico",
    "0911/e11b-aspectualidad-y-estativos-ramirez-gelbes",
    "0911/e11c-modalidad-modo-y-actitudes-ahern",
    "0911/e12-impersonalidad-y-usos-de-se",
    "0911/e13a-locutor-ethos-y-generos-editoriales-tosi",
    "0911/e13b-formas-no-personales-garcia-negroni-ramirez-gelbes",
    "0911/e14-formacion-de-palabras-lang",
    "0911/e2-saussure-lengua-habla-valor",
    "0911/e3-coseriu-sistema-norma-habla",
    "0911/e4-competencias-del-corrector",
    "0911/e5-cambio-linguistico-sexismo-voseo-neutro",
    "0911/e6-prescripcion-descripcion-y-academias",
    "0911/e6b-academias-y-politica-linguistica-bonnin-lauria",
    "0911/e7-funciones-del-lenguaje-jakobson-kerbrat",
    "0911/e8-normas-editoriales-apa-bolivar-tosi",
    "0911/e9-campo-semantico-y-lexico-escandell-geckeler",
    "0911/g-gerundios-usos-y-tipos",
    "0911/m-tiempo-modo-condicionales-y-estructura-argumental",
    "0911/p-practicos-reglas-y-signos",
    "0911/pv-verbos-reglas-y-trampas",
    "0911/s-soluciones-practicos",
    "0911/s2-soluciones-p11",
    "0911/v-conjugacion-regular",
    "0911/z-simulacro",
    "0911/z2-simulacro-2do-parcial-respuestas",
    "0911/z2-simulacro-2do-parcial",
    "0911/z3-simulacro-2do-parcial-b-respuestas",
    "0911/z3-simulacro-2do-parcial-b",
    "0913/e1-pensamiento-situado",
    "0913/e2-cultura-y-hegemonia",
    "0913/e3-industria-cultural",
    "0913/e3b-adorno-horkheimer-industria-cultural",
    "0913/e4a-sujeto-y-poder",
    "0913/e4b-sujeto-y-poder",
    "0913/e5-arte-y-activismo",
    "0914/e1-historia-del-libro-darnton",
    "0914/e2-generos-editoriales-y-etapas-del-proceso",
    "0914/e3-revoluciones-del-libro-formas-y-partes-del-codice",
    "0914/e4a-chartier-memoria-textos-impresos-lecturas",
    "0914/e4b-petit-jovenes-y-lectura",
    "0914/e5-funciones-del-editor-y-edicion-tecnica",
    "0914/e6-preedicion-innovacion-y-libros-de-proyecto",
    "0914/e7-seleccion-de-originales-piccolini",
    "0914/z-simulacro-respuestas",
    "0915/e1-control-bibliografico-y-paratextos",
    "0915/e10-registro-bibliografico-metadatos-y-nombres",
    "0915/e11-resumir-numerar-y-compilar-bibliografias",
    "0915/e12-revistas-cientificas-normas-arbitraje-y-gestion",
    "0915/e13-revistas-digitales-y-articulo-cientifico",
    "0915/e14-abadal-revistas-cientificas-situacion-y-retos",
    "0915/e15-unesco-recomendacion-sobre-ciencia-abierta",
    "0915/e16-edicion-academica-y-difusion",
    "0915/e17-manual-de-gestion-editorial-de-revistas",
    "0915/e2-descripcion-bibliografica-y-encabezamientos",
    "0915/e3-resumenes-y-resenas",
    "0915/e4-metadatos-e-identificadores",
    "0915/e5-catalogos-editoriales",
    "0915/e6-lecturas-complementarias-u1-u5",
    "0915/e7-comunicacion-cientifica-y-acceso-abierto",
    "0915/e8-solapas-resumenes-y-catalogos",
    "0915/e9-control-bibliografico-deposito-legal-y-paratextos",
    "0915/z-simulacro-respuestas",
    "0915/z-simulacro",
    "0916/e1-pensamiento-sistemico",
    "0916/e2-tipos-de-sistemas-de-informacion",
    "0916/e3-informacion-en-la-empresa-cultural",
    "0916/e4-gestion-gerencial-e-informacion-y-diseno",
    "0916/e5-zallo-economia-de-la-cultura",
    "0916/e6-inteligencia-de-negocios-y-ti",
    "0916/e7-teoria-general-de-sistemas-enfoque-practico",
    "0917/e1-diseno-maquetacion-y-reticula",
    "0917/e2-sistemas-de-reticulas",
    "0917/e3-tipografia",
    "0917/e4-principios-de-formacion",
    "0917/e5-color",
    "0917/e6-imagen",
    "0917/e7-experiencia-editorial-e-hipermediaciones",
    "0917/e8-diseno-inclusivo-y-accesibilidad",
    "0917/e9-san-martin-hipertexto",
    "0917/z-simulacro-respuestas",
    "0918/e10-marketing-digital-y-edicion-universitaria",
    "0918/e11-kotler-h2h",
    "0918/e12-la-tirada-malumian",
    "0918/e1a-reingenieria-cx-y-organizaciones",
    "0918/e1b-mayonesa-y-orientacion-de-las-empresas",
    "0918/e2-investigacion-segmentacion-y-consumidor",
    "0918/e3a-entorno-competitivo-y-tendencias",
    "0918/e3b-diagnostico-y-clasificacion-de-la-informacion",
    "0918/e4-portfolio-catalogo-y-editoriales-emergentes",
    "0918/e5-estrategia-mercado-y-decisiones",
    "0918/e6-producto-y-distribucion",
    "0918/e7a-comunicaciones-integradas",
    "0918/e7b-identidad-de-marca-y-comunicacion-experiencial",
    "0918/e8-precio",
    "0919/e1-introduccion",
    "0919/e10-normativa-internacional",
    "0919/e2-objeto",
    "0919/e3-titularidad",
    "0919/e4a1-derechos-patrimoniales-copia-y-agotamiento",
    "0919/e4a2-comunicacion-publica-y-derechos-morales",
    "0919/e4b-excepciones-y-limitaciones",
    "0919/e4c-privacidad-imagen-libertad-de-expresion",
    "0919/e5-plazo-de-proteccion",
    "0919/e6-formalidades",
    "0919/e7-transmision",
    "0919/e8-gestion-de-derechos",
    "0919/e9-observancia",
    "0920/e1a-cultura-del-diseno-y-empresa",
    "0920/e1b-diseno-grafico-profesion-y-responsabilidad",
    "0920/e2-lectura-libro-y-revolucion-digital",
    "0920/e3-historia-del-libro-y-la-tipografia",
    "0920/e3b-pelta-pensamiento-tipografico-moderno",
    "0920/e4a-diseno-de-libros-haslam",
    "0920/e4b-tipografia-digital-e-interfaz-del-libro",
    "0920/e5-diseno-de-informacion-e-inclusion",
    "0920/z-simulacro-respuestas",
    "0920/z-simulacro",
    "0921/e1-libro-y-cultura-de-masas",
    "0921/e2-lectura-hipertexto-e-interfaces",
    "0921/e3-generaciones-transmedia-y-medios",
    "0921/e4-morduchowicz-competencias-digitales",
    "0921/e5-paradigmas-ux-transmedia-y-television",
    "0922/e10-canavilhas-investigaciones-sobre-webperiodismo",
    "0922/e1a-historia-y-teorias-de-la-prensa",
    "0922/e1b-prensa-argentina-y-politicas-de-comunicacion",
    "0922/e2a-noticia-y-actor-politico",
    "0922/e2b-desinformacion-y-opinion-publica",
    "0922/e3-campo-periodistico",
    "0922/e4a-calidad-periodistica-y-nuevas-tecnologias",
    "0922/e4b-oficio-del-editor-y-fotografia",
    "0922/e5-edicion-digital",
    "0922/e6-periodismo-disruptivo",
    "0922/e7-escribir-para-la-red",
    "0922/e8-mesas-redondas-verdad-e-independencia",
    "0922/e9-dobruskin-periodistas-en-debate",
    "0922/z-simulacro-respuestas",
    "0922/z-simulacro",
}
# Entradas del manifiesto sin página propia (p. ej. un archivo extra): "<materia>/<id>".
SIN_PAGINA = set()


sys.stdout.reconfigure(encoding="utf-8")


def main(raiz):
    raiz = Path(raiz)
    if not (raiz / "r").is_dir():
        print(f"No hay carpeta r/ en {raiz}")
        return 1
    problemas = []
    materias = sorted(d.name for d in (raiz / "r").iterdir() if d.is_dir() and re.fullmatch(r"\d{4}", d.name))
    for m in materias:
        paginas = {p.stem for p in (raiz / "r" / m).glob("*.html")} - {"index"}
        man = raiz / "datos" / "descargas" / f"{m}.json"
        if not man.exists():
            if paginas - {s.split("/", 1)[1] for s in SIN_DESCARGA | PENDIENTES if s.startswith(m + "/")}:
                problemas.append(f"{m}: hay {len(paginas)} apuntes publicados y falta datos/descargas/{m}.json")
            continue
        ids = {a.get("id") for a in json.loads(man.read_text(encoding="utf-8")).get("apuntes", [])}
        for s in sorted(paginas - ids):
            if f"{m}/{s}" not in SIN_DESCARGA | PENDIENTES:
                problemas.append(f"{m}/{s}: apunte publicado sin descargas (falta en datos/descargas/{m}.json)")
        for s in sorted(ids & paginas):
            if f"{m}/{s}" in PENDIENTES:
                problemas.append(f"{m}/{s}: ya tiene descargas, sacalo de PENDIENTES")
        for s in sorted(ids - paginas):
            if f"{m}/{s}" not in SIN_PAGINA:
                problemas.append(f"{m}/{s}: descargas de un apunte que ya no existe (sobra en datos/descargas/{m}.json)")
    if problemas:
        print("Descargas desparejas con los apuntes publicados:")
        print("\n".join("  · " + p for p in problemas))
        print("Arreglo: correr publicar_descargas.py (ver README de propuestas/2026-10-27-inicio/noche/latex) o, si es a propósito, "
              "sumar la excepción a SIN_DESCARGA / SIN_PAGINA en tools/controlar_descargas.py.")
        return 1
    print(f"descargas ok: {len(materias)} materias; {len(PENDIENTES)} apuntes esperan sus descargas (PENDIENTES)" if PENDIENTES
          else f"descargas ok: {len(materias)} materias, todos los apuntes con sus archivos")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "."))
