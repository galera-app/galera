'use strict';
// Invariantes del armado del marco (tools/armar.py), recorriendo todas las páginas del repo (exhaustivo). Corre Python porque
// armar.py es Python; si no hay python3 en el sistema, se saltea (el CI lo tiene).
//   - expandir() es idempotente: una página ya expandida no tiene marcas y no cambia.
//   - marcar() es idempotente sobre lo expandido: marcar(marcar(x)) = marcar(x).
//   - versionar() (los ?v= de huella) es idempotente y determinista, y marcar() lo deshace: marcar(versionar(t)) = marcar(t).
// Descartado: marcar(expandir(t)) = t NO es un invariante. marcar() convierte el marco que escribe el generador de páginas, no el
// que arma expandir() (este suma manifest, tema.js, saltar al contenido, los scripts del cierre…), así que no son inversas.
// El armado completo dos veces en carpetas distintas dio lo mismo (diff -r vacío, 30/11/2026); no va acá porque tarda ~8 s.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { raiz } = require('./extraer.js');

const PY = `
import sys, json
sys.path.insert(0, 'tools')
import armar
n, malos = 0, []
for p, rel in armar.paginas(armar.RAIZ):
    t = p.read_text(encoding='utf-8'); n += 1
    e = armar.expandir(t, rel)
    if armar.expandir(e, rel) != e: malos.append('expandir no es idempotente: ' + rel)
    if '<!--marco:' in e.replace('<!--marco:vista-->', ''): malos.append('quedó una marca sin expandir: ' + rel)
    m = armar.marcar(e, rel)
    if armar.marcar(m, rel) != m: malos.append('marcar no es idempotente: ' + rel)
    v = armar.versionar(t, p.parent, armar.RAIZ)
    if armar.versionar(v, p.parent, armar.RAIZ) != v: malos.append('versionar no es idempotente: ' + rel)
    if armar.versionar(t, p.parent, armar.RAIZ) != v: malos.append('versionar no es determinista: ' + rel)
    if armar.marcar(v, rel) != armar.marcar(t, rel): malos.append('marcar no deshace versionar: ' + rel)
print(json.dumps({'n': n, 'malos': malos}))
`;

const py = spawnSync('python3', ['-c', PY], { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 24 });
const sinPython = py.error && py.error.code === 'ENOENT';

test('armar.py: expandir, marcar y versionar son idempotentes en todas las páginas, y marcar deshace versionar', { skip: sinPython && 'sin python3' }, () => {
  assert.equal(py.status, 0, py.stderr);
  const r = JSON.parse(py.stdout.trim().split('\n').pop());
  assert.ok(r.n > 100, 'pocas páginas: ' + r.n);
  assert.deepEqual(r.malos, []);
});
