// Projektitila (RLML-kartografi.md, vaihe 9): Kartografi muokkaa RLML-projektin karttoja
// paikallisen palvelimen kautta (`rlml mapeditor PELI`, vaihe 8b).
//
// RLML:n ydin rajaa kartan lohkon ja kirjoittaa sen tiedostoon niin, että muu tiedosto
// säilyy (K10). Kartografi muokkaa lohkon tekstiä vain siltä osin kuin karttaa muutettiin:
// piirroksen muuttuneet rivit, otsikon koko, legendin ja alueiden rivit. Muut rivit
// (at:, vars:, kommentit, muotoilu) pysyvät tavulleen ennallaan, joten yhden ruudun
// muutos on yhden rivin muutos.
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};
  const rlml = KG.rlml || (typeof require !== 'undefined' && require('./rlml.js'));

  // ---- lohkon jäsennys
  const legendKey = e => `${e.ch}\u0000${e.spec}\u0000${e.decor ? 1 : 0}`;
  const areaKey = a => `${a.x},${a.y},${a.w},${a.h},${a.name}`;
  function snapshot(doc) {
    return {
      W: doc.W, H: doc.H, grid: doc.grid.slice(),
      legend: doc.legend.map(e => ({ ch: e.ch, spec: e.spec, decor: !!e.decor })),
      areas: (doc.areas || []).map(a => ({ x: a.x, y: a.y, w: a.w, h: a.h, name: a.name })),
    };
  }
  // Kartan lohko Kartografin kartaksi. Lohko, jota Kartografi ei osaa muokata turvallisesti,
  // palauttaa syyn, ja kartta avataan vain luettavaksi.
  function blockDoc(text, name, fileName) {
    const local = String(name).split('.').pop();
    const head = String(text).split('\n')[0] || '';
    let reason = null;
    if (!new RegExp('^\\s*map\\s+' + local.replace(/\./g, '\\.') + '(\\s+size\\s+\\d+\\s*x\\s*\\d+)?\\s*$', 'i').test(head))
      reason = 'otsikossa on määreitä, joita Kartografi ei muokkaa (esimerkiksi extends tai transient)';
    else if (!/^\s*```/m.test(text)) reason = 'piirros ei ole koodiaidan sisällä';
    // kartastoksi kuten avattu tiedosto, jotta Kartografin muut osat (kortit, lähdekoodi) toimivat
    const file = rlml.parseProject([{ name: fileName || local.toLowerCase() + '.rlml', text }]), doc = file.maps[0];
    if (!reason && (file.maps.length !== 1 || !doc || doc.name !== local)) reason = 'lohkossa ei ole yhtä karttaa';
    return { doc, ok: !reason, reason, before: doc ? snapshot(doc) : null };
  }

  // osion rivit: otsikkorivin jälkeiset `- …`-rivit, tyhjät rivit niiden välissä mukaan
  function section(lines, name) {
    const h = lines.findIndex(l => l.trim().toLowerCase() === name + ':');
    if (h < 0) return null;
    let first = -1, last = -1;
    for (let k = h + 1; k < lines.length; k++) {
      const t = lines[k].trim();
      if (t.startsWith('-')) { if (first < 0) first = k; last = k; continue; }
      if (!t) { const n = lines.slice(k + 1).find(l => l.trim()); if (n && n.trim().startsWith('-')) continue; }
      break;
    }
    return { head: h, first, last };
  }
  function replaceSection(lines, name, rows) {
    const s = section(lines, name);
    if (!s) { if (!rows.length) return lines; while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); return lines.concat(['', name + ':'], rows, ['']); }
    if (s.first < 0) return lines.slice(0, s.head + 1).concat(rows, lines.slice(s.head + 1));
    if (!rows.length) {
      // tyhjä osio pois otsikkoineen
      let from = s.head; while (from > 0 && !lines[from - 1].trim()) from--;
      return lines.slice(0, from).concat(lines.slice(s.last + 1));
    }
    return lines.slice(0, s.first).concat(rows, lines.slice(s.last + 1));
  }
  const decorLine = e => rlml.legendLine(e) + (e.decor ? ' decor' : '');

  // Lohkon uusi teksti: alkuperäinen teksti, jossa on muutettu vain se, mikä kartassa
  // muuttui siitä, millainen se oli avattaessa (`before`).
  function patchBlock(text, before, doc) {
    const ended = text.endsWith('\n');
    let lines = text.replace(/\n$/, '').split('\n');
    const after = snapshot(doc);
    // otsikon koko
    if (after.W !== before.W || after.H !== before.H) {
      const size = ` size ${after.W}x${after.H}`;
      lines[0] = /\s+size\s+\d+\s*x\s*\d+/i.test(lines[0]) ? lines[0].replace(/\s+size\s+\d+\s*x\s*\d+/i, size) : lines[0].replace(/\s*$/, '') + size;
    }
    // piirros: muuttuneet rivit
    const f1 = lines.findIndex((l, k) => k > 0 && l.trim().startsWith('```'));
    const f2 = lines.findIndex((l, k) => k > f1 && l.trim().startsWith('```'));
    if (f1 > 0 && f2 > f1) {
      const old = lines.slice(f1 + 1, f2), rows = [];
      for (let j = 0; j < after.H; j++) rows.push(j < old.length && before.grid[j] === after.grid[j] ? old[j] : after.grid[j]);
      lines = lines.slice(0, f1 + 1).concat(rows, lines.slice(f2));
    }
    // legendi: säilyneet rivit sellaisinaan, uudet lopussa
    if (after.legend.map(legendKey).join('\n') !== before.legend.map(legendKey).join('\n')) {
      const s = section(lines, 'legend'), orig = new Map();
      if (s && s.first >= 0) for (let k = s.first; k <= s.last; k++) { const e = rlml.parseLegendLine(lines[k]); if (e) orig.set(legendKey(Object.assign(e, { decor: !!e.decor })), lines[k]); }
      lines = replaceSection(lines, 'legend', after.legend.map(e => orig.get(legendKey(e)) || decorLine(e)));
    }
    // alueet
    if (after.areas.map(areaKey).join('\n') !== before.areas.map(areaKey).join('\n')) {
      const s = section(lines, 'areas'), orig = new Map();
      if (s && s.first >= 0) for (let k = s.first; k <= s.last; k++) { const m = lines[k].trim().match(/^-\s*(\d+)\s*,\s*(\d+)\s+size\s+(\d+)\s*x\s*(\d+)\s+as\s+(\S+)$/i); if (m) orig.set(`${m[1]},${m[2]},${m[3]},${m[4]},${m[5]}`, lines[k]); }
      lines = replaceSection(lines, 'areas', after.areas.map(a => orig.get(areaKey(a)) || `- ${a.x},${a.y} size ${a.w}x${a.h} as ${a.name}`));
    }
    while (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
    return lines.join('\n') + (ended ? '\n' : '');
  }

  // ---- paperityylin rivit (vaihe 6): `tiles.glyphs paper` -osion rivit muokataan rivitarkasti
  const rowLine = r => `- ${[r.tile, r.kind].concat(r.opts || []).filter(Boolean).join(' ')}`;
  const rowKey = r => rowLine(r);
  const rowsKey = rows => (rows || []).map(rowKey).join('\n');
  // tyylin teksti, jossa ovat `after`-rivit niiltä osin kuin ne erosivat `before`-riveistä:
  // muuttunut rivi korvataan, uusi lisätään osion loppuun ja poistettu poistetaan
  function patchStyle(text, before, after) {
    const ended = !text || text.endsWith('\n');
    let lines = text ? text.replace(/\n$/, '').split('\n') : [];
    const was = new Map((before || []).map(r => [r.tile, rowKey(r)])), now = new Map((after || []).map(r => [r.tile, r]));
    const changed = [...now.values()].filter(r => was.get(r.tile) !== rowKey(r)), gone = [...was.keys()].filter(t => !now.has(t));
    if (!changed.length && !gone.length) return text;
    let h = lines.findIndex(l => /^tiles\.glyphs\s+paper\s*$/i.test(l.trim()));
    if (h < 0) { while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); if (lines.length) lines.push(''); lines.push('tiles.glyphs paper'); h = lines.length - 1; }
    let end = h; for (let k = h + 1; k < lines.length && lines[k].trim().startsWith('-'); k++) end = k;
    const tileOf = l => (l.trim().match(/^-\s*(\S+)/) || [])[1];
    for (let k = end; k > h; k--) if (gone.includes(tileOf(lines[k]))) { lines.splice(k, 1); end--; }
    for (const r of changed) {
      const k = lines.findIndex((l, i) => i > h && i <= end && tileOf(l) === r.tile);
      if (k >= 0) lines[k] = rowLine(r); else { lines.splice(end + 1, 0, rowLine(r)); end++; }
    }
    return lines.join('\n') + (ended ? '\n' : '');
  }
  // tyylin teksti riveiksi { tile, kind, opts } ja piirtotavat kartoittain
  function styleRows(text) {
    const st = rlml.parseStyle(text || '');
    return { rows: st.glyphs.filter(g => g.kind || g.opts.length).map(g => ({ tile: g.tile, kind: g.kind, opts: g.opts.slice() })), themes: st.themes };
  }

  // ---- palvelimen rajapinta (`rlml mapeditor`, vaihe 8b)
  async function call(method, path, body, headers) {
    const r = await fetch(path, { method, body, headers, credentials: 'same-origin' });
    let data = null; try { data = await r.json(); } catch (e) { data = { error: `vastaus ${r.status}` }; }
    return { status: r.status, data };
  }
  const server = {
    // projekti, tai null, kun sivua ei palvele rlml (file://-osoitteessa ei kysytä)
    async project() { if (location.protocol === 'file:') return null; try { const r = await call('GET', 'api/project'); return r.status === 200 && r.data && Array.isArray(r.data.maps) ? r.data : null; } catch (e) { return null; } },
    map: name => call('GET', 'api/map?name=' + encodeURIComponent(name)),
    save: (name, text, hash, opts) => call('PUT', 'api/map?name=' + encodeURIComponent(name) + (opts && opts.force ? '&force=1' : '') + (opts && opts.dry ? '&dry=1' : ''), text, { 'If-Match': hash, 'Content-Type': 'text/plain; charset=utf-8' }),
    template: (name, w, h) => call('GET', `api/template?name=${encodeURIComponent(name)}&width=${w}&height=${h}`),
    paper: () => call('GET', 'api/paper'),
    // projektin generaattorit ja generointi (rlml gen --json -rakenne)
    generators: () => call('GET', 'api/generators'),
    gen: (name, args, seed, show) => call('GET', 'api/gen?name=' + encodeURIComponent(name) + '&seed=' + ((seed >>> 0) || 0) +
      Object.entries(args || {}).map(([k, v]) => '&arg=' + encodeURIComponent(k + '=' + v)).join('') +
      (show || []).map(x => '&show=' + encodeURIComponent(x)).join('')),
    // pelin tiedosto sellaisenaan: { status, text, hash } (PNG data-URI:na)
    async file(path) {
      const r = await fetch('api/file?path=' + encodeURIComponent(path), { credentials: 'same-origin' });
      if (r.status !== 200) return { status: r.status };
      const hash = (r.headers.get('ETag') || '').replace(/"/g, '');
      if (/\.png$/i.test(path)) { const b = new Uint8Array(await r.arrayBuffer()); let bin = ''; for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]); return { status: 200, hash, text: 'data:image/png;base64,' + btoa(bin) }; }
      return { status: 200, hash, text: await r.text() };
    },
    // kirjoittaa tiedoston: hash on luetun tiedoston tiiviste, tai null uudelle tiedostolle
    putFile: (path, body, hash) => call('PUT', 'api/file?path=' + encodeURIComponent(path), body, hash ? { 'If-Match': hash } : { 'If-None-Match': '*' }),
    create: (name, file, text, opts) => call('POST', `api/map?name=${encodeURIComponent(name)}` + (file ? '&file=' + encodeURIComponent(file) : '') + (opts && opts.force ? '&force=1' : ''), text, { 'Content-Type': 'text/plain; charset=utf-8' }),
  };

  // kartat tiedostoittain luettelon rakentamista varten
  function byFile(maps) { const out = new Map(); for (const m of maps) { if (!out.has(m.file)) out.set(m.file, []); out.get(m.file).push(m); } return out; }

  const api = { blockDoc, patchBlock, snapshot, section, byFile, server, patchStyle, styleRows, rowsKey };
  KG.project = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
