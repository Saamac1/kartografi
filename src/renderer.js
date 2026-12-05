// RLML-kartasta mustavalkoinen vektorikartta (SVG) tulostusta varten.
// Yksikkö: yksi ruutu = 16 yksikköä. Viivavahvuudet annetaan millimetreinä
// ja muunnetaan yksiköiksi ruudun fyysisen koon (cellMM) mukaan.
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};
  const rlml = KG.rlml || (typeof require !== 'undefined' && require('./rlml.js'));
  const font = KG.font || (typeof require !== 'undefined' && require('./font.js'));
  const areasM = KG.areas || (typeof require !== 'undefined' && require('./areas.js'));
  const CS = 16, MG = 24;

  // ---- deterministinen satunnaisuus (paikkasidonnainen, jotta muokkaus ei sekoita muuta karttaa)
  function h32(a, b, c) { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return h >>> 0; }
  const hf = (a, b, c) => h32(a, b, c) / 4294967296;
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function noise(x, y, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sm = t => t * t * (3 - 2 * t); const a = hf(ix, iy, s), b = hf(ix + 1, iy, s), c = hf(ix, iy + 1, s), d = hf(ix + 1, iy + 1, s); const u = sm(fx), v = sm(fy); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

  // ---- polkuapurit
  const f = v => (Math.round(v * 100) / 100).toString();
  const pt = q => f(q[0]) + ' ' + f(q[1]);
  const P = (p, close) => p.length ? 'M' + p.map(pt).join('L') + (close ? 'Z' : '') : '';
  const seg = (a, b, c, d) => `M${f(a)} ${f(b)}L${f(c)} ${f(d)}`;
  function smoothD(p, closed) {
    const n = p.length; if (n < 3) return P(p, closed);
    const g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
    let d = 'M' + pt(p[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += 'C' + pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]) + ' ' + pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]) + ' ' + pt(p2);
    }
    return d + (closed ? 'Z' : '');
  }
  function quadPts(p0, c, p1, n) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]); } return o; }
  function chaikin(p, n, closed) { for (let k = 0; k < n; k++) { const q = [], m = p.length; if (!closed) q.push(p[0]); for (let i = 0; i < (closed ? m : m - 1); i++) { const a = p[i], b = p[(i + 1) % m]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } if (!closed) q.push(p[m - 1]); p = q; } return p; }
  // vaakaviivoitus monikulmion sisään (analyyttisesti, ei leikkauspolkuja)
  function hatchD(poly, sp, ph, xmin) {
    ph = ph || 0; xmin = xmin == null ? -1e9 : xmin;
    let y0 = 1e9, y1 = -1e9; for (const q of poly) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    let d = '';
    for (let y = Math.ceil((y0 - ph) / sp) * sp + ph; y < y1; y += sp) {
      const xs = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const x1 = Math.max(xs[k], xmin), x2 = xs[k + 1]; if (x2 - x1 > .3) d += `M${f(x1)} ${f(y)}H${f(x2)}`; }
    }
    return d;
  }
  function ngon(x, y, r, n, rot) { const p = []; for (let i = 0; i < n; i++) { const a = (rot || 0) + i / n * Math.PI * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return p; }
  const N8 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];

  const DEFAULTS = { cellMM: 5, wMain: .3, wCoast: .6, wThin: .15, wSea: .18, spSea: .55, spSym: .45, legend: true, compass: true, title: true, frame: true, contours: false };

  // ---- korkeus (vaihe 4): generoinnin antamat ruutujen korkeudet, muuten tilen lajista
  // samoin kuin RLML:n vakiokirjaston tilekorkeudet (STD 10.3)
  const KIND_H = { water: -1, kraken: -1, hill: 2, mountain: 5, fell: 3, stones: 1, cliff: 3 };
  function heightOf(doc, T) {
    if (doc.heights && doc.heights.length === doc.W * doc.H) return (i, j) => doc.heights[j * doc.W + i];
    return (i, j) => KIND_H[T[j][i]] || 0;
  }
  // tasa-arvokäyrät ruutujen keskipisteistä (marching squares): silmukat ja avoimet ketjut
  const ISO = { 1: ['LB'], 2: ['BR'], 3: ['LR'], 4: ['TR'], 5: ['LT', 'BR'], 6: ['TB'], 7: ['LT'], 8: ['LT'], 9: ['TB'], 10: ['TR', 'LB'], 11: ['TR'], 12: ['LR'], 13: ['BR'], 14: ['LB'] };
  function isoLines(W, H, inside) {
    const segs = [];
    for (let j = -1; j < H; j++) for (let i = -1; i < W; i++) {
      const c = (inside(i, j) ? 8 : 0) | (inside(i + 1, j) ? 4 : 0) | (inside(i + 1, j + 1) ? 2 : 0) | (inside(i, j + 1) ? 1 : 0); if (!ISO[c]) continue;
      const E = { T: [(i + 1) * CS, (j + .5) * CS], B: [(i + 1) * CS, (j + 1.5) * CS], L: [(i + .5) * CS, (j + 1) * CS], R: [(i + 1.5) * CS, (j + 1) * CS] };
      for (const sg of ISO[c]) segs.push([E[sg[0]], E[sg[1]]]);
    }
    const key = p => p[0] + ',' + p[1], adj = {}; segs.forEach((sg, n) => { for (const p of sg) (adj[key(p)] = adj[key(p)] || []).push(n); });
    const used = new Set(), lines = [];
    for (let n = 0; n < segs.length; n++) {
      if (used.has(n)) continue; used.add(n); const lp = [segs[n][0], segs[n][1]]; let cur = segs[n][1], closed = false;
      for (;;) { const nx = (adj[key(cur)] || []).find(m => !used.has(m)); if (nx === undefined) break; used.add(nx); const sg = segs[nx]; cur = key(sg[0]) === key(cur) ? sg[1] : sg[0]; if (key(cur) === key(lp[0])) { closed = true; break; } lp.push(cur); }
      lines.push({ p: lp, closed });
    }
    return lines;
  }
  // korkeuskäyrät maalle: jokainen kokonainen taso 1, 2, … ohuena viivana, joka viides paksumpana
  function contourPaths(doc, T, w) {
    const W = doc.W, H = doc.H, h = heightOf(doc, T); let top = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) top = Math.max(top, h(i, j));
    const out = [];
    for (let L = 1; L <= Math.min(top, 60); L++) {
      const inside = (i, j) => i >= 0 && j >= 0 && i < W && j < H && h(i, j) >= L;
      const d = isoLines(W, H, inside).map(l => P(chaikin(l.p, 2, l.closed), l.closed)).join('');
      if (d) out.push(`<path class="contour" d="${d}" fill="none" stroke="#000" stroke-width="${f(L % 5 ? w : w * 2)}"/>`);
    }
    return out.join('');
  }
  // skooppi: generaattorin paikallinen kenttä harmaan sävyinä tai alue punaisena kartan päällä
  function scopeLayer(doc) {
    const s = doc.scope; if (!s) return '';
    const W = doc.W, H = doc.H, rects = [];
    if (s.kind === 'field' && s.values && s.values.length === W * H) {
      for (let j = 0; j < H; j++) { let i = 0;
        while (i < W) { const q = Math.floor(s.values[j * W + i] * 5 / 65536); let e = i + 1; while (e < W && Math.floor(s.values[j * W + e] * 5 / 65536) === q) e++;
          if (q > 0) rects.push(`<rect x="${i * CS}" y="${j * CS}" width="${(e - i) * CS}" height="${CS}" fill="#000" fill-opacity="${f(q * .14)}"/>`); i = e; } }
    } else if (s.kind === 'area' && s.cells) {
      for (const [i, j] of s.cells) rects.push(`<rect x="${i * CS}" y="${j * CS}" width="${CS}" height="${CS}" fill="#d0202a" fill-opacity=".4"/>`);
    }
    return rects.length ? `<g class="scope">${rects.join('')}</g>` : '';
  }

  function scene(doc, opts) {
    if (doc.style && doc.style !== 'sea') { const dg = KG.dungeon || (typeof require !== 'undefined' && require('./dungeon.js')); return dg.scene(doc, Object.assign({}, DEFAULTS, opts || {})); }
    const o = Object.assign({}, DEFAULTS, opts || {});
    const k = CS / o.cellMM, mm = v => v * k;
    const wM = mm(o.wMain), wC = mm(o.wCoast), wT = mm(o.wThin), wS = mm(o.wSea), spS = mm(o.spSea), spY = mm(o.spSym);
    const W = doc.W, H = doc.H, MW = W * CS, MH = H * CS;
    const tm = rlml.typeMap(doc);
    const T = []; for (let j = 0; j < H; j++) { T.push([]); const r = doc.grid[j] || ''; for (let i = 0; i < W; i++) T[j].push(tm[r[i]] || 'water'); }
    const type = (i, j) => (i < 0 || j < 0 || i >= W || j >= H) ? 'water' : T[j][i];
    // kuvaston kuvat (vaihe 6): legendin merkin rivi, jonka symbol on kuvatiedosto, korvaa piirretyn symbolin
    const symM = KG.symbols || (typeof require !== 'undefined' && require('./symbols.js'));
    const SH = symM.sheet(o.images || (doc.file && doc.file.images) || doc.images || {}), OV = {};
    for (const e of doc.legend) { const names = rlml.specNames(e.spec); for (const n of names.slice(1).concat(names[0])) { const im = symM.rowImages(rlml.rowFor(doc.tileRules || [], n)); if (im) { OV[e.ch] = im; break; } } }
    const land = (i, j) => { const t = type(i, j); return t !== 'water' && t !== 'kraken'; };
    const el = (d, w, fill) => d ? `<path d="${d}" fill="${fill || 'none'}" stroke="#000" stroke-width="${f(w == null ? wM : w)}"/>` : '';
    const white = d => `<path d="${d}" fill="#fff" stroke="none"/>`;
    const shape = (d, w) => `<path d="${d}" fill="#fff" stroke="#000" stroke-width="${f(w == null ? wM : w)}"/>`;
    const out = [];

    // ---- rantaviiva: marching squares ruutujen keskipisteistä, pehmennys ja rouhinta
    const TAB = { 1: ['LB'], 2: ['BR'], 3: ['LR'], 4: ['TR'], 5: ['LT', 'BR'], 6: ['TB'], 7: ['LT'], 8: ['LT'], 9: ['TB'], 10: ['TR', 'LB'], 11: ['TR'], 12: ['LR'], 13: ['BR'], 14: ['LB'] };
    const segs = [];
    for (let j = -1; j < H; j++) for (let i = -1; i < W; i++) {
      const c = (land(i, j) ? 8 : 0) | (land(i + 1, j) ? 4 : 0) | (land(i + 1, j + 1) ? 2 : 0) | (land(i, j + 1) ? 1 : 0); if (!TAB[c]) continue;
      const E = { T: [(i + 1) * CS, (j + .5) * CS], B: [(i + 1) * CS, (j + 1.5) * CS], L: [(i + .5) * CS, (j + 1) * CS], R: [(i + 1.5) * CS, (j + 1) * CS] };
      for (const s of TAB[c]) segs.push([E[s[0]], E[s[1]]]);
    }
    const key = p => p[0] + ',' + p[1], adj = {}; segs.forEach((s, n) => { for (const p of s) (adj[key(p)] = adj[key(p)] || []).push(n); });
    const used = new Set(), loops = [];
    function rough(p, lv, amp, cap) {
      for (let l = 0; l < lv; l++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, oo = (hf(Math.round(mx * 8), Math.round(my * 8), 40 + l) - .5) * Math.min(L * amp, cap); q.push(a, [mx - dy / L * oo, my + dx / L * oo]); } p = q; cap *= .6; }
      return p;
    }
    for (let n = 0; n < segs.length; n++) {
      if (used.has(n)) continue; used.add(n); const lp = [segs[n][0], segs[n][1]]; let cur = segs[n][1];
      for (;;) { const nx = (adj[key(cur)] || []).find(m => !used.has(m)); if (nx === undefined) break; used.add(nx); const s = segs[nx]; cur = key(s[0]) === key(cur) ? s[1] : s[0]; if (key(cur) === key(lp[0])) break; lp.push(cur); }
      loops.push(chaikin(rough(chaikin(lp, 1, true), 4, .8, 14), 1, true));
    }
    // rantaviivan särmät lohkottuina korkeuden mukaan: vaakaviivan leikkaukset haetaan vain oman lohkon särmistä
    const EB = 8, ebins = [];
    for (const lp of loops) { const n = lp.length; for (let i = 0; i < n; i++) { const a = lp[i], b = lp[(i + 1) % n], y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      for (let k = Math.max(0, Math.floor(y0 / EB)); k <= Math.floor(y1 / EB); k++) (ebins[k] || (ebins[k] = [])).push([a, b]); } }
    function landSpans(y) { const xs = [], bin = ebins[Math.floor(y / EB)] || []; for (const [a, b] of bin) if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); xs.sort((a, b) => a - b); const s = []; for (let i = 0; i + 1 < xs.length; i += 2) s.push([xs[i] - 3, xs[i + 1] + 3]); return s; }

    // ---- syvyys (etäisyys maasta ruutuina) ja meren viivoitus: matalikko tummin
    const D = []; for (let j = 0; j < H; j++) { D.push([]); for (let i = 0; i < W; i++) D[j].push(land(i, j) ? 0 : 99); }
    for (let it = 0; it < 60; it++) { let ch = false; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (!D[j][i]) continue; let m = D[j][i]; for (const [a, b] of N8) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < W && y < H) m = Math.min(m, D[y][x] + (a && b ? 1.41 : 1)); } if (m < D[j][i]) { D[j][i] = m; ch = true; } } if (!ch) break; }
    function depth(x, y) { const u = Math.min(W - 1.001, Math.max(0, x / CS - .5)), v = Math.min(H - 1.001, Math.max(0, y / CS - .5)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, g = (a, b) => D[Math.min(H - 1, b)][Math.min(W - 1, a)]; return g(i, j) * (1 - fu) * (1 - fv) + g(i + 1, j) * fu * (1 - fv) + g(i, j + 1) * (1 - fu) * fv + g(i + 1, j + 1) * fu * fv; }
    const dc = (x, y) => { const d = depth(x, y); return d + (noise(x / 38, y / 38, 5) - .5) * 1.9 * Math.min(1, d / 1.5) + (noise(x / 11 + 5, y / 11 + 9, 6) - .5) * .4; };
    const hl = d => d < 1.2 ? 1 : d < 2.1 ? 2 : d < 3 ? 3 : d < 4 ? 4 : d < 5.1 ? 6 : d < 6.3 ? 8 : 0;

    // selite, kompassi ja otsikko (alalaita)
    // selitteeseen vain kartalla esiintyvät, ei-koristeelliset palat (legendan 'decor' jää pois)
    const decorCh = new Set(doc.legend.filter(e => e.decor).map(e => e.ch)), present = new Set();
    for (let j = 0; j < H; j++) { const r = doc.grid[j] || ''; for (let i = 0; i < W; i++) if (!decorCh.has(r[i])) present.add(T[j][i]); }
    const legendItems = ['conifer', 'deciduous', 'shrubs', 'palm', 'mountain', 'hill', 'fell', 'river', 'beach', 'cliff', 'marsh', 'reeds', 'snow', 'ice', 'stones', 'lava', 'ash', 'building', 'ruins', 'volcano', 'skullcave', 'treasure', 'kraken'].filter(t => present.has(t));
    legendItems.push('shallow', 'deep');
    const LGrows = Math.ceil(legendItems.length / 2);
    const LG = o.legend ? { w: 19.5 * CS, h: 2.6 * CS + LGrows * 19 } : null;
    if (LG) { LG.x = MW - LG.w - 1.2 * CS; LG.y = MH - LG.h - 1.2 * CS; }
    const CP = o.compass ? { r: 34, x: LG ? LG.x - 3.4 * CS : MW - 4 * CS, y: MH - 4.2 * CS } : null;

    { let d = '';
      for (let n = 0; ; n++) {
        const y = 2 + n * spS; if (y > MH - 2) break;
        const sp = landSpans(y), RS = rng(h32(n, 7, 55)); let run = null; const runs = [];
        for (let x = 2; x <= MW - 2; x += 1.25) {
          const L = hl(dc(x, y));
          const ok = L && n % L === 0 && !sp.some(([a, b]) => x > a && x < b) && !(CP && Math.hypot(x - CP.x, y - CP.y) < CP.r + 4) && !(LG && x > LG.x - 3 && x < LG.x + LG.w + 3 && y > LG.y - 3 && y < LG.y + LG.h + 3);
          if (ok) { if (!run) run = [x, x]; run[1] = x; } else if (run) { runs.push(run); run = null; }
        }
        if (run) runs.push(run);
        for (const [a, b] of runs) { let x = a; while (x < b) { const e = Math.min(b, x + 30 + RS() * 100); if (e - x > 1.5) d += `M${f(x)} ${f(y)}H${f(e)}`; x = e + 1.5 + RS() * 4; } }
      }
      out.push(el(d, wS)); }
    // kaikki rantasilmukat yhtenä polkuna: even-odd jättää järvet (ja niiden saaret) reiäksi, joten vesiviivoitus näkyy
    out.push(`<path d="${loops.map(lp => P(lp, true)).join('')}" fill="#fff" fill-rule="evenodd" stroke="#000" stroke-width="${f(wC)}"/>`);
    // korkeuskäyrät valinnaisina, symbolien alle (oletus pois)
    if (o.contours) out.push(contourPaths(doc, T, wT));

    // ---- joet: puu suulta latvoille, haarat pehmeinä käyrinä
    { const RC = {}, rk = (i, j) => i + ',' + j;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (T[j][i] === 'river') RC[rk(i, j)] = [(i + .5) * CS + (hf(i, j, 11) - .5) * 6, (j + .5) * CS + (hf(i, j, 12) - .5) * 5, i, j];
      const done = new Set();
      for (const k0 in RC) {
        if (done.has(k0)) continue;
        const comp = [], st = [k0]; done.add(k0);
        while (st.length) { const c = st.pop(); comp.push(c); const [, , i, j] = RC[c]; for (const [a, b] of N8) { const kk = rk(i + a, j + b); if (RC[kk] && !done.has(kk)) { done.add(kk); st.push(kk); } } }
        let root = null, wdir = null;
        for (const c of comp) { const [, , i, j] = RC[c]; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (!root && !land(i + a, j + b)) { root = c; wdir = [a, b]; } }
        if (!root) root = comp[0];
        // Dijkstra: suorat askeleet halvempia kuin vinot
        const dist = { [root]: 0 }, par = { [root]: null }, open = [root];
        while (open.length) { open.sort((a, b) => dist[a] - dist[b]); const c = open.shift(); const [, , i, j] = RC[c];
          for (const [a, b] of N8) { const kk = rk(i + a, j + b); if (!RC[kk]) continue; const nd = dist[c] + (a && b ? 1.5 : 1); if (dist[kk] === undefined || nd < dist[kk]) { dist[kk] = nd; par[kk] = c; if (!open.includes(kk)) open.push(kk); } } }
        const kids = {}; for (const c in par) if (par[c]) (kids[par[c]] = kids[par[c]] || []).push(c);
        const far = {}; const depthOf = c => far[c] !== undefined ? far[c] : (far[c] = 1 + Math.max(0, ...(kids[c] || []).map(depthOf)));
        depthOf(root);
        const r0 = RC[root], mouth = wdir ? [r0[0] + wdir[0] * 11, r0[1] + wdir[1] * 11] : null;
        const drawn = new Set(); let first = true;
        const branch = start => { const pts = []; let c = start; while (c) { pts.push(RC[c].slice(0, 2)); if (drawn.has(c)) break; drawn.add(c); c = par[c]; } return pts; };
        // haarat järjestyksessä pisimmästä lyhimpään
        const leaves = Object.keys(par).filter(c => !kids[c]).sort((a, b) => dist[b] - dist[a]);
        for (const lf of leaves) {
          const pts = branch(lf); if (first && mouth) pts.push(mouth);
          if (pts.length < 2) continue;
          const d = smoothD(pts, false); out.push(el(d, wM));
          if (first && pts.length > 3) { const tail = pts.slice(Math.floor(pts.length * .35)).map(([x, y]) => [x + 2.3, y + .4]); out.push(el(smoothD(tail, false), wT)); }
          first = false;
        }
      } }

    // ---- symbolit (piirtojärjestys ylhäältä alas, valkoinen täyttö piilottaa takana olevat viivat)
    const SYM = [];
    const S = {
      // rosoinen vuori: kylkiin pykäliä ja olkapäitä; hk kasvattaa vuoriston keskiosan huippuja
      mountain(cx, b, s, r, hk) { hk = hk || 1;
        const h = 19 * s * hk, w = 11 * s * (1 + (hk - 1) * .45), L = [cx - w, b], Pk = [cx + (r() - .5) * 3 * s, b - h], R = [cx + w, b], a = 1.7 * s * Math.sqrt(hk);
        // reunapisteet suoralta viivalta, vuorotellen ulos (olkapää) ja sisään (pykälä)
        const jag = (p, q, ts, sg) => ts.map((t, n) => { const k = (n % 2 ? -.7 : 1) * a * (.6 + r() * .8); return [p[0] + (q[0] - p[0]) * t + sg * k * .35, p[1] + (q[1] - p[1]) * t - k]; });
        const lp = jag(L, Pk, [.24, .4, .58, .78], -1), rp = jag(Pk, R, [.18, .36, .55, .76], 1);
        const kink = [Pk[0] + w * .14, b - h * .48], M = [Pk[0] + w * .32, b];
        const out = [L].concat(lp, [Pk], rp, [R]);
        // uomat vasemmalla rinteellä
        let gl = ''; for (const q of [lp[1], lp[3]]) gl += seg(q[0] + .6 * s, q[1] + .8 * s, q[0] + 2.2 * s, q[1] + h * .16);
        return white(P(out, true)) + el(hatchD([Pk].concat(rp, [R, M, kink]), spY), wT) + el(P([Pk, kink]) + gl, wT) + el(P(out)); },
      // kulmikas kivenlohkare, varjopuoli viivoitettu
      rock(x, b, s, r) { const w = (3 + r() * 1.5) * s, h = (3 + r() * 2) * s, c = [x + w * .05, b - h * .6];
        const p = [[x - w, b], [x - w * .8 - r() * s * .5, b - h * .55], [x - w * .25, b - h], [x + w * .35, b - h * (.8 + r() * .2)], [x + w, b - h * .35], [x + w * .85, b]];
        return white(P(p, true)) + el(hatchD([p[3], p[4], p[5], [x + w * .15, b], c], spY * .8), wT) + el(P([p[2], c, [x + w * .15, b]]), wT) + el(P(p, true)); },
      // talo päätykolmion puolelta: päätyseinä, varjoon jäävä sivuseinä ja katto
      house(x, b, s, r) { const fw = 3.2 * s, sw = 4.5 * s * (.8 + r() * .5), hw = 3.6 * s, rh = 3 * s, x0 = x - (fw + sw) / 2, x1 = x0 + fw, x2 = x1 + sw, xm = (x0 + x1) / 2, ry = b - hw - rh;
        const gable = [[x0, b], [x0, b - hw], [xm, ry], [x1, b - hw], [x1, b]], side = [[x1, b], [x1, b - hw], [x2, b - hw], [x2, b]], roof = [[xm, ry], [xm + sw, ry], [x2, b - hw], [x1, b - hw]];
        let rl = ''; for (let q = 1; q < 4; q++) { const t = q / 4; rl += seg(xm + (x1 - xm) * t + 1, ry + (b - hw - ry) * t, xm + sw + (x2 - xm - sw) * t - .3, ry + (b - hw - ry) * t); }
        const all = P(gable, true) + P(side, true) + P(roof, true), door = `M${f(xm - .7 * s)} ${f(b)}V${f(b - 1.9 * s)}H${f(xm + .7 * s)}V${f(b)}`;
        return el(seg(x0 - 1, b + .8, x2 + 2, b + .8), wT) + white(all) + el(hatchD(side, spY * .8), wT) + el(rl, wT) + el(all) + el(door, wT); },
      // linnan rauniot: sortunut torni ja muuri, jonka toisessa päässä vielä sakarat
      ruins(x, b, s, r) {
        const flip = r() < .5, tw = 2.6 * s, th = (8 + r() * 3) * s, tx = x - 4 * s;
        const tower = [[tx - tw, b], [tx - tw, b - th * .8], [tx - tw * .4, b - th], [tx - tw * .1, b - th * .86], [tx + tw * .35, b - th * .95], [tx + tw, b - th * .7], [tx + tw, b]];
        const wy = b - 4.2 * s, x0 = tx + tw, x1 = x + 6.5 * s, cw = 1.3 * s, wall = [[x0, b], [x0, wy - 1.2 * s]]; let xx = x0;
        while (xx + 2 * cw < x0 + (x1 - x0) * .55) { wall.push([xx + cw, wy - 1.2 * s], [xx + cw, wy], [xx + 2 * cw, wy], [xx + 2 * cw, wy - 1.2 * s]); xx += 2 * cw; }
        wall.push([xx + cw * .6, wy - .4 * s], [xx + cw * 1.3, wy + 1.3 * s], [xx + cw * 2, wy + .9 * s], [x1 - 1.2 * s, b - 1.6 * s], [x1, b - .8 * s], [x1, b]);
        let mas = ''; for (let q = 0; q < 4; q++) { const mx = x0 + 1 + r() * (xx - x0), my = b - 1 - r() * 2.6 * s; mas += seg(mx, my, mx + 1.6 * s, my); }
        let g = el(seg(tx - tw - 1.5, b + .8, x1 + 2, b + .8), wT) + white(P(wall, true)) + el(mas, wT) + el(P(wall, true));
        g += white(P(tower, true)) + el(hatchD(tower, spY * .8, 0, tx + tw * .2), wT) + el(P(tower, true)) + el(seg(tx - .4 * s, b - th * .58, tx - .4 * s, b - th * .42));
        for (let q = 0; q < 3; q++) g += S.rock(x1 + (q - .5) * 2.2 * s, b + .6, .3 + r() * .15, r);
        return flip ? `<g transform="translate(${f(2 * x)} 0) scale(-1 1)">${g}</g>` : g; },
      // luurankoluola: iso kallio pääkallon muodossa; silmäaukot ja suu ovat luolan suuaukkoja
      skull(cx, b, sc, r) {
        const U = 17 * sc, cy = b - U, Q = ([u, v]) => [cx + u * U, cy + v * U];
        // kallion ääriviiva: kallo, joka levenee alhaalla kivikasaksi; rosoinen kuin kalliossa
        const base = [[-1.3, 1], [-1.08, .74], [-.92, .46], [-1.02, .08], [-1.06, -.42], [-.83, -.92], [-.36, -1.2], [.3, -1.22], [.8, -.95], [1.06, -.42], [1.01, .08], [.9, .44], [1.06, .72], [1.32, 1]];
        const out = []; for (let n = 0; n < base.length; n++) { const p = base[n], q = base[(n + 1) % base.length]; out.push(p); if (n === base.length - 1) break;
          for (let k = 1; k < 3; k++) { const t = k / 3, dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, o = (r() - .5) * .09; out.push([p[0] + dx * t - dy / L * o, p[1] + dy * t + dx / L * o]); } }
        const poly = out.map(Q);
        // pienet lohkareet juurella
        let g = '';
        for (const [u, s2] of [[-1.42, .7], [-1.15, .45], [1.2, .5], [1.48, .6]]) g += S.rock(cx + u * U, b + 1, s2 * sc, r);
        // varjopuoli: oikea reuna ja sisäpuolella pyöreä raja kallon muotoa myötäillen
        const shade = out.filter(([u, v]) => u > .25 && !(v > .99 && u < 1.3)).map(Q).concat([[.58, 1], [.66, .72], [.76, .32], [.8, -.1], [.72, -.6], [.5, -1.02]].map(Q));
        g += white(P(poly, true)) + el(hatchD(shade, spY), wT) + el(P(poly, true));
        // halkeamat ja kerrokset kalliossa
        let cr = P([Q([-.1, -1.21]), Q([-.02, -1]), Q([-.16, -.84]), Q([-.06, -.66])]) + P([Q([.55, -1.06]), Q([.46, -.86]), Q([.52, -.74])]) + P([Q([-.98, -.2]), Q([-.82, -.26]), Q([-.76, -.12])]) + P([Q([-.98, .62]), Q([-.8, .66]), Q([-.7, .82])]) + P([Q([.94, .58]), Q([.78, .64])]);
        for (const [u, v, w] of [[-.55, -.78, .3], [-.68, -.58, .22], [.2, -.92, .26]]) cr += `M${pt(Q([u, v]))}Q${pt(Q([u + w / 2, v - .05]))} ${pt(Q([u + w, v]))}`;
        g += el(cr, wT);
        // silmäaukot: epäsäännölliset mustat luolansuut, poskiluun reunus alla
        for (const sg of [-1, 1]) { const ex = sg * .42, ey = -.16, e = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, rr = .85 + r() * .3; e.push(Q([ex + Math.cos(a) * .29 * rr, ey + Math.sin(a) * .24 * rr])); }
          g += el(P(e, true), wT, '#000') + el(`M${pt(Q([sg * .74, .2]))}Q${pt(Q([sg * .46, .34]))} ${pt(Q([sg * .18, .22]))}`, wT); }
        g += el(P([Q([0, .1]), Q([-.15, .42]), Q([-.02, .38]), Q([.13, .43])], true), wT, '#000');
        // suu: luolan suuaukko maan tasolla, yläreunasta roikkuu kivihampaita
        const m = [Q([-.44, 1]), Q([-.46, .74])];
        for (let k = 0; k <= 12; k++) { const t = k / 12, u = -.44 + .88 * t, v = .58 + .17 * (2 * t - 1) ** 2; m.push(Q([u, v])); if (k % 2 && k < 12) m.push(Q([u + .035, v + .1 + r() * .12]), Q([u + .07, v + .01])); }
        m.push(Q([.46, .74]), Q([.44, 1]));
        g += el(P(m, true), wT, '#000') + el(seg(cx - U * 1.55, b + .6, cx + U * 1.6, b + .6), wT);
        return g; },
      // tulivuori: musta kartio, valkoiset uomat ja kraaterista nouseva savu
      volcano(cx, b, sc, r, puffs) {
        const wv = 19 * sc, hv = 23 * sc, rw = 4.6 * sc, L = [cx - wv, b], R = [cx + wv, b], cl = [cx - rw, b - hv], cr = [cx + rw, b - hv + .8 * sc];
        const side = (a, c, n) => { const o = []; for (let q = 1; q < n; q++) { const t = q / n, cc = Math.sin(Math.PI * t) * 2.4 * sc; o.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + cc + (r() - .5) * 1.4 * sc]); } return o; };
        const cone = [L].concat(side(L, cl, 6), [cl, cr], side(cr, R, 6), [R]);
        let g = '';
        for (let q = 0; q < 4; q++) g += S.rock(cx + (q < 2 ? -1 : 1) * wv * (.85 + (q % 2) * .3), b + 1 + (q % 2), .35 * sc, r);
        g += el(P(cone, true), wM, '#000');
        let gu = ''; for (let k = -3; k <= 3; k++) { const x0 = cx + k / 3 * rw * .85, y0 = b - hv + 2 * sc, x1 = cx + k / 3 * wv * .78 + (r() - .5) * 3 * sc, y1 = b - (.08 + r() * .3) * hv;
          gu += `M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2 + (r() - .5) * 4 * sc)} ${f((y0 + y1) / 2)} ${f(x1)} ${f(y1)}`; }
        g += `<path d="${gu}" fill="none" stroke="#fff" stroke-width="${f(wT)}"/>`;
        const kx = cx, ky = b - hv + .4 * sc;
        g += `<ellipse cx="${f(kx)}" cy="${f(ky)}" rx="${f(rw * 1.05)}" ry="${f(1.7 * sc)}" fill="#000" stroke="#000" stroke-width="${f(wM)}"/><path d="M${f(kx - rw * .85)} ${f(ky + .3 * sc)}Q${f(kx)} ${f(ky + 1.6 * sc)} ${f(kx + rw * .85)} ${f(ky + .3 * sc)}" fill="none" stroke="#fff" stroke-width="${f(wT)}"/>`;
        // savu: kasvavat pilvet tuulen mukana; alimmat piirretään viimeisinä päälle
        const sm = []; let px = cx, py = ky - 1 * sc;
        for (let k = 0; k < (puffs || 6); k++) { const rr = (2.2 + k * .8) * sc * (.9 + r() * .25); py -= k ? rr * .95 : rr * .7; px += (k ? 1.4 + k * .5 : .3) * sc + (r() - .5) * 1.4 * sc; sm.push([px, py, rr]); }
        for (let k = sm.length - 1; k >= 0; k--) { const [x, y, rr] = sm[k], lobes = [[x, y, rr], [x - rr * .75, y + rr * .3, rr * .55], [x + rr * .7, y + rr * .35, rr * .5]];
          for (const [lx, ly, lr] of lobes) { const pg = ngon(lx, ly, lr, 18); g += `<circle cx="${f(lx)}" cy="${f(ly)}" r="${f(lr)}" fill="#fff" stroke="#000" stroke-width="${f(wT * 1.3)}"/>` + el(hatchD(pg, spY, 0, lx + lr * .3), wT); }
          g += el(`M${f(x - rr * .5)} ${f(y + rr * .15)}A${f(rr * .45)} ${f(rr * .45)} 0 0 1 ${f(x + rr * .1)} ${f(y - rr * .3)}`, wT); }
        return g; },
      hill(cx, b, s) { const a = [cx - 9.5 * s, b], c1 = [cx - 5 * s, b - 9 * s], m = [cx + 1 * s, b - 7 * s], c2 = [cx + 6.5 * s, b - 6.2 * s], e = [cx + 9.5 * s, b];
        const d = `M${pt(a)}Q${pt(c1)} ${pt(m)}Q${pt(c2)} ${pt(e)}`; const right = quadPts(m, c2, e, 8).concat([[cx + 2 * s, b]]);
        return white(d + 'Z') + el(hatchD(right, spY), wT) + el(d); },
      conifer(x, b, s) { const h = 12 * s, w = 4.4 * s, top = [x, b - h], r = [x + w, b - 2 * s], l = [x - w, b - 2 * s], mr = [x + w * .62, b - h * .55], ml = [x - w * .62, b - h * .55];
        let g = ''; for (let n = 0; n < 2; n++) g += seg(x + 1, b + .5 + n * 2, x + w * (1.7 - n * .5), b + .5 + n * 2);
        const tri = [top, mr, [x + w * .35, b - h * .55], r, l, [x - w * .35, b - h * .55], ml];
        return el(g, wT) + white(P(tri, true)) + el(hatchD([top, mr, [x + w * .35, b - h * .55], r, [x + .4, b - 2 * s]], spY, .6), wT) + el(P(tri, true) + seg(x, b - 2 * s, x, b)); },
      deciduous(x, b, s, r) { const R = 4.8 * s, cy = b - 3.6 * s - R, n = 8, p = [];
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, q = R * (.84 + r() * .26); p.push([x + Math.cos(a) * q, cy + Math.sin(a) * q * .9]); }
        let d = 'M' + pt(p[0]), poly = [];
        for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, ox = mx - x, oy = my - cy, L = Math.hypot(ox, oy) || 1, bulge = R * .38, cp = [mx + ox / L * bulge, my + oy / L * bulge]; d += 'Q' + pt(cp) + ' ' + pt(c); poly = poly.concat(quadPts(a, cp, c, 4).slice(0, 4)); }
        let g = ''; for (let i = 0; i < 2; i++) g += seg(x + 1, b + .5 + i * 2, x + R * (1.5 - i * .5), b + .5 + i * 2);
        const trunk = `M${f(x - .9 * s)} ${f(b)}Q${f(x - .5 * s)} ${f(cy + R * .5)} ${f(x - .3 * s)} ${f(cy + R * .3)}M${f(x + .9 * s)} ${f(b)}Q${f(x + .5 * s)} ${f(cy + R * .5)} ${f(x + .3 * s)} ${f(cy + R * .3)}`;
        return el(g, wT) + el(trunk) + white(d + 'Z') + el(hatchD(poly, spY, .6, x + R * .1), wT) + el(d + 'Z'); },
      shrubs(x, b, s, r) { const w = 3.3 * s, h = 3 * s; let d = `M${f(x - w * 1.5)} ${f(b)}`, poly = [[x - w * 1.5, b]];
        for (let i = 0; i < 3; i++) { const x0 = x - w * 1.5 + i * w, x1 = x0 + w, hh = h * (.75 + r() * .45), cp = [(x0 + x1) / 2, b - hh * 1.5]; d += `Q${pt(cp)} ${f(x1)} ${f(b - (i < 2 ? h * .25 : 0))}`; poly = poly.concat(quadPts([x0, b], cp, [x1, b], 5).slice(1)); }
        return white(d + 'Z') + el(seg(x - w * .5, b + 1.2, x + w * 1.9, b + 1.2), wT) + el(hatchD(poly, spY, .3, x + w * .6), wT) + el(d); },
      palm(x, b, s, r) {
        const lean = (r() < .5 ? -1 : 1) * (2.5 + r() * 2.5) * s, h = 16 * s, top = [x + lean, b - h], c = [x + lean * .1, b - h * .55];
        const tw = .9 * s, sideL = `M${f(x - tw)} ${f(b)}Q${f(c[0] - tw * .8)} ${f(c[1])} ${f(top[0] - tw * .5)} ${f(top[1])}`, sideR = `M${f(x + tw)} ${f(b)}Q${f(c[0] + tw * .8)} ${f(c[1])} ${f(top[0] + tw * .5)} ${f(top[1])}`;
        const spine = quadPts([x, b], c, top, 10); let rings = '';
        for (let i = 2; i < 10; i += 2) { const [px, py] = spine[i], w = tw * (1 - i / 20); rings += `M${f(px - w)} ${f(py + .5)}Q${f(px)} ${f(py + 1.3)} ${f(px + w)} ${f(py + .5)}`; }
        let g = el(seg(x - 1, b + 1, x + 9 * s, b + 1) + seg(x + 2, b + 3, x + 6 * s, b + 3), wT);
        g += white(`M${f(x - tw)} ${f(b)}Q${f(c[0] - tw * .8)} ${f(c[1])} ${f(top[0] - tw * .5)} ${f(top[1])}L${f(top[0] + tw * .5)} ${f(top[1])}Q${f(c[0] + tw * .8)} ${f(c[1])} ${f(x + tw)} ${f(b)}Z`) + el(sideL + sideR) + el(rings, wT);
        const angs = [-165, -125, -90 + 20 * (r() - .5), -55, -15];
        const fronds = angs.map(ang => { const a = ang * Math.PI / 180, L = (8.5 + r() * 3) * s, dx = Math.cos(a), dy = Math.sin(a);
          const tip = [top[0] + dx * L, top[1] + dy * L * .35 + L * .6], cp = [top[0] + dx * L * .6, top[1] + dy * L * .5 - L * .3];
          return { tip, cp, L }; }).sort((u, v) => u.tip[1] - v.tip[1]);
        for (const { tip, cp, L } of fronds) {
          const sp = quadPts(top, cp, tip, 12), up = [], dn = [];
          for (let i = 0; i <= 12; i++) { const t = i / 12, a = sp[Math.max(0, i - 1)], c2 = sp[Math.min(12, i + 1)], tx = c2[0] - a[0], ty = c2[1] - a[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, w = 1.9 * s * Math.sin(Math.PI * Math.min(1, t * 1.15)) + .1;
            up.push([sp[i][0] + nx * w, sp[i][1] + ny * w]); dn.push([sp[i][0] - nx * w, sp[i][1] - ny * w]); }
          let lf = ''; for (let i = 2; i < 12; i += 2) { const t = i / 12, back = 1.1 * s; const tx = sp[i + 1][0] - sp[i - 1][0], ty = sp[i + 1][1] - sp[i - 1][1], tl = Math.hypot(tx, ty) || 1;
            for (const q of [up[i], dn[i]]) lf += seg(sp[i][0], sp[i][1], q[0] - tx / tl * back * (1 - t * .5), q[1] - ty / tl * back * (1 - t * .5)); }
          g += white(smoothD(up.concat(dn.reverse()), true)) + el(`M${pt(top)}Q${pt(cp)} ${pt(tip)}`) + el(lf, wT);
        }
        for (const [ox, oy] of [[-1.1, 1.2], [1, 1.4], [0, 2.2]]) g += `<circle cx="${f(top[0] + ox * s)}" cy="${f(top[1] + oy * s)}" r="${f(1 * s)}" fill="#fff" stroke="#000" stroke-width="${f(wT)}"/>`;
        return g; },
      // suomerkki: vaakaviiva ja sen yllä kolme lyhyttä tupasta
      marsh(x, b, s) { const w = 3.4 * s; return el(seg(x - w, b, x + w, b) + seg(x - w * .45, b - .3, x - w * .7, b - 2.4 * s) + seg(x, b - .3, x, b - 2.9 * s) + seg(x + w * .45, b - .3, x + w * .7, b - 2.4 * s), wT); },
      // kaislikko: hoikat korret, osalla nuijamainen tähkä
      reeds(x, b, s, r) { s *= 1.25; let d = '', g = ''; const n = 3 + Math.floor(r() * 3);
        for (let q = 0; q < n; q++) { const x0 = x + (q - (n - 1) / 2) * 1.5 * s, h = (5 + r() * 3.5) * s, lean = (r() - .5) * 1.6 * s; d += `M${f(x0)} ${f(b)}Q${f(x0 + lean * .3)} ${f(b - h * .6)} ${f(x0 + lean)} ${f(b - h)}`;
          if (r() < .45) g += `<ellipse cx="${f(x0 + lean * .9)}" cy="${f(b - h * .82)}" rx="${f(.55 * s)}" ry="${f(1.4 * s)}" fill="#000"/>`; }
        return el(seg(x - 3 * s, b + .4, x + 3 * s, b + .4), wT) + el(d, wT) + g; },
      // lumi: harva kuusisakarainen tähti
      snow(x, y, s) { const R = 1.6 * s; let d = ''; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; d += seg(x - Math.cos(a) * R, y - Math.sin(a) * R, x + Math.cos(a) * R, y + Math.sin(a) * R); } return el(d, wT); },
      // jää: rosoinen halkeama
      ice(x0, y0, r) { const p = [[x0 + 1 + r() * 4, y0 + 2 + r() * 4]]; for (let k = 0; k < 3; k++) { const q = p[p.length - 1]; p.push([q[0] + 3 + r() * 3, q[1] + (r() - .3) * 5]); } return el(P(p), wT); },
      // laava: aaltoilevat valumat
      lava(x0, y0, r) { let d = ''; for (let k = 0; k < 2; k++) { const y = y0 + 4 + k * 6 + r() * 2, xa = x0 + 1 + r() * 3; d += `M${f(xa)} ${f(y)}q2.2 -2.2 4.4 0t4.4 0t4.4 0`; } return el(d, wM); },
      treasure(x, y) { return el([-.7, .7].map(oo => seg(x - 5 + oo, y - 5, x + 5 + oo, y + 5) + seg(x + 5 + oo, y - 5, x - 5 + oo, y + 5)).join('')); },
    };
    function tentacle(bx, by, a0, len, w0, curl, ph, club, sc) {
      const N = 18, pts = []; let x = bx, y = by;
      for (let i = 0; i <= N; i++) { const s = i / N, a = a0 + curl * s * s * 2.6 + .32 * Math.sin(1.1 + ph + s * 3.2) * s; const w = club ? (s < .7 ? w0 * (.55 - .2 * s) : w0 * (.9 * Math.sin((s - .7) / .3 * Math.PI) + .15)) : w0 * Math.pow(1 - s, .85) + .35; pts.push([x, y, a, w, s]); x += Math.cos(a) * len / N; y += Math.sin(a) * len / N; }
      const Lf = [], Rt = []; for (const [x2, y2, a, w] of pts) { const nx = -Math.sin(a), ny = Math.cos(a); Lf.push([x2 + nx * w, y2 + ny * w]); Rt.push([x2 - nx * w, y2 - ny * w]); }
      let g = shape(smoothD(Lf.concat(Rt.reverse()), true), wM / sc); const sg = curl > 0 ? 1 : -1; let d = '';
      for (let i = 1; i < N; i++) { const [x2, y2, a, w, s] = pts[i]; if (club && s < .7) continue; const nx = -Math.sin(a) * sg, ny = Math.cos(a) * sg, rr = Math.max(.7, w * .3); d += `M${f(x2 + nx * w * .5 + rr)} ${f(y2 + ny * w * .5)}a${f(rr)} ${f(rr)} 0 1 0 ${f(-2 * rr)} 0a${f(rr)} ${f(rr)} 0 1 0 ${f(2 * rr)} 0`; }
      return g + el(d, wT / sc);
    }
    // kraken: jättikalmari, jonka vesirajan alapuoli on rajattu pois; (cx, cy) on vesiraja
    function krakenAt(cx, cy, kn) {
      const KS = 1.25, wl = x => 352 + (((x / 4) | 0) % 2 ? 1 : -1) * .8;
      const clip = [[470, 170], [646, 170]]; for (let x = 646; x >= 470; x -= 8) clip.push([x, wl(x)]);
      let g = `<clipPath id="kclip${kn}"><path d="${P(clip, true)}"/></clipPath><g transform="translate(${f(cx)} ${f(cy)}) scale(${KS}) translate(-558 -352)"><g clip-path="url(#kclip${kn})">`;
      g += tentacle(540, 354, -2.25, 72, 6, -1.1, 0, false, KS) + tentacle(574, 354, -.95, 62, 6, 1.1, 1, false, KS) + tentacle(548, 356, -1.85, 92, 5, -.7, 2, true, KS) + tentacle(566, 356, -1.3, 88, 5, .8, 3, true, KS);
      const bx = 558, by = 356, tx = 582, ty = 262, ax = tx - bx, ay = ty - by, L = Math.hypot(ax, ay), ux = ax / L, uy = ay / L, nx = -uy, ny = ux, at = (s, oo) => [bx + ax * s + nx * oo, by + ay * s + ny * oo];
      g += shape(P([at(.68, -8), at(.82, -17), [tx, ty], at(.82, 17), at(.68, 8)], true), wM / KS) + el(P([at(.68, 0), [tx, ty]]), wT / KS);
      const sd = [[0, 17], [.2, 20.5], [.4, 19], [.6, 14], [.8, 7]], ml = sd.map(([s, oo]) => at(s, -oo)), mr = sd.map(([s, oo]) => at(s, oo)).reverse();
      g += shape(smoothD(ml.concat([[tx, ty]], mr), true), wM / KS);
      let d = ''; for (let s = .16; s < .8; s += .06) { const w = 20 * (1 - s * .85); d += P([at(s, w * .3), at(s - .03, w * .95)]); } g += el(d, wT / KS);
      d = ''; for (const [s, oo, rr] of [[.3, -6, 2], [.45, -9, 1.5], [.55, -3, 1.7], [.38, 2, 1.3], [.62, -7, 1.2]]) { const c = at(s, oo); d += `M${f(c[0] + rr)} ${f(c[1])}a${f(rr)} ${f(rr)} 0 1 0 ${f(-2 * rr)} 0a${f(rr)} ${f(rr)} 0 1 0 ${f(2 * rr)} 0`; } g += el(d, wT / KS);
      const e = at(.11, -9);
      g += `<ellipse cx="${f(e[0])}" cy="${f(e[1])}" rx="6.5" ry="5" transform="rotate(${f(Math.atan2(uy, ux) * 180 / Math.PI)} ${f(e[0])} ${f(e[1])})" fill="#fff" stroke="#000" stroke-width="${f(wM / KS)}"/><circle cx="${f(e[0])}" cy="${f(e[1])}" r="2.8" fill="#000"/><circle cx="${f(e[0] - 1)}" cy="${f(e[1] - 1)}" r=".8" fill="#fff"/>`;
      g += tentacle(528, 357, -2.9, 58, 7, 1.5, 4, false, KS) + tentacle(586, 357, -.25, 48, 7, -1.5, 5, false, KS) + tentacle(552, 358, -2.2, 40, 6.5, 1.7, 6, false, KS);
      g += '</g>';
      d = ''; for (let x = 486; x < 632; x += 13) d += `M${f(x)} ${f(wl(x) + 6)}Q${f(x + 4)} ${f(wl(x) + 2.5)} ${f(x + 8)} ${f(wl(x) + 6)}`;
      g += el(smoothD(Array.from({ length: 21 }, (_, q) => [478 + q * 8.2, wl(478 + q * 8.2)]), false), wM / KS) + el(d, wT / KS) + '</g>';
      return g;
    }
    // ---- symbolin vienti (Kuvasto): yksi symboli origoon kartan yksiköissä
    if (o.symbolOnly) {
      const r = rng(1), k = o.symbolOnly, X = {
        conifer: [() => S.conifer(0, 0, 1), [-12, -26, 24, 30]], deciduous: [() => S.deciduous(0, 0, 1, r), [-12, -26, 24, 30]], shrubs: [() => S.shrubs(0, 0, 1, r), [-12, -14, 26, 18]],
        palm: [() => S.palm(0, 0, 1, r), [-16, -24, 32, 28]], mountain: [() => S.mountain(0, 0, 1, r, 1), [-14, -24, 28, 28]], hill: [() => S.hill(0, 0, 1), [-12, -12, 24, 16]], fell: [() => S.hill(0, 0, 1), [-12, -12, 24, 16]],
        building: [() => S.house(0, 0, 1, r), [-12, -14, 26, 18]], ruins: [() => S.ruins(0, 0, 1, r), [-12, -16, 26, 20]], skullcave: [() => S.skull(0, 0, 1, r), [-30, -40, 60, 44]],
        volcano: [() => S.volcano(0, 0, 1, r), [-26, -76, 64, 82]], treasure: [() => S.treasure(0, -5), [-8, -12, 16, 16]], stones: [() => S.rock(0, 0, 1, r), [-6, -8, 12, 10]],
        marsh: [() => S.marsh(0, 0, 1), [-6, -5, 12, 7]], reeds: [() => S.reeds(0, 0, 1, r), [-8, -14, 16, 16]], snow: [() => S.snow(0, -3, 1), [-4, -7, 8, 8]],
        kraken: [() => krakenAt(0, 0, 'x'), [-112, -232, 224, 244]],
      }[k];
      if (!X) return null;
      return { body: X[0](), vb: X[1] };
    }
    // vuoriston syvyys: etäisyys (ruutuina) lähimpään muuhun kuin vuoriruutuun; keskellä korkeammat huiput
    const MD = T.map(row => row.map(t => t === 'mountain' ? 99 : 0));
    for (let it = 0; it < 12; it++) { let ch = false; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (!MD[j][i]) continue; let m = 99; for (const [a, c] of N8) { const x = i + a, y = j + c; m = Math.min(m, x < 0 || y < 0 || x >= W || y >= H ? 0 : MD[y][x]); } if (m + 1 < MD[j][i]) { MD[j][i] = m + 1; ch = true; } } if (!ch) break; }
    // koristeet (tulivuori, luurankoluola): yksi kuva yhtenäistä aluetta kohden, koko alueen mukaan
    const decorBox = [], underDecor = (x, y) => decorBox.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
    { const seen = new Set();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = T[j][i]; if ((t !== 'volcano' && t !== 'skullcave') || seen.has(j * W + i) || OV[(doc.grid[j] || '')[i]]) continue;
        const st = [[i, j]], cells = []; seen.add(j * W + i);
        while (st.length) { const [a, c] = st.pop(); cells.push([a, c]); for (const [da, dc] of N8) { const x = a + da, y = c + dc; if (x >= 0 && y >= 0 && x < W && y < H && T[y][x] === t && !seen.has(y * W + x)) { seen.add(y * W + x); st.push([x, y]); } } }
        let sx = 0, my = 0; for (const [a, c] of cells) { sx += a; my = Math.max(my, c); }
        const cx = (sx / cells.length + .5) * CS, b = (my + 1) * CS - 3, r = rng(h32(i, j, 78)), n = Math.sqrt(cells.length);
        const sc = t === 'volcano' ? Math.max(.8, Math.min(2.4, n * .75)) : Math.max(1, Math.min(2.4, n * .85));
        decorBox.push(t === 'volcano' ? [cx - 19 * sc, b - 25 * sc, cx + 19 * sc, b + 4] : [cx - 1.4 * 17 * sc, b - 2.3 * 17 * sc, cx + 1.4 * 17 * sc, b + 4]);
        SYM.push([b, t === 'volcano' ? S.volcano(cx, b, sc, r) : S.skull(cx, b, sc, r)]); } }
    // kuvat koko alueen kokoisina (scale area): yksi kuva yhtenäistä aluetta kohden kuten tulivuori
    { const seen = new Set();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const ch = (doc.grid[j] || '')[i], ov = OV[ch]; if (!ov || ov.scale !== 'area' || seen.has(j * W + i)) continue;
        const st = [[i, j]], cells = []; seen.add(j * W + i);
        while (st.length) { const [a, c] = st.pop(); cells.push([a, c]); for (const [da, dc] of N8) { const x = a + da, y = c + dc; if (x >= 0 && y >= 0 && x < W && y < H && (doc.grid[y] || '')[x] === ch && !seen.has(y * W + x)) { seen.add(y * W + x); st.push([x, y]); } } }
        let sx = 0, my = 0; for (const [a, c] of cells) { sx += a; my = Math.max(my, c); }
        const r = rng(h32(i, j, 79)), cx = (sx / cells.length + .5) * CS, b = (my + 1) * CS - 3, sc = Math.max(.8, Math.min(2.4, Math.sqrt(cells.length) * .75));
        SYM.push([b, SH.place(ov.paths[Math.floor(r() * ov.paths.length)], cx, b, sc, ov.anchor)]); } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = T[j][i], cx = (i + .5) * CS, b = (j + 1) * CS - 2, r = rng(h32(i, j, 77));
      { const ov = OV[(doc.grid[j] || '')[i]]; if (ov) { if (ov.scale !== 'area') { const n = ov.density; for (let q = 0; q < n; q++) { const x = cx + (n > 1 ? (r() - .5) * 12 : (r() - .5) * 3), y = n > 1 ? (j + .35) * CS + r() * CS * .7 : b; SYM.push([y, SH.place(ov.paths[Math.floor(r() * ov.paths.length)], x, y, .85 + r() * .3, ov.anchor)]); } } continue; } }
      if (t === 'mountain') { const hk = 1 + .3 * Math.min(3, MD[j][i] - 1), s = .75 + r() * .6, x = cx + (r() - .5) * 5, y = b + (r() - .5) * 3; SYM.push([y, S.mountain(x, y, s, r, hk)]); if (hk === 1 && r() < .35) { const y2 = b + 3; SYM.push([y2, S.mountain(cx + (r() < .5 ? -7 : 7), y2, .45 + r() * .25, r)]); } }
      else if (t === 'cliff') {
        // jyrkänne vesirajaa vasten: rosoinen yläreuna ja pystyviivoitus rantaan asti
        let top = '', hc = ''; const x0 = i * CS, y0 = j * CS, dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([a, c]) => !land(i + a, j + c));
        for (const [a, c] of dirs) {
          const at = (t2, ins) => a ? [(a > 0 ? x0 + CS : x0) - a * ins, y0 + t2 * CS] : [x0 + t2 * CS, (c > 0 ? y0 + CS : y0) - c * ins];
          const n = 5, tp = []; for (let q = 0; q <= n; q++) tp.push(at(q / n, q === 0 || q === n ? 5.5 : 5.5 + (q % 2 ? 1.8 : -.7) * (.6 + r() * .8)));
          top += P(tp);
          for (let q = 0; q < 2 * n; q++) { const t2 = (q + .2 + r() * .6) / (2 * n), s0 = at(t2, 1.2), s1 = at(t2, 3.6 + r() * 1.6); hc += seg(s0[0], s0[1], s1[0], s1[1]); }
        }
        SYM.push([y0 + 1, el(hc, wT) + el(top)]);
        const nr = dirs.length ? (r() < .5 ? 1 : 0) : 2; for (let q = 0; q < nr; q++) { const y = (j + .55) * CS + r() * 4; SYM.push([y, S.rock(cx + (r() - .5) * 8, y, .7 + r() * .4, r)]); }
      }
      else if (t === 'beach') { let d = ''; const n = 12 + Math.floor(r() * 6); for (let q = 0; q < n; q++) d += `M${f(i * CS + 1 + r() * (CS - 2))} ${f(j * CS + 1 + r() * (CS - 2))}h.01`; SYM.push([j * CS, el(d, Math.max(wT * 1.9, .9))]); }
      else if (t === 'building') { const n = r() < .55 ? 2 : 1; for (let q = 0; q < n; q++) { const y = (j + .45) * CS + r() * CS * .45; SYM.push([y, S.house(cx + (n > 1 ? (q ? 3.5 : -3.5) : 0) + (r() - .5) * 3, y, .75 + r() * .3, r)]); } }
      else if (t === 'ruins') { const y = b - 1 + (r() - .5) * 2; SYM.push([y, S.ruins(cx + (r() - .5) * 3, y, .8 + r() * .3, r)]); }
      else if (t === 'hill') { const y = b - 2 + (r() - .5) * 3; SYM.push([y, S.hill(cx + (r() - .5) * 4, y, .7 + r() * .5)]); }
      else if (t === 'conifer') { const n = 1 + Math.floor(r() * 3); for (let q = 0; q < n; q++) { const y = (j + .35) * CS + r() * CS * .7; SYM.push([y, S.conifer(cx + (r() - .5) * 12, y, .6 + r() * .7)]); } }
      else if (t === 'deciduous') { const n = 1 + Math.floor(r() * 2.4); for (let q = 0; q < n; q++) { const x = cx + (r() - .5) * 11, y = (j + .4) * CS + r() * CS * .6; SYM.push([y, r() < .2 ? S.conifer(x, y, .6 + r() * .4) : S.deciduous(x, y, .7 + r() * .5, r)]); } }
      else if (t === 'shrubs') { const n = 3 + Math.floor(r() * 3); for (let q = 0; q < n; q++) { const y = (j + .3) * CS + r() * CS * .75; SYM.push([y, S.shrubs(cx + (r() - .5) * 13, y, .6 + r() * .55, r)]); } }
      else if (t === 'palm') { const n = r() < .4 ? 2 : 1; for (let q = 0; q < n; q++) { const y = (j + .55) * CS + r() * CS * .4; SYM.push([y, S.palm(cx + (r() - .5) * 10, y, .9 + r() * .35, r)]); } }
      else if (t === 'grass' && r() < .12 && !underDecor(cx, b)) { let nb = 0; for (const [a, c] of N8) if (land(i + a, j + c)) nb++; if (nb > 4) { const x = cx + (r() - .5) * 8; SYM.push([b, el(`M${f(x - 2.5)} ${f(b - 4)}Q${f(x - 1.5)} ${f(b - 2)} ${f(x - .5)} ${f(b - .5)}M${f(x)} ${f(b - 5)}L${f(x)} ${f(b - .5)}M${f(x + 2.5)} ${f(b - 4)}Q${f(x + 1.5)} ${f(b - 2)} ${f(x + .5)} ${f(b - .5)}`, wT)]); } }
      else if (t === 'treasure') SYM.push([(j + .5) * CS + 6, S.treasure(cx, (j + .5) * CS)]);
      else if (t === 'marsh') { const n = 1 + Math.floor(r() * 2); for (let q = 0; q < n; q++) { const y = (j + .4) * CS + r() * CS * .5; SYM.push([y, S.marsh(cx + (r() - .5) * 9, y, .7 + r() * .3)]); } }
      else if (t === 'reeds') { const y = (j + .6) * CS + r() * CS * .3; SYM.push([y, S.reeds(cx + (r() - .5) * 6, y, .7 + r() * .3, r)]); }
      else if (t === 'snow') { if (r() < .5) { const y = (j + .3) * CS + r() * CS * .5; SYM.push([y, S.snow(cx + (r() - .5) * 9, y, .8 + r() * .4)]); } }
      else if (t === 'ice') SYM.push([j * CS, S.ice(i * CS, j * CS, r)]);
      else if (t === 'fell') { const y = b - 1 + (r() - .5) * 3; SYM.push([y, S.hill(cx + (r() - .5) * 3, y, .9 + r() * .4)]); }
      else if (t === 'stones') { const n = 2 + Math.floor(r() * 2); for (let q = 0; q < n; q++) { const y = (j + .4) * CS + r() * CS * .55; SYM.push([y, S.rock(cx + (r() - .5) * 11, y, .4 + r() * .3, r)]); } }
      else if (t === 'lava') SYM.push([j * CS, S.lava(i * CS, j * CS, r)]);
      else if (t === 'ash') { let d = ''; const n = 6 + Math.floor(r() * 4); for (let q = 0; q < n; q++) d += `M${f(i * CS + 1 + r() * (CS - 2))} ${f(j * CS + 1 + r() * (CS - 2))}h.01`; SYM.push([j * CS, el(d, Math.max(wT * 2.4, 1.1))]); }
    }
    SYM.sort((a, b) => a[0] - b[0]).forEach(s => out.push(s[1]));

    // ---- kraken (piirto alla, krakenAt)
    let kn = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (T[j][i] === 'kraken' && !OV[(doc.grid[j] || '')[i]]) { out.push(krakenAt((i + .5) * CS, (j + .9) * CS, kn)); kn++; }

    // ---- alueiden nimet: sijoitus tyylisääntöjen mukaan, törmäyksiä vältellen
    const txt = (s, x, y, size, oo) => font.text(s, x, y, size, Object.assign({ w: wM, halo: wM * 4 + 1.5 }, oo || {}));
    const placed = [];
    if (LG) placed.push({ x0: LG.x, y0: LG.y, x1: LG.x + LG.w, y1: LG.y + LG.h });
    if (CP) placed.push({ x0: CP.x - CP.r, y0: CP.y - CP.r - 14, x1: CP.x + CP.r, y1: CP.y + CP.r });
    const titleW = doc.title ? font.textPath(doc.title, 0, 0, 14, 5, 'l').w : 0, titleX = Math.max(1.6 * CS + titleW / 2, Math.min(MW / 2, (CP ? CP.x - CP.r - 2 * CS : MW) - titleW / 2));
    if (o.title && doc.title) placed.push({ x0: titleX - titleW / 2, y0: MH - 2.3 * CS - 3, x1: titleX + titleW / 2, y1: MH - 2.3 * CS + 17 });
    const AM = areasM.model(doc), labelsOut = [], outlines = [];
    const busy = { fell: 1, reeds: 1, stones: 1, marsh: 1, mountain: 3, conifer: 1, deciduous: 1, palm: 1, treasure: 4, kraken: 4, hill: 1, river: 1, cliff: 1, building: 2, ruins: 2, skullcave: 4, volcano: 4 };
    for (const name of AM.order.slice().sort((a, b) => AM.byName[a].level - AM.byName[b].level || AM.byName[b].size - AM.byName[a].size)) {
      const A = AM.byName[name]; if (!A.size) continue;
      const st = areasM.styleFor(doc, AM, name);
      if (st.outline) { let d = ''; for (const c of A.cells) { const x = c % W, y = (c / W) | 0, X = x * CS, Y = y * CS, has = (i, j) => i >= 0 && j >= 0 && i < W && j < H && A.cells.has(j * W + i);
          if (!has(x, y - 1)) d += seg(X, Y, X + CS, Y); if (!has(x, y + 1)) d += seg(X, Y + CS, X + CS, Y + CS); if (!has(x - 1, y)) d += seg(X, Y, X, Y + CS); if (!has(x + 1, y)) d += seg(X + CS, Y, X + CS, Y + CS); }
        outlines.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="${f(wT)}" stroke-dasharray="${f(wT * .1)} ${f(mm(1.2))}"/>`); }
      if (st.hide) continue;
      const text = areasM.displayName(doc, name), size = st.size || 10, gap = st.spacing === 'wide' ? size * .75 : size * .35, tw = font.textPath(text, 0, 0, size, gap, 'l').w;
      let landN = 0; for (const c of A.cells) if (land(c % W, (c / W) | 0)) landN++;
      const place = st.at ? 'at' : (st.place || (landN > A.size * .25 ? 'land' : 'water'));
      let anchor;
      if (place === 'at') anchor = [st.at[0] + .5, st.at[1] + .5];
      else if (place === 'center') anchor = [A.bbox.x + A.bbox.w / 2, A.bbox.y + A.bbox.h / 2];
      else {
        const want = place === 'land'; let sx = 0, sy = 0, n = 0; for (const c of A.cells) { const x = c % W, y = (c / W) | 0; if (land(x, y) === want) { sx += x; sy += y; n++; } }
        if (!n) anchor = [A.bbox.x + A.bbox.w / 2, A.bbox.y + A.bbox.h / 2];
        else if (want) { const cx = sx / n, cy = sy / n; let best = null, bd = 1e9; for (const c of A.cells) { const x = c % W, y = (c / W) | 0; if (!land(x, y)) continue; const dd = Math.hypot(x - cx, y - cy); if (dd < bd) { bd = dd; best = [x + .5, y + .5]; } } anchor = best; }
        else { let best = null, bd = -1; for (const c of A.cells) { const x = c % W, y = (c / W) | 0; if (land(x, y)) continue; const dd = D[y][x] - Math.hypot(x + .5 - (A.bbox.x + A.bbox.w / 2), y + .5 - (A.bbox.y + A.bbox.h / 2)) * .05; if (dd > bd) { bd = dd; best = [x + .5, y + .5]; } } anchor = best; }
      }
      const offs = place === 'at' ? [[0, 0]] : [[0, 0], [0, .9], [0, -.9], [1.2, 0], [-1.2, 0], [0, 1.8], [0, -1.8], [2.4, 0], [-2.4, 0], [1.2, .9], [-1.2, .9], [1.2, -.9], [-1.2, -.9], [0, 2.7], [0, -2.7]];
      let best = null, bs = 1e18;
      for (const [ox, oy] of offs) {
        const cx = (anchor[0] + ox) * CS, cy = (anchor[1] + oy) * CS, b = { x0: cx - tw / 2 - 3, y0: cy - size / 2 - 3, x1: cx + tw / 2 + 3, y1: cy + size / 2 + 3 };
        let sc = Math.hypot(ox, oy) * 2;
        for (const p of placed) { const ix = Math.min(b.x1, p.x1) - Math.max(b.x0, p.x0), iy = Math.min(b.y1, p.y1) - Math.max(b.y0, p.y0); if (ix > 0 && iy > 0) sc += 1000 + ix * iy; }
        if (b.x0 < 0 || b.y0 < 0 || b.x1 > MW || b.y1 > MH) sc += 500;
        for (let y = Math.floor(b.y0 / CS); y <= Math.floor(b.y1 / CS); y++) for (let x = Math.floor(b.x0 / CS); x <= Math.floor(b.x1 / CS); x++) {
          const t = type(x, y); sc += busy[t] || 0; if (place === 'land' && !land(x, y)) sc += 1.5; if (place === 'water' && land(x, y)) sc += 3;
          if (!(x >= 0 && y >= 0 && x < W && y < H && A.cells.has(y * W + x))) sc += 2; }
        if (sc < bs) { bs = sc; best = { cx, cy, b }; }
      }
      placed.push(best.b);
      labelsOut.push(txt(text, best.cx, best.cy - size / 2, size, { gap }));
    }
    out.push(...outlines, ...labelsOut);
    if (o.scope !== false) out.push(scopeLayer(doc));

    // ---- kompassiruusu
    if (CP) { const { x: cx, y: cy, r } = CP; let g = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .75)}" fill="#fff" stroke="#000" stroke-width="${f(wM)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .66)}" fill="none" stroke="#000" stroke-width="${f(wT)}"/>`;
      const ray = (n, L, w) => { const a = n * Math.PI / 8 - Math.PI / 2, t = [cx + Math.cos(a) * L, cy + Math.sin(a) * L], l = [cx + Math.cos(a - Math.PI / 2) * w, cy + Math.sin(a - Math.PI / 2) * w], rr = [cx + Math.cos(a + Math.PI / 2) * w, cy + Math.sin(a + Math.PI / 2) * w]; return shape(P([l, t, rr, [cx, cy]], true)) + el(hatchD([[cx, cy], rr, t], spY * .9), wT) + el(seg(cx, cy, t[0], t[1]), wT); };
      for (let n = 1; n < 16; n += 2) g += ray(n, r * .42, 2.5);
      for (let n = 0; n < 16; n += 2) g += ray(n, n % 4 === 0 ? r : r * .62, n % 4 === 0 ? 6.5 : 4);
      g += `<circle cx="${f(cx)}" cy="${f(cy)}" r="2.5" fill="#fff" stroke="#000" stroke-width="${f(wM)}"/>`;
      out.push(g + txt('N', cx, cy - r - 12, 9)); }

    // ---- selite
    if (LG) { const { x: x0, y: y0, w, h } = LG;
      let g = `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" fill="#fff" stroke="#000" stroke-width="${f(wC)}"/><rect x="${f(x0 + 4)}" y="${f(y0 + 4)}" width="${f(w - 8)}" height="${f(h - 8)}" fill="none" stroke="#000" stroke-width="${f(wT)}"/>`;
      g += txt('SELITE', x0 + w / 2, y0 + 11, 9, { gap: 4 }) + el(seg(x0 + 40, y0 + 25, x0 + w - 40, y0 + 25), wT);
      const lr = rng(3), col = [x0 + 22, x0 + w / 2 + 14], row = n => y0 + 44 + n * 19;
      const box = (x, y, sp) => { const p = [[x - 10, y - 10], [x + 10, y - 10], [x + 10, y], [x - 10, y]]; return el(hatchD(p, sp, .9), wS) + el(P(p, true), wT); };
      const draw = {
        conifer: (x, y) => S.conifer(x - 3, y, .8) + S.conifer(x + 4, y + 1, .65), deciduous: (x, y) => S.deciduous(x, y, .9, lr), shrubs: (x, y) => S.shrubs(x, y - 1, .85, lr),
        palm: (x, y) => S.palm(x, y - 1, .75, lr), mountain: (x, y) => S.mountain(x, y, .75, lr), hill: (x, y) => S.hill(x, y - 1, .9),
        river: (x, y) => el(smoothD([[x - 10, y - 9], [x - 3, y - 5], [x + 2, y - 6], [x + 10, y - 1]], false)) + el(smoothD([[x - 1, y - 4.4], [x + 3, y - 4.2], [x + 10.5, y + 1]], false), wT),
        treasure: (x, y) => S.treasure(x, y - 5),
        beach: (x, y) => { let d = ''; for (let q = 0; q < 22; q++) d += `M${f(x - 9 + lr() * 18)} ${f(y - 9 + lr() * 9)}h.01`; return el(d, Math.max(wT * 1.9, .9)); },
        cliff: (x, y) => { let d = ''; for (let q = 0; q < 8; q++) d += seg(x - 9 + q * 2.5, y - .5, x - 9 + q * 2.5 + .3, y - 4.5 - lr() * 1.5); return el(d, wT) + el(P([[x - 10, y - 6], [x - 6, y - 7.6], [x - 2, y - 5.5], [x + 2, y - 7.4], [x + 6, y - 5.7], [x + 10, y - 6.8]])) + el(seg(x - 10, y, x + 10, y), wC); },
        building: (x, y) => S.house(x - 4, y - 1, .75, lr) + S.house(x + 5, y, .7, lr),
        marsh: (x, y) => S.marsh(x - 4, y - 3, .75) + S.marsh(x + 4, y - 1, .7), reeds: (x, y) => S.reeds(x, y - 1, .8, lr),
        snow: (x, y) => S.snow(x - 4, y - 6, .9) + S.snow(x + 4, y - 3, .8), ice: (x, y) => S.ice(x - 10, y - 10, lr),
        fell: (x, y) => S.hill(x, y - 1, .8), stones: (x, y) => S.rock(x - 4, y - 1, .5, lr) + S.rock(x + 4, y, .45, lr),
        lava: (x, y) => S.lava(x - 10, y - 12, lr), ash: (x, y) => { let d = ''; for (let q = 0; q < 12; q++) d += `M${f(x - 9 + lr() * 18)} ${f(y - 9 + lr() * 9)}h.01`; return el(d, Math.max(wT * 2.4, 1.1)); },
        ruins: (x, y) => S.ruins(x + 1, y - 1, .7, lr),
        volcano: (x, y) => S.volcano(x, y - 1, .32, lr, 4),
        skullcave: (x, y) => S.skull(x - 1, y, .42, lr),
        kraken: (x, y) => tentacle(x - 4, y, -1.4, 16, 2.4, -1.2, 0, false, 1) + tentacle(x + 3, y, -1.8, 13, 2.2, 1.3, 2, false, 1) + el(seg(x - 10, y, x + 10, y)),
        shallow: (x, y) => box(x, y, spS), deep: (x, y) => box(x, y, spS * 4),
      };
      const names = Object.assign({}, rlml.TYPE_NAMES, { shallow: 'matalikko', deep: 'syvä vesi' });
      const ovKind = t => { for (const ch in OV) if (tm[ch] === t) return OV[ch]; return null; };
      legendItems.forEach((t, n) => { const c = n < LGrows ? 0 : 1, rr = n < LGrows ? n : n - LGrows, ok = ovKind(t); g += (ok ? SH.place(ok.paths[0], col[c], row(rr) - 1, t === 'kraken' ? .12 : .7, ok.anchor) : draw[t](col[c], row(rr))) + txt(names[t], col[c] + 16, row(rr) - 7, 7, { align: 'l', gap: 2.2, halo: 0 }); });
      out.push(g); }

    if (o.title && doc.title) out.push(txt(doc.title, titleX, MH - 2.3 * CS, 14, { gap: 5 }));
    if (o.frame) out.push(`<rect x="-10" y="-10" width="${MW + 20}" height="${MH + 20}" fill="none" stroke="#000" stroke-width="${f(wC)}"/><rect x="-5" y="-5" width="${MW + 10}" height="${MH + 10}" fill="none" stroke="#000" stroke-width="${f(wT)}"/>`);

    { const defs = SH.defs(); if (defs) out.unshift(defs); }
    return { body: out.join('\n'), VW: MW + 2 * MG, VH: MH + 2 * MG, MG, k, cellMM: o.cellMM, W, H };
  }

  function wrap(sc, inner) {
    return `<rect width="${sc.VW}" height="${sc.VH}" fill="#fff"/><g transform="translate(${sc.MG} ${sc.MG})">${inner || sc.body}</g>`;
  }
  // Koko kuva yhtenä SVG:nä millimetrikoossa
  function svgWhole(sc, title) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(sc.VW / sc.k)}mm" height="${f(sc.VH / sc.k)}mm" viewBox="0 0 ${sc.VW} ${sc.VH}" stroke-linecap="round" stroke-linejoin="round">${title ? `<title>${title}</title>` : ''}${wrap(sc)}</svg>`;
  }

  // kuvan koko yksikköinä (riippumaton ruudun mm-koosta)
  function dims(doc, opts) {
    if (doc.style && doc.style !== 'sea') { const dg = KG.dungeon || (typeof require !== 'undefined' && require('./dungeon.js')); return dg.dims(doc, Object.assign({}, DEFAULTS, opts || {})); }
    return { VW: doc.W * CS + 2 * MG, VH: doc.H * CS + 2 * MG };
  }
  const util = { h32, hf, rng, noise, f, pt, P, seg, smoothD, quadPts, chaikin, hatchD, ngon, N8 };
  // Kartografin piirtämä symboli omaksi SVG-tiedostokseen (Kuvasto), tai null, jos lajia ei voi viedä
  const SYMBOL_KINDS = ['conifer', 'deciduous', 'shrubs', 'palm', 'mountain', 'hill', 'fell', 'building', 'ruins', 'skullcave', 'volcano', 'treasure', 'stones', 'marsh', 'reeds', 'snow', 'kraken'];
  function symbolSvg(kind, opts) {
    const r = scene({ W: 3, H: 3, grid: ['...', '...', '...'], legend: [{ ch: '.', spec: 'GRASS' }], style: 'sea', areas: [], rules: [], texts: {} }, Object.assign({ legend: false, compass: false, title: false, frame: false }, opts || {}, { symbolOnly: kind }));
    if (!r || !r.vb) return null;
    const symM = KG.symbols || require('./symbols.js');
    return symM.exportSvg(kind, r.body, r.vb);
  }
  const api = { scene, svgWhole, wrap, dims, util, DEFAULTS, CS, MG, symbolSvg, SYMBOL_KINDS };
  KG.renderer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
