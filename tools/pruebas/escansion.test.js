'use strict';
// Escansión latina (escansion.js): los versos de la ficha de métrica de Lengua y Cultura Latinas IV (Iribarren y Ventura) y casos
// de cada regla. Lo esperado sale de escandir.py, la skill «escansion-latina» de 104 (paridad completa: trabajo/encargos/2026-12-escandir/pruebas).
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../escansion.js');

// [metro, versos separados por « / », por verso: [esquema, cesura, forzado] o null si no encaja]
const DADOS = [
  ["hexametro","Arma uirumque cano, Troiae qui primus ab oris",[["– ∪ ∪ | – ∪ ∪ | – || – | – – | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","litora, multum ille et terris iactatus et alto",[["– ∪ ∪ | – – | – || – | – – | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","ui superum saeuae memorem Iunonis ob iram",[["– ∪ ∪ | – – | – || ∪ ∪ | – – | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","perge modo atque hinc te reginae ad limina perfer",[["– ∪ ∪ | – – | – || – | – – | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","Italiam fato profugus Lauiniaque uenit",[["– ∪ ∪ | – – | – || ∪ ∪ | – – | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","uina bonus quae deinde cadis onerarat Acestes",[["– ∪ ∪ | – || – | – ∪ || ∪ | – || ∪ ∪ | – ∪ ∪ | – ×","triple A (trihemímera + trocaica + heptemímera)",false]]],
  ["hexametro","aureā composuit sponda mediamque locauit",[["– – | – ∪ ∪ | – || – | – ∪ ∪ | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","Hoc potius, frater Corydon, nemus, antra petamus",[["– ∪ ∪ | – || – | – ∪ ∪ | – || ∪ ∪ | – ∪ ∪ | – ×","trihemímera + heptemímera",false]]],
  ["hexametro","ista patris Fauni, gracilis ubi pinea densat",[["– ∪ ∪ | – – | – || ∪ ∪ | – ∪ ∪ | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","silua comas rapidoque caput leuat obuia soli,",[["– ∪ ∪ | – || ∪ ∪ | – ∪ || ∪ | – || ∪ ∪ | – ∪ ∪ | – ×","triple A (trihemímera + trocaica + heptemímera)",false]]],
  ["hexametro","bullantes ubi fagus aquas radice sub ipsa",[["– – | – || ∪ ∪ | – ∪ || ∪ | – || – | – ∪ ∪ | – ×","triple A (trihemímera + trocaica + heptemímera)",false]]],
  ["hexametro","protegit et ramis errantibus implicat umbras.",[["– ∪ ∪ | – – | – || – | – ∪ ∪ | – ∪ ∪ | – ×","pentemímera",false]]],
  ["hexametro","Quo me cumque uocas, sequor, Ornyte; nam mea Leuce,",[["– – | – ∪ ∪ | – || ∪ ∪ | – ∪ ∪ || – ∪ ∪ | – ×","pentemímera + diéresis bucólica",false]]],
  ["distico-elegiaco","Quid me constricta spectatis fronte Catones / damnatisque nouae simplicitatis opus?",[["– – | – – | – || – | – – | – ∪ ∪ | – ×","pentemímera",false],["– – | – ∪ ∪ | – || – ∪ ∪ | – ∪ ∪ | ×","diéresis central",false]]],
  ["distico-elegiaco","Sermonis puri non tristis gratia ridet, / quodque facit populus, candida lingua refert.",[["– – | – – | – || – | – – | – ∪ ∪ | – ×","pentemímera",false],["– ∪ ∪ | – ∪ ∪ | – || – ∪ ∪ | – ∪ ∪ | ×","diéresis central",false]]],
  ["trimetro-yambico","Iam decuma maestos inter ancipites metus",[["– ∪ ∪ | ∪ – | × || – | ∪ – | ∪ ∪ – | ∪ ×","pentemímera",false]]],
  ["trimetro-yambico","Phrygas obsidebat messis et uatis fides",[["∪ ∪ – | ∪ – | – || – | ∪ – | × – | ∪ ×","pentemímera",false]]],
  ["trimetro-yambico","Calchantis atro dubia pendebat metu,",[["– – | ∪ – | × || ∪ ∪ | ∪ – | × – | ∪ ×","pentemímera",false]]],
  ["trimetro-yambico","rōbŏra, minācem quae figūrābant equum.",[["– ∪ ∪ | ∪ – | – || – | ∪ – | – – | ∪ ×","pentemímera",false]]],
  ["escazonte","Fulsere quondam candidi tibi soles,",[["– – | × – | – || – | × – | ∪ – | – ×","pentemímera",false]]],
  ["escazonte","amata nobis quantum amabitur nulla.",[["× – | × – | – || – | × – | ∪ – | – ×","pentemímera",false]]],
  ["senario","Saluēre iŭbeō spectātōrēs optumōs,",[["– – | × ∪ ∪ | – || – | – – | – – | ∪ –","pentemímera",false]]],
  ["cuarto-arquiloqueo","Soluitur acris hiems grata uice ueris et Fauoni, / trahuntque siccas machinae carinas,",[["– ∪ ∪ | – ∪ ∪ | – – | – ∪ ∪ || – ∪ | – ∪ | – ×","diéresis (tras la tetrapodia)",false],["∪ – | × – | – || – | × – | × – | ×","pentemímera",false]]],
  ["falecio","Disertissime Romuli nepotum,",[["× – – ∪ ∪ || – ∪ – ∪ – ×","después de la 5.ª sílaba",false]]],
  ["falecio","o factum male! o miselle passer!",[["× – – ∪ ∪ || – ∪ – ∪ – ×","después de la 5.ª sílaba",false]]],
  ["falecio","quod zonam soluit diu ligatam",[["– × – ∪ ∪ – || ∪ – ∪ – ×","después de la 6.ª sílaba",false]]],
  ["asclepiadeo-menor","Maecenas atauis edite regibus,",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false]]],
  ["asclepiadeo-menor","o et praesidium et dulce decus meum,",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false]]],
  ["asclepiadeo-menor","sunt quos curriculo puluerem Olympicum",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false]]],
  ["asclepiadeo-mayor","Tu ne quaesieris, scire nefas, quem mihi, quem tibi",[["– – – ∪ ∪ – || – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba + después de la 10.ª sílaba",false]]],
  ["asclepiadeo-mayor","finem di dederint, Leuconoe, nec Babylonios",[["– – – ∪ ∪ – || – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba + después de la 10.ª sílaba",false]]],
  ["distico-gliconio-asclepiadeo","Cum tu, Lydia, Telephi / ceruicem roseam, cerea Telephi",[["– – – ∪ ∪ – ∪ ×","sin cesura",false],["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false]]],
  ["distico-aristofanio-safico","Lydia, dic, per omnes / te deos oro, Sybarin cur properes amando",[["– ∪ ∪ – ∪ – ×","—",false],["– ∪ – × – || ∪ ∪ – || – ∪ ∪ – ∪ – ×","después de la 5.ª sílaba + después de la 8.ª sílaba",false]]],
  ["estrofa-safica","Otium, Catulle, tibi molestum est; / otio exultas nimiumque gestis; / otium et reges prius et beatas / perdidit urbes.",[["– ∪ – × – ∪ || ∪ – ∪ – ×","después de la 6.ª sílaba",false],["– ∪ – – – || ∪ ∪ – ∪ – ×","después de la 5.ª sílaba",false],["– ∪ – × – || ∪ ∪ – ∪ – ×","después de la 5.ª sílaba",false],["– ∪ ∪ – ×","—",false]]],
  ["estrofa-alcaica","Vides ut alta stet niue candidum / Soracte, nec iam sustineant onus / siluae laborantes, geluque / flumina constiterint acuto?",[["× – ∪ – – || – ∪ ∪ – ∪ ×","después de la 5.ª sílaba",false],["× – ∪ – – || – ∪ ∪ – ∪ ×","después de la 5.ª sílaba",false],["– – ∪ – – – || ∪ – ×","después de la 6.ª sílaba",false],["– ∪ ∪ – ∪ ∪ – ∪ – ×","sin cesura",false]]],
  ["asclepiadea-a","Scriberis Vario fortis et hostium / uictor Maeonii carminis alite, / qua rem cumque ferox nauibus aut equis / miles te duce gesserit.",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – || ∪ ∪ – ∪ ×","después de la 3.ª sílaba",false]]],
  ["asclepiadea-b","O fons Bandusiae, splendidior uitro, / dulci digne mero non sine floribus, / cras donaberis haedo, / cui frons turgida cornibus",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – ×","—",false],["– – – ∪ ∪ – ∪ ×","sin cesura",false]]],
  ["hexametro","In noua fert animus mutatas dicere formas / corpora; di, coeptis (nam uos mutastis et illas) / adspirate meis primaque ab origine mundi / ad mea perpetuum deducite tempora carmen.",[["– ∪ ∪ | – ∪ ∪ | – || – | – – | – ∪ ∪ | – ×","pentemímera",false],["– ∪ ∪ | – || – | – – | – || – | – ∪ ∪ | – ×","trihemímera + heptemímera",false],["– – | – ∪ ∪ | – || – | – ∪ ∪ | – ∪ ∪ | – ×","pentemímera",false],["– ∪ ∪ | – ∪ ∪ | – || – | – ∪ ∪ | – ∪ ∪ | – ×","pentemímera",false]]],
  ["falecio","Viuamus, mea Lesbia, atque amemus, / rumoresque senum seueriorum / omnes unius aestimemus assis. / soles occidere et redire possunt:",[["× × – ∪ ∪ || – ∪ – ∪ – ×","después de la 5.ª sílaba",false],["× × – ∪ ∪ – || ∪ – ∪ – ×","después de la 6.ª sílaba",false],["– × – ∪ ∪ || – ∪ – ∪ – ×","después de la 5.ª sílaba",false],["× × – ∪ ∪ || – ∪ – ∪ – ×","después de la 5.ª sílaba",false]]],
  ["asclepiadea-b","Quis multa gracilis te puer in rosa / perfusus liquidis urget odoribus / grato, Pyrrha, sub antro? / cui flaua religas comam,",[["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – || – ∪ ∪ – ∪ ×","después de la 6.ª sílaba",false],["– – – ∪ ∪ – ×","—",false],["– – – || ∪ ∪ – ∪ ×","después de la 3.ª sílaba",false]]],
  ["hexametro","Ō cantō poëta æquor Gaïus deinde",[["– – | – || ∪ ∪ | – – | – || ∪ ∪ | – – | – ×","trihemímera + heptemímera",true]]],
  ["hexametro","hoc est",[null]],
  ["safica","Integer uitae scelerisque purus",[["– ∪ – × – || ∪ ∪ – ∪ – ×","después de la 5.ª sílaba",false]]],
  ["dimetro-yambico","Beatus ille qui procul negotiis",[["∪ ∪ ∪ ∪ | ∪ ∪ ∪ | – ∪ ∪ | ∪ ×","—",true]]],
  ["pentametro","Iuppiter ex alto periuria ridet amantum.",[["– ∪ ∪ | – ∪ ∪ | – | – ∪ ∪ | – ∪ ∪ | ×","sin cesura",true]]]
];
// [versos, metro o estrofa que detecta]
const AUTOS = [
  ["Arma uirumque cano, Troiae qui primus ab oris","hexámetro dactílico"],
  ["litora, multum ille et terris iactatus et alto","hexámetro dactílico"],
  ["ui superum saeuae memorem Iunonis ob iram","hexámetro dactílico"],
  ["perge modo atque hinc te reginae ad limina perfer","hexámetro dactílico"],
  ["Italiam fato profugus Lauiniaque uenit","hexámetro dactílico"],
  ["uina bonus quae deinde cadis onerarat Acestes","hexámetro dactílico"],
  ["aureā composuit sponda mediamque locauit","hexámetro dactílico"],
  ["Hoc potius, frater Corydon, nemus, antra petamus","hexámetro dactílico"],
  ["ista patris Fauni, gracilis ubi pinea densat","hexámetro dactílico"],
  ["silua comas rapidoque caput leuat obuia soli,","hexámetro dactílico"],
  ["bullantes ubi fagus aquas radice sub ipsa","hexámetro dactílico"],
  ["protegit et ramis errantibus implicat umbras.","hexámetro dactílico"],
  ["Quo me cumque uocas, sequor, Ornyte; nam mea Leuce,","hexámetro dactílico"],
  ["Quid me constricta spectatis fronte Catones / damnatisque nouae simplicitatis opus?","dístico elegíaco"],
  ["Sermonis puri non tristis gratia ridet, / quodque facit populus, candida lingua refert.","dístico elegíaco"],
  ["Iam decuma maestos inter ancipites metus","trímetro yámbico"],
  ["Phrygas obsidebat messis et uatis fides","senario yámbico"],
  ["Calchantis atro dubia pendebat metu,","trímetro yámbico"],
  ["rōbŏra, minācem quae figūrābant equum.","trímetro yámbico"],
  ["Fulsere quondam candidi tibi soles,","trímetro yámbico"],
  ["amata nobis quantum amabitur nulla.","trímetro yámbico escazonte (coliambo)"],
  ["Saluēre iŭbeō spectātōrēs optumōs,","senario yámbico"],
  ["Soluitur acris hiems grata uice ueris et Fauoni, / trahuntque siccas machinae carinas,","cuarto metro arquiloqueo"],
  ["Disertissime Romuli nepotum,","endecasílabo falecio"],
  ["o factum male! o miselle passer!","endecasílabo falecio"],
  ["quod zonam soluit diu ligatam","endecasílabo falecio"],
  ["Maecenas atauis edite regibus,","asclepiadeo menor"],
  ["o et praesidium et dulce decus meum,","asclepiadeo menor"],
  ["sunt quos curriculo puluerem Olympicum","asclepiadeo menor"],
  ["Tu ne quaesieris, scire nefas, quem mihi, quem tibi","asclepiadeo mayor"],
  ["finem di dederint, Leuconoe, nec Babylonios","asclepiadeo mayor"],
  ["Cum tu, Lydia, Telephi / ceruicem roseam, cerea Telephi","dístico de gliconio y asclepiadeo menor"],
  ["Lydia, dic, per omnes / te deos oro, Sybarin cur properes amando","dístico de aristofanio y sáfico mayor"],
  ["Otium, Catulle, tibi molestum est; / otio exultas nimiumque gestis; / otium et reges prius et beatas / perdidit urbes.","estrofa sáfica"],
  ["Vides ut alta stet niue candidum / Soracte, nec iam sustineant onus / siluae laborantes, geluque / flumina constiterint acuto?","estrofa alcaica"],
  ["Scriberis Vario fortis et hostium / uictor Maeonii carminis alite, / qua rem cumque ferox nauibus aut equis / miles te duce gesserit.","estrofa asclepiadea A"],
  ["O fons Bandusiae, splendidior uitro, / dulci digne mero non sine floribus, / cras donaberis haedo, / cui frons turgida cornibus","estrofa asclepiadea B"],
  ["In noua fert animus mutatas dicere formas / corpora; di, coeptis (nam uos mutastis et illas) / adspirate meis primaque ab origine mundi / ad mea perpetuum deducite tempora carmen.","hexámetro dactílico"],
  ["Viuamus, mea Lesbia, atque amemus, / rumoresque senum seueriorum / omnes unius aestimemus assis. / soles occidere et redire possunt:","endecasílabo falecio"],
  ["Quis multa gracilis te puer in rosa / perfusus liquidis urget odoribus / grato, Pyrrha, sub antro? / cui flaua religas comam,","estrofa asclepiadea B"],
  ["Ō cantō poëta æquor Gaïus deinde","senario yámbico cataléctico"],
  ["hoc est","hexámetro dactílico"],
  ["Integer uitae scelerisque purus","sáfico menor"],
  ["Beatus ille qui procul negotiis","trímetro yámbico"],
  ["Iuppiter ex alto periuria ridet amantum.","hexámetro dactílico"]
];

test('los versos de la ficha, con el metro dado: esquema, cesura y si fuerza', () => {
  for (const [metro, txt, esp] of DADOS) {
    const r = S.escandir(txt.split(' / ').join('\n'), metro);
    r.versos.forEach((v, i) => {
      const obtenido = v.encaja ? [v.esquema, v.cesura, v.forzado] : null;
      assert.deepEqual(obtenido, esp[i], `${metro}: ${txt.split(' / ')[i]}`);
    });
  }
});

test('detecta el metro o la estrofa como la skill', () => {
  for (const [txt, titulo] of AUTOS) assert.equal(S.escandir(txt.split(' / ').join('\n'), '').titulo, titulo, txt);
});

const uno = (verso, metro, sig) => S.analyzeLine(verso, metro, sig || null);
const fen = (verso, metro) => uno(verso, metro).fenomenos.join('; ');

test('el primer verso de la Eneida, completo', () => {
  const v = uno('Arma uirumque cano, Troiae qui primus ab oris', 'hexametro');
  assert.equal(v.escansion, 'Ā́rmă uĭ|rū́mquĕ că|nṓ, || Trō|iā́e quī |prī́mŭs ăb |ṓris');
  assert.deepEqual(v.pies, ['dáctilo', 'dáctilo', 'espondeo', 'espondeo', 'dáctilo', 'espondeo o troqueo']);
  assert.equal(v.silabas, 15);
  assert.ok(v.por_el_metro.includes('ma (arma)'));
  const sin = S.analyzeLine('Arma uirumque cano, Troiae qui primus ab oris', 'hexametro', null, 2, false);
  assert.ok(!sin.escansion.includes('\u0301'), 'sin ictus no lleva tildes');
});

test('letras: ligaduras, v y j consonantes, k, marcas de la entrada', () => {
  assert.deepEqual(S.splitWords('Æquor, jam kalendae!').map(w => [w.low, w.punct]), [['aequor', ','], ['iam', ''], ['calendae', '!']]);
  const [v] = S.splitWords('Vir');
  assert.equal(v.letters[0].cons, false);   // V mayúscula no se fuerza
  assert.equal(S.splitWords('vir')[0].letters[0].cons, true);
  const m = S.splitWords('cantō cantô cantŏ poëta')[0];
  assert.equal(m.letters[4].mark, 'L');
  assert.equal(S.splitWords('cantô')[0].letters[4].mark, 'L');
  assert.equal(S.splitWords('cantŏ')[0].letters[4].mark, 'S');
  assert.equal(S.splitWords('poëta')[0].letters[2].mark, 'D');
});

test('reglas de la palabra: diptongos, i y u consonánticas, qu, gu, h, x', () => {
  const d = (txt, metro) => uno(txt, metro || 'hexametro').detalle.map(x => x.silaba + ':' + x.cantidad + ':' + x.motivo);
  const leuce = d('Quo me cumque uocas, sequor, Ornyte; nam mea Leuce,');
  assert.ok(leuce.some(x => x.startsWith('leu (leuce):larga:diptongo')), leuce.join(' | '));
  assert.equal(uno('Arma virumque cano, majus opus moveo', 'hexametro').silabas, 13);   // v y j minúsculas: consonantes
  const auis = S.analyzeLine('aurea uitis', 'adonico');   // au diptongo + u consonante
  assert.equal(auis.escansion.replace(/́/g, ''), 'āurĕă uītis');
  assert.equal(uno('sanguine rhetor philosophus dixit', 'hexametro').encaja, false);
  assert.ok(uno('Phrygas obsidebat messis et uatis fides', 'trimetro-yambico').encaja);
});

test('fenómenos: sinalefa, hiato, prodelisión, sinícesis, diéresis, hipermetría', () => {
  assert.match(fen('o factum male! o miselle passer!', 'falecio'), /hiato: o \+ factum|hiato/);
  assert.match(fen('Otium, Catulle, tibi molestum est;', 'safico-menor'), /prodelisión \(es\/est\): molestum \+ est/);
  assert.match(fen('uina bonus quae deinde cadis onerarat Acestes', 'hexametro'), /sinícesis habitual \(deinde\)/);
  assert.match(fen('quod zonam soluit diu ligatam', 'falecio'), /diéresis: la u tras l\/r se lee como vocal \(soluit\)/);
  assert.match(fen('aureā composuit sponda mediamque locauit', 'hexametro'), /sinícesis/);
  const hip = uno('iactemur, doceas: ignari hominumque locorumque', 'hexametro', 'erramus, uento huc uastis et fluctibus acti.');   // Eneida 1.332
  assert.match(hip.fenomenos.join('; '), /hipermétrico/);
  assert.equal(hip.escansion, 'iā́ctē|mū́r, dŏcĕ|ā́s: || īg|nā́r(i)‿hŏmĭ|nū́mquĕ lŏ|cṓrumqu(e)');
  assert.match(fen('Cum tu, Lydia, Telephi', 'gliconio'), /sinalefa: Lydia \+ Telephi|^$/);
});

test('un verso que no encaja y uno que solo encaja forzando', () => {
  const no = uno('hoc est', 'hexametro');
  assert.equal(no.encaja, false);
  assert.match(no.error, /no hay forma de encajarlas/);
  const forz = uno('Arma uirumque cano, Troiae qui primus ab oris', 'pentametro');
  if (forz.encaja) assert.equal(typeof forz.forzado, 'boolean');
  assert.equal(S.analyzeLine('123 ...', 'hexametro'), null);
});

test('cesuras del hexámetro: pentemímera, triple A, heptemímera y diéresis bucólica', () => {
  assert.equal(uno('Arma uirumque cano, Troiae qui primus ab oris', 'hexametro').cesura, 'pentemímera');
  assert.equal(uno('uina bonus quae deinde cadis onerarat Acestes', 'hexametro').cesura, 'triple A (trihemímera + trocaica + heptemímera)');
  const buc = uno('Hoc potius, frater Corydon, nemus, antra petamus', 'hexametro');
  assert.ok(buc.cortes_posibles.length > 1);
  for (const v of ['protegit et ramis errantibus implicat umbras.', 'ista patris Fauni, gracilis ubi pinea densat', 'In noua fert animus mutatas dicere formas',
    'corpora; di, coeptis (nam uos mutastis et illas)', 'adspirate meis primaque ab origine mundi', 'nunc age, qui primi; tum quae iam corpora; fata', 'Tityre, tu patulae recubans sub tegmine fagi;']) {
    assert.ok(typeof uno(v, 'hexametro').cesura === 'string', v);
  }
});

test('otros metros: yámbicos, eólicos y sus cesuras', () => {
  assert.equal(uno('Iam decuma maestos inter ancipites metus', 'trimetro-yambico').cesura, 'pentemímera');
  assert.ok(uno('Beatus ille qui procul negotiis', 'dimetro-yambico').encaja);
  assert.equal(uno('et iubet Aeolios irrita ferre notos.', 'pentametro').cesura, 'diéresis central');
  assert.equal(uno('neque ullius natantis impetum trabis', 'trimetro-yambico').cesura, 'heptemímera');   // Catulo 4.3
  assert.ok(uno('Maecenas atauis edite regibus,', 'asclepiadeo-menor').cesura.includes('6.ª'));
  assert.ok(Array.isArray(uno('Lydia, dic, per omnes', 'aristofanio').cesuras_ausentes));
  assert.ok(uno('Soluitur acris hiems grata uice ueris et Fauoni,', 'arquiloqueo').encaja);
  assert.ok(uno('Fulsere quondam candidi tibi soles,', 'escazonte').encaja);
  assert.ok(uno('Saluēre iŭbeō spectātōrēs optumōs,', 'senario').encaja);
  assert.ok(uno('trahuntque siccas machinae carinas,', 'senario-cataletico').encaja);
});

test('detalle sílaba por sílaba: los motivos', () => {
  const det = uno('Italiam fato profugus Lauiniaque uenit', 'hexametro').detalle.map(d => d.motivo).join(' | ');
  assert.match(det, /muta cum liquida/);
  assert.match(det, /vocal ante vocal/);
  assert.match(det, /última sílaba: anceps/);
  const d2 = uno('ui superum saeuae memorem Iunonis ob iram', 'hexametro').detalle.map(d => d.motivo).join(' | ');
  assert.match(d2, /diptongo/);
  assert.match(d2, /coincide|OJO|por el metro/);
  const anc = uno('Vides ut alta stet niue candidum', 'endecasilabo-alcaico');
  assert.ok(anc.anceps_abiertas.length >= 1);
  const alt = uno('Tu ne quaesieris, scire nefas, quem mihi, quem tibi', 'asclepiadeo-mayor');
  assert.ok(Array.isArray(alt.alternativas));
});

test('plan: alias, estrofas, metro desconocido y texto vacío', () => {
  assert.equal(S.normalizarClave(' Coliambo '), 'escazonte');
  assert.equal(S.plan(['a', 'b', 'c'], 'safica').metros.join(','), 'safico-menor,safico-menor,safico-menor');
  assert.throws(() => S.plan(['Arma'], 'soneto'), /No conozco el metro/);
  assert.match(S.escandir('Arma', 'soneto').error, /No conozco/);
  assert.match(S.escandir('  \n ', '').error, /al menos un verso/);
  const p = S.plan(['a'], '');
  assert.equal(p.forzado, true);
  assert.match(p.nota, /ningún metro encaja/);
  const cerca = S.plan(['Iam decuma maestos inter ancipites metus'], '');
  assert.ok(cerca.detectado && Array.isArray(cerca.cerca));
  assert.equal(S.plan(['1 2 3', 'Arma uirumque cano, Troiae qui primus ab oris'], '').detectado, true);
});

test('la lista de metros y los ejemplos', () => {
  assert.equal(S.LISTA.metros.length, 20);
  assert.equal(S.LISTA.estrofas.length, 9);
  for (const e of S.EJEMPLOS) {
    const r = S.escandir(e.texto, e.metro);
    assert.ok(r.versos.every(v => v.encaja && !v.forzado), e.id);
  }
});
