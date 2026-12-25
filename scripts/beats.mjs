#!/usr/bin/env node
// Where the kick falls, for the DJ booth's sync. Starts from the beat grid
// (src/data/grid.json), which has the tempo right but can sit on the off-beat,
// and pins it to the low end of the recording.
//
//   npm run beats            # recordings not done yet
//   npm run beats -- --force # all of them
//
// Writes src/data/beats.json: { "<audio path>": { bpm, first, kick, steady } }
//   bpm    — the tempo, refined to a few thousandths
//   first  — the first beat (s)
//   kick   — the kick clearly says which pulse is the beat; without it, `first`
//            may be half a beat off
//   steady — both halves of the song agree with one fixed grid; without it only
//            the tempo is worth using
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const OUT = join(root, 'src/data/beats.json');
const SR = 11025;
const HOP = 44; // ≈ 4 ms
const FPS = SR / HOP;
const BINS = 128; // steps in one beat

const pcm = (file) => new Promise((resolve, reject) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-threads', '1', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']);
  const chunks = [];
  p.stdout.on('data', (c) => chunks.push(c));
  p.on('error', reject);
  p.on('close', (code) => {
    if (code) return reject(new Error(`ffmpeg failed on ${file}`));
    const b = Buffer.concat(chunks);
    resolve(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))));
  });
});

// low-pass run forwards and backwards, so the kick isn't delayed by the filter
function lows(x, hz = 110) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / SR);
  const y = Float32Array.from(x);
  for (let pass = 0; pass < 2; pass++) {
    let v = 0;
    for (let i = 0; i < y.length; i++) y[i] = v += k * (y[i] - v);
    v = 0;
    for (let i = y.length - 1; i >= 0; i--) y[i] = v += k * (y[i] - v);
  }
  return y;
}

// how fast the level rises, per 4 ms
function attacks(x) {
  const n = Math.floor(x.length / HOP);
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < HOP; j++) s += x[i * HOP + j] ** 2;
    e[i] = Math.sqrt(s / HOP);
  }
  const o = new Float32Array(n);
  const w = 5;
  for (let i = w; i < n - w; i++) {
    let d = 0;
    for (let j = 0; j < w; j++) d += e[i + j] - e[i - 1 - j];
    o[i] = Math.max(0, d);
  }
  return o;
}

// all beats laid over each other: how much attack falls at each point of the beat
function fold(o, bpm, from = 0, to = o.length) {
  const h = new Float64Array(BINS);
  const step = (bpm / 60 / FPS) * BINS;
  for (let i = from; i < to; i++) if (o[i]) h[Math.floor(i * step) % BINS] += o[i];
  const r = 4; // smooth over ±3% of a beat
  return h.map((_, b) => {
    let s = 0;
    for (let d = -r; d <= r; d++) s += h[(b + d + BINS) % BINS] * (r + 1 - Math.abs(d));
    return s;
  });
}
const sharpness = (h) => {
  const mean = h.reduce((a, b) => a + b, 0) / BINS || 1;
  return h.reduce((s, v) => s + (v / mean) ** 2, 0);
};
const peak = (h, ok = () => true) => {
  let top = -1;
  for (let b = 0; b < BINS; b++) if (ok(b) && (top < 0 || h[b] > h[top])) top = b;
  return top;
};
const wrap = (x) => x - Math.round(x);

export function beats(x, grid) {
  const low = attacks(lows(x));
  const all = attacks(x);
  let bpm = grid.bpm;
  let best = 0;
  for (let t = grid.bpm - 0.12; t <= grid.bpm + 0.12; t += 0.004) {
    const s = sharpness(fold(low, t)) + sharpness(fold(all, t));
    if (s > best) [best, bpm] = [s, t];
  }
  const beat = 60 / bpm;
  // near the grid's pulse or half a beat from it: a kick elsewhere is a syncopation, not the beat
  const middle = all.length / FPS / 2;
  const pulse = grid.first + Math.round((middle - grid.first) / grid.beat) * grid.beat;
  const at = (b) => (b + 0.5) / BINS;
  const near = (b) => Math.abs(wrap(2 * (at(b) - pulse / beat))) < 0.3;
  const read = (o, from, to) => {
    const h = fold(o, bpm, from, to);
    const top = peak(h, near);
    const on = h[top], off = h[(top + BINS / 2) % BINS];
    return { phase: at(top), clear: on / (on + off || 1), free: peak(h) === top };
  };
  const half = all.length >> 1;
  const kick = read(low), kicks = [read(low, 0, half), read(low, half)];
  const sameBeat = (a, b, unit) => Math.abs(wrap((a.phase - b.phase) / unit)) * unit * beat < 0.02;
  const clear = kick.free && kick.clear > 0.58 && kicks.every((k) => sameBeat(k, kick, 1));
  const main = clear ? kick : read(all);
  const parts = clear ? kicks : [read(all, 0, half), read(all, half)];
  const phase = main.phase * beat;
  return {
    bpm: +bpm.toFixed(3),
    first: +phase.toFixed(4),
    kick: clear,
    steady: parts.every((p) => sameBeat(p, main, 0.5)),
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const grids = JSON.parse(readFileSync(join(root, 'src/data/grid.json'), 'utf8'));
  const data = existsSync(OUT) && !process.argv.includes('--force') ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const todo = Object.keys(grids).filter((a) => !data[a] && existsSync(join(root, 'public', a)));
  const total = todo.length;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, async () => {
    for (let a; (a = todo.shift()); ) data[a] = beats(await pcm(join(root, 'public', a)), grids[a]);
  }));
  const sorted = Object.fromEntries(Object.keys(grids).filter((a) => data[a]).map((a) => [a, data[a]]));
  writeFileSync(OUT, JSON.stringify(sorted).replace(/\},"/g, '},\n"') + '\n');
  const all = Object.values(sorted);
  console.log(`${total} done; ${all.length} recordings in src/data/beats.json: ${all.filter((b) => b.kick && b.steady).length} on the kick, ${all.filter((b) => !b.kick && b.steady).length} on the pulse, ${all.filter((b) => !b.steady).length} tempo only`);
}
