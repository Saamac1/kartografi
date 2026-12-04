// Luola- ja laivakarttojen palaluokat paperipiirtoa varten.
//
// Luokat:  void   ulkopuoli (meri tai tyhjä)         solid  seinä, kallio tai runko
//          floor  kuljettava lattia                  door   ovi        stairs  portaat, tikkaat, luukku
//          exit   poistuminen kartalta (luolan suu, lankun pää)
// Valinnat: rough | straight (seinän muoto), pattern moss|runes|planks|boards|gangplank,
//           symbol NIMI (esim. torch, chest), locked, up | down, thin.
// Oletukset alla; tyylin "tiles.glyphs paper" -rivit ohittavat ne (dataformaatit 9.6).
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};
  // oletukset ovat sisäänrakennetun paperityylin luolan ja laivan rivejä (style-default.js);
  // pelin tyylin rivit voittavat ne (dataformaatit 9.6)
  const rlmlMod = () => KG.rlml || require('./rlml.js');
  const styleDefault = () => KG.styleDefault || require('./style-default.js');
  let defRows = null;
  const defaults = () => defRows || (defRows = rlmlMod().parseStyle(styleDefault().DUNGEON).glyphs);
  // entiteetit (with …) piirretään symboleina lattialle: juurinimen symboli oletusriveistä,
  // ja rivi ilman symbolia (SAIL) ei piirrä mitään
  const ENTITY = {};
  for (const r of defaults()) { if (r.tile.includes('.')) continue; const i = r.opts.indexOf('symbol'); if (i >= 0) ENTITY[r.tile] = r.opts[i + 1]; else if (!r.kind && !r.opts.length) ENTITY[r.tile] = null; }
  const NAMES = {
    void: 'meri', solid: 'seinä', floor: 'lattia', door: 'ovi', 'door.locked': 'lukittu ovi', 'stairs.down': 'portaat alas', 'stairs.up': 'portaat ylös', exit: 'poistuminen',
    torch: 'soihtu', window: 'ikkuna', port: 'tykkiluukku', lantern: 'lyhty', crate: 'laatikko', helm: 'ruori', hatch: 'luukku', ladder: 'tikkaat',
    mast: 'masto', barrel: 'tynnyri', cannon: 'tykki', gem: 'jalokivi', gold: 'kulta', key: 'avain', goblet: 'pikari', chest: 'arkku', amulet: 'amuletti', himmeli: 'himmeli',
    pillar: 'pylväs', table: 'karttapöytä', anchor: 'ankkuri', crew: 'miehistö', moss: 'sammal', runes: 'riimut', planks: 'kansi', boards: 'hytin lattia', gangplank: 'lankku',
  };
  function parseSpec(spec) {
    const t = String(spec || '').trim().split(/\s+/); const base = t[0] || '', o = { base, with: [], as: null };
    for (let i = 1; i < t.length; i++) { if (/^with$/i.test(t[i])) { while (i + 1 < t.length && !/^(as|with)$/i.test(t[i + 1])) o.with.push(t[++i]); } else if (/^as$/i.test(t[i])) o.as = t[++i] || null; }
    return o;
  }
  function lookup(name, rules) {
    const find = (rows, n) => { const r = (rows || []).find(g => g.tile === n); return r ? { kind: r.kind, opts: (r.opts || []).slice() } : null; };
    const exact = find(rules, name) || find(defaults(), name); if (exact) return exact;
    const root = name.split('.')[0]; if (root !== name) return find(rules, root) || find(defaults(), root);
    return null;
  }
  // palan luokka, valinnat ja symbolit
  function classify(spec, rules) {
    const p = parseSpec(spec); let c = lookup(p.base, rules);
    // rivi ilman lajia (entiteetin symboli, dataformaatit 9.6) antaa vain määreet, ja laji arvataan nimestä
    if (!c || !c.kind) { const b = p.base.toUpperCase(), g = /WALL|HULL|ROCK|STONE|CLIFF/.test(b) ? { kind: 'solid', opts: ['rough'] } : /SEA|WATER|VOID|SKY/.test(b) ? { kind: 'void', opts: [] } : { kind: 'floor', opts: ['unknown'] }; c = c ? { kind: g.kind, opts: c.opts.concat(g.opts) } : g; }
    const opts = c.opts.slice(), syms = [];
    // kuvatiedosto ei ole symbolin nimi: kuvaston kuva piirretään palan kohdalle (symbols.js)
    const isImg = v => /\.(svg|png)$/i.test(String(v));
    const oi = opts.indexOf('symbol'); if (oi >= 0 && opts[oi + 1] && !isImg(opts[oi + 1])) syms.push(opts[oi + 1]);
    for (const w of p.with) { const r = lookup(w, rules); if (r && r.opts.includes('symbol')) { const v = r.opts[r.opts.indexOf('symbol') + 1]; if (v && !isImg(v)) syms.push(v); continue; }
      const root = w.split('.')[0].toUpperCase(); if (ENTITY[root] !== undefined) { if (ENTITY[root]) syms.push(ENTITY[root]); } else syms.push('letter:' + root.charAt(0)); }
    const has = k => opts.includes(k), after = k => { const i = opts.indexOf(k); return i >= 0 ? opts[i + 1] : null; };
    return { kind: c.kind, base: p.base, as: p.as, rough: !has('straight') && (has('rough') || c.kind === 'solid'), straight: has('straight'), pattern: after('pattern'), symbols: syms, locked: has('locked'), dir: has('up') ? 'up' : has('down') ? 'down' : null, thin: has('thin'), unknown: has('unknown') };
  }
  function nameOf(spec) {
    const c = classify(spec, []);
    // pelin oma kohde (with RAT): nimi kohteen nimestä, ei kirjaimesta
    const own = parseSpec(spec).with.find(w => ENTITY[w.split('.')[0].toUpperCase()] === undefined);
    if (own && (!c.symbols.length || c.symbols[0].startsWith('letter:'))) return own.split('.')[0].toLowerCase().replace(/_/g, ' ');
    if (c.symbols.length) return NAMES[c.symbols[0]] || c.symbols[0];
    if (c.kind === 'door') return c.locked ? NAMES['door.locked'] : NAMES.door;
    if (c.kind === 'stairs') return NAMES['stairs.' + (c.dir || 'down')];
    if (c.pattern && NAMES[c.pattern]) return NAMES[c.pattern];
    if (KG.rlml && c.unknown) return String(spec).split(/\s+/)[0].toLowerCase();
    return NAMES[c.kind] || c.kind;
  }
  function classMap(doc) { const m = {}; for (const e of doc.legend) m[e.ch] = classify(e.spec, doc.tileRules); return m; }
  const api = { lookup, defaults, ENTITY, NAMES, parseSpec, classify, classMap, nameOf };
  KG.tiles = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
