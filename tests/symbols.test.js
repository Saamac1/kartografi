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

test('rivin sisäänrakennettu symboli säilyy kuvien rinnalla', () => {
  const im = { paths: ['kuvat/soihtu.svg'], anchor: 'bottom', scale: 'fixed', density: 1 };
  const withImg = sym.withImages(['solid', 'rough', 'symbol', 'torch'], im);
  assert.deepStrictEqual(withImg, ['solid', 'rough', 'symbol', 'torch', 'kuvat/soihtu.svg']);
  assert.deepStrictEqual(sym.rowImages({ opts: withImg }).paths, ['kuvat/soihtu.svg']);
  assert.deepStrictEqual(sym.withImages(withImg, null), ['solid', 'rough', 'symbol', 'torch']);
  assert.deepStrictEqual(sym.rowImages({ opts: ['symbol', 'builtin', 'volcano', 'a.svg', 'scale', 'area'] }), { paths: ['a.svg'], anchor: 'bottom', scale: 'area', density: 1 });
});

// ---- luola ja laiva
const dungeon = require('../src/dungeon.js');
const CAVE = `map LUOLA size 7x5

\`\`\`
#######
#.c.D.#
#..k..#
#.....#
#######
\`\`\`

legend:
- # WALL
- . FLOOR
- c FLOOR with CHEST
- k FLOOR with KEY
- D DOOR

at:
- 5,3 with BARREL
`;
const cave = (rows, images) => { const d = rlml.parse(CAVE); d.style = 'cave'; d.tileRules = rows; d.images = images; return d; };
const OPTS = Object.assign({}, renderer.DEFAULTS, { cellMM: 5 });

test('luolan ja laivan symbolit viedään ja palaavat kuvina', () => {
  for (const k of dungeon.SYMBOL_KEYS) { const svg = dungeon.symbolSvg(k); assert.ok(svg, k); assert.match(svg, /data-rlml-units="map"/); assert.strictEqual(sym.svgInfo(svg).ax, 0); }
  assert.strictEqual(dungeon.symbolSvg('lava'), null);
  const arkku = dungeon.symbolSvg('chest');
  const base = dungeon.scene(cave([], {}), OPTS).body;
  const d = cave([{ tile: 'CHEST', kind: null, opts: ['symbol', 'chest', 'kuvat/arkku.svg'] }, { tile: 'DOOR', kind: 'door', opts: ['symbol', 'kuvat/ovi.png'] }, { tile: 'BARREL', kind: null, opts: ['symbol', 'barrel', 'kuvat/tynnyri.svg'] }],
    { 'kuvat/arkku.svg': { type: 'svg', data: arkku }, 'kuvat/ovi.png': { type: 'png', data: PNG }, 'kuvat/tynnyri.svg': { type: 'svg', data: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>' } });
  const body = dungeon.scene(d, OPTS).body;
  assert.notStrictEqual(body, base);
  // arkku ruudussa ja selitteessä, tynnyri sijoitettuna ja selitteessä; ovi PNG:nä ruudussa ja selitteessä
  assert.strictEqual((body.match(/<use href="#kgimg/g) || []).length, 4, body.slice(0, 300));
  assert.strictEqual((body.match(/<image href="data:image\/png/g) || []).length, 2);
  assert.match(body, /^<defs><symbol id="kgimg/);
});

test('pelin oma kohde (kirjain) saa kuvan ruutuun ja selitteeseen', () => {
  const d = cave([{ tile: 'RAT', kind: null, opts: ['symbol', 'kuvat/rotta.svg'] }], { 'kuvat/rotta.svg': { type: 'svg', data: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>' } });
  d.legend.push({ ch: 'r', spec: 'FLOOR with RAT', name: 'rat' }); d.grid[3] = '#.r...#';
  assert.match(dungeon.symbolSvg('letter:R'), /<path/);
  const items = dungeon.legendEntries(d, require('../src/tiles.js').classMap(d));
  assert.ok(items.some(it => it.key === 'img:RAT' && it.name === 'rat'), JSON.stringify(items));
  const body = dungeon.scene(d, OPTS).body;
  assert.strictEqual((body.match(/<use href="#kgimg/g) || []).length, 2);
});
