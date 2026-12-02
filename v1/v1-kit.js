/* Ascendency V1 static kit: the eight V1 mandatory features (cb-system doctrine/CB_V1_MANDATORY_FEATURES.md, 1 Dec 2026)
 * for any static HTML/JS app, in one file. Ported from Ascendency Mail (public/js/onboarding.js, tour.js, narration.js,
 * voices.js, theme.js) and the V1 kit (docs/standards/bse-001/v1-kit). No dependencies, no build step, works over http
 * and from file://.
 *
 * A page loads, in this order:
 *   <link rel="stylesheet" href="v1/v1-kit.css">
 *   <script src="v1/v1.config.js"></script>      window.V1_CONFIG (product name, welcome, help, tour steps)
 *   <script src="v1/v1-kit.js"></script>         this file; it loads v1-clock.js and the narration timings itself
 *
 * Read aloud: natural Kokoro voices only, pre-rendered per text per voice by scripts/v1/build-narration.mjs into
 * v1/narration/<config id>/<voice>/<clip>.mp4 with the engine's word timings in .../timings.js. There is no
 * speechSynthesis (browser/system voices are banned, 18 Nov 2026) anywhere in this kit.
 */
(function () {
  'use strict';
  if (window.V1Kit) return;
  const C = window.V1_CONFIG;
  if (!C || !C.id || !C.product) { console.warn('V1 kit: window.V1_CONFIG with id and product is required'); return; }

  const KIT_SRC = (document.currentScript && document.currentScript.src) || '';
  const BASE = C.base || KIT_SRC.replace(/[^/]*$/, '');
  const NARR = `${BASE}narration/${C.id}/`;
  const MAKER = { name: 'Ascendency Labs', url: 'https://github.com/ascendencylabsorg' };
  const OTHER = C.otherProducts || [
    { name: 'Ascendency Mail', what: 'Your own email software: every mailbox on your own server, with nobody else reading it.', url: 'https://github.com/ascendencylabsorg' },
    { name: 'Ascendency Video Edit Pro', what: 'A free, open-source video editor that runs in your browser.', url: 'https://github.com/ascendencylabsorg/ascendency-video-edit-pro' },
  ];
  const VOICES = [
    { id: 'bf_emma', label: 'Emma · British' },
    { id: 'bf_isabella', label: 'Isabella · British' },
    { id: 'bm_george', label: 'George · British' },
    { id: 'bm_fable', label: 'Fable · British' },
  ];
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const THEME_LABELS = { jarvis: 'J.A.R.V.I.S.', midnight: 'Midnight', black: 'Black', daylight: 'Daylight', white: 'White' };
  const THEMES = (C.themes || ['jarvis', 'midnight', 'black', 'daylight']).filter((t) => THEME_LABELS[t]);
  const THEME_META = { jarvis: '#041019', midnight: '#05070c', black: '#000000', daylight: '#e3edf2', white: '#fbfbfc' };
  const MAKER_TEXT = C.free ? 'Free · Made by Ascendency Labs' : 'Made by Ascendency Labs';

  // ---------- small helpers ----------
  const K = (k) => `v1k:${C.id}:${k}`;
  const local = {
    get(k, d) { try { const v = localStorage.getItem(K(k)); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(K(k), JSON.stringify(v)); } catch (e) { /* private window: this visit only */ } },
  };
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className = v;
      else n.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return n;
  }
  const fill = (n, ...kids) => { n.replaceChildren(); kids.flat().forEach((k) => k && n.append(k)); return n; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(sel, ms = 4000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const n = document.querySelector(sel); if (n && n.getClientRects().length) return n; await wait(60); }
    return null;
  }
  const isPhone = () => matchMedia('(max-width: 860px)').matches;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ext = (href, text, cls) => el('a', { href, target: '_blank', rel: 'noopener', class: cls }, text);

  const ICONS = {
    welcome: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 14.2a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Zm1.4-5.2c-.6.4-.8.7-.8 1.4h-2c0-1.4.5-2.1 1.5-2.8.7-.5 1-.8 1-1.4 0-.7-.5-1.2-1.3-1.2-.9 0-1.4.6-1.5 1.4l-2-.3C8.5 7.4 10 6.2 11.9 6.2c2 0 3.4 1.2 3.4 2.9 0 1.2-.6 2-1.9 2.9Z',
    listen: 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-8.8v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z',
    tour: 'M8 5v14l11-7z',
  };
  const icon = (name) => {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', ICONS[name]); p.setAttribute('fill', 'currentColor'); s.append(p);
    return s;
  };

  /** The Ascendency "A" mark, the same drawing as Ascendency Mail and every Ascendency product, in the theme's accent. */
  function mark() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Ascendency');
    [['path', { d: 'M8 0H64V56L56 64H0V8Z', fill: 'var(--v1k-panel)', stroke: 'var(--v1k-line-strong)', 'stroke-width': 2 }],
      ['path', { d: 'M32 9 9 55h11.2l4.4-9.4h14.8l4.4 9.4H55L32 9Zm-4.1 29.4L32 29.7l4.1 8.7h-8.2Z', fill: 'var(--v1k-accent)' }],
      ['path', { d: 'M27.6 19.4 32 10.5l4.4 8.9L32 17.1l-4.4 2.3Z', fill: 'var(--v1k-amber)' }]].forEach(([t, a]) => {
      const n = document.createElementNS(ns, t); Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v))); svg.append(n);
    });
    return svg;
  }
  const makerLink = (id) => el('a', { class: 'v1k-maker', id, href: MAKER.url, target: '_blank', rel: 'noopener', title: `${MAKER_TEXT}. Visit ${MAKER.name} on GitHub.` },
    ...(C.free ? [el('b', {}, 'Free'), ' · Made by Ascendency Labs'] : ['Made by Ascendency Labs']));

  // ---------- script loading (clock, narration timings) ----------
  function loadScript(src) {
    return new Promise((res) => { const s = el('script', { src }); s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); });
  }
  let timingsP = null;
  const loadTimings = () => (timingsP ??= loadScript(`${NARR}timings.js`).then(() => (window.V1_TIMINGS && window.V1_TIMINGS[C.id]) || {}));

  // ---------- voices and speed, remembered per device ----------
  const prefListeners = new Set();
  const onPrefs = (fn) => { prefListeners.add(fn); return () => prefListeners.delete(fn); };
  function prefs() {
    const voice = local.get('voice', VOICES[0].id);
    const speed = Number(local.get('speed', 1));
    return { voice: VOICES.some((v) => v.id === voice) ? voice : VOICES[0].id, speed: SPEEDS.includes(speed) ? speed : 1 };
  }
  const notify = () => prefListeners.forEach((fn) => fn(prefs()));
  function setVoice(id) { if (VOICES.some((v) => v.id === id)) { local.set('voice', id); notify(); } }
  function setSpeed(s) { const n = Number(s); if (SPEEDS.includes(n)) { local.set('speed', n); notify(); } }

  function speedControl(name, id) {
    const out = el('output', { 'aria-live': 'polite' });
    const slower = el('button', { type: 'button', 'aria-label': `Slower ${name}`, title: 'Slower' }, '−');
    const faster = el('button', { type: 'button', 'aria-label': `Faster ${name}`, title: 'Faster' }, '+');
    const draw = ({ speed }) => { out.textContent = `${speed}×`; slower.disabled = speed <= SPEEDS[0]; faster.disabled = speed >= SPEEDS[SPEEDS.length - 1]; };
    const shift = (d) => { const i = SPEEDS.indexOf(prefs().speed); setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + d))]); };
    slower.addEventListener('click', () => shift(-1));
    faster.addEventListener('click', () => shift(1));
    const g = el('span', { class: 'v1k-speed', id, role: 'group', 'aria-label': `${name} speed` }, slower, out, faster);
    draw(prefs());
    g.dispose = onPrefs(draw);
    return g;
  }
  function voiceSelect(name, id) {
    const sel = el('select', { class: 'v1k-select', id, 'aria-label': `${name} voice` }, VOICES.map((v) => el('option', { value: v.id }, v.label)));
    sel.value = prefs().voice;
    sel.addEventListener('change', () => setVoice(sel.value));
    sel.dispose = onPrefs((p) => { if (sel.value !== p.voice) sel.value = p.voice; });
    return sel;
  }

  // ---------- word highlighting from the engine's own timings ----------
  function wrapWords(container, text, offset) {
    fill(container);
    const words = []; const re = /\S+/g; let m; let last = 0;
    while ((m = re.exec(text))) {
      if (m.index > last) container.append(document.createTextNode(text.slice(last, m.index)));
      const span = el('span', { class: 'v1k-w' }, m[0]);
      words.push({ el: span, s: offset + m.index, e: offset + m.index + m[0].length });
      container.append(span);
      last = m.index + m[0].length;
    }
    if (last < text.length) container.append(document.createTextNode(text.slice(last)));
    return words;
  }
  function timeWords(words, engine, dur) {
    for (const w of words) {
      const hits = engine.filter(([loc]) => loc >= w.s && loc < w.e);
      w.start = hits.length ? Math.min(...hits.map((h) => h[2])) : null;
      w.end = hits.length ? Math.max(...hits.map((h) => h[3])) : null;
    }
    for (let i = 0; i < words.length; i++) {
      if (words[i].start !== null) continue;
      let j = i; while (j < words.length && words[j].start === null) j++;
      const a = i > 0 ? words[i - 1].end : 0; const b = j < words.length ? words[j].start : dur ?? a; const n = j - i;
      for (let k = 0; k < n; k++) { words[i + k].start = a + ((b - a) * k) / n; words[i + k].end = a + ((b - a) * (k + 1)) / n; }
      i = j - 1;
    }
    for (let i = 1; i < words.length; i++) if (words[i].start < words[i - 1].start) words[i].start = words[i - 1].start;
    return words;
  }
  function markWords(words, t) {
    let now = -1;
    for (let i = 0; i < words.length; i++) if (words[i].start <= t) now = i; else break;
    words.forEach((w, i) => { w.el.classList.toggle('v1k-now', i === now); w.el.classList.toggle('v1k-said', i < now); });
  }

  /** A narration transport: play/pause, speed, voice, note. Ids `${prefix}-play|-speed|-voice|-note|-audio`. */
  function createNarration({ prefix, label, host, onEnded }) {
    const audio = el('audio', { preload: 'none', id: `${prefix}-audio` });
    if ('preservesPitch' in audio) audio.preservesPitch = true;
    const play = el('button', { type: 'button', class: 'v1k-btn v1k-btn--sm v1k-narr-play', id: `${prefix}-play`, 'aria-pressed': 'false' },
      el('span', { class: 'v1k-wave', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')), el('span', { class: 'v1k-narr-play-label' }, 'Play'));
    const speed = speedControl(label, `${prefix}-speed`);
    const voice = voiceSelect(label, `${prefix}-voice`);
    const note = el('p', { class: 'v1k-narr-note', id: `${prefix}-note`, role: 'status' });
    const bar = el('div', { class: 'v1k-narr', role: 'group', 'aria-label': `${label}: read aloud` }, play, speed, voice, note, audio);
    if (host) host.append(bar);
    let words = []; let clip = null; let raf = 0; let timings = {};
    const speaking = (on) => (host?.closest('.v1k-tour-card, dialog') ?? host)?.classList.toggle('v1k-speaking', on);
    const setPlaying = (on) => {
      play.setAttribute('aria-pressed', String(on)); play.classList.toggle('v1k-playing', on);
      play.querySelector('.v1k-narr-play-label').textContent = on ? 'Pause' : 'Play';
      play.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} the ${label.toLowerCase()} read-aloud`);
      if (on) speaking(true);
    };
    const tick = () => { markWords(words, audio.currentTime); if (!audio.paused) raf = requestAnimationFrame(tick); };
    const say = (msg) => { note.textContent = msg; };
    const refused = (e) => { if (e && e.name === 'AbortError') return; setPlaying(false); say('Your browser held the sound back until you press Play. The words above still explain everything.'); };
    audio.addEventListener('play', () => { setPlaying(true); cancelAnimationFrame(raf); tick(); });
    audio.addEventListener('pause', () => { setPlaying(false); cancelAnimationFrame(raf); });
    audio.addEventListener('ended', () => { cancelAnimationFrame(raf); words.forEach((w) => { w.el.classList.add('v1k-said'); w.el.classList.remove('v1k-now'); }); setPlaying(false); onEnded && onEnded(clip); });
    audio.addEventListener('error', () => { if (audio.getAttribute('src')) say('This narration could not load. The words above still explain it.'); });
    const src = (v, id) => `${NARR}${v}/${id}.mp4`;
    const offPrefs = onPrefs((p) => {
      audio.playbackRate = p.speed; audio.defaultPlaybackRate = p.speed;
      const t = timings && timings[p.voice] && timings[p.voice][clip];
      if (!clip || !t || audio.getAttribute('src') === src(p.voice, clip)) return;
      const at = words.findIndex((w) => w.el.classList.contains('v1k-now'));
      const wasPlaying = !audio.paused;
      timeWords(words, t.words, t.dur);
      audio.src = src(p.voice, clip); audio.playbackRate = p.speed;
      if (at > 0) audio.currentTime = words[at].start;
      if (wasPlaying) audio.play().catch(refused);
    });
    async function load(clipId, bodyEl, text) {
      cancelAnimationFrame(raf); audio.pause(); clip = clipId;
      const parts = Array.isArray(bodyEl) ? bodyEl : [{ el: bodyEl, text }];
      let offset = 0; words = [];
      parts.forEach((part, k) => {
        if (k > 0) offset += part.gap ?? 2;
        part.el.classList.add('v1k-narrated');
        words.push(...wrapWords(part.el, part.text, offset));
        offset += part.text.length;
      });
      speaking(false); say('');
      const mine = words;
      timings = await loadTimings();
      if (words !== mine) return words;
      const p = prefs();
      const t = timings && timings[p.voice] && timings[p.voice][clipId];
      if (t) { timeWords(words, t.words, t.dur); audio.src = src(p.voice, clipId); audio.playbackRate = p.speed; audio.defaultPlaybackRate = p.speed; }
      else { audio.removeAttribute('src'); say('Narration is not available for this text. The words above explain it.'); }
      return words;
    }
    return {
      bar, audio, load, playButton: play,
      async play() { if (audio.getAttribute('src')) { say(''); audio.playbackRate = prefs().speed; await audio.play().catch(refused); } },
      pause() { audio.pause(); },
      async toggle() { if (!audio.getAttribute('src')) { say('There is no narration for this text in this voice.'); return; } if (audio.paused) await this.play(); else audio.pause(); },
      stop() { cancelAnimationFrame(raf); audio.pause(); words.forEach((w) => w.el.classList.remove('v1k-now', 'v1k-said')); speaking(false); },
      dispose() { cancelAnimationFrame(raf); audio.pause(); audio.removeAttribute('src'); audio.load(); offPrefs(); speed.dispose(); voice.dispose(); },
    };
  }

  // ---------- the copy that is narrated (scripts/v1/build-narration.mjs reads the same config) ----------
  const W = C.welcome || {};
  const H = C.help || {};
  const helpParts = () => [H.intro, ...(H.items || []).map(([t, b]) => `${t}. ${b}`)];

  // ---------- dialogs ----------
  function dialog(id, title, cls) {
    let d = document.getElementById(id);
    if (!d) { d = el('dialog', { id, class: `v1k-dialog ${cls || ''}` }); document.body.append(d); }
    const body = el('div', { class: 'v1k-dialog-body' });
    fill(d, el('div', { class: 'v1k-dialog-head' }, el('h2', { id: `${id}-title` }, title),
      el('button', { type: 'button', class: 'v1k-x', 'aria-label': 'Close', onclick: () => { if (id === 'v1k-welcome') local.set('welcome-seen', true); d.close(); } }, '×')), body);
    d.setAttribute('aria-labelledby', `${id}-title`);
    return { d, body };
  }
  const markRow = (code) => el('div', { class: 'v1k-mark-row' }, mark(), el('div', {}, el('span', { class: 'v1k-code' }, code), el('h3', {}, C.product)));
  const moreFromUs = () => {
    const links = [...OTHER.map((p) => ext(p.url, p.name)), ext(MAKER.url, 'Ascendency Labs on GitHub')];
    return el('p', { class: 'v1k-hint' }, 'More from us: ', ...links.flatMap((a, i) => (i ? [' · ', a] : [a])));
  };

  function openWelcome({ auto = false } = {}) {
    closeAll();
    const { d, body } = dialog('v1k-welcome', 'Welcome', 'v1k-welcome');
    const lede = el('p', { class: 'v1k-lede', id: 'v1k-welcome-text' });
    const who = el('p', { class: 'v1k-who', id: 'v1k-welcome-who' });
    const host = el('div');
    const show = el('button', { type: 'button', class: 'v1k-btn v1k-btn--primary', id: 'v1k-welcome-tour' }, icon('tour'), 'Show me how');
    const start = el('button', { type: 'button', class: 'v1k-btn', id: 'v1k-welcome-start' }, 'Start');
    fill(body, markRow('Welcome'), lede, who, moreFromUs(), el('div', { class: 'v1k-actions' }, show, start), host);
    const narr = createNarration({ prefix: 'v1k-welcome', label: 'Welcome', host });
    narr.playButton.addEventListener('click', () => narr.toggle());
    narr.load('welcome-screen', [{ el: lede, text: W.parts[0] }, { el: who, text: W.parts[1] }]).then(() => { if (d.open) narr.play(); });
    const done = () => { local.set('welcome-seen', true); narr.dispose(); };
    show.addEventListener('click', () => { local.set('welcome-seen', true); d.close(); startTour({ from: document.getElementById('v1k-tour-btn') }); });
    start.addEventListener('click', () => { local.set('welcome-seen', true); d.close(); C.onStart && C.onStart(); });
    d.addEventListener('close', done, { once: true });
    d.showModal();
    (auto ? start : show).focus();
  }

  function openHelp({ speak = false } = {}) {
    closeAll();
    const { d, body } = dialog('v1k-help', H.title || 'What to do', 'v1k-help');
    const intro = el('p', { class: 'v1k-lede', id: 'v1k-help-intro' });
    const items = (H.items || []).map(() => ({ h: el('h3'), p: el('p') }));
    const host = el('div');
    fill(body, el('span', { class: 'v1k-code' }, `What to do · ${C.product}`), intro,
      el('ol', { class: 'v1k-help-list', id: 'v1k-help-list' }, items.map(({ h, p }) => el('li', {}, h, p))),
      host,
      el('div', { class: 'v1k-actions' },
        el('button', { type: 'button', class: 'v1k-btn v1k-btn--primary', id: 'v1k-help-tour', onclick: () => { d.close(); startTour({ from: document.getElementById('v1k-help-btn') }); } }, icon('tour'), 'Replay the tour'),
        el('button', { type: 'button', class: 'v1k-btn', id: 'v1k-help-welcome', onclick: () => { d.close(); openWelcome(); } }, 'Open the welcome'),
        el('button', { type: 'button', class: 'v1k-btn', id: 'v1k-help-about', onclick: () => { d.close(); openAbout(); } }, 'About')));
    const narr = createNarration({ prefix: 'v1k-help', label: 'Help', host });
    narr.playButton.addEventListener('click', () => narr.toggle());
    const parts = helpParts();
    const blocks = [{ el: intro, text: parts[0] }];
    (H.items || []).forEach(([title], k) => { blocks.push({ el: items[k].h, text: `${title}.` }); blocks.push({ el: items[k].p, text: parts[k + 1].slice(title.length + 2), gap: 1 }); });
    narr.load('help-panel', blocks).then(() => { if (speak && d.open) narr.play(); });
    d.addEventListener('close', () => narr.dispose(), { once: true });
    d.showModal();
    (speak ? document.getElementById('v1k-help-play') : document.getElementById('v1k-help-tour')).focus();
  }

  function openAbout() {
    closeAll();
    const A = C.about || {};
    const { d, body } = dialog('v1k-about', `About ${C.product}`, 'v1k-about');
    fill(body, markRow('About'),
      el('p', {}, A.what || W.parts[0]),
      el('p', {}, 'Ascendency Labs builds software and gives it away, so more people can do their best work. ', ext(MAKER.url, 'See everything we make on GitHub.')),
      el('span', { class: 'v1k-code' }, 'What else we make'),
      el('ul', { class: 'v1k-products' }, OTHER.map((p) => el('li', {}, el('b', {}, ext(p.url, p.name)), el('span', {}, p.what)))),
      el('dl', { class: 'v1k-facts' },
        el('dt', {}, 'Made by'), el('dd', {}, MAKER_TEXT),
        el('dt', {}, 'Version'), el('dd', {}, A.version || '0.1 (version one in progress)'),
        el('dt', {}, 'Who it is for'), el('dd', {}, A.audience || 'Ascendency, internal'),
        el('dt', {}, 'Voices'), el('dd', {}, 'Kokoro-82M, generated on our own machines. No browser voices.')));
    d.showModal();
    d.querySelector('.v1k-x').focus();
  }
  function closeAll() { document.querySelectorAll('dialog.v1k-dialog[open]').forEach((d) => d.close()); if (tour) endTour({ quiet: true }); }

  // ---------- the guided tour ----------
  const STEPS = C.tour || [];
  let tour = null; let ti = -1; let advanceTimer = 0; let opener = null;
  function targetOf(step) {
    const sel = typeof step.target === 'function' ? step.target() : step.target;
    const n = sel ? (typeof sel === 'string' ? document.querySelector(sel) : sel) : null;
    return n && n.getClientRects().length ? n : null;
  }
  function buildTour() {
    const hole = el('div', { class: 'v1k-tour-hole', 'aria-hidden': 'true' });
    const progress = el('div', { class: 'v1k-tour-progress', 'aria-hidden': 'true' }, STEPS.map(() => el('i')));
    const count = el('span', { class: 'v1k-code', id: 'v1k-tour-count' });
    const title = el('h2', { class: 'v1k-tour-title', id: 'v1k-tour-title', tabindex: '-1' });
    const body = el('p', { class: 'v1k-tour-body', id: 'v1k-tour-body' });
    const back = el('button', { type: 'button', class: 'v1k-btn v1k-btn--sm', id: 'v1k-tour-back' }, 'Back');
    const next = el('button', { type: 'button', class: 'v1k-btn v1k-btn--sm v1k-btn--primary', id: 'v1k-tour-next' }, 'Next');
    const skip = el('button', { type: 'button', class: 'v1k-btn v1k-btn--sm v1k-btn--quiet', id: 'v1k-tour-skip' }, 'Skip tour');
    const host = el('div');
    const card = el('section', { class: 'v1k-tour-card', id: 'v1k-tour', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'v1k-tour-title', 'aria-describedby': 'v1k-tour-body' },
      el('div', { class: 'v1k-tour-top' }, count, progress), title, body,
      el('div', { class: 'v1k-tour-btns' }, back, next, el('span', { class: 'v1k-grow' }), skip), host);
    const narr = createNarration({ prefix: 'v1k-tour', label: 'Tour', host, onEnded: () => { if (tour && ti < STEPS.length - 1) advanceTimer = setTimeout(() => { if (tour) go(ti + 1); }, 900); } });
    back.addEventListener('click', () => go(ti - 1));
    next.addEventListener('click', () => (ti >= STEPS.length - 1 ? endTour() : go(ti + 1)));
    skip.addEventListener('click', () => endTour());
    narr.playButton.addEventListener('click', () => narr.toggle());
    document.body.append(hole, card);
    addEventListener('keydown', onTourKey, true);
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    return { hole, card, title, body, count, progress, back, next, narr };
  }
  function place() {
    if (!tour || ti < 0) return;
    const t = targetOf(STEPS[ti]);
    const pad = 6;
    const r = t ? t.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0, right: innerWidth / 2, bottom: innerHeight / 2 };
    const top = Math.max(4, r.top - pad); const left = Math.max(4, r.left - pad);
    Object.assign(tour.hole.style, { left: `${left}px`, top: `${top}px`, width: `${Math.max(0, Math.min(innerWidth - left - 4, r.width + pad * 2))}px`, height: `${Math.max(0, Math.min(innerHeight - top - 4, r.height + pad * 2))}px`, opacity: t ? '1' : '0' });
    if (isPhone()) { tour.card.style.left = ''; tour.card.style.top = ''; return; }
    const cw = tour.card.offsetWidth; const ch = tour.card.offsetHeight; const m = 16;
    let x = r.right + 20; let y = r.top;
    if (!t) { x = (innerWidth - cw) / 2; y = (innerHeight - ch) / 2; }
    if (x + cw > innerWidth - m) x = r.left - cw - 20;
    if (x < m) { x = Math.max(m, Math.min(innerWidth - cw - m, r.left)); y = r.bottom + 16; }
    if (y + ch > innerHeight - m) y = Math.max(m, r.top - ch - 16);
    if (y + ch > innerHeight - m || y < m) y = Math.max(m, innerHeight - ch - m);
    tour.card.style.left = `${Math.round(x)}px`; tour.card.style.top = `${Math.round(y)}px`;
  }
  async function go(n) {
    if (!tour) return;
    if (n < 0) n = 0;
    if (n >= STEPS.length) { endTour(); return; }
    clearTimeout(advanceTimer); tour.narr.stop(); ti = n;
    const step = STEPS[ti];
    try { if (step.before) await step.before({ until, wait, isPhone }); } catch (e) { /* the step still explains itself */ }
    if (!tour || STEPS[ti] !== step) return;
    const t = targetOf(step);
    if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    tour.count.textContent = `Step ${ti + 1} of ${STEPS.length}`;
    [...tour.progress.children].forEach((d, k) => { d.className = k < ti ? 'v1k-done' : k === ti ? 'v1k-here' : ''; });
    tour.title.textContent = step.title;
    await tour.narr.load(step.id, tour.body, step.body);
    if (!tour || STEPS[ti] !== step) return;
    tour.back.disabled = ti === 0;
    tour.next.textContent = ti === STEPS.length - 1 ? 'Finish' : 'Next';
    requestAnimationFrame(place); setTimeout(place, 340);
    tour.title.focus({ preventScroll: true });
    tour.narr.play();
  }
  function onTourKey(e) {
    if (!tour) return;
    const inField = /^(SELECT|INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endTour(); return; }
    if (inField) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (ti < STEPS.length - 1) go(ti + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(ti - 1); }
  }
  async function startTour({ from } = {}) {
    if (!STEPS.length) return;
    document.querySelectorAll('dialog.v1k-dialog[open]').forEach((d) => d.close());
    if (tour) endTour({ quiet: true });
    opener = from || document.activeElement;
    local.set('tour-seen', true);
    await loadTimings();
    tour = buildTour();
    document.documentElement.classList.add('v1k-touring');
    C.onTourStart && C.onTourStart();
    go(0);
  }
  function endTour({ quiet = false } = {}) {
    if (!tour) return;
    clearTimeout(advanceTimer); tour.narr.dispose();
    removeEventListener('keydown', onTourKey, true); removeEventListener('resize', place); removeEventListener('scroll', place, true);
    tour.card.remove(); tour.hole.remove(); tour = null; ti = -1;
    document.documentElement.classList.remove('v1k-touring');
    C.onTourEnd && C.onTourEnd();
    if (!quiet) { const f = opener && opener.isConnected ? opener : document.getElementById('v1k-tour-btn'); f && f.focus(); }
  }

  // ---------- themes: J.A.R.V.I.S. by default, never white ----------
  function storedTheme() {
    const mine = local.get('theme', null);
    if (mine && THEMES.includes(mine)) return mine;
    if (C.themeKey) { try { const v = localStorage.getItem(C.themeKey); const t = v && v.replace(/^"|"$/g, ''); if (t && THEMES.includes(t)) return t; } catch (e) { /* none */ } }
    return THEMES[0];
  }
  function applyTheme(id, { save = true } = {}) {
    const t = THEMES.includes(id) ? id : THEMES[0];
    document.documentElement.dataset.theme = t;
    if (C.bodyTheme && document.body) document.body.dataset.theme = t;
    if (save) {
      local.set('theme', t);
      if (C.themeKey) { try { localStorage.setItem(C.themeKey, C.themeKeyJson ? JSON.stringify(t) : t); } catch (e) { /* private window */ } }
    }
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = el('meta', { name: 'theme-color' }); document.head.append(meta); }
    meta.setAttribute('content', THEME_META[t]);
    const sel = document.getElementById('v1k-theme');
    if (sel && sel.value !== t) sel.value = t;
    C.onTheme && C.onTheme(t);
  }
  // Before first paint: the stored theme (or J.A.R.V.I.S.), so a light page never flashes.
  applyTheme(storedTheme(), { save: false });

  // ---------- the header strip ----------
  function buildBar() {
    const tool = (id, name, label) => el('button', { type: 'button', class: 'v1k-tool', id, title: label, 'aria-label': label }, icon(name), el('span', { class: 'v1k-label' }, label));
    const theme = el('select', { class: 'v1k-select', id: 'v1k-theme', 'aria-label': 'Colour theme', title: 'Colour theme' }, THEMES.map((t) => el('option', { value: t }, THEME_LABELS[t])));
    const clock = el('div', { class: 'v1k-clockhost', id: 'v1k-clock', 'aria-label': 'Clock' });
    const bar = el('div', { class: 'v1k-bar', id: 'v1k-bar', role: C.barRole || null, 'data-v1k': C.id },
      el('a', { class: 'v1k-brand', id: 'v1k-brand', href: C.homeHref || '#', title: C.product, onclick: (e) => { if (!C.homeHref) e.preventDefault(); } }, mark(), el('span', { class: 'v1k-product', id: 'v1k-product' }, C.product)),
      makerLink('v1k-maker'),
      el('span', { class: 'v1k-grow' }),
      el('div', { class: 'v1k-tools', role: 'toolbar', 'aria-label': `${C.product} help and settings` },
        clock,
        tool('v1k-welcome-btn', 'welcome', 'Welcome'),
        tool('v1k-help-btn', 'help', 'What to do'),
        tool('v1k-listen', 'listen', 'Read aloud'),
        tool('v1k-tour-btn', 'tour', 'Tour'),
        theme));
    const host = C.mount && C.mount !== 'top' ? document.querySelector(C.mount) : null;
    if (host) { bar.classList.add('v1k-inline'); (C.mountPlace === 'prepend' ? host.prepend(bar) : host.append(bar)); }
    else { if (C.fixedBar) bar.classList.add('v1k-fixed'); document.body.prepend(bar); }
    if (C.fixedBar && !host) {
      const pad = () => { document.body.style.paddingTop = `${bar.offsetHeight}px`; };
      pad(); addEventListener('resize', pad);
    }
    theme.value = document.documentElement.dataset.theme;
    theme.addEventListener('change', () => applyTheme(theme.value));
    bar.querySelector('#v1k-welcome-btn').addEventListener('click', () => openWelcome());
    bar.querySelector('#v1k-help-btn').addEventListener('click', () => openHelp());
    bar.querySelector('#v1k-listen').addEventListener('click', () => openHelp({ speak: true }));
    bar.querySelector('#v1k-tour-btn').addEventListener('click', (e) => startTour({ from: e.currentTarget }));
    const mountClock = () => window.V1Clock && window.V1Clock.mount(clock, {});
    if (window.V1Clock) mountClock(); else loadScript(`${BASE}v1-clock.js`).then(mountClock);
    return bar;
  }

  function init() {
    // The Ascendency mark as the tab icon when the app has none (and no 404 for /favicon.ico).
    if (!document.querySelector('link[rel~="icon"]')) {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 0H64V56L56 64H0V8Z" fill="#071925"/><path d="M32 9 9 55h11.2l4.4-9.4h14.8l4.4 9.4H55L32 9Zm-4.1 29.4L32 29.7l4.1 8.7h-8.2Z" fill="#5fd6ff"/><path d="M27.6 19.4 32 10.5l4.4 8.9L32 17.1l-4.4 2.3Z" fill="#ffb547"/></svg>';
      document.head.append(el('link', { rel: 'icon', type: 'image/svg+xml', href: `data:image/svg+xml,${encodeURIComponent(svg)}` }));
    }
    buildBar();
    applyTheme(document.documentElement.dataset.theme, { save: false });
    if (!local.get('welcome-seen', false) && C.autoWelcome !== false) setTimeout(() => openWelcome({ auto: true }), C.welcomeDelay || 0);
    C.onReady && C.onReady();
  }

  window.V1Kit = {
    config: C, openWelcome, openHelp, openAbout, startTour, endTour, applyTheme, prefs, setVoice, setSpeed,
    tourActive: () => Boolean(tour), until, wait, isPhone,
    helpParts, narrationTexts: () => [...STEPS.map((s) => ({ id: s.id, text: s.body })), { id: 'welcome-screen', text: W.parts.join('\n\n') }, { id: 'help-panel', text: helpParts().join('\n\n') }],
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
