// Käyttöliittymätestit oikeassa selaimessa (Puppeteer, headless Chrome): npm run test:ui
// Kuvakaappaukset: UI_SHOTS=kansio npm run test:ui
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOTS = process.env.UI_SHOTS;
const wait = ms => new Promise(r => setTimeout(r, ms));
let browser;

before(async () => { browser = await puppeteer.launch({ headless: 'shell' }); });
after(async () => { await browser?.close(); });

// jokainen testi omassa kontekstissaan, jotta selaimen muisti (localStorage) on tyhjä
async function open(width, height) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width, height });
  await page.goto(URL); await wait(700);
  return { page, errors, close: () => ctx.close() };
}
const tab = async (page, t) => { await page.click(`#mainTabs button[data-tab=${t}]`); await wait(350); };
const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + '.png') });
const visible = (page, sel) => page.$eval(sel, el => !!(el.offsetWidth || el.offsetHeight));

test('välilehdet näyttävät oikean paneelin ja piilottavat editorin asetuksissa', async () => {
  const { page, errors, close } = await open(1440, 860);
  // välilehti: [editori, esikatselu]
  const expect = { file: [false, false], src: [false, false], read: [true, true], edit: [true, true], areas: [true, true], names: [false, true], print: [false, true], help: [false, false] };
  for (const [t, [editor, preview]] of Object.entries(expect)) {
    await tab(page, t);
    if (t !== 'read') assert.ok(await visible(page, `.panel[data-for=${t}]`), `${t}: paneeli näkyy`);
    const others = await page.$$eval(`.panel:not([data-for=${t}])`, els => els.filter(e => e.offsetHeight).length);
    assert.equal(others, 0, `${t}: muut paneelit piilossa`);
    assert.equal(await visible(page, '.editor'), editor, `${t}: editori ${editor ? 'näkyy' : 'piilossa'}`);
    assert.equal(await visible(page, '#previewPane'), preview, `${t}: esikatselu ${preview ? 'näkyy' : 'piilossa'}`);
    await shot(page, 'tyopoyta-' + t);
  }
  assert.ok(!(await visible(page, '#mainTabs button[data-tab=preview]')), 'Esikatselu-välilehti vain mobiilissa');
  assert.deepEqual(errors, []);
  await close();
});

test('mobiilissa kartta ja esikatselu ovat eri välilehdillä eikä sivu levene', async () => {
  const { page, errors, close } = await open(390, 800);
  for (const t of ['file', 'read', 'edit', 'preview', 'areas', 'src', 'names', 'print', 'help']) {
    await tab(page, t);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(w <= 390, `${t}: sivun leveys ${w} px`);
    await shot(page, 'mobiili-' + t);
  }
  await tab(page, 'edit');
  assert.ok(await visible(page, '.editor')); assert.ok(!(await visible(page, '#previewPane')));
  await tab(page, 'preview');
  assert.ok(!(await visible(page, '.editor'))); assert.ok(await visible(page, '#previewPane'));
  assert.deepEqual(errors, []);
  await close();
});

test('zoomattu esikatselu seuraa editorin kursoria', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'edit');
  await page.evaluate(() => { for (let i = 0; i < 4; i++) document.getElementById('zIn').click(); });
  for (const [x, y] of [[50, 35], [3, 3], [60, 10]]) {
    await page.evaluate((x, y) => { const ed = KG_APP.editor; ed.cur = { x, y }; ed.draw(); }, x, y);
    await wait(100);
    const r = await page.evaluate(() => { const m = document.getElementById('pvCur').getBoundingClientRect(), v = document.getElementById('pvScroll').getBoundingClientRect(); return { m: [m.left, m.top, m.right, m.bottom], v: [v.left, v.top, v.right, v.bottom] }; });
    assert.ok(r.m[0] >= r.v[0] && r.m[2] <= r.v[2] && r.m[1] >= r.v[1] && r.m[3] <= r.v[3], `kursori ${x},${y} näkyy esikatselussa: ${JSON.stringify(r)}`);
  }
  assert.deepEqual(errors, []);
  await close();
});

test('sivupaneelin voi irrottaa kelluvaksi ja raahata Kartan muokkaus- ja Alueet-välilehdillä', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'edit');
  await page.click('#btnFloat'); await wait(200);
  const pos = () => page.$eval('#palPanel', el => ({ p: getComputedStyle(el).position, x: el.getBoundingClientRect().left, y: el.getBoundingClientRect().top }));
  const a = await pos(); assert.equal(a.p, 'fixed');
  const hb = await (await page.$('#sideTitle')).boundingBox();
  await page.mouse.move(hb.x + 5, hb.y + 5); await page.mouse.down(); await page.mouse.move(hb.x + 305, hb.y + 155, { steps: 6 }); await page.mouse.up();
  const b = await pos(); assert.ok(Math.abs(b.x - a.x - 300) < 3 && Math.abs(b.y - a.y - 150) < 3, `paneeli siirtyi: ${JSON.stringify([a, b])}`);
  await tab(page, 'areas'); assert.equal((await pos()).p, 'fixed');
  await tab(page, 'print'); assert.equal((await pos()).p, 'static');
  assert.ok(!(await visible(page, '#btnFloat')));
  assert.deepEqual(errors, []);
  await close();
});

test('alueen rajaus loppuu, kun Alueet-välilehdeltä vaihdetaan pois', async () => {
  const { page, close } = await open(1440, 860);
  await tab(page, 'areas'); await page.click('#toolArea');
  assert.equal(await page.evaluate(() => KG_APP.editor.mode), 'area');
  await tab(page, 'edit');
  assert.equal(await page.evaluate(() => KG_APP.editor.mode), 'paint');
  await close();
});

test('Kartan luku ja Kartan muokkaus ovat välilehtiä, jotka vaihtavat editorin tilan', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'read');
  assert.equal(await page.evaluate(() => KG_APP.editor.readOnly), true);
  assert.ok(!(await visible(page, '.palette')), 'lukutilassa ei sivupaneelia');
  assert.ok(await visible(page, '.editor')); assert.ok(await visible(page, '#previewPane'));
  // lukutilassa napsautus ei muuta karttaa
  const before = await page.evaluate(() => KG_APP.doc.grid.join(''));
  const r = await (await page.$('#ed')).boundingBox(); await page.mouse.click(r.x + 40, r.y + 40);
  assert.equal(await page.evaluate(() => KG_APP.doc.grid.join('')), before);
  await tab(page, 'edit');
  assert.equal(await page.evaluate(() => KG_APP.editor.readOnly), false);
  assert.ok(await visible(page, '.palette'));
  assert.equal(await page.$('#mRead'), null, 'editorin vanha tilapalkki on poistettu');
  assert.deepEqual(errors, []);
  await close();
});

test('valittu pala näkyy selitepalkin yläreunassa myös kelluvana', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'edit');
  await page.click('#palette .pal[data-ch="T"]');
  assert.equal(await page.$eval('#brushCh', el => el.textContent), 'T');
  assert.equal(await page.$eval('#brushName', el => el.textContent), 'havumetsä');
  await page.click('#btnFloat'); await wait(200);
  const inside = await page.evaluate(() => { const p = document.getElementById('palPanel').getBoundingClientRect(), b = document.querySelector('.brushbox').getBoundingClientRect(); return b.top >= p.top && b.bottom <= p.bottom && b.width > 0; });
  assert.ok(inside, 'sivellinruutu on kelluvassa palkissa');
  await page.select('#brush', '3');
  assert.equal(await page.evaluate(() => KG_APP.editor.brushSize), 3);
  await shot(page, 'kelluva-sivellin');
  assert.deepEqual(errors, []);
  await close();
});

test('Ohje-välilehti näyttää ohjeen koko leveydellä', async () => {
  const { page, close } = await open(1440, 860);
  await tab(page, 'help');
  const w = await page.$eval('.panel[data-for=help]', el => el.getBoundingClientRect().width);
  assert.ok(w > 400, `ohjeen leveys ${w}`);
  const text = await page.$eval('.panel[data-for=help]', el => el.textContent);
  for (const k of ['Kartan luku', 'Kartan muokkaus', 'Alueet', 'Näppäimistö']) assert.ok(text.includes(k), k);
  await close();
});

test('välilehdet ovat sovitussa järjestyksessä', async () => {
  const { page, close } = await open(1440, 860);
  const names = await page.$$eval('#mainTabs button', bs => bs.filter(b => b.offsetWidth).map(b => b.textContent));
  assert.deepEqual(names, ['Tiedosto', 'Kartan luku', 'Kartan muokkaus', 'Alueet', 'Lähdekoodi', 'Nimet', 'Tulostus', 'Ohje']);
  await close();
});

test('ensimmäinen avaus näyttää Tiedosto-välilehden karttakortteineen; lähdekoodi on omalla välilehdellään', async () => {
  const { page, errors, close } = await open(1440, 860);
  assert.equal(await page.evaluate(() => document.body.dataset.tab), 'file');
  assert.equal(await page.$$eval('#mapCards .mapcard', c => c.length), 1);
  assert.ok(!(await visible(page, '#srcTa')), 'lähdekoodi ei ole Tiedosto-välilehdellä');
  await tab(page, 'src');
  assert.ok(await visible(page, '#srcTa'));
  assert.match(await page.$eval('#srcTa', el => el.value), /^# .+\n[\s\S]*map \S+ size \d+x\d+/);
  const tabs = await page.$$eval('#srcTabs .srctab', ts => ts.map(t => t.textContent));
  assert.ok(tabs.some(t => /kartat .*\.rlml\.md/.test(t)) && tabs.some(t => /paperityyli .*\.paper\.rlml\.md/.test(t)) && tabs.some(t => /kieli .*\.fi\.rlml\.md/.test(t)) && /Uusi tiedosto/.test(tabs.at(-1)), tabs.join(' | '));
  const [m, src] = await page.evaluate(() => ['#srcMaps', '#srcTa'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.left, r.width]));
  assert.ok(src[0] > m[0] + m[1] - 1 && src[1] > 500, `pienoiskartat lähdekoodin vasemmalla: ${JSON.stringify([m, src])}`);
  await shot(page, 'lahdekoodi');
  assert.deepEqual(errors, []);
  await close();
});

test('esikatselun voi piilottaa erikseen luku-, muokkaus- ja aluetiloissa', async () => {
  const { page, errors, close } = await open(1440, 860);
  const pv = () => visible(page, '#previewPane'), edW = () => page.$eval('.editor', el => el.getBoundingClientRect().width);
  await tab(page, 'edit');
  const w0 = await edW();
  await page.click('#pvToggle'); await wait(150);
  assert.equal(await pv(), false, 'muokkaus: esikatselu piilossa');
  assert.ok(await edW() > w0 + 300, 'kartta saa esikatselun tilan');
  await tab(page, 'read'); assert.equal(await pv(), true, 'luku: oma valinta, näkyy');
  assert.equal(await page.$eval('#pvToggle', el => el.checked), true);
  await tab(page, 'areas'); assert.equal(await pv(), true, 'alueet: oma valinta, näkyy');
  await page.click('#pvToggle'); await wait(150); assert.equal(await pv(), false, 'alueet: piilossa');
  await tab(page, 'print'); assert.equal(await pv(), true, 'tulostuksessa esikatselu näkyy aina');
  await tab(page, 'edit'); assert.equal(await pv(), false, 'muokkauksen valinta säilyy');
  // valinta muistetaan uudelleenlatauksen yli
  await page.reload(); await wait(700);
  assert.equal(await page.evaluate(() => document.body.dataset.tab), 'edit');
  assert.equal(await pv(), false);
  await page.click('#pvToggle'); await wait(400); assert.equal(await pv(), true);
  assert.ok(await page.$eval('#pv svg', el => el.getBoundingClientRect().width > 100), 'esikatselu piirretään, kun se tulee näkyviin');
  assert.deepEqual(errors, []);
  await close();
});

test('zoom-painikkeet ovat leveällä esikatselun alalaidassa', async () => {
  const { page, close } = await open(1440, 860);
  await tab(page, 'edit');
  const [bar, scroll] = await page.evaluate(() => ['.pvbar', '#pvScroll'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.top, r.bottom]));
  assert.ok(bar[0] >= scroll[1] - 1, `palkki esikatselun alla: ${JSON.stringify([bar, scroll])}`);
  assert.ok(await page.$eval('.pvbar', el => el.contains(document.getElementById('zIn')) && el.contains(document.getElementById('zFit'))));
  await close();
});

test('kartta pysyy ruudulla paikallaan siirryttäessä Kartan luvusta Kartan muokkaukseen', async () => {
  for (const [w, h] of [[1440, 860], [390, 800]]) {
    const { page, errors, close } = await open(w, h);
    await tab(page, 'read');
    await page.evaluate(() => { const s = document.getElementById('edScroll'); s.scrollLeft = 400; s.scrollTop = 300; });
    const at = () => page.$eval('.edspace', el => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
    const a = await at();
    await tab(page, 'edit');
    assert.deepEqual(await at(), a, `${w}px: kartta ei siirry ruudulla`);
    // palan valinta ei vieritä karttaa
    if (w <= 800) { await page.click('#brushBox .bname'); await wait(100); }
    await page.click('#palette .pal[data-ch="T"]');
    await wait(100);
    assert.deepEqual(await at(), a, `${w}px: palan valinta ei siirrä karttaa`);
    await tab(page, 'read');
    assert.deepEqual(await at(), a, `${w}px: takaisin lukuun`);
    assert.deepEqual(errors, []);
    await close();
  }
});

test('mobiilissa palat valitaan avattavasta listasta, jossa on värilliset tiilet', async () => {
  const { page, errors, close } = await open(390, 800);
  await tab(page, 'edit');
  assert.ok(!(await visible(page, '#palList')), 'lista on aluksi kiinni');
  const panelH = await page.$eval('.palette', el => el.getBoundingClientRect().height);
  assert.ok(panelH < 80, `selitepalkki on matala (${panelH} px)`);
  const edTop = await page.$eval('#ed', el => el.getBoundingClientRect().top);
  await page.click('#brushBox .bname'); await wait(150);
  assert.ok(await visible(page, '#palList'), 'napautus avaa listan');
  assert.equal(await page.$eval('#ed', el => el.getBoundingClientRect().top), edTop, 'lista aukeaa kartan päälle eikä siirrä karttaa');
  // listan rivit näyttävät samalta kuin selitepalkissa: värillinen tiili ja nimi
  const rows = await page.$$eval('#palette .pal', bs => bs.map(b => { const c = b.querySelector('.ch'); return [c.textContent, getComputedStyle(c).backgroundColor, b.getBoundingClientRect().width]; }));
  assert.ok(rows.length >= 10);
  assert.ok(new Set(rows.map(r => r[1])).size >= 8, 'tiilillä on eri värit');
  assert.ok(rows.every(r => r[2] > 300), 'rivit koko leveydeltä');
  await shot(page, 'mobiili-tiililista');
  await page.click('#palette .pal[data-ch="T"]'); await wait(100);
  assert.equal(await page.evaluate(() => KG_APP.editor.brush), 'T');
  assert.equal(await page.$eval('#brushCh', el => el.textContent), 'T');
  assert.ok(!(await visible(page, '#palList')), 'valinta sulkee listan');
  // napautus kartalle sulkee avoimen listan valitsematta mitään
  await page.click('#brushBox .bname'); await wait(100);
  await page.mouse.click(200, 700); await wait(100);
  assert.ok(!(await visible(page, '#palList')), 'napautus muualle sulkee listan');
  // esimerkki, jonka legendasta puuttuu uusia paloja: lisäys listan lopusta
  await tab(page, 'file'); await page.select('#exSel', 'meri'); await wait(500); await tab(page, 'edit');
  await page.click('#brushBox .bname'); await wait(100);
  const add = await page.$$('#palAdd .pal.add');
  assert.ok(add.length > 0, 'puuttuvat palat ovat listan lopussa');
  const n0 = await page.evaluate(() => KG_APP.doc.legend.length);
  await add[0].click(); await wait(200);
  assert.equal(await page.evaluate(() => KG_APP.doc.legend.length), n0 + 1, 'pala lisättiin legendaan');
  assert.equal(await page.$eval('#brushCh', el => el.textContent), await page.evaluate(() => KG_APP.editor.brush), 'lisätty pala on valittuna');
  assert.ok(!(await visible(page, '#palList')));
  assert.deepEqual(errors, []);
  await close();
});

test('työpöydällä palat ovat painikkeina eikä pudotusvalikkoa näytetä', async () => {
  const { page, close } = await open(1440, 860);
  await tab(page, 'edit');
  assert.ok(await visible(page, '#palette')); assert.ok(!(await visible(page, '#brushBox .bopen')));
  await page.click('#brushBox .bname'); await wait(100);
  assert.ok(await visible(page, '#palette'), 'sivellinruudun napsautus ei piilota työpöydän listaa');
  await close();
});

test('kapealla zoom-painikkeet ovat esikatselun yläreunassa', async () => {
  const { page, close } = await open(390, 800);
  await tab(page, 'preview');
  const [bar, scroll] = await page.evaluate(() => ['.pvbar', '#pvScroll'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.top, r.bottom]));
  assert.ok(bar[1] <= scroll[0] + 1, `palkki esikatselun yläpuolella: ${JSON.stringify([bar, scroll])}`);
  await close();
});

test('Alueet-välilehdellä maastoa ei piirretä; napsautus valitsee alueen ja kartta vierii vetämällä', async () => {
  for (const [w, h] of [[1440, 860], [390, 800]]) {
    const { page, errors, close } = await open(w, h);
    await tab(page, 'areas');
    const grid = () => page.evaluate(() => KG_APP.doc.grid.join('\n'));
    const g0 = await grid();
    // napsautus ja veto kartalla eivät muuta ruutuja
    const r = await (await page.$('#ed')).boundingBox();
    await page.mouse.click(r.x + 60, r.y + 60);
    await page.mouse.move(r.x + 200, r.y + 200); await page.mouse.down(); await page.mouse.move(r.x + 120, r.y + 140, { steps: 5 }); await page.mouse.up();
    // kirjoitus ei piirrä
    await page.focus('#ed'); await page.keyboard.type('TTT');
    assert.equal(await grid(), g0, `${w}px: kartta ei muuttunut`);
    assert.equal(await page.$eval('#ed', el => getComputedStyle(el).cursor === 'crosshair'), false, 'ei piirtokursoria');
    // napsautus alueen kohdalla valitsee alueen
    const cell = await page.evaluate(() => { const A = Object.values(KG.areas.model(KG_APP.doc).byName).find(a => a.size); const c = [...A.cells][0], W = KG_APP.doc.W; return { x: c % W, y: Math.floor(c / W) }; });
    await page.evaluate(({ x, y }) => { const s = document.getElementById('edScroll'), ed = KG_APP.editor; s.scrollLeft = Math.max(0, x * ed.cw - 20); s.scrollTop = Math.max(0, y * ed.ch - 20); }, cell);
    const pos = await page.evaluate(({ x, y }) => { const r = document.getElementById('ed').getBoundingClientRect(), ed = KG_APP.editor; return [r.left + (x + .5) * ed.cw, r.top + (y + .5) * ed.ch]; }, cell);
    await page.mouse.click(pos[0], pos[1]); await wait(100);
    assert.ok(await page.$eval('#areaList', el => !!el.value), `${w}px: alue valittiin napsautuksella`);
    // Rajaa toimii edelleen, ja Kartan muokkauksessa piirto toimii
    await page.click('#toolArea'); assert.equal(await page.evaluate(() => KG_APP.editor.mode), 'area');
    await tab(page, 'edit');
    await page.mouse.click(r.x + 30, r.y + 30);
    if (w > 800) assert.notEqual(await grid(), g0, 'muokkauksessa piirto toimii');
    assert.deepEqual(errors, []);
    await close();
  }
});

test('Näytä alueet -valinta on tilarivillä ennen Esikatselu-valintaa', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'areas');
  const order = await page.$$eval('.edfoot input[type=checkbox]', els => els.map(e => e.id));
  assert.deepEqual(order, ['showAreas', 'pvToggle']);
  assert.ok(await visible(page, '#showAreas'));
  assert.equal(await page.$$eval('.panel[data-for=areas] #showAreas', e => e.length), 0, 'ei enää Alueet-paneelissa');
  await page.click('#showAreas'); assert.equal(await page.$eval('#showAreas', e => e.checked), false);
  assert.deepEqual(errors, []);
  await close();
});

test('Tiedosto-välilehti: uusi kartta lajin mukaan, peruttava korvaus, koko ja poisto', async () => {
  const { page, errors, close } = await open(1440, 860);
  const grid = () => page.evaluate(() => KG_APP.doc.grid.join('\n'));
  const maps = () => page.evaluate(() => KG_APP.doc.file.maps.map(m => m.name + ':' + m.style));
  const g0 = await grid();
  // luola kartastoon: uusi kortti, valittuna, laji luola
  await page.click('#newKind button[data-kind=cave]');
  await page.$eval('#newW', el => { el.value = '30'; }); await page.$eval('#newH', el => { el.value = '20'; });
  await page.click('#btnAddMap'); await wait(200);
  assert.deepEqual(await maps(), ['MERIKARTTA:sea', 'LUOLA:cave']);
  assert.equal(await page.$$eval('#mapCards .mapcard', c => c.length), 2);
  assert.match(await page.$eval('#mapCards .mapcard.on', c => c.textContent), /LUOLA · luola · 30 × 20/);
  // laivalle ei ole generaattoria: sisältö on tyhjä
  await page.click('#newKind button[data-kind=ship]');
  assert.equal(await page.$eval('#newFill', el => el.disabled), true);
  await page.click('#btnAddMap'); await wait(200);
  assert.deepEqual((await maps()).at(-1), 'LAIVA:ship');
  // kortin napsautus valitsee kartan; korvaus ja poisto ovat peruttavissa
  await page.click('#mapCards .mapcard:first-child'); await wait(150);
  assert.equal(await page.evaluate(() => KG_APP.doc.name), 'MERIKARTTA');
  await page.click('#newKind button[data-kind=sea]'); await page.$eval('#inSeed', el => { el.value = '123'; });
  await page.$eval('#newW', el => { el.value = '64'; }); await page.$eval('#newH', el => { el.value = '44'; });
  await page.click('#btnReplaceMap'); await wait(200);
  assert.notEqual(await grid(), g0); assert.equal(await page.evaluate(() => KG_APP.doc.name), 'MERIKARTTA', 'tunnus säilyy');
  await page.click('#btnPrev'); await wait(150);
  assert.equal(await grid(), g0);
  await page.$eval('#inW', el => { el.value = '30'; }); await page.click('#btnResize'); await wait(150);
  assert.equal(await page.evaluate(() => KG_APP.doc.W), 30);
  await page.click('#btnPrev'); await wait(150);
  assert.equal(await grid(), g0);
  await page.click('#btnDelMap'); await wait(150);
  assert.equal((await maps()).length, 2);
  await page.click('#btnPrev'); await wait(150);
  assert.equal((await maps()).length, 3);
  // tunnuksen ja otsikon muutos
  await page.click('#mapCards .mapcard:nth-child(2)'); await wait(150);
  await page.$eval('#mapId', el => { el.value = 'kallio'; el.dispatchEvent(new Event('change')); }); await wait(100);
  assert.equal(await page.evaluate(() => KG_APP.doc.name), 'KALLIO');
  // kaksoisnapsautus avaa muokkauksen
  await page.click('#mapCards .mapcard.on', { count: 2 }); await wait(150);
  assert.equal(await page.evaluate(() => document.body.dataset.tab), 'edit');
  assert.deepEqual(errors, []);
  await close();
});

test('Lähdekoodi: tiedostovälilehdet, uusi tiedosto ja kaikkien muutosten hyväksyntä kerralla', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'file'); await page.select('#exSel', 'aaltola'); await wait(500);
  await tab(page, 'src');
  const tabText = () => page.$$eval('#srcTabs .srctab', ts => ts.map(t => t.textContent));
  // kartan kortti näyttää karttatiedoston ja valitsee map-rivin
  await page.click('#srcMaps .mapcard:nth-child(3)'); await wait(150);
  assert.equal(await page.$eval('#srcTa', t => t.value.slice(t.selectionStart, t.selectionEnd)), 'map CAVE');
  assert.equal(await page.evaluate(() => KG_APP.doc.name), 'CAVE');
  assert.equal(await page.$eval('#srcTa', el => el.getAttribute('wrap')), 'off');
  // muokkaus kahteen tiedostoon: välilehti vaihtuu, muutokset säilyvät
  const edit = (from, to) => page.$eval('#srcTa', (el, a, b) => { el.value = el.value.replace(a, b); el.dispatchEvent(new Event('input')); }, from, to);
  await page.click('#srcTabs .srctab:nth-child(3)'); await edit('CAVE.NAME Luola', 'CAVE.NAME Kallioluola');
  await page.click('#srcTabs .srctab:nth-child(2)'); await edit('- HOLD ship', '- HOLD cave');
  assert.match(await page.$eval('#srcNote', el => el.textContent), /2 tiedostossa/);
  await page.click('#srcTabs .srctab:nth-child(3)');
  assert.match(await page.$eval('#srcTa', el => el.value), /Kallioluola/, 'muutos säilyi välilehteä vaihdettaessa');
  // peruutus hylkää kaiken
  await page.click('#btnSrcRevert'); await wait(100);
  assert.ok(!(await visible(page, '#srcNote'))); assert.ok(!(await page.$eval('#srcTa', el => el.value)).includes('Kallioluola'));
  // uusi kielitiedosto ja kaksi muutosta hyväksytään kerralla
  await page.click('#srcTabs .srctab:nth-child(3)'); await edit('CAVE.NAME Luola', 'CAVE.NAME Kallioluola');
  await page.click('#srcTabs .add'); await page.select('#newFileKind', 'lang');
  assert.equal(await page.$eval('#newFileName', el => el.value), 'kapteeni-aaltola.en.rlml.md');
  await page.click('#btnNewFileOk'); await wait(100);
  await page.$eval('#srcTa', el => { el.value = 'language en\nCAVE.NAME Cave\n'; el.dispatchEvent(new Event('input')); });
  await page.click('#btnSrcApply'); await wait(300);
  assert.equal(await page.evaluate(() => KG_APP.doc.file.maps.find(m => m.name === 'CAVE').title), 'Kallioluola');
  assert.ok((await tabText()).some(t => t.includes('kapteeni-aaltola.en.rlml.md')));
  assert.ok(!(await visible(page, '#srcNote')));
  const files = await page.evaluate(() => KG.rlml.projectFiles(KG_APP.doc.file).map(f => f.name));
  assert.deepEqual(files, ['kapteeni-aaltola.rlml.md', 'kapteeni-aaltola.paper.rlml.md', 'kapteeni-aaltola.fi.rlml.md', 'kapteeni-aaltola.en.rlml.md']);
  // hyväksyntä on peruttavissa
  await page.click('#btnPrev'); await wait(200);
  assert.equal(await page.evaluate(() => KG_APP.doc.file.maps.find(m => m.name === 'CAVE').title), 'Luola');
  await shot(page, 'lahdekoodi-muokattu');
  assert.deepEqual(errors, []);
  await close();
});

test('laivakartan miehistön voi poistaa selitteestä Tulostus-välilehdellä', async () => {
  const { page, errors, close } = await open(1440, 860);
  await page.select('#exSel', 'aaltola'); await wait(500);
  await page.$$eval('#mapCards .mapcard', cs => cs.find(c => /DECK/.test(c.textContent)).click()); await wait(300);
  await tab(page, 'print'); await wait(600);
  const labels = await page.$$eval('#legendPick label', ls => ls.map(l => l.textContent.trim()));
  assert.ok(labels.includes('miehistö'), `miehistö on valittavissa: ${labels.join(', ')}`);
  const h0 = await page.evaluate(() => KG.renderer.dims(KG_APP.doc, {}).VH);
  await page.$$eval('#legendPick label', ls => ls.find(l => l.textContent.trim() === 'miehistö').querySelector('input').click());
  await wait(500);
  assert.deepEqual(await page.evaluate(() => KG_APP.doc.atDecor), ['CREW']);
  const h1 = await page.evaluate(() => KG.renderer.dims(KG_APP.doc, {}).VH);
  assert.ok(h1 <= h0, 'selite ei kasvanut');
  const style = await page.evaluate(() => KG.rlml.serializeProject(KG_APP.doc.file).style);
  assert.match(style, /^- CREW decor$/m, 'valinta tallentuu paperityyliin');
  assert.deepEqual(errors, []);
  await close();
});

test('iso kartta (640 × 640) avautuu lukuun ja muokkaukseen; esikatselu näyttää otteen', async () => {
  const { page, errors, close } = await open(1440, 860);
  await page.$eval('#newW', el => { el.value = '640'; }); await page.$eval('#newH', el => { el.value = '640'; });
  await page.$eval('#newFill', el => { el.value = 'blank'; el.dispatchEvent(new Event('change')); });
  await page.click('#btnAddMap'); await wait(300);
  await tab(page, 'read'); await wait(1500);
  const cv = await page.$eval('#ed', el => [el.width, el.height]);
  assert.ok(cv[0] < 3000 && cv[1] < 3000, `kangas on näkymän kokoinen: ${cv}`);
  assert.match(await page.$eval('#renderInfo', el => el.textContent), /ote .* liian suuri/);
  await tab(page, 'edit');
  await page.evaluate(() => document.getElementById('edScroll').scrollTo(6000, 7000)); await wait(300);
  const r = await (await page.$('#edScroll')).boundingBox(); await page.mouse.click(r.x + 100, r.y + 100); await wait(200);
  const c = await page.evaluate(() => [KG_APP.editor.cur.x, KG_APP.editor.cur.y]);
  assert.ok(c[0] > 400 && c[1] > 400, `kursori kaukana kartalla: ${c}`);
  await page.keyboard.type('^'); await wait(100);
  assert.equal(await page.evaluate(([x, y]) => KG_APP.doc.grid[y][x], c), '^');
  assert.deepEqual(errors, []);
  await close();
});

test('karttalehdet: jako, lehtirajat, tilarivin lehti ja lehti per tiedosto -tallennus', async () => {
  const { page, errors, close } = await open(1440, 860);
  await page.$eval('#newFill', el => { el.value = 'gen'; el.dispatchEvent(new Event('change')); });
  await page.$eval('#newW', el => { el.value = '130'; }); await page.$eval('#newH', el => { el.value = '100'; });
  await page.click('#btnReplaceMap'); await wait(300);
  await page.$eval('#sheetDet', el => { el.open = true; });
  await page.$eval('#sheetW', el => { el.value = '64'; }); await page.$eval('#sheetH', el => { el.value = '48'; });
  await page.click('#btnAtlas'); await wait(300);
  assert.deepEqual(await page.evaluate(() => [KG_APP.doc.W, KG_APP.doc.H, KG_APP.doc.atlas.cols, KG_APP.doc.atlas.rows]), [192, 144, 3, 3]);
  assert.match(await page.$eval('#atlasInfo', el => el.textContent), /3 × 3 lehteä \(A01–C03\)/);
  const names = await page.evaluate(() => KG.rlml.projectFiles(KG_APP.doc.file)[0].text.match(/^map \S+$/gm));
  assert.ok(names.length >= 4 && names[0] === 'map MERIKARTTA.A01', names.join(','));
  // tilarivi kertoo lehden
  await tab(page, 'edit');
  await page.evaluate(() => document.getElementById('edScroll').scrollTo(64 * 13, 48 * 17)); await wait(300);
  const r = await (await page.$('#edScroll')).boundingBox(); await page.mouse.click(r.x + 20, r.y + 20); await wait(150);
  assert.match(await page.$eval('#cursorInfo', el => el.textContent), /^B02 · \d+,\d+/);
  // lehti per tiedosto; Lähdekoodissa lehdet yhden välilehden alla
  await tab(page, 'file'); await page.select('#atlasLayout', 'files'); await wait(200);
  const files = await page.evaluate(() => KG.rlml.projectFiles(KG_APP.doc.file).map(f => f.name));
  assert.ok(files.includes('kapteeni_aaltolan_kartta-A01.rlml.md'), files.join(','));
  await tab(page, 'src');
  const tabsText = await page.$$eval('#srcTabs .srctab', ts => ts.map(t => t.textContent));
  assert.ok(tabsText.some(t => /lehdet/.test(t)) === (files.length - 3 > 6), tabsText.join(' | '));
  // muokattu lehti ja hyväksyntä: atlas kootaan uudelleen
  const sheetFile = files.find(n => /-B02\.rlml\.md$/.test(n));
  await page.evaluate(n => { const sel = document.querySelector('#srcTabs .sheetsel'); if (sel) { sel.value = n; sel.dispatchEvent(new Event('change')); } else [...document.querySelectorAll('#srcTabs .srctab')].find(t => t.textContent.includes(n)).click(); }, sheetFile); await wait(100);
  await page.$eval('#srcTa', el => { const lines = el.value.split('\n'), i = lines.findIndex(l => l === '```') + 1; lines[i] = 'X' + lines[i].slice(1); el.value = lines.join('\n'); el.dispatchEvent(new Event('input')); });
  await page.click('#btnSrcApply'); await wait(300);
  assert.equal(await page.evaluate(() => KG_APP.doc.grid[48][64]), 'X');
  assert.equal(await page.evaluate(() => KG_APP.doc.file.maps.length), 1);
  // purku palauttaa tavallisen kartan
  await tab(page, 'file'); await page.click('#btnUnatlas'); await wait(200);
  assert.equal(await page.evaluate(() => !!KG_APP.doc.atlas), false);
  assert.deepEqual(errors, []);
  await close();
});

test('tilarivin valinnat pysyvät paikallaan, kun esikatselu kytketään pois', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'edit');
  const xs = () => page.$$eval('.edfoot .pvtoggle', els => els.map(e => Math.round(e.getBoundingClientRect().left)));
  const on = await xs(); await page.click('#pvToggle'); await wait(200); const off = await xs();
  assert.deepEqual(off, on);
  assert.deepEqual(errors, []);
  await close();
});

test('Nimet: alueen valinta näkyy esikatselussa punaisena ja lomake muuttaa nimeä ja piirtoa', async () => {
  const { page, errors, close } = await open(1440, 860);
  await tab(page, 'names');
  const rows = await page.$$('#nameList .nrow');
  assert.ok(rows.length > 0, 'oletuskartalla on alueita');
  const n = await page.$eval('#nameList .nrow', r => r.dataset.name);
  assert.equal(await page.$$eval('#pv #pvArea', e => e.length), 0, 'ei valintaa aluksi');
  await page.click('#nameList .nrow .nid'); await wait(150);
  assert.equal(await page.$$eval('#pv #pvArea path', e => e.length), 2, 'valittu alue piirretään esikatseluun');
  assert.ok(await visible(page, '#nameList .nrow.on .nopts'), 'valitun rivin asetukset auki');
  await page.$eval('#nameList .nrow.on .nhead input', i => { i.value = ''; });
  await page.type('#nameList .nrow.on .nhead input', 'Uusi nimi');
  await page.type('#nameList .nrow.on [data-p=size]', '14');
  await page.click('#nameList .nrow.on [data-p=hide]');
  const st = await page.evaluate(n => { const d = KG_APP.doc; return { t: d.texts[n], r: d.rules.find(r => r.name === n) }; }, n);
  assert.equal(st.t, 'Uusi nimi'); assert.equal(st.r.size, 14); assert.equal(st.r.hide, true);
  assert.match(await page.$eval('#rulesTa', t => t.value), new RegExp(`${n} size 14 hide`));
  await page.click('#nameList .nrow.on [data-p=hide]'); await page.$eval('#nameList .nrow.on [data-p=size]', i => { i.value = ''; i.dispatchEvent(new Event('input')); });
  assert.equal(await page.evaluate(n => KG_APP.doc.rules.some(r => r.name === n), n), false, 'tyhjä sääntö poistuu');
  await wait(800); // esikatselu piirretään uudelleen, valinta säilyy
  assert.equal(await page.$$eval('#pv #pvArea', e => e.length), 1);
  assert.deepEqual(errors, []);
  await close();
});

// RLML-generaattori (vaihe 4): wasm-moduuli latautuu vain http:n yli, joten testi
// palvelee sovelluksen kansion omalla palvelimellaan
test('RLML-generaattori: nupit generoivat uudelleen, skooppi ja korkeuskäyrät näkyvät', async () => {
  const http = await import('node:http'), fs = await import('node:fs');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    const p = path.join(ROOT, decodeURIComponent(new globalThis.URL(q.url, 'http://x').pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.setViewport({ width: 1400, height: 900 });
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await wait(1200);
    await tab(page, 'file');
    await page.select('#newFill', 'rlml');
    await page.waitForFunction(() => document.querySelectorAll('#rgName option').length > 0, { timeout: 20000 });
    await page.select('#rgName', 'STD.ISLANDS_MAP'); await wait(100);
    assert.deepEqual(await page.$$eval('#rgKnobs input', is => is.map(i => i.dataset.knob)), ['land', 'islands', 'palms', 'woods', 'hills', 'relief', 'width', 'height']);
    assert.equal(await page.$eval('label[for=rk_relief]', l => l.textContent), 'Korkeuserot');
    await page.click('#btnReplaceMap'); await wait(500);
    const grid = () => page.evaluate(() => KG_APP.doc.grid.join('\n'));
    assert.deepEqual(await page.evaluate(() => [KG_APP.doc.W, KG_APP.doc.H]), [64, 30]);
    const before = await grid();
    await page.evaluate(() => { const el = document.querySelector('#rgKnobs input[data-knob=land]'); el.value = 70; el.dispatchEvent(new Event('input')); });
    await wait(900);
    assert.notEqual(await grid(), before, 'nuppi generoi kartan uudelleen');
    assert.match(await page.$eval('#rgInfo', e => e.textContent), /Saaristo: 64 × 30 ruutua, 1 yritys/);
    // korkeuskäyrät ovat oletuksena pois ja valinta muistetaan
    await tab(page, 'print');
    assert.equal(await page.$eval('#optContours', c => c.checked), false);
    assert.equal(await page.$$eval('#pv path.contour', e => e.length), 0);
    await page.click('#optContours'); await wait(1500);
    assert.ok((await page.$$eval('#pv path.contour', e => e.length)) > 0, 'korkeuskäyrät piirtyvät');
    assert.equal(await page.evaluate(() => localStorage.getItem('kg.contours')), '1');
    // skooppi: paikallinen kenttä kartan päällä
    await tab(page, 'file');
    await page.select('#rgScope', 'ground'); await wait(900);
    await tab(page, 'print'); await wait(1200);
    assert.ok((await page.$$eval('#pv g.scope rect', e => e.length)) > 0, 'skooppi piirtyy');
    await shot(page, 'rlml-generaattori');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); srv.close(); }
});

// wasm latautuu vain verkko-osoitteesta: pieni palvelin testin ajaksi
async function serve() {
  const http = await import('node:http'), fs = await import('node:fs');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    const p = path.join(ROOT, decodeURIComponent(new globalThis.URL(q.url, 'http://x').pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return srv;
}

test('RLML-generaattori: koko valitusta kartasta nuppien rajoissa', async () => {
  const srv = await serve();
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errors = [];
  // itsenäisessä tilassa projektipalvelimen kysely (/api/project) saa 404:n; muut puuttuvat tiedostot ovat virheitä
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400 && !new globalThis.URL(r.url()).pathname.startsWith('/api/')) errors.push(`${r.status()} ${r.url()}`); });
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
  try {
    await page.setViewport({ width: 1400, height: 900 });
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await wait(1200);
    await tab(page, 'file');
    await page.select('#newFill', 'rlml');
    await page.waitForFunction(() => document.querySelectorAll('#rgName option').length > 0, { timeout: 20000 });
    await page.select('#rgName', 'STD.WOODLAND_MAP'); await wait(100);
    assert.ok(await visible(page, '#btnRgSize'), 'nappi näkyy, kun generaattorilla on leveys ja korkeus');
    const size = () => page.evaluate(() => [KG_APP.doc.W, KG_APP.doc.H]);
    // valittu kartta 90 × 40, jota korvataan: nupit saavat sen mitat ja korvaava kartta on samankokoinen
    await page.evaluate(() => { KG_APP.doc.W = 90; KG_APP.doc.H = 40; });
    await page.click('#btnRgSize'); await wait(100);
    const knob = k => page.$eval(`#rgKnobs input[data-knob=${k}]`, el => +el.value);
    assert.deepEqual([await knob('width'), await knob('height')], [90, 40]);
    await page.click('#btnReplaceMap'); await wait(600);
    assert.deepEqual(await size(), [90, 40]);
    // generoidun kartan koko seuraa nappia heti; liian iso kartta rajataan nupin ylärajaan
    await page.evaluate(() => { KG_APP.doc.W = 400; KG_APP.doc.H = 20; });
    await page.click('#btnRgSize'); await wait(900);
    assert.deepEqual(await size(), [256, 20]);
    assert.match(await page.$eval('#status', e => e.textContent), /rajasivat/);
    await shot(page, 'rlml-koko-valitusta');
    // maailmankin koko on nupeissa
    await page.evaluate(() => { const s = document.getElementById('rgName'); s.value = 'STD.WORLD'; s.dispatchEvent(new Event('change')); });
    await wait(100);
    assert.ok(await visible(page, '#btnRgSize'), 'maailmallakin on koko');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); srv.close(); }
});
