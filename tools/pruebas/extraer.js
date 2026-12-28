'use strict';
// Recorta declaraciones de nivel superior de un script del sitio (app.js, compartir.js…) y las corre aisladas en un contexto de vm.
// Sirve para probar funciones puras que viven en archivos con DOM, sin cargar el archivo entero ni cambiarlo.
//
//   const { recortar, correr } = require('./extraer.js');
//   const { coloresSemana } = correr('compartir.js', ['coloresSemana'], { D: { plan } });
//
// recortar(fuente, nombre) devuelve el texto de `function nombre(…) {…}`, `const|let|var nombre = …;` o `class nombre {…}` que
// empieza al principio de un renglón. Si no lo encuentra, tira: la prueba falla fuerte si la declaración se mudó o cambió de nombre.
// El escáner salta cadenas, plantillas (con ${…} anidados), comentarios y expresiones regulares para contar llaves.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = path.join(__dirname, '..', '..');

const cache = {};
const leer = archivo => cache[archivo] || (cache[archivo] = fs.readFileSync(path.join(raiz, archivo), 'utf8'));

const ANTES_DE_REGEX = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const PALABRAS_ANTES_DE_REGEX = /(?:^|[^\w$])(?:return|typeof|case|do|else|in|of|new|delete|void|throw|yield|await)$/;

// Avanza desde i (justo después de abrir una plantilla `) hasta después de la ` que la cierra.
function saltarPlantilla(s, i) {
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') { i += 2; continue; }
    if (c === '`') return i + 1;
    if (c === '$' && s[i + 1] === '{') { i = saltarCodigo(s, i + 2, '}'); continue; }
    i++;
  }
  throw new Error('plantilla sin cerrar');
}

// Escanea código desde i hasta el cierre `fin` de profundidad 0 (devuelve el índice después de él).
// Con fin = ';' corta además en un fin de renglón de profundidad 0 que no continúa la expresión.
function saltarCodigo(s, i, fin) {
  let prof = 0, previo = '';
  while (i < s.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') { const j = s.indexOf('\n', i); i = j < 0 ? s.length : j; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 2; continue; }
    if (c === '"' || c === "'") { i++; while (s[i] !== c) { if (s[i] === '\\') i++; if (s[i] === '\n' || i >= s.length) throw new Error('cadena sin cerrar'); i++; } i++; previo = 'a'; continue; }
    if (c === '`') { i = saltarPlantilla(s, i + 1); previo = 'a'; continue; }
    if (c === '/') {
      const atras = s.slice(Math.max(0, i - 12), i).trimEnd();
      if (ANTES_DE_REGEX.has(previo) || PALABRAS_ANTES_DE_REGEX.test(atras)) {
        i++; let clase = false;
        while (i < s.length) { const d = s[i]; if (d === '\\') { i += 2; continue; } if (d === '[') clase = true; else if (d === ']') clase = false; else if (d === '/' && !clase) break; else if (d === '\n') throw new Error('regex sin cerrar'); i++; }
        i++; while (/[a-z]/.test(s[i])) i++;
        previo = 'a'; continue;
      }
    }
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') {
      if (prof === 0 && c === fin) return i + 1;
      prof--;
    } else if (prof === 0 && fin === ';' && c === ';') return i + 1;
    else if (prof === 0 && fin === ';' && c === '\n') {
      // ¿Sigue la expresión en el renglón de abajo? (operador al final de este o al principio del siguiente)
      const sig = s.slice(i + 1).match(/^\s*(\S)/);
      if (!/[=+\-*/%&|?:,.(<>]$/.test(s.slice(0, i).trimEnd()) && !(sig && /[.?:+\-*/%&|,)\]}]/.test(sig[1]))) return i;
    }
    if (!/\s/.test(c)) previo = /[\w$]/.test(c) ? 'a' : c;
    i++;
  }
  if (fin === ';') return i;
  throw new Error('no encontré el cierre ' + fin);
}

function recortar(fuente, nombre) {
  const e = nombre.replace(/[$]/g, '\\$');
  const m = new RegExp(`^(?:async\\s+)?function\\s*\\*?\\s*${e}\\s*\\(|^(?:const|let|var)\\s+${e}\\s*[=;,]|^class\\s+${e}\\b`, 'm').exec(fuente);
  if (!m) throw new Error(`no encontré la declaración de nivel superior «${nombre}»`);
  const desde = m.index;
  if (/^(?:async\s+)?function|^class/.test(m[0])) {
    // Hasta la llave que cierra el cuerpo: la primera { de profundidad 0 después de los parámetros.
    let i = desde + m[0].length;
    if (/function/.test(m[0])) i = saltarCodigo(fuente, i, ')');
    i = fuente.indexOf('{', i);
    return fuente.slice(desde, saltarCodigo(fuente, i + 1, '}'));
  }
  if (m[0].endsWith(';')) return m[0];   // let x;
  return fuente.slice(desde, saltarCodigo(fuente, desde + m[0].length, ';')).trimEnd();
}

// Corre las declaraciones `nombres` de `archivo` en un contexto con `globales`; devuelve un objeto con cada una.
// `extra` es código que va antes (stubs que la prueba quiera escribir como texto).
function correr(archivo, nombres, globales = {}, extra = '') {
  const fuente = leer(archivo);
  const cuerpo = nombres.map(n => recortar(fuente, n)).join('\n');
  const ctx = vm.createContext(Object.assign({ console }, globales));
  return vm.runInContext(`${extra}\n${cuerpo}\n({ ${nombres.join(', ')} })`, ctx, { filename: `${archivo}(${nombres.join(',')})` });
}

// app.js y las pantallas que salieron de él para bajarse solo donde hacen falta (MARCO.carga en tools/armar.py). Las pruebas que
// recorren el texto de app.js (campos sin tope, avisos con emoji, «el los»…) recorren todos estos, así no se pierde nada al mudar código.
const PANTALLAS = ['app.js', 'simuladores-ui.js', 'horarios-ui.js', 'glosario-ui.js', 'directorio-ui.js', 'textos-ui.js', 'lecturas-ui.js', 'preguntas-ui.js', 'biblioteca-ui.js', 'sostener-ui.js', 'buscar-ui.js', 'novedades-ui.js', 'gracias.js'];
// Como recortar(), pero busca la declaración en app.js y en las pantallas que salieron de él (la primera que la tenga).
function recortarPantalla(nombre) {
  for (const f of PANTALLAS) { try { return recortar(leer(f), nombre); } catch (e) { /* sigue con la próxima */ } }
  throw new Error(`no encontré la declaración de nivel superior «${nombre}» en ${PANTALLAS.join(', ')}`);
}

module.exports = { recortar, recortarPantalla, correr, leer, raiz, PANTALLAS };
