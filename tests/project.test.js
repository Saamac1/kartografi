// Projektitila (RLML-kartografi.md, vaihe 9): kartan lohko muokataan niin, että vain
// muuttuneet rivit muuttuvat. RLML_BIN=…/rlml ajaa lisäksi oikeaa palvelinta vasten
// (`rlml mapeditor PELI --editor kartografi`) ja käy läpi RLML_GAMES-pelien (kaksoispisteellä
// erotetut kansiot) kaikki kartat.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawn } = require('child_process');
require('./helpers');
const project = require(path.join(__dirname, '..', 'src', 'project.js'));

const BLOCK = `map HALL size 6x4

\`\`\`
######
#S..k#
#....#
######
\`\`\`

legend:
- # WALL
- . FLOOR
- S FLOOR as START
- k FLOOR with KEY

at:
- 3,2 with BARREL

areas:
- 1,1 size 4x2 as HALLI
`;

const changed = (a, b) => { const x = a.split('\n'), y = b.split('\n'); const out = []; for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) out.push([x[i], y[i]]); return out; };

test('lohko palaa sellaisenaan, kun mitään ei muutettu', () => {
  const b = project.blockDoc(BLOCK, 'HALL');
  assert.ok(b.ok, b.reason);
  assert.strictEqual(project.patchBlock(BLOCK, b.before, b.doc), BLOCK);
});

test('yhden ruudun muutos muuttaa yhden rivin', () => {
  const b = project.blockDoc(BLOCK, 'HALL');
  const g = b.doc.grid; g[2] = '#.#..#';
  assert.deepStrictEqual(changed(BLOCK, project.patchBlock(BLOCK, b.before, b.doc)), [['#....#', '#.#..#']]);
});

test('uusi legendin rivi lisätään, vanhat säilyvät', () => {
  const b = project.blockDoc(BLOCK, 'HALL');
  b.doc.legend.push({ ch: '~', spec: 'WATER', name: 'vesi' });
  const out = project.patchBlock(BLOCK, b.before, b.doc);
  assert.strictEqual(out.split('\n').length, BLOCK.split('\n').length + 1);
  assert.ok(out.includes('- k FLOOR with KEY\n- ~ WATER\n\nat:'), out);
  assert.ok(out.includes('at:\n- 3,2 with BARREL'), out);
});

test('koon muutos päivittää otsikon ja rivit', () => {
  const b = project.blockDoc(BLOCK, 'HALL');
  KG.rlml.resize(b.doc, 7, 4);
  const out = project.patchBlock(BLOCK, b.before, b.doc);
  assert.ok(out.startsWith('map HALL size 7x4\n'), out);
  assert.strictEqual(out.split('\n').length, BLOCK.split('\n').length);
});

test('alueet: uusi alue tulee osioon, poistettu katoaa', () => {
  const b = project.blockDoc(BLOCK, 'HALL');
  b.doc.areas.push({ x: 2, y: 2, w: 2, h: 1, name: 'NURKKA' });
  let out = project.patchBlock(BLOCK, b.before, b.doc);
  assert.ok(out.endsWith('- 1,1 size 4x2 as HALLI\n- 2,2 size 2x1 as NURKKA\n'), out);
  b.doc.areas = [];
  out = project.patchBlock(BLOCK, b.before, b.doc);
  assert.ok(!out.includes('areas:'), out);
  assert.ok(out.endsWith('- 3,2 with BARREL\n'), out);
});

test('kartta, jota Kartografi ei osaa muokata, avataan vain luettavaksi', () => {
  assert.match(project.blockDoc('map HALL extends BASE\n\n```\n#\n```\n', 'HALL').reason, /extends/);
  assert.match(project.blockDoc('map HALL\n\n#.#\n\nlegend:\n- # WALL\n', 'HALL').reason, /koodiaidan/);
});

// ---- oikea palvelin
const BIN = process.env.RLML_BIN;
async function serve(game, app) {
  const p = spawn(BIN, ['mapeditor', game, '--no-open', '--port', '0', '--app', app], { stdio: ['ignore', 'pipe', 'pipe'] });
  const line = await new Promise((res, rej) => { let s = ''; p.stdout.on('data', d => { s += d; const i = s.indexOf('\n'); if (i >= 0) res(s.slice(0, i)); }); p.on('exit', c => rej(new Error('rlml exited ' + c))); });
  const url = line.replace('Kartografi: ', '').trim(), base = url.split('/?')[0], token = url.split('token=')[1].split('#')[0];
  const get = (p2, opts = {}) => fetch(base + '/' + p2, Object.assign({}, opts, { headers: Object.assign({ Cookie: 'rlml_token=' + token }, opts.headers || {}) }));
  return { p, get, stop: () => p.kill() };
}

test('oikeat pelit: jokainen kartta palaa muuttumattomana ja yksi ruutu on yksi rivi', { skip: !BIN && 'RLML_BIN puuttuu' }, async () => {
  const games = (process.env.RLML_GAMES || '').split(':').filter(Boolean);
  assert.ok(games.length, 'RLML_GAMES puuttuu');
  let maps = 0, readonly = 0;
  for (const game of games) {
    const s = await serve(game, path.join(__dirname, '..'));
    try {
      const pr = await (await s.get('api/project')).json();
      for (const m of pr.maps.filter(m => m.kind === 'map')) {
        const r = await (await s.get('api/map?name=' + encodeURIComponent(m.name))).json();
        const b = project.blockDoc(r.text, m.name);
        if (!b.ok) { readonly++; continue; }
        maps++;
        assert.strictEqual(project.patchBlock(r.text, b.before, b.doc), r.text, `${game} ${m.name}`);
        // ensimmäinen piirroksen ruutu, joka ei ole välilyönti, vaihdetaan
        const y = b.doc.grid.findIndex(row => /\S/.test(row)), x = b.doc.grid[y].search(/\S/);
        const other = b.doc.legend.find(e => e.ch !== b.doc.grid[y][x]);
        if (!other) continue;
        b.doc.grid[y] = b.doc.grid[y].slice(0, x) + other.ch + b.doc.grid[y].slice(x + 1);
        const out = project.patchBlock(r.text, b.before, b.doc);
        assert.strictEqual(changed(r.text, out).length, 1, `${game} ${m.name}: ${JSON.stringify(changed(r.text, out))}`);
        // palvelin tarkistaa kirjoittamatta
        const d = await s.get('api/map?name=' + encodeURIComponent(m.name) + '&dry=1', { method: 'PUT', body: r.text, headers: { 'If-Match': r.hash } });
        assert.strictEqual(d.status, 200, `${game} ${m.name}`);
      }
    } finally { s.stop(); }
  }
  assert.ok(maps > 0);
  console.log(`kartat: ${maps} muokattavaa, ${readonly} vain luettavaa`);
});

test('paperityylin rivit muokataan rivitarkasti', () => {
  const text = '# Paperityyli\n\nmaps.theme paper\n- default sea\n\ntiles.glyphs paper\n- FOREST conifer\n- KRAKEN kraken decor\n\nareas.labels paper\n- level 0 size 11\n';
  const { rows } = project.styleRows(text);
  assert.deepStrictEqual(rows.map(r => r.tile), ['FOREST', 'KRAKEN']);
  assert.strictEqual(project.patchStyle(text, rows, rows), text);
  const after = rows.map(r => r.tile === 'KRAKEN' ? { tile: 'KRAKEN', kind: 'kraken', opts: ['decor', 'symbol', 'kuvat/k.svg'] } : r).concat({ tile: 'PEAT', kind: 'marsh', opts: [] });
  const out = project.patchStyle(text, rows, after);
  assert.strictEqual(out.split('\n').length, text.split('\n').length + 1);
  assert.ok(out.includes('tiles.glyphs paper\n- FOREST conifer\n- KRAKEN kraken decor symbol kuvat/k.svg\n- PEAT marsh\n\nareas.labels paper'), out);
  // poisto ja uusi tiedosto
  assert.ok(!project.patchStyle(out, after, after.filter(r => r.tile !== 'PEAT')).includes('PEAT'));
  assert.strictEqual(project.patchStyle('', [], [{ tile: 'KRAKEN', kind: 'kraken', opts: ['symbol', 'kuvat/k.svg'] }]), 'tiles.glyphs paper\n- KRAKEN kraken symbol kuvat/k.svg\n');
});
