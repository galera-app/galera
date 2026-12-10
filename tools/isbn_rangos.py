"""Rangos del ISBN para el validador (isbn.js): baja el RangeMessage.xml de la Agencia Internacional del ISBN y escribe isbn-rangos.js.

    python tools/isbn_rangos.py                 # baja https://www.isbn-international.org/export_rangemessage.xml
    python tools/isbn_rangos.py --xml archivo   # usa un RangeMessage.xml ya bajado

Formato compacto: cada prefijo (978, 979) y cada grupo de registro («978-950») lleva sus reglas como «fin:largo» separadas por
espacios. Los rangos son de 7 dígitos (los que siguen al prefijo o al grupo), contiguos desde 0000000: la regla vale hasta su
«fin» y dice cuántos dígitos tiene el siguiente elemento (grupo o editorial). Largo 0 = rango sin asignar. Si el XML deja un hueco,
se rellena con largo 0. Los nombres de los grupos se traducen al castellano con NOMBRES (si falta uno, queda el de la Agencia y se avisa).
"""
import argparse
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path

URL = "https://www.isbn-international.org/export_rangemessage.xml"
RAIZ = Path(__file__).resolve().parent.parent

NOMBRES = {
    "Afghanistan": "Afganistán", "Albania": "Albania", "Algeria": "Argelia", "Andorra": "Andorra", "Argentina": "Argentina",
    "Armenia": "Armenia", "Azerbaijan": "Azerbaiyán", "Bahrain": "Baréin", "Bangladesh": "Bangladés", "Belarus": "Bielorrusia",
    "Benin": "Benín", "Bhutan": "Bután", "Bolivia": "Bolivia", "Bosnia and Herzegovina": "Bosnia y Herzegovina", "Botswana": "Botsuana",
    "Brazil": "Brasil", "Brunei Darussalam": "Brunéi", "Bulgaria": "Bulgaria", "Burkina Faso": "Burkina Faso", "Cambodia": "Camboya",
    "Cameroon": "Camerún", "Caribbean Community": "Comunidad del Caribe (Caricom)", "Chile": "Chile", "China, People's Republic": "China",
    "Colombia": "Colombia", "Costa Rica": "Costa Rica", "Croatia": "Croacia", "Cuba": "Cuba", "Curaçao": "Curazao", "Cyprus": "Chipre",
    "Denmark": "Dinamarca", "Dominican Republic": "República Dominicana", "Ecuador": "Ecuador", "Egypt": "Egipto",
    "El Salvador": "El Salvador", "English language": "Zona de habla inglesa", "Eritrea": "Eritrea", "Estonia": "Estonia",
    "Ethiopia": "Etiopía", "Faroe Islands": "Islas Feroe", "Federated Panel": "Panel federado (agencias de varios países)",
    "Finland": "Finlandia", "France": "Francia", "French language": "Zona de habla francesa", "Gambia": "Gambia", "Georgia": "Georgia",
    "German language": "Zona de habla alemana", "Ghana": "Ghana", "Greece": "Grecia", "Guatemala": "Guatemala", "Haiti": "Haití",
    "Honduras": "Honduras", "Hong Kong, China": "Hong Kong (China)", "Hungary": "Hungría", "Iceland": "Islandia", "India": "India",
    "Indonesia": "Indonesia", "International NGO Publishers": "Editores de ONG internacionales",
    "International NGO Publishers and EU Organizations": "Editores de ONG internacionales y organismos de la Unión Europea",
    "Iran": "Irán", "Iraq": "Irak", "Israel": "Israel", "Italy": "Italia", "Japan": "Japón", "Jordan": "Jordania",
    "Kazakhstan": "Kazajistán", "Kenya": "Kenia", "Korea, P.D.R.": "Corea del Norte", "Korea, Republic": "Corea del Sur",
    "Kosova": "Kosovo", "Kuwait": "Kuwait", "Kyrgyz Republic": "Kirguistán", "Lao People's Democratic Republic": "Laos",
    "Latvia": "Letonia", "Lebanon": "Líbano", "Lesotho": "Lesoto", "Libya": "Libia", "Lithuania": "Lituania", "Luxembourg": "Luxemburgo",
    "Macau": "Macao", "Malawi": "Malaui", "Malaysia": "Malasia", "Maldives": "Maldivas", "Mali": "Malí", "Malta": "Malta",
    "Mauritius": "Mauricio", "Mexico": "México", "Moldova": "Moldavia", "Mongolia": "Mongolia", "Montenegro": "Montenegro",
    "Morocco": "Marruecos", "Myanmar": "Birmania", "Namibia": "Namibia", "Nepal": "Nepal", "Netherlands": "Países Bajos",
    "Nicaragua": "Nicaragua", "Nigeria": "Nigeria", "North Macedonia": "Macedonia del Norte", "Norway": "Noruega", "Oman": "Omán",
    "Pakistan": "Pakistán", "Palestine": "Palestina", "Panama": "Panamá", "Papua New Guinea": "Papúa Nueva Guinea",
    "Paraguay": "Paraguay", "Peru": "Perú", "Philippines": "Filipinas", "Poland": "Polonia", "Portugal": "Portugal", "Qatar": "Catar",
    "Reserved Agency": "Agencia reservada", "Romania": "Rumania", "Rwanda": "Ruanda", "Saudi Arabia": "Arabia Saudita",
    "Seychelles": "Seychelles", "Sierra Leone": "Sierra Leona", "Singapore": "Singapur", "Slovenia": "Eslovenia",
    "South Pacific": "Pacífico Sur", "Spain": "España", "Sri Lanka": "Sri Lanka", "Srpska, Republic of": "República Srpska",
    "Sudan": "Sudán", "Sweden": "Suecia", "Syria": "Siria", "Taiwan": "Taiwán", "Tajikistan": "Tayikistán", "Tanzania": "Tanzania",
    "Thailand": "Tailandia", "Tunisia": "Túnez", "Türkiye": "Turquía", "Uganda": "Uganda", "Ukraine": "Ucrania",
    "United Arab Emirates": "Emiratos Árabes Unidos", "United States": "Estados Unidos", "Uruguay": "Uruguay",
    "Uzbekistan": "Uzbekistán", "Venezuela": "Venezuela", "Vietnam": "Vietnam", "Zambia": "Zambia",
    "Zambia registration group": "Zambia", "former Czechoslovakia": "Ex Checoslovaquia (Chequia y Eslovaquia)",
    "former U.S.S.R": "Ex URSS (zona de habla rusa)", "former Yugoslavia": "Ex Yugoslavia",
}


def reglas(nodo, nombre):
    """Las reglas de un prefijo o un grupo como «fin:largo …», contiguas desde 0000000 hasta 9999999."""
    out, sig = [], 0
    for r in nodo.find("Rules"):
        a, b = r.find("Range").text.split("-")
        largo = int(r.find("Length").text)
        if len(a) != 7 or len(b) != 7:
            sys.exit(f"{nombre}: rango de largo raro ({a}-{b})")
        if int(a) > sig:   # hueco: sin asignar
            out.append(f"{int(a) - 1:07d}:0")
        elif int(a) < sig:
            sys.exit(f"{nombre}: rangos superpuestos en {a}")
        out.append(f"{b}:{largo}")
        sig = int(b) + 1
    if sig != 10_000_000:
        out.append("9999999:0")
    return " ".join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--xml", help="RangeMessage.xml ya bajado")
    ap.add_argument("--salida", default=str(RAIZ / "isbn-rangos.js"))
    a = ap.parse_args()
    datos = Path(a.xml).read_bytes() if a.xml else urllib.request.urlopen(URL, timeout=60).read()
    raiz = ET.fromstring(datos)
    fecha = parsedate_to_datetime(raiz.find("MessageDate").text).strftime("%Y-%m-%d")
    prefijos = {p.find("Prefix").text: reglas(p, p.find("Prefix").text) for p in raiz.find("EAN.UCCPrefixes")}
    grupos, faltan = [], set()
    for g in raiz.find("RegistrationGroups"):
        pre, ag = g.find("Prefix").text, g.find("Agency").text.strip()
        if not re.fullmatch(r"97[89]-\d{1,5}", pre):
            sys.exit(f"grupo raro: {pre}")
        if ag not in NOMBRES:
            faltan.add(ag)
        grupos.append((pre, NOMBRES.get(ag, ag), reglas(g, pre)))
    q = lambda s: "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"
    lineas = [
        "// Rangos del ISBN de la Agencia Internacional del ISBN (RangeMessage.xml, isbn-international.org). NO SE EDITA A MANO:",
        "// lo escribe tools/isbn_rangos.py. Cada regla es «fin:largo»: hasta ese número de 7 dígitos, el elemento que sigue",
        "// (el grupo, después del prefijo; la editorial, después del grupo) tiene ese largo. Largo 0: rango sin asignar.",
        "const IsbnRangos = {",
        f"  fecha: {q(fecha)},",
        "  prefijos: {",
        *[f"    {q(k)}: {q(v)}," for k, v in prefijos.items()],
        "  },",
        "  grupos: {",
        *[f"    {q(p)}: [{q(n)}, {q(r)}]," for p, n, r in grupos],
        "  }",
        "};",
        "if (typeof module !== 'undefined') module.exports = IsbnRangos;",
        "",
    ]
    Path(a.salida).write_text("\n".join(lineas), encoding="utf-8", newline="\n")
    print(f"{a.salida}: {len(grupos)} grupos, rangos del {fecha}")
    if faltan:
        print("Sin traducir (quedan como los nombra la Agencia):", ", ".join(sorted(faltan)))


if __name__ == "__main__":
    main()
