// RLML:n generointi wasmilla (RLML-kartografi.md, vaihe 4): generaattorit ja nupit,
// generoitu kartta Kartografin kartaksi, nupin vaikutus ja korkeudet.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), url = require('url');
const { rlml, renderer } = require('./helpers');
const W = require('../src/rlmlwasm.js');

const VENDOR = path.join(__dirname, '..', 'vendor', 'rlml');
let ready = null;
function wasm() {
  if (!ready) ready = (async () => {
    const m = await import(url.pathToFileURL(path.join(VENDOR, 'pkg', 'rlml_web.js')).href);
    m.initSync({ module: fs.readFileSync(path.join(VENDOR, 'pkg', 'rlml_web_bg.wasm')) });
    return W.use(m, JSON.parse(fs.readFileSync(path.join(VENDOR, 'lib.json'), 'utf8')));
  })();
  return ready;
}

test('vakiokirjaston generaattorit nuppeineen', async () => {
  await wasm();
  const gens = W.generators(), names = gens.map(g => g.name);
  for (const n of ['STD.WORLD', 'STD.MARSH_MAP', 'STD.ASHLANDS_MAP', 'STD.ISLANDS_MAP']) assert.ok(names.includes(n), n);
  const world = gens.find(g => g.name === 'STD.WORLD');
  assert.deepStrictEqual([world.width, world.height], [256, 120]);
  const ash = gens.find(g => g.name === 'STD.ASHLANDS_MAP');
  assert.deepStrictEqual(ash.params.map(W.knob).filter(Boolean),
    [{ name: 'ash', pct: true, lo: 0, hi: 100, value: 50 }, { name: 'cracks', pct: false, lo: 0, hi: 3, value: 1 },
      { name: 'lava', pct: true, lo: 0, hi: 100, value: 50 }, { name: 'relief', pct: true, lo: 0, hi: 100, value: 50 },
      { name: 'scale', pct: false, lo: 4, hi: 40, value: 16 }, { name: 'width', pct: false, lo: 16, hi: 256, value: 64 },
      { name: 'height', pct: false, lo: 10, hi: 120, value: 30 }]);
  // jokaisella yhden maaston kartalla on korkeuserot, maailmalla lisäksi lämpö ja kosteus
  for (const g of gens.filter(g => /^STD\.[A-Z]+_MAP$/.test(g.name))) assert.ok(g.params.some(p => p.name === 'relief'), g.name);
  for (const k of ['relief', 'warmth', 'wetness', 'islands']) assert.ok(world.params.some(p => p.name === k), k);
  // koko on nuppi: kartta on pyydetyn kokoinen
  const small = W.toDoc(W.generate('STD.DESERT_MAP', { width: '40', height: '12' }, 5, []), 'PIENI');
  assert.deepStrictEqual([small.W, small.H], [40, 12]);
});

test('korkeuserot: tasainen lehtimetsä on ilman kukkuloita', async () => {
  await wasm();
  // kukkulan korkeus on 2; lehtimetsässä muilla ruuduilla ei ole korkeutta
  const hills = relief => W.generate('STD.WOODLAND_MAP', { relief }, 7, []).heights.filter(h => h >= 2).length;
  const flat = W.generate('STD.WOODLAND_MAP', { relief: '0%' }, 7, []);
  assert.ok(!flat.error, flat.error);
  assert.ok(hills('100%') > hills('50%'), `${hills('100%')} ${hills('50%')}`);
  assert.strictEqual(hills('0%'), 0);
});

test('generoitu kartta on Kartografin kartta: lajit, korkeudet ja skooppi', async () => {
  await wasm();
  const res = W.generate('STD.MARSH_MAP', { trees: '60%' }, 3, ['ground']);
  assert.ok(!res.error, res.error);
  const doc = W.toDoc(res, 'SUO');
  assert.strictEqual(doc.name, 'SUO');
  assert.deepStrictEqual([doc.W, doc.H], [64, 30]);
  assert.strictEqual(doc.heights.length, 64 * 30);
  const kinds = new Set(Object.values(rlml.typeMap(doc)));
  for (const k of ['marsh', 'grass', 'water', 'deciduous']) assert.ok(kinds.has(k), `${k}: ${[...kinds]}`);
  assert.strictEqual(doc.scope.name, 'ground');
  assert.strictEqual(doc.scope.kind, 'field');
  assert.strictEqual(doc.scope.values.length, 64 * 30);
  assert.ok(doc.genLocals.some(l => l.name === 'wet' && l.kind === 'field'));
  // paperikartta piirtyy
  assert.match(renderer.scene(doc, { cellMM: 3 }).body, /<path/);
});

test('sama siemen antaa saman kartan, ja nuppi muuttaa sitä', async () => {
  await wasm();
  const grid = (args, seed) => W.toDoc(W.generate('STD.MARSH_MAP', args, seed)).grid.join('\n');
  assert.strictEqual(grid({}, 5), grid({}, 5));
  assert.notStrictEqual(grid({}, 5), grid({}, 6));
  assert.notStrictEqual(grid({ trees: '0%' }, 5), grid({ trees: '90%' }, 5));
  // väärä nuppi on virhe
  assert.match(W.generate('STD.MARSH_MAP', { wet: '1' }, 5).error, /no parameter `wet`/);
});

test('maailma: kuusi biomia ja kraken', async () => {
  await wasm();
  const doc = W.toDoc(W.generate('STD.WORLD', {}, 3));
  assert.deepStrictEqual([doc.W, doc.H], [256, 120]);
  const kinds = new Set(Object.values(rlml.typeMap(doc)));
  for (const k of ['water', 'conifer', 'deciduous', 'marsh', 'beach', 'lava', 'ash', 'snow']) assert.ok(kinds.has(k), `${k}: ${[...kinds]}`);
  assert.ok(doc.at.some(a => a.with === 'KRAKEN'), JSON.stringify(doc.at.slice(0, 5)));
});

test('korkeuskäyrät: oletuksena pois, valinnalla generoinnin korkeuksista', async () => {
  await wasm();
  const doc = W.toDoc(W.generate('STD.ISLANDS_MAP', {}, 5));
  assert.ok(doc.heights.some(h => h >= 2), 'kukkuloita');
  assert.doesNotMatch(renderer.scene(doc, { cellMM: 3 }).body, /class="contour"/);
  assert.match(renderer.scene(doc, { cellMM: 3, contours: true }).body, /class="contour"/);
});

test('korkeuskäyrät piirretyllä kartalla tulevat tilen lajista', () => {
  const doc = rlml.parse('map VUORI size 8x6\n\n```\n~~~~~~~~\n~..^^..~\n~.^AA^.~\n~..^^..~\n~......~\n~~~~~~~~\n```\n\nlegend:\n- ~ WATER\n- . GRASS\n- ^ HILL\n- A MOUNTAIN\n');
  const body = renderer.scene(doc, { cellMM: 5, contours: true }).body;
  assert.strictEqual((body.match(/class="contour"/g) || []).length, 5, 'tasot 1–5');
});

test('skooppi näyttää kentän ja alueen kartan päällä', async () => {
  await wasm();
  const res = W.generate('STD.MARSH_MAP', {}, 3, ['wet']);
  const doc = W.toDoc(res);
  assert.match(renderer.scene(doc, { cellMM: 3 }).body, /<g class="scope"><rect/);
  assert.doesNotMatch(renderer.scene(doc, { cellMM: 3, scope: false }).body, /class="scope"/);
  doc.scope = { name: 'a', kind: 'area', cells: [[1, 1], [2, 1]] };
  assert.strictEqual((renderer.scene(doc, { cellMM: 3 }).body.match(/fill="#d0202a"/g) || []).length, 2);
});

test('maailma jaetaan atlaksen lehdiksi nykyisellä atlaskoodilla', async () => {
  await wasm();
  const m = W.toDoc(W.generate('STD.WORLD', {}, 3), 'MAAILMA');
  rlml.projectOf(m, 'Maailma');
  rlml.makeAtlas(m, 64, 30, 'WATER');
  assert.deepStrictEqual([m.W, m.H, m.atlas.cols, m.atlas.rows], [256, 120, 4, 4]);
  const text = rlml.projectFiles(m.file)[0].text;
  const sheets = text.match(/^map \S+$/gm) || [];
  assert.ok(sheets.length >= 10 && sheets.every(s => /^map MAAILMA\.[A-D]0[1-4]$/.test(s)), sheets.join(' '));
  assert.match(text, /with KRAKEN/, 'kraken siirtyy lehdelleen');
  // tiedosto latautuu takaisin samaksi atlakseksi
  const back = rlml.parseProject(rlml.projectFiles(m.file)).maps.find(x => x.atlas);
  assert.deepStrictEqual([back.W, back.H], [256, 120]);
});
