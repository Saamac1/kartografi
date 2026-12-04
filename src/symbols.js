// Kuvasto (RLML-kartografi.md K5, vaihe 6): symbolin voi korvata omalla SVG- tai PNG-kuvalla.
// Paperityylin rivi viittaa kuvaan (dataformaatit 9.6):
//
//   - KRAKEN symbol kuvat/kraken.svg anchor bottom scale area
//   - FOREST.conifer conifer symbol kuvat/kuusi-1.svg kuvat/kuusi-2.svg density 2
//
// Kuvat ovat kartaston tiedostoja (file.images: polku → { type, data }). SVG puhdistetaan
// (skriptit, on*-attribuutit ja ulkoiset viittaukset pois) ja piirretään vektorina
// <symbol>/<use>-parina; PNG upotetaan data-URI:na <image>-elementtiin.
//
// Mittakaava: kartan ruutu on 16 yksikköä. Kartografin viemä symboli on kartan yksiköissä
// (data-rlml-units="map") ja kiinnityskohta on sen origossa; muu kuva skaalataan niin, että
// sen korkeus on HEIGHT yksikköä, ja kiinnityskohta tulee tyylin `anchor`-määreestä.
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};
  const HEIGHT = 18;

  // ---- SVG:n puhdistus: vain piirros jää
  function sanitizeSvg(text) {
    let s = String(text);
    s = s.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    s = s.replace(/<script[\s\S]*?<\/script\s*>/gi, '').replace(/<script[^>]*\/>/gi, '');
    s = s.replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '');
    s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    // viittaukset vain kuvan sisään (#id) tai upotettuihin bittikarttoihin
    s = s.replace(/\s(xlink:href|href)\s*=\s*("[^"]*"|'[^']*')/gi, (m, k, v) => /^["']\s*(#|data:image\/(png|jpeg|gif|webp);)/i.test(v) ? m : '');
    s = s.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
    return s.trim();
  }
  const attr = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')); return m ? (m[2] != null ? m[2] : m[3]) : null; };
  // juurielementin tiedot ja sisältö
  function svgInfo(text) {
    const s = sanitizeSvg(text), open = s.match(/<svg\b[^>]*>/i);
    if (!open) throw new Error('tiedostossa ei ole SVG-kuvaa');
    const tag = open[0], close = s.lastIndexOf('</svg>');
    const inner = s.slice(open.index + tag.length, close >= 0 ? close : s.length);
    let vb = (attr(tag, 'viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some(n => !isFinite(n)) || vb[2] <= 0 || vb[3] <= 0) {
      const w = parseFloat(attr(tag, 'width')) || 32, h = parseFloat(attr(tag, 'height')) || 32; vb = [0, 0, w, h];
    }
    const num = n => { const v = parseFloat(attr(tag, n)); return isFinite(v) ? v : null; };
    return { type: 'svg', inner, vb, units: attr(tag, 'data-rlml-units'), ax: num('data-rlml-anchor-x'), ay: num('data-rlml-anchor-y'), scale: attr(tag, 'data-rlml-scale') };
  }
  // PNG:n koko IHDR-lohkosta (data-URI)
  function pngInfo(dataUri) {
    const b64 = String(dataUri).split(',')[1] || '';
    const bin = typeof atob === 'function' ? atob(b64.slice(0, 64)) : Buffer.from(b64.slice(0, 64), 'base64').toString('binary');
    const u32 = o => ((bin.charCodeAt(o) << 24) | (bin.charCodeAt(o + 1) << 16) | (bin.charCodeAt(o + 2) << 8) | bin.charCodeAt(o + 3)) >>> 0;
    if (bin.slice(1, 4) !== 'PNG') throw new Error('tiedosto ei ole PNG-kuva');
    return { type: 'png', data: dataUri, vb: [0, 0, u32(16), u32(20)] };
  }
  // tallennettu kuva ({ type, data }) piirtotiedoiksi; tulos muistetaan
  const infoCache = new Map();
  function info(img) {
    if (!img) return null;
    const key = img.type + ':' + img.data;
    if (!infoCache.has(key)) infoCache.set(key, img.type === 'png' ? pngInfo(img.data) : svgInfo(img.data));
    return infoCache.get(key);
  }
  // kuva polulla, tai saman nimisenä mistä kansiosta tahansa (ladatuilla tiedostoilla ei ole kansiota)
  function find(images, path) {
    if (!images) return null;
    if (images[path]) return images[path];
    const base = String(path).split('/').pop(); for (const k in images) if (k.split('/').pop() === base) return images[k];
    return null;
  }
  const isImagePath = v => /\.(svg|png)$/i.test(String(v));

  // tyylin rivin kuvat ja sijoitus: { paths, anchor, scale, density } tai null
  function rowImages(row) {
    if (!row || !row.opts) return null;
    const o = row.opts, paths = [], out = { paths, anchor: 'bottom', scale: 'fixed', density: 1 };
    for (let i = 0; i < o.length; i++) {
      if (o[i] === 'symbol') { while (i + 1 < o.length && isImagePath(o[i + 1])) paths.push(o[++i]); if (i + 1 < o.length && /^builtin$/i.test(o[i + 1])) i += 2; }
      else if (o[i] === 'anchor' && o[i + 1]) out.anchor = o[++i];
      else if (o[i] === 'scale' && o[i + 1]) out.scale = o[++i];
      else if (o[i] === 'density' && o[i + 1]) out.density = Math.max(1, Math.min(4, parseInt(o[++i], 10) || 1));
    }
    return paths.length ? out : null;
  }
  // määreet takaisin riviksi (kuvat, anchor, scale, density), muut määreet säilyvät
  function withImages(opts, im) {
    const o = (opts || []).slice(), rest = [];
    for (let i = 0; i < o.length; i++) {
      if (o[i] === 'symbol') { while (i + 1 < o.length && isImagePath(o[i + 1])) i++; continue; }
      if (['anchor', 'scale', 'density'].includes(o[i])) { i++; continue; }
      rest.push(o[i]);
    }
    if (!im || !im.paths.length) return rest;
    rest.push('symbol', ...im.paths);
    if (im.anchor && im.anchor !== 'bottom') rest.push('anchor', im.anchor);
    if (im.scale && im.scale !== 'fixed') rest.push('scale', im.scale);
    if (im.density && im.density > 1) rest.push('density', String(im.density));
    return rest;
  }

  // ---- piirto: määrittelyt (<defs>) ja yksittäiset kuvat
  const f = v => (Math.round(v * 100) / 100).toString();
  let idn = 0;
  function sheet(images) {
    const ids = new Map(), defs = [];
    return {
      // kuvan merkintä: kiinnityskohta (x, b), koko s (1 = luonnollinen)
      place(path, x, b, s, anchor) {
        const img = find(images, path); const I = info(img); if (!I) return '';
        let id = ids.get(path);
        if (!id) { id = 'kgimg' + (idn++).toString(36); ids.set(path, id);
          if (I.type === 'svg') defs.push(`<symbol id="${id}" viewBox="${I.vb.join(' ')}" overflow="visible">${I.inner}</symbol>`); }
        const [vx, vy, vw, vh] = I.vb, k = (I.units === 'map' ? 1 : HEIGHT / vh) * s;
        let ax, ay;
        if (I.units === 'map' && I.ax != null) { ax = I.ax; ay = I.ay; }
        else if (anchor === 'center') { ax = vx + vw / 2; ay = vy + vh / 2; }
        else if (/^-?[\d.]+,-?[\d.]+$/.test(anchor || '')) [ax, ay] = anchor.split(',').map(Number);
        else { ax = vx + vw / 2; ay = vy + vh; }
        const X = x - (ax - vx) * k, Y = b - (ay - vy) * k, w = vw * k, h = vh * k;
        return I.type === 'svg'
          ? `<use href="#${id}" x="${f(X)}" y="${f(Y)}" width="${f(w)}" height="${f(h)}"/>`
          : `<image href="${I.data}" x="${f(X)}" y="${f(Y)}" width="${f(w)}" height="${f(h)}" preserveAspectRatio="none"/>`;
      },
      defs() { return defs.length ? `<defs>${defs.join('')}</defs>` : ''; },
    };
  }

  // ---- vienti: Kartografin piirtämä symboli omaksi SVG-tiedostokseen
  function exportSvg(kind, body, vb) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2] * 4}" height="${vb[3] * 4}" data-rlml-kind="${kind}" data-rlml-units="map" data-rlml-anchor-x="0" data-rlml-anchor-y="0">\n<!-- Kartografin symboli ${kind}. Kiinnityskohta on origossa (0, 0), ja ruutu on 16 yksikköä. Muokkaa ja tuo takaisin Kuvasto-välilehdellä. -->\n${body}\n</svg>\n`;
  }

  const api = { HEIGHT, sanitizeSvg, svgInfo, pngInfo, info, find, isImagePath, rowImages, withImages, sheet, exportSvg };
  KG.symbols = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
