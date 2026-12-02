// Builds the fixed narration for the V1 static kit (CB V1 Mandatory Features §5): every tour step, the welcome and the
// What to do panel, one clip per text per voice, made locally with Kokoro-82M through the ReadAloud neural server
// (POST /synth on 127.0.0.1:5151), with the engine's own word timings. Ported from Ascendency Mail
// scripts/ui/build-tour.mjs. No API key, nothing leaves the machine. Needs ffmpeg.
//
//   node scripts/v1/build-narration.mjs <dir>/v1.config.js           build (refuses to run without the voice server)
//   node scripts/v1/build-narration.mjs <dir>/v1.config.js --check   verify every clip exists and matches today's text
//
// Output: <dir>/narration/<config id>/<voice>/<clip>.mp4 (AAC 48 kbit/s) and <dir>/narration/<config id>/timings.js,
// which sets window.V1_TIMINGS[<config id>] = { voice: { clip: { dur, hash, words: [[loc, len, start, end]] } } }.
// A script, not JSON, so the narration also works when the page is opened straight from disk (file://).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, rmSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';

const VOICES = ['bf_emma', 'bf_isabella', 'bm_george', 'bm_fable'];
const SERVER = process.env.KOKORO_URL ?? 'http://127.0.0.1:5151';
const [cfgPath, mode] = process.argv.slice(2);
if (!cfgPath) { process.stderr.write('usage: build-narration.mjs <v1.config.js> [--check]\n'); process.exit(2); }

/** Load window.V1_CONFIG without a browser: the config is plain data plus step hooks, which are never run here. */
export function loadConfig(path) {
  const window = {};
  const ctx = vm.createContext({ window, document: {}, location: { hash: '', pathname: '/' }, console, matchMedia: () => ({ matches: false }) });
  vm.runInContext(readFileSync(path, 'utf8'), ctx, { filename: path });
  if (!window.V1_CONFIG?.id) throw new Error(`${path} does not set window.V1_CONFIG with an id`);
  return window.V1_CONFIG;
}
/** Exactly the texts v1-kit.js narrates (V1Kit.narrationTexts). */
export function clipsOf(C) {
  const help = [C.help.intro, ...C.help.items.map(([t, b]) => `${t}. ${b}`)];
  return [...(C.tour ?? []).map((s) => ({ id: s.id, text: s.body })), { id: 'welcome-screen', text: C.welcome.parts.join('\n\n') }, { id: 'help-panel', text: help.join('\n\n') }];
}
const hashOf = (t) => createHash('sha256').update(t).digest('hex').slice(0, 16);

const C = loadConfig(resolve(cfgPath));
const CLIPS = clipsOf(C);
const ids = new Set();
for (const c of CLIPS) { if (ids.has(c.id)) throw new Error(`duplicate clip id ${c.id}`); ids.add(c.id); if (!c.text?.trim()) throw new Error(`empty text for ${c.id}`); }
const outDir = join(dirname(resolve(cfgPath)), 'narration', C.id);
const tFile = join(outDir, 'timings.js');

if (mode === '--check') {
  const window = {};
  if (!existsSync(tFile)) { process.stdout.write(`FAIL  no narration at ${tFile}\n`); process.exit(1); }
  vm.runInContext(readFileSync(tFile, 'utf8'), vm.createContext({ window }));
  const T = window.V1_TIMINGS?.[C.id] ?? {};
  const bad = [];
  for (const v of VOICES) for (const c of CLIPS) {
    const t = T[v]?.[c.id];
    if (!t) bad.push(`${v}/${c.id}: missing`);
    else if (t.hash !== hashOf(c.text)) bad.push(`${v}/${c.id}: stale (text changed since it was narrated)`);
    else if (!existsSync(join(outDir, v, `${c.id}.mp4`))) bad.push(`${v}/${c.id}.mp4: file missing`);
  }
  process.stdout.write(bad.length ? `FAIL  ${bad.length} narration problems:\n  ${bad.join('\n  ')}\n` : `PASS  ${VOICES.length} voices × ${CLIPS.length} clips current for ${C.id}\n`);
  process.exit(bad.length ? 1 : 0);
}

const health = await fetch(`${SERVER}/health`).then((r) => r.json()).catch(() => null);
if (!health?.ok) { process.stderr.write(`The voice server at ${SERVER} is not running. Start it, then run this again.\n`); process.exit(1); }
const timings = {};
for (const v of VOICES) {
  const dir = join(outDir, v);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  timings[v] = {};
  for (const clip of CLIPS) {
    const res = await fetch(`${SERVER}/synth`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: clip.text, voice: v, speed: 1 }) });
    if (!res.ok) throw new Error(`synth ${v}/${clip.id}: ${res.status}`);
    const d = await res.json();
    const pcm = Buffer.from(d.pcm, 'base64');
    const raw = join(tmpdir(), `v1k-${C.id}-${v}-${clip.id}.f32`);
    writeFileSync(raw, pcm);
    const file = join(dir, `${clip.id}.mp4`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(d.sampleRate), '-ac', '1', '-i', raw, '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', '-f', 'mp4', file]);
    rmSync(raw);
    const dur = pcm.length / 4 / d.sampleRate;
    timings[v][clip.id] = { dur: Math.round(dur * 1000) / 1000, hash: hashOf(clip.text), words: d.words.map((w) => [w.loc, w.len, Math.round(w.start * 1000) / 1000, Math.round(w.end * 1000) / 1000]) };
    process.stdout.write(`${C.id} ${v}/${clip.id}.mp4  ${dur.toFixed(1)} s  ${d.words.length} words  ${statSync(file).size} bytes\n`);
  }
}
writeFileSync(tFile, `// Generated by scripts/v1/build-narration.mjs (Kokoro-82M, local). Do not edit: change the text in v1.config.js and rebuild.\nwindow.V1_TIMINGS = window.V1_TIMINGS || {};\nwindow.V1_TIMINGS[${JSON.stringify(C.id)}] = ${JSON.stringify(timings)};\n`);
process.stdout.write(`timings written: ${VOICES.length} voices × ${CLIPS.length} clips for ${C.id}\n`);
