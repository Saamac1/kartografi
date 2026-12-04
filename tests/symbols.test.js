// Kuvasto (RLML-kartografi.md, vaihe 6): omat SVG- ja PNG-kuvat symboleiksi, puhdistus,
// sisäänrakennettujen symbolien vienti ja paluu.
const test = require('node:test');
const assert = require('node:assert');
const { rlml, renderer } = require('./helpers');
const sym = require('../src/symbols.js');

// 1×1-pikselin PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const MAP = `map SAARI size 8x6

\`\`\`
~~~~~~~~
~TT..V~~
~TT..V~~
~....~K~
~~~~~~~~
~~~~~~~~
\`\`\`

legend:
- ~ WATER
- . GRASS
- T FOREST.conifer
- V VOLCANO
- K WATER with KRAKEN
`;
const load = (rows, images) => { const d = rlml.parse(MAP); d.tileRules = rows; d.images = images; return d; };

test('SVG puhdistetaan: skriptit, tapahtumat ja ulkoiset viittaukset pois', () => {
  const s = sym.sanitizeSvg(`<svg viewBox="0 0 10 10" onload="x()"><script>alert(1)</script><a href="https://evil.example"><path d="M0 0" onclick="y()"/></a><use href="#a"/><image href="data:image/png;base64,AA"/><image href="http://x/y.png"/><style>@import url(http://x/a.css); .a{fill:url(#g)}</style></svg>`);
  assert.ok(!/script|onload|onclick|evil|http:/i.test(s), s);
  assert.match(s, /href="#a"/);
  assert.match(s, /data:image\/png/);
  assert.match(s, /url\(#g\)/);
});

test('sisäänrakennetun symbolin vienti on mustavalkoinen SVG kartan yksiköissä', () => {
  for (const k of renderer.SYMBOL_KINDS) {
    const svg = renderer.symbolSvg(k);
    assert.ok(svg, k);
    assert.match(svg, /data-rlml-units="map"/);
    assert.match(svg, /<path /, k);
    const colors = new Set(svg.match(/#[0-9a-fA-F]{3,6}\b/g) || []);
    for (const c of colors) assert.ok(['#000', '#fff'].includes(c.toLowerCase()), `${k}: väri ${c}`);
    const I = sym.svgInfo(svg); assert.strictEqual(I.ax, 0); assert.strictEqual(I.units, 'map');
  }
  assert.strictEqual(renderer.symbolSvg('water'), null);
});

test('viety symboli palaa kuvana: <use> piirretyn sijaan, ja selite käyttää samaa', () => {
  const kuusi = renderer.symbolSvg('conifer');
  const base = renderer.scene(load([], {}), { cellMM: 5 }).body;
  const d = load([{ tile: 'FOREST.conifer', kind: 'conifer', opts: ['symbol', 'kuvat/kuusi.svg', 'density', '2'] }], { 'kuvat/kuusi.svg': { type: 'svg', data: kuusi } });
  const body = renderer.scene(d, { cellMM: 5 }).body;
  assert.match(body, /<defs><symbol id="kgimg[a-z0-9]+" viewBox="-12 -26 24 30"/);
  // neljä metsäruutua, kaksi kuvaa kussakin, ja yksi selitteessä
  assert.strictEqual((body.match(/<use href="#kgimg/g) || []).length, 9);
  assert.notStrictEqual(body, base);
});

test('PNG ja alueen kokoinen kuva: yksi kuva yhtenäistä aluetta kohden', () => {
  const d = load([{ tile: 'VOLCANO', kind: 'volcano', opts: ['symbol', 'kuvat/tuli.png', 'scale', 'area'] }], { 'tuli.png': { type: 'png', data: PNG } });
  const body = renderer.scene(d, { cellMM: 5 }).body;
  // kahden ruudun tulivuori on yksi kuva, ja selite käyttää samaa
  assert.strictEqual((body.match(/<image href="data:image\/png/g) || []).length, 2);
  assert.deepStrictEqual(sym.pngInfo(PNG).vb, [0, 0, 1, 1]);
});

test('kraken korvautuu kuvalla', () => {
  const d = load([{ tile: 'KRAKEN', kind: 'kraken', opts: ['symbol', 'kuvat/kalmari.svg', 'anchor', 'center'] }], { 'kuvat/kalmari.svg': { type: 'svg', data: '<svg viewBox="0 0 20 10"><circle cx="10" cy="5" r="4"/></svg>' } });
  const body = renderer.scene(d, { cellMM: 5 }).body;
  assert.ok(!body.includes('kclip'), 'piirretty kraken jää pois');
  assert.match(body, /<use href="#kgimg/);
});

test('tyylin rivin kuvat ja määreet edestakaisin', () => {
  const opts = ['floor', 'symbol', 'a.svg', 'b.svg', 'anchor', 'center', 'density', '2'];
  const im = sym.rowImages({ opts });
  assert.deepStrictEqual(im, { paths: ['a.svg', 'b.svg'], anchor: 'center', scale: 'fixed', density: 2 });
  assert.deepStrictEqual(sym.withImages(opts, null), ['floor']);
  assert.deepStrictEqual(sym.withImages(['floor'], { paths: ['c.svg'], anchor: 'bottom', scale: 'area', density: 1 }), ['floor', 'symbol', 'c.svg', 'scale', 'area']);
});
