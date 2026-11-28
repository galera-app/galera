// Proporcionadora de página (FPI): caja tipográfica y márgenes a partir del formato, con el canon de Van de Graaf o la proporción áurea.
// Sin DOM: lo usa app.js y lo prueba probar.py. Medidas en milímetros (ancho × alto de una página); lo que se carga a mano va en centímetros.
const Proporcion = (() => {
  const n = v => (typeof Num !== 'undefined' ? Num.parse(v) : Number(v) || 0);
  const PHI = (1 + Math.sqrt(5)) / 2;
  const PT = 25.4 / 72;   // 1 punto tipográfico en mm (punto DTP)

  // Formatos habituales de libro (los de la cátedra y la serie A). «otro» deja cargar las medidas a mano.
  const FORMATOS = [
    { id: '13x20', t: '13 × 20 cm', ancho: 130, alto: 200 },
    { id: '14x21', t: '14 × 21 cm', ancho: 140, alto: 210 },
    { id: '15x23', t: '15 × 23 cm', ancho: 150, alto: 230 },
    { id: '17x24', t: '17 × 24 cm', ancho: 170, alto: 240 },
    { id: 'a5', t: 'A5 (148 × 210 mm)', ancho: 148, alto: 210 },
    { id: 'a4', t: 'A4 (210 × 297 mm)', ancho: 210, alto: 297 }
  ];

  // Cada canon da los cuatro márgenes de la página derecha (recto) como fracción del ancho (interior, exterior) y del alto (superior, inferior).
  // Van de Graaf: la página se divide en 9 partes; interior y superior valen 1, exterior e inferior 2, y la caja ocupa 2/3 de cada medida.
  // Áurea: la caja ocupa 1/φ de cada medida; el margen exterior es φ veces el interior y el inferior φ veces el superior.
  const CANONES = [
    { id: 'vdg', t: 'Van de Graaf (nueve partes)',
      ay: 'Se divide la página en 9 partes: el margen interior y el superior miden 1 parte, el exterior y el inferior 2. La caja queda con la misma proporción que la página y ocupa 2/3 del ancho y del alto.',
      fr: { interior: 1 / 9, exterior: 2 / 9, superior: 1 / 9, inferior: 2 / 9 } },
    { id: 'aurea', t: 'Proporción áurea',
      ay: 'La caja ocupa 1/φ (≈ 0,618) del ancho y del alto, con la proporción de la página. El margen exterior es φ (≈ 1,618) veces el interior y el inferior φ veces el superior.',
      fr: { interior: 1 / Math.pow(PHI, 4), exterior: 1 / Math.pow(PHI, 3), superior: 1 / Math.pow(PHI, 4), inferior: 1 / Math.pow(PHI, 3) } }
  ];
  const canonPorId = id => CANONES.find(c => c.id === id) || CANONES[0];
  const formatoPorId = id => FORMATOS.find(f => f.id === id);

  const EJEMPLO = { formato: '14x21', ancho: '', alto: '', canon: 'vdg', corpo: '11', interlinea: '15' };

  // Medidas de la página según lo cargado: el formato elegido o las medidas a mano (formato 'otro').
  function medidas(d) {
    const f = formatoPorId((d || {}).formato);
    if (f) return { ancho: f.ancho, alto: f.alto };
    return { ancho: n((d || {}).ancho) * 10, alto: n((d || {}).alto) * 10 };   // a mano se carga en cm
  }

  const r1 = v => Math.round(v * 10) / 10;

  // Cuentas completas. Devuelve { error } si faltan medidas; si no, márgenes, caja, proporciones y renglones.
  // Si hay interlineado, los renglones son los que entran en la caja (hacia abajo) y altoAjustado es la caja recortada a renglones enteros.
  function calcular(d) {
    const { ancho, alto } = medidas(d), c = canonPorId((d || {}).canon);
    if (!(ancho > 0) || !(alto > 0)) return { error: 'Cargá el ancho y el alto de la página.' };
    const m = { interior: ancho * c.fr.interior, exterior: ancho * c.fr.exterior, superior: alto * c.fr.superior, inferior: alto * c.fr.inferior };
    const caja = { ancho: ancho - m.interior - m.exterior, alto: alto - m.superior - m.inferior };
    const inter = n((d || {}).interlinea), corpo = n((d || {}).corpo);
    const renglon = inter > 0 ? inter * PT : 0;
    const lineas = renglon ? Math.floor(caja.alto / renglon + 1e-9) : 0;
    const altoAjustado = renglon ? lineas * renglon : 0;
    return {
      canon: c.id, ancho, alto, margenes: m, caja,
      proporcionPagina: alto / ancho, proporcionCaja: caja.alto / caja.ancho,
      areaPct: (caja.ancho * caja.alto) / (ancho * alto) * 100,
      interlinea: inter, corpo, renglon, lineas, altoAjustado,
      sobra: renglon ? caja.alto - altoAjustado : 0,
      // Caracteres por renglón aproximados: ancho de la caja ÷ (corpo × 0,5), con 0,5 em de ancho medio de letra. Orientativo.
      caracteresRenglon: corpo > 0 ? Math.floor(caja.ancho / (corpo * PT * 0.5)) : 0
    };
  }

  // Diagonales de la construcción en la doble página (mm, origen arriba a la izquierda de la doble). Página izquierda (verso) en espejo.
  function doble(r) {
    const W = r.ancho, H = r.alto;
    const verso = { x: 0, y: 0, caja: { x: r.margenes.exterior, y: r.margenes.superior, w: r.caja.ancho, h: r.caja.alto } };
    const recto = { x: W, y: 0, caja: { x: W + r.margenes.interior, y: r.margenes.superior, w: r.caja.ancho, h: r.caja.alto } };
    return { ancho: W * 2, alto: H, verso, recto,
      diagonales: [[0, H, W, 0], [0, 0, W, H], [W, H, W * 2, 0], [W, 0, W * 2, H], [0, H, W * 2, 0], [0, 0, W * 2, H]] };
  }

  return { n, PHI, PT, FORMATOS, CANONES, EJEMPLO, canonPorId, formatoPorId, medidas, calcular, doble, r1 };
})();
if (typeof module !== 'undefined') module.exports = Proporcion;
