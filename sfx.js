// Bunyi karakter & emosi, dibuat langsung dengan Web Audio API (sintetis, tanpa file rekaman,
// jadi tidak ada lisensi pihak ketiga). Semua bunyi ikut tombol suara 🔊/🔇 di game.
let ctx = null, master = null;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Browser HP baru mengizinkan bunyi setelah sentuhan pertama.
['pointerdown', 'touchstart', 'keydown'].forEach(e => addEventListener(e, () => ac(), { once: true, passive: true }));

function env(g, t, a, d, peak = 1) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, t, dur, freqs, { gain = 0.5, a = 0.02, filter = null, q = 1, vib = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(freqs[0], t);
  freqs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / (freqs.length - 1)));
  let node = o;
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = freqs[0] * 0.03; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(filter[0], t); f.frequency.linearRampToValueAtTime(filter[1] || filter[0], t + dur); o.connect(f); node = f; }
  node.connect(g); g.connect(master); env(g, t, a, Math.max(0.03, dur - a), gain);
  o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, { gain = 0.4, f0 = 1200, f1 = 400, type = 'lowpass', q = 1 } = {}) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f); f.connect(g); g.connect(master); env(g, t, 0.01, dur, gain);
  s.start(t); s.stop(t + dur + 0.05);
}

const SOUNDS = {
  // hewan
  meow: (t) => { osc('sawtooth', t, 0.75, [420, 720, 560, 380], { gain: 0.35, a: 0.08, filter: [900, 1500], q: 4, vib: 6 }); osc('sine', t, 0.75, [840, 1440, 1120, 760], { gain: 0.08, a: 0.08 }); },
  meowSad: (t) => osc('sawtooth', t, 0.9, [560, 470, 330], { gain: 0.3, a: 0.1, filter: [1000, 600], q: 4, vib: 5 }),
  cluck: (t) => { [0, 0.16, 0.3, 0.62].forEach((d, i) => { osc('square', t + d, i === 3 ? 0.32 : 0.1, i === 3 ? [380, 560, 300] : [330, 260], { gain: 0.22, a: 0.01, filter: [900], q: 3 }); noise(t + d, 0.06, { gain: 0.12, f0: 2500, f1: 900, type: 'bandpass', q: 2 }); }); },
  chirp: (t) => { [0, 0.13, 0.26, 0.5, 0.6].forEach((d, i) => osc('sine', t + d, 0.09, i % 2 ? [5200, 3400] : [3200, 5600], { gain: 0.25, a: 0.005 })); },
  chirpSad: (t) => { [0, 0.35].forEach(d => osc('sine', t + d, 0.25, [3600, 2400], { gain: 0.2, a: 0.01 })); },
  splash: (t) => { noise(t, 0.45, { gain: 0.5, f0: 3000, f1: 300 }); [0.1, 0.22, 0.31, 0.45].forEach((d, i) => osc('sine', t + d, 0.07, [500 + i * 140, 1300 + i * 200], { gain: 0.18, a: 0.005 })); },
  hoot: (t) => { osc('sine', t, 0.35, [430, 390], { gain: 0.45, a: 0.06, vib: 7 }); osc('sine', t + 0.5, 0.55, [430, 360], { gain: 0.45, a: 0.06, vib: 7 }); },
  giggle: (t) => { [0, 0.12, 0.24, 0.36].forEach((d, i) => osc('triangle', t + d, 0.09, [700 - i * 40, 900 - i * 40], { gain: 0.25, a: 0.01, vib: 12 })); },
  hmm: (t) => osc('triangle', t, 0.5, [220, 200, 240], { gain: 0.3, a: 0.05, filter: [600], q: 2 }),
  // emosi umum
  happy: (t) => [523, 659, 784, 1047].forEach((f, i) => osc('triangle', t + i * 0.09, 0.22, [f, f], { gain: 0.25, a: 0.01 })),
  surprise: (t) => osc('sine', t, 0.25, [300, 900], { gain: 0.3, a: 0.01 }),
  sad: (t) => { osc('triangle', t, 0.3, [392, 370], { gain: 0.25 }); osc('triangle', t + 0.3, 0.5, [311, 262], { gain: 0.25 }); },
  thanks: (t) => [523, 784, 659, 1047, 1319].forEach((f, i) => osc(i < 3 ? 'triangle' : 'sine', t + i * 0.11, i === 4 ? 0.6 : 0.2, [f, f], { gain: 0.22, a: 0.01 })),
};

export function play(name, on = true) {
  if (!on || !SOUNDS[name] || !ac()) return;
  try { SOUNDS[name](ctx.currentTime + 0.02); } catch (e) {}
}
export const SFX_NAMES = Object.keys(SOUNDS);
