// The V1 browser gate for any app built on the V1 static kit: the eight V1 mandatory features (cb-system
// doctrine/CB_V1_MANDATORY_FEATURES.md, 1 Dec 2026), each exercised in headless Chrome at 1600×1000 and 390×844 on a
// device with nothing remembered, with screenshots and zero console errors. Adapted from Ascendency Mail
// scripts/ui/check-v1.mjs. Headless only: it never opens a window on anyone's screen.
//
//   node scripts/v1/v1-gate.mjs --url http://127.0.0.1:3022/ --out evidence/v1 [--repo .] [--label name]
//
// The page's own window.V1_CONFIG drives it: product name, the tour steps, and optional gate hooks:
//   gate: { screens: [{ name, go() }], empty: [{ name, go(), expect: 'regex source' }], ready: 'css selector' }
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]] : a), []));
const URL0 = args.url;
const OUT = args.out ?? 'evidence/v1';
const REPO = args.repo ?? '.';
const LABEL = args.label ?? '';
if (!URL0) { process.stderr.write('usage: v1-gate.mjs --url <page> [--out dir] [--repo dir] [--label name]\n'); process.exit(2); }
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const T = Number(process.env.WAIT_MS ?? 20_000);
const DESKTOP = { width: 1600, height: 1000 };
const PHONE = { width: 390, height: 844 };
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok) }); process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}\n`); };
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => {}); await p.screenshot({ path: join(OUT, `${LABEL ? `${LABEL}-` : ''}${name}.png`) }); };
const audio = (p, id) => p.evaluate((i) => { const a = document.getElementById(i); return a ? { src: a.getAttribute('src'), paused: a.paused, t: a.currentTime, rate: a.playbackRate } : null; }, id);
async function speaking(p, audioId, sel) {
  await p.waitForFunction(([id, s]) => { const a = document.getElementById(id); return a && !a.paused && a.currentTime > 0.6 && document.querySelectorAll(`${s} .v1k-w.v1k-now`).length === 1; }, [audioId, sel], { timeout: T, polling: 100 }).catch(() => {});
  return { ...(await audio(p, audioId)), now: await p.$$eval(`${sel} .v1k-w.v1k-now`, (n) => n.length) };
}
const visible = (p, sel) => p.evaluate((s) => { const n = document.querySelector(s); if (!n) return false; const r = n.getBoundingClientRect(); const cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05; }, sel);
const lum = (rgb) => { const c = (rgb.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

async function freshPage(browser, vp, extra = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1, isMobile: vp.width < 500, hasTouch: vp.width < 500, reducedMotion: 'reduce', ...extra });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  p.on('console', (m) => { if ((m.type() === 'error' && !/^Failed to load resource/.test(m.text())) || /Content Security Policy/i.test(m.text())) errors.push(`console: ${m.text()}`); });
  p.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  p.on('requestfailed', (r) => { if (!/favicon/.test(r.url()) && r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
  await p.goto(URL0, { waitUntil: 'load' });
  await p.waitForSelector('#v1k-bar', { timeout: T });
  return { p, ctx, errors };
}
const cfg = (p) => p.evaluate(() => { const C = window.V1_CONFIG; return { product: C.product, free: Boolean(C.free), steps: (C.tour ?? []).map((s) => ({ id: s.id, title: s.title })), screens: (C.gate?.screens ?? []).map((s) => s.name), empty: (C.gate?.empty ?? []).map((s) => ({ name: s.name, expect: s.expect })), help: C.help.items.length }; });
async function runHook(p, kind, i) {
  await p.evaluate(async ([k, n]) => { const h = window.V1_CONFIG.gate[k][n]; await h.go(window.V1Kit); }, [kind, i]);
  await p.waitForTimeout(400);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [label, vp, tag] of [['laptop', DESKTOP, '1600'], ['phone', PHONE, '390']]) {
  process.stdout.write(`\n— ${label} ${vp.width}×${vp.height}, a device with nothing remembered (${URL0})\n`);
  const { p, errors } = await freshPage(browser, vp);
  const C = await cfg(p);

  // §3 Welcome on first open.
  const welcomed = await p.waitForSelector('#v1k-welcome[open]', { timeout: T }).then(() => true).catch(() => false);
  const wText = welcomed ? await p.textContent('#v1k-welcome') : '';
  check(`${label} §3: the first open shows a welcome that names ${C.product} and says what it does`, welcomed && wText.includes(C.product) && (await p.evaluate(() => document.getElementById('v1k-welcome-text').textContent.length)) > 60);
  check(`${label} §3: the welcome offers Show me how and Start`, await visible(p, '#v1k-welcome-tour') && await visible(p, '#v1k-welcome-start'));
  check(`${label} §2: the welcome says who made it and what else we make, with links`, /Ascendency Labs/.test(wText) && await p.$$eval('#v1k-welcome a[href^="https://github.com/ascendencylabsorg"]', (a) => a.length >= 2));
  const ws = await speaking(p, 'v1k-welcome-audio', '#v1k-welcome');
  check(`${label} §5: the welcome reads itself aloud (Kokoro clip) with exactly one word lit`, /\/bf_emma\/welcome-screen\.mp4$/.test(ws.src ?? '') && !ws.paused && ws.now === 1, `${ws.src} now=${ws.now}`);
  await shot(p, `${tag}-01-welcome`);
  check(`${label} §5: the welcome has pause/play, speed 0.5–2× and a voice choice`, await visible(p, '#v1k-welcome-play') && await visible(p, '#v1k-welcome-speed') && (await p.$$eval('#v1k-welcome-voice option', (o) => o.length)) === 4);
  await p.click('#v1k-welcome-play');
  check(`${label} §5: pause stops the welcome's voice`, await p.waitForFunction(() => document.getElementById('v1k-welcome-audio')?.paused, null, { timeout: T }).then(() => true).catch(() => false));
  await p.click('#v1k-welcome-start');
  await p.reload(); await p.waitForSelector('#v1k-bar', { timeout: T }); await p.waitForTimeout(600);
  check(`${label} §3: the welcome is remembered on this device (not shown again)`, !(await p.isVisible('#v1k-welcome[open]')));

  // §1 §2 §4 §6 §7 §8 on every screen.
  const screens = [{ name: 'first screen', i: -1 }, ...C.screens.map((name, i) => ({ name, i }))];
  for (const s of screens) {
    if (s.i >= 0) await runHook(p, 'screens', s.i);
    const top = await p.evaluate(() => {
      const vis = (sel) => { const n = document.querySelector(sel); if (!n) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.left < innerWidth && r.right > 0; };
      const m = document.getElementById('v1k-maker');
      return { name: vis('#v1k-product') && document.getElementById('v1k-product').textContent.trim(), nameClipped: (() => { const n = document.getElementById('v1k-product'); return n ? n.scrollWidth > n.clientWidth + 1 : true; })(), mark: vis('#v1k-brand svg[aria-label="Ascendency"]'), maker: vis('#v1k-maker') && m.textContent.replace(/\s+/g, ' ').trim(), makerHref: m?.href,
        clock: vis('#v1k-clock .jv-clock-time'), welcome: vis('#v1k-welcome-btn'), help: vis('#v1k-help-btn'), listen: vis('#v1k-listen'), tour: vis('#v1k-tour-btn'), theme: vis('#v1k-theme'),
        hscroll: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    check(`${label} §1 on ${s.name}: "${C.product}" in full and the Ascendency mark are on screen`, top.name === C.product && !top.nameClipped && top.mark, `name=${top.name} clipped=${top.nameClipped}`);
    const makerText = C.free ? 'Free · Made by Ascendency Labs' : 'Made by Ascendency Labs';
    check(`${label} §2 on ${s.name}: "${makerText}" links to us`, top.maker === makerText && top.makerHref === 'https://github.com/ascendencylabsorg', top.maker);
    check(`${label} §4/§6/§7/§8 on ${s.name}: clock, Welcome, What to do, Read aloud, Tour and theme are all in the header`, top.clock && top.help && top.welcome && top.listen && top.tour && top.theme, JSON.stringify(top));
    check(`${label} on ${s.name}: no sideways scrolling`, !top.hscroll);
    await shot(p, `${tag}-02-screen-${s.name.replace(/\W+/g, '-').toLowerCase()}`);
  }

  // §4 What to do, one click away; it reads itself aloud (§5).
  await p.click('#v1k-help-btn');
  await p.waitForSelector('#v1k-help[open]', { timeout: T });
  const items = await p.$$eval('#v1k-help-list li', (l) => l.length);
  check(`${label} §4: What to do opens from the header with ${items} plain-English tasks, the tour and the welcome`, items >= 3 && items === C.help && await p.isVisible('#v1k-help-tour') && await p.isVisible('#v1k-help-welcome'));
  await p.click('#v1k-help-play');
  const hs = await speaking(p, 'v1k-help-audio', '#v1k-help');
  check(`${label} §5: What to do reads itself aloud with exactly one word lit`, /\/help-panel\.mp4$/.test(hs.src ?? '') && !hs.paused && hs.now === 1, `${hs.src} now=${hs.now}`);
  await p.click('#v1k-help-speed button[aria-label^="Faster"]');
  await p.selectOption('#v1k-help-voice', 'bm_fable');
  await p.waitForFunction(() => { const a = document.getElementById('v1k-help-audio'); return /\/bm_fable\/help-panel\.mp4$/.test(a?.getAttribute('src') ?? '') && a.playbackRate === 1.25; }, null, { timeout: T }).catch(() => {});
  const hv = await audio(p, 'v1k-help-audio');
  check(`${label} §5: speed and voice change the help's narration live`, hv.rate === 1.25 && /\/bm_fable\/help-panel\.mp4$/.test(hv.src ?? ''), `${hv.rate} ${hv.src}`);
  await shot(p, `${tag}-03-what-to-do`);
  await p.click('#v1k-help-about');
  await p.waitForSelector('#v1k-about[open]', { timeout: T });
  const about = await p.textContent('#v1k-about');
  check(`${label} §2: About says who we are and what else we make`, /Ascendency Labs/.test(about) && /Ascendency Mail/.test(about) && /Video Edit Pro/.test(about));
  await shot(p, `${tag}-04-about`);
  await p.keyboard.press('Escape');

  // §5 remembered; §8 the welcome reopens from the header.
  await p.reload(); await p.waitForSelector('#v1k-bar', { timeout: T });
  await p.click('#v1k-welcome-btn');
  await p.waitForSelector('#v1k-welcome[open]', { timeout: T });
  check(`${label} §5/§8: the welcome reopens from the header, with the speed and voice remembered`, (await p.textContent('#v1k-welcome-speed output')) === '1.25×' && (await p.inputValue('#v1k-welcome-voice')) === 'bm_fable');
  await p.click('#v1k-welcome-start');

  // §5/§8 Read aloud from the header.
  await p.click('#v1k-listen');
  const ra = await p.waitForFunction(() => { const a = document.getElementById('v1k-help-audio'); return a && !a.paused && document.querySelectorAll('#v1k-help .v1k-w.v1k-now').length === 1; }, null, { timeout: T }).then(() => true).catch(() => false);
  check(`${label} §5/§8: Read aloud in the header speaks (What to do, one word lit)`, ra);
  await p.keyboard.press('Escape');

  // §4/§8 The tour replays from the header and spotlights the real controls.
  await p.click('#v1k-tour-btn');
  const toured = await p.waitForSelector('#v1k-tour', { timeout: T }).then(() => true).catch(() => false);
  check(`${label} §8: the tour replays from the header`, toured);
  const ts = await speaking(p, 'v1k-tour-audio', '#v1k-tour');
  check(`${label} §5: the tour reads itself aloud with exactly one word lit`, !ts.paused && ts.now === 1, `${ts.src} now=${ts.now}`);
  const lit = [];
  for (let k = 0; k < C.steps.length; k++) {
    await p.waitForFunction((title) => document.getElementById('v1k-tour-title')?.textContent === title, C.steps[k].title, { timeout: T }).catch(() => {});
    await p.waitForTimeout(500);
    const hole = await p.evaluate(() => { const h = document.querySelector('.v1k-tour-hole'); const r = h.getBoundingClientRect(); return { on: getComputedStyle(h).opacity === '1', w: r.width, h: r.height }; });
    lit.push(hole.on && hole.w > 8 && hole.h > 8 ? 1 : 0);
    if (k === Math.min(1, C.steps.length - 1)) await shot(p, `${tag}-05-tour-step-${k + 1}`);
    if (k < C.steps.length - 1) await p.click('#v1k-tour-next');
  }
  const litCount = lit.reduce((a, b) => a + b, 0);
  check(`${label} §4: the tour walks ${C.steps.length} steps and spotlights a real control on ${litCount} of them`, C.steps.length >= 4 && litCount >= C.steps.length - 1, lit.join(''));
  await p.keyboard.press('Escape');
  check(`${label} §4: Escape leaves the tour`, !(await p.$('#v1k-tour')));

  // §4 Empty states say what to do next.
  for (let k = 0; k < C.empty.length; k++) {
    await runHook(p, 'empty', k);
    const txt = await p.evaluate(() => document.body.innerText);
    check(`${label} §4: ${C.empty[k].name} says what to do next`, new RegExp(C.empty[k].expect, 'i').test(txt), C.empty[k].expect);
    await shot(p, `${tag}-06-empty-${k + 1}`);
  }

  // §7 Themes: J.A.R.V.I.S. by default; Black and a light choice; remembered; never white by default.
  const options = await p.$$eval('#v1k-theme option', (o) => o.map((x) => x.value));
  const def = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, html: getComputedStyle(document.documentElement).backgroundColor }));
  const clear = (c) => /rgba\(.*,\s*0\)$/.test(c);
  const bgL = !clear(def.bg) ? lum(def.bg) : !clear(def.html) ? lum(def.html) : 1;   // nothing painted = the browser's white
  check(`${label} §7: J.A.R.V.I.S. is the default on a new device, and the page is dark, never white`, def.theme === 'jarvis' && bgL < 0.08, `${def.theme} bg=${def.bg}/${def.html}`);
  check(`${label} §7: the theme switch offers J.A.R.V.I.S., Black and a light theme`, options.includes('jarvis') && options.includes('black') && (options.includes('daylight') || options.includes('white')), options.join(', '));
  await p.selectOption('#v1k-theme', 'black');
  await p.waitForTimeout(300);
  await shot(p, `${tag}-07-theme-black`);
  const light = options.includes('daylight') ? 'daylight' : 'white';
  await p.selectOption('#v1k-theme', light); await p.waitForTimeout(300);
  const clockOk = await p.evaluate(() => { const t = document.querySelector('#v1k-clock .jv-clock-time'); const pl = document.querySelector('#v1k-clock .jv-clock-plate'); return [getComputedStyle(t).color, getComputedStyle(pl).backgroundColor]; });
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  check(`${label} §6: the clock is readable in the light theme (${ratio(...clockOk).toFixed(1)}:1)`, ratio(...clockOk) >= 7);
  await shot(p, `${tag}-08-theme-${light}`);
  await p.selectOption('#v1k-theme', 'black');
  await p.reload(); await p.waitForSelector('#v1k-bar', { timeout: T });
  check(`${label} §7: the theme choice is remembered`, await p.evaluate(() => document.documentElement.dataset.theme === 'black'));
  const blackBg = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).backgroundColor]);
  const bl = !clear(blackBg[0]) ? lum(blackBg[0]) : !clear(blackBg[1]) ? lum(blackBg[1]) : 1;
  check(`${label} §7: Black really is black behind the page`, bl < 0.02, blackBg.join(' / '));
  await p.selectOption('#v1k-theme', 'jarvis');

  check(`${label}: zero console errors and no failed requests`, errors.length === 0, errors.slice(0, 6).join(' | '));
  await p.context().close();
}

// §6 The clock follows the device's own time zone.
{
  const { p, ctx } = await freshPage(browser, DESKTOP, { timezoneId: 'Asia/Dubai' });
  await p.waitForSelector('#v1k-clock .jv-clock-time', { timeout: T });
  const place = await p.textContent('#v1k-clock .jv-clock-meta .place');
  const shown = (await p.textContent('#v1k-clock .jv-clock-time')).trim();
  const expected = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  check('§6: on a device set to Dubai, the header clock says Dubai and shows Dubai time', /Dubai/i.test(place) && shown.startsWith(expected.slice(0, 2)), `${place} ${shown} (expected ${expected})`);
  await ctx.close();
}
await browser.close();

// §5 No browser or system voice anywhere in the repo's code.
const offenders = [];
const BANNED = new RegExp(['speech', 'Synthesis\\.|Speech', 'Synthesis', 'Utterance'].join(''));   // built, so this file does not match itself
(function walk(d) {
  for (const f of readdirSync(d)) {
    if (/^(\.git|node_modules|evidence|output|narration)$/.test(f)) continue;
    const full = join(d, f); const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (/\.(m?js|cjs|ts|tsx|jsx|html|py)$/.test(extname(f)) && st.size < 3e6 && BANNED.test(readFileSync(full, 'utf8'))) offenders.push(full);
  }
})(REPO);
check('§5: no browser or system voice (speech-synthesis API) anywhere in the repo', offenders.length === 0, offenders.join(', '));

const passed = results.filter((r) => r.ok).length;
process.stdout.write(`\n${passed}/${results.length} V1 mandatory-feature checks passed\n`);
process.exit(passed === results.length ? 0 : 1);
