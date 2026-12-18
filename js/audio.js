let ctx = null;
let muted = false;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'sine', vol = 0.18, to = null } = {}) {
  if (muted) return;
  const a = ac();
  const t0 = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(start, dur, { vol = 0.12, f0 = 400, f1 = 2400 } = {}) {
  if (muted) return;
  const a = ac();
  const t0 = a.currentTime + start;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  get muted() { return muted; },
  toggle() { muted = !muted; return muted; },
  click() { tone(880, 0, 0.06, { type: 'triangle', vol: 0.08 }); },
  select() { tone(660, 0, 0.08, { type: 'triangle', vol: 0.1 }); },
  ok() {
    tone(523.25, 0, 0.14, { type: 'triangle' });
    tone(659.25, 0.09, 0.14, { type: 'triangle' });
    tone(783.99, 0.18, 0.3, { type: 'triangle' });
  },
  bad() {
    tone(196, 0, 0.32, { type: 'sawtooth', vol: 0.09, to: 120 });
    tone(185, 0.02, 0.3, { type: 'square', vol: 0.05, to: 110 });
  },
  coin() {
    tone(988, 0, 0.08, { type: 'square', vol: 0.07 });
    tone(1319, 0.07, 0.25, { type: 'square', vol: 0.07 });
  },
  whoosh() { noise(0, 0.5, { vol: 0.08 }); },
  poof() { noise(0, 0.6, { vol: 0.16, f0: 2400, f1: 300 }); },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.25, { type: 'triangle', vol: 0.16 }));
    [523.25, 659.25, 783.99].forEach(f => tone(f, 0.48, 0.9, { type: 'sine', vol: 0.1 }));
  },
  fanfare() {
    const seq = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
    seq.forEach((f, i) => tone(f, i * 0.13, 0.22, { type: 'square', vol: 0.07 }));
    [523.25, 659.25, 783.99, 1046.5].forEach(f => tone(f, 0.95, 1.6, { type: 'triangle', vol: 0.09 }));
  },
};
