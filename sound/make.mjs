// Makes the teaser's sounds from scratch: a warm Fmaj9 bed, the thinking shimmer, the
// tile cascade and the reveal. Everything is low-passed and quiet, matched to a muffled,
// calm reference. Noise is seeded, so a rerun writes the same files.
// Usage: node sound/make.mjs   (writes public/sound/*.wav and public/sound/sounds.json)
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const SR = 48000;
const TAU = 2 * Math.PI;
const OUT = new URL("../public/sound/", import.meta.url);

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const stereo = (seconds) => [0, 1].map(() => new Float32Array(Math.round(seconds * SR)));
const panGains = (pan) => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Zavalishin's state-variable lowpass, so the cutoff can move every sample. */
const svf = () => {
  let s1 = 0;
  let s2 = 0;
  return (x, cutoff, q = 0.707) => {
    const g = Math.tan((Math.PI * Math.min(cutoff, SR * 0.45)) / SR);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;
    const v3 = x - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    return v2;
  };
};

/** Four-pole lowpass over a stereo buffer, in place. `cutoff` is Hz, or Hz as a function of seconds. */
const lowpass = (buf, cutoff) => {
  const at = typeof cutoff === "number" ? () => cutoff : cutoff;
  for (const ch of buf) {
    const a = svf();
    const b = svf();
    for (let i = 0; i < ch.length; i++) {
      const c = at(i / SR);
      ch[i] = b(a(ch[i], c), c);
    }
  }
  return buf;
};

const blep = (t, dt) => {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
};
/** A band-limited saw (polyBLEP); call it with a frequency each sample. */
const saw = (phase) => {
  let p = phase;
  return (f) => {
    const dt = f / SR;
    p += dt;
    if (p >= 1) p -= 1;
    return 2 * p - 1 - blep(p, dt);
  };
};

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
/** Freeverb, wet signal only, `tail` seconds longer than the input. */
const reverb = (buf, { room, damp, tail }) => {
  const n = buf[0].length + Math.round(tail * SR);
  const out = [new Float32Array(n), new Float32Array(n)];
  const feedback = room * 0.28 + 0.7;
  const d = damp * 0.4;
  for (const [ch, spread] of [0, 23].entries()) {
    const combs = COMBS.map((t) => ({ b: new Float32Array(Math.round(((t + spread) * SR) / 44100)), i: 0, z: 0 }));
    const aps = ALLPASSES.map((t) => ({ b: new Float32Array(Math.round(((t + spread) * SR) / 44100)), i: 0 }));
    const o = out[ch];
    for (let s = 0; s < n; s++) {
      const x = s < buf[0].length ? (buf[0][s] + buf[1][s]) * 0.015 : 0;
      let y = 0;
      for (const c of combs) {
        const v = c.b[c.i];
        c.z = v * (1 - d) + c.z * d;
        c.b[c.i] = x + c.z * feedback;
        if (++c.i === c.b.length) c.i = 0;
        y += v;
      }
      for (const a of aps) {
        const v = a.b[a.i];
        a.b[a.i] = y + v * 0.5;
        if (++a.i === a.b.length) a.i = 0;
        y = v - y;
      }
      o[s] = y;
    }
  }
  return out;
};

const energy = (buf) => buf.reduce((sum, ch) => ch.reduce((s, v) => s + v * v, sum), 0);
/** Dry plus a dark reverb whose energy is `wet` times the dry's. */
const withReverb = (dry, { room, damp, wet, tail, dark }) => {
  const w = lowpass(reverb(dry, { room, damp, tail }), dark);
  const g = Math.sqrt((wet * energy(dry)) / (energy(w) || 1));
  return w.map((ch, c) => ch.map((v, i) => (dry[c][i] ?? 0) + v * g));
};

/** Fmaj9, open voicing, each note two detuned saws that breathe at their own slow rate. */
const bed = () => {
  const out = stereo(31);
  const r = rng(11);
  const voices = [
    { midi: 29, amp: 0.1, pan: 0, sine: true },
    { midi: 41, amp: 0.28, pan: 0 },
    { midi: 48, amp: 0.3, pan: -0.35 },
    { midi: 53, amp: 0.3, pan: 0.3 },
    { midi: 57, amp: 0.3, pan: -0.2 },
    { midi: 64, amp: 0.25, pan: 0.4 },
    { midi: 67, amp: 0.19, pan: -0.4 },
  ];
  for (const { midi, amp, pan, sine } of voices) {
    const oscs = [
      { f: hz(midi - 0.07), o: saw(r()), g: panGains(pan - 0.25) },
      { f: hz(midi + 0.06), o: saw(r()), g: panGains(pan + 0.25) },
    ];
    const rate = 0.03 + r() * 0.07;
    const phase = r() * TAU;
    let sp = 0;
    for (let i = 0; i < out[0].length; i++) {
      const t = i / SR;
      const a = amp * (1 + 0.3 * Math.sin(TAU * rate * t + phase));
      if (sine) {
        sp += hz(midi) / SR;
        const v = Math.sin(TAU * sp) * a;
        out[0][i] += v;
        out[1][i] += v;
        continue;
      }
      for (const { f, o, g } of oscs) {
        const v = o(f) * a * 0.5;
        out[0][i] += v * g[0];
        out[1][i] += v * g[1];
      }
    }
  }
  for (const ch of out) for (let i = 0; i < ch.length; i++) ch[i] = Math.tanh(ch[i] * 1.2);
  lowpass(out, (t) => 820 + 200 * Math.sin(TAU * 0.045 * t) + 70 * Math.sin(TAU * 0.11 * t + 1));
  return withReverb(out, { damp: 0.6, dark: 1500, room: 0.9, tail: 0, wet: 0.6 });
};

/** While the model thinks: three high sines (F5, A5, C6) shimmering in and out. */
const think = () => {
  const out = stereo(1.5);
  const r = rng(31);
  for (const [midi, amp, pan] of [[77, 0.5, -0.3], [81, 0.35, 0.3], [84, 0.25, 0]]) {
    const g = panGains(pan);
    const rate = 5 + r() * 1.5;
    const phase = r() * TAU;
    let ph = r();
    for (let i = 0; i < out[0].length; i++) {
      const t = i / SR;
      const env = smooth(t / 0.3) * (1 - smooth((t - 0.9) / 0.45));
      ph += (hz(midi) * (1 + 0.002 * Math.sin(TAU * 4.5 * t))) / SR;
      const v = Math.sin(TAU * ph) * amp * env * (0.7 + 0.3 * Math.sin(TAU * rate * t + phase));
      out[0][i] += v * g[0];
      out[1][i] += v * g[1];
    }
  }
  return withReverb(lowpass(out, 2400), { damp: 0.5, dark: 2200, room: 0.85, tail: 1.5, wet: 0.5 });
};

/** A soft mallet note: a sine with two quick inharmonic partials for the strike. */
const mallet = (out, at, midi, vel, pan) => {
  const f = hz(midi);
  const g = panGains(pan);
  const start = Math.round(at * SR);
  for (const [ratio, amp, tau] of [[1, 1, 0.6], [3.98, 0.22, 0.1], [9.1, 0.05, 0.025]]) {
    let ph = 0;
    const len = Math.min(out[0].length - start, Math.round(tau * 7 * SR));
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      ph += (f * ratio) / SR;
      const v = Math.sin(TAU * ph) * amp * vel * Math.exp(-t / tau) * Math.min(1, t / 0.0015);
      out[0][start + i] += v * g[0];
      out[1][start + i] += v * g[1];
    }
  }
};

/** A felt-piano note: decaying, slightly stretched partials, the upper ones dying first. */
const felt = (out, at, midi, vel, pan) => {
  const f = hz(midi);
  const g = panGains(pan);
  const start = Math.round(at * SR);
  for (let n = 1; n <= 8; n++) {
    const fn = f * n * Math.sqrt(1 + 0.0003 * n * n);
    if (fn > 6000) break;
    const amp = vel / n ** 1.6;
    const tau = 3.2 / n ** 0.9;
    let ph = 0;
    const len = Math.min(out[0].length - start, Math.round(tau * 6 * SR));
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      ph += fn / SR;
      const env = (0.35 * Math.exp(-t / (tau * 0.15)) + 0.65 * Math.exp(-t / tau)) * Math.min(1, t / 0.005);
      const v = Math.sin(TAU * ph) * amp * env;
      out[0][start + i] += v * g[0];
      out[1][start + i] += v * g[1];
    }
  }
};

/** The tiles arriving: twelve mallet notes up F major pentatonic, 50ms apart (the wall's 1.5-frame stagger), panned by column. */
const cascade = () => {
  const out = stereo(1.6);
  const notes = [60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86];
  for (const [i, m] of notes.entries()) mallet(out, i * 0.05, m, 0.75 + 0.25 * Math.sin((Math.PI * i) / 11), [-0.45, -0.15, 0.15, 0.45][i % 4]);
  return withReverb(lowpass(out, 3000), { damp: 0.5, dark: 2400, room: 0.88, tail: 2.2, wet: 0.45 });
};

const SWELL_SECONDS = 2.2;
/** A chord's reverb played backwards, with rising air, so it grows into the reveal and stops on it. */
const swell = () => {
  const chord = stereo(1);
  for (const [i, m] of [53, 57, 60, 64, 67, 72].entries()) felt(chord, 0, m, 0.8, [-0.4, 0.3, -0.2, 0.4, -0.3, 0.2][i]);
  const tail = lowpass(reverb(chord, { damp: 0.4, room: 0.95, tail: SWELL_SECONDS }), 2600);
  const out = stereo(SWELL_SECONDS);
  const n = out[0].length;
  const peak = Math.max(...tail.map((ch) => ch.subarray(0, n).reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const r = rng(41);
  for (const [c, ch] of out.entries()) {
    const nf = svf();
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const air = nf(r() * 2 - 1, 300 * (2600 / 300) ** (x ** 1.6), 0.8) * 0.2;
      ch[i] = (tail[c][n - 1 - i] / peak + air) * x ** 2;
    }
  }
  return out;
};

/** The reveal: a soft drop to F1, a rolled Fmaj9 on felt piano, and a quiet shine as the wordmark lands. */
const bloom = () => {
  const out = stereo(4.5);
  let ph = 0;
  for (let i = 0; i < out[0].length; i++) {
    const t = i / SR;
    ph += (43.65 + 22 * Math.exp(-t / 0.05)) / SR;
    const v = Math.tanh(1.5 * Math.sin(TAU * ph) * Math.exp(-t / 0.7) * Math.min(1, t / 0.012)) * 0.55;
    out[0][i] += v;
    out[1][i] += v;
  }
  for (const [i, m] of [41, 48, 57, 64, 67, 72].entries()) felt(out, i * 0.016, m, 0.9 - i * 0.06, [-0.1, 0.25, -0.3, 0.35, -0.2, 0.15][i]);
  for (const [midi, amp, pan] of [[84, 0.08, -0.2], [89, 0.05, 0.25]]) {
    const g = panGains(pan);
    let p = 0;
    for (let i = Math.round(0.4 * SR); i < out[0].length; i++) {
      const t = i / SR - 0.4;
      p += hz(midi) / SR;
      const v = Math.sin(TAU * p) * amp * smooth(t / 0.2) * Math.exp(-t / 1.6);
      out[0][i] += v * g[0];
      out[1][i] += v * g[1];
    }
  }
  lowpass(out, (t) => 900 + 1700 * Math.exp(-t / 0.5));
  return withReverb(out, { damp: 0.55, dark: 1800, room: 0.93, tail: 3, wet: 0.55 });
};

/** Peak to -1 dBFS, with a 4ms fade so no file ends on a click. */
const finish = (buf) => {
  const peak = Math.max(...buf.map((ch) => ch.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const g = 10 ** (-1 / 20) / peak;
  const fade = Math.round(0.004 * SR);
  return buf.map((ch) => ch.map((v, i) => v * g * Math.min(1, (ch.length - 1 - i) / fade)));
};

const writeWav = (file, [l, r]) => {
  const n = l.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4);
  }
  writeFileSync(new URL(file, OUT), b);
};

/** Each sound's files, and `hit`: the second in the file that lands on its cue frame. */
const SOUNDS = {
  bed: { hit: 0, make: () => [bed()] },
  bloom: { hit: 0, make: () => [bloom()] },
  cascade: { hit: 0, make: () => [cascade()] },
  swell: { hit: SWELL_SECONDS, make: () => [swell()] },
  think: { hit: 0, make: () => [think()] },
};

rmSync(OUT, { force: true, recursive: true });
mkdirSync(OUT, { recursive: true });
const manifest = {};
for (const [name, { hit, make }] of Object.entries(SOUNDS)) {
  const variants = make();
  const files = variants.map((buf, i) => {
    const file = variants.length > 1 ? `${name}-${i + 1}.wav` : `${name}.wav`;
    writeWav(file, finish(buf));
    return file;
  });
  manifest[name] = { files, hit };
  console.log(`${name}: ${files.join(", ")} (${(variants[0][0].length / SR).toFixed(2)}s)`);
}
writeFileSync(new URL("sounds.json", OUT), `${JSON.stringify(manifest, null, 2)}\n`);
