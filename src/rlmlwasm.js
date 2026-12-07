// RLML:n generointi wasmilla (RLML-kartografi.md, vaihe 4): generaattorit nuppeineen ja
// generoitu kartta karttatekstinä, tilastoineen, korkeuksineen ja paikallisine nimineen.
// Moduuli on hakemistossa vendor/rlml/ (node tools/build-rlml.js), ja se ladataan
// tarvittaessa: selaimessa ES-moduuli toimii vain http:n yli, ei file://-osoitteesta.
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};
  const BASE = 'vendor/rlml/';
  // pienin peli, jossa vakiokirjasto ja biomit ovat mukana: sen generaattorit ovat käytössä
  const GAME = 'game KARTOGRAFI\n- start KARTOGRAFI_START\n\ninclude lib/std.rlml\ninclude lib/std/biomes.rlml\n\n' +
    'settings\n- style ascii\n- language fi\n\n' +
    'map KARTOGRAFI_START\n\n```\n.\n```\n\nlegend:\n- . FLOOR as START\n';
  let ready = null, mod = null, lib = null;

  // selain: lataa moduulin ja kirjaston kerran
  function load() {
    if (!ready) ready = (async () => {
      // file://-osoitteesta moduuli ei lataudu: ei yritetä, jotta konsoliin ei jää virheitä
      if (location.protocol === 'file:') throw new Error('wasm ei lataudu file://-osoitteesta');
      const at = p => new URL(BASE + p, document.baseURI).href;
      const m = await import(at('pkg/rlml_web.js'));
      await m.default({ module_or_path: at('pkg/rlml_web_bg.wasm') });
      lib = await (await fetch(at('lib.json'))).json();
      mod = m;
      return api;
    })().catch(e => { ready = null; throw e; });
    return ready;
  }
  // Node: testit antavat moduulin ja kirjaston itse
  function use(m, libFiles) { mod = m; lib = libFiles; ready = Promise.resolve(api); return api; }
  const loaded = () => !!mod;

  const bundle = () => ({ main: 'game.rlml', game: { 'game.rlml': GAME }, engine: lib });
  // [{ name, file, line, width, height, params: [{ name, type, default, in }] }]
  function generators() { return JSON.parse(mod.carto_generators(bundle())).generators; }
  // { map, width, height, stats, heights, locals, shown, warnings } tai { error }
  function generate(name, args, seed, show) {
    return JSON.parse(mod.carto_generate(bundle(), name, args || {}, (seed >>> 0) || 0, show || []));
  }

  // nupin päät: oletus ja väli (`in a..b`); prosentille 0–100 %
  function knob(p) {
    const dv = p.default != null ? String(p.default) : '', pct = p.type === 'percent' || /%$/.test(dv);
    const num = s => parseFloat(String(s).replace('%', ''));
    let lo = pct ? 0 : 0, hi = pct ? 100 : 10;
    const r = p.in && /^(-?[\d.]+)%?\s*\.\.\s*(-?[\d.]+)%?$/.exec(p.in);
    if (r) { lo = +r[1]; hi = +r[2]; }
    const ok = pct || p.type === 'number';
    return ok ? { name: p.name, pct, lo, hi, value: dv ? num(dv) : lo } : null;
  }

  // generoitu kartta Kartografin kartaksi: STD.-etuliite pois, jotta sisäänrakennettu
  // paperityyli tunnistaa lajit (WATER, FOREST.conifer …); korkeudet ja skooppi mukaan
  function toDoc(res, name) {
    const text = String(res.map).replace(/\bSTD\./g, '');
    // kartasto kuten projektin tiedostosta (parts, kuvat …), jotta tiedostoa käsittelevät toiminnot toimivat
    const file = KG.rlml.parseProject([{ name: 'generoitu.rlml', text }]), doc = file.maps[0];
    doc.name = name || doc.name.replace(/^STD\./, '');
    doc.heights = res.heights || null;
    doc.genLocals = res.locals || [];
    doc.scope = null;
    for (const k in res.shown || {}) { doc.scope = Object.assign({ name: k }, res.shown[k]); break; }
    return doc;
  }

  const api = { load, use, loaded, generators, generate, knob, toDoc, GAME };
  KG.rlmlwasm = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
