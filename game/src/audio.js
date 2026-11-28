// All sounds are generated with the Web Audio API: no files, no network. An AudioContext is created
// lazily on the first user gesture so browsers allow it.

let ctx = null;
function context() {
  if (ctx) return ctx;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'square', gain = 0.08, slide = 0) {
  const c = context();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

export const sfx = {
  // Browsers allow sound only after a gesture; until then the context stays suspended and silent.
  init() {
    const c = context();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  },
  dig() { tone(220, 0.06, 'square', 0.05, -80); },
  place() { tone(320, 0.07, 'triangle', 0.06, 60); },
  gem() { tone(660, 0.12, 'sine', 0.09, 220); setTimeout(() => tone(880, 0.14, 'sine', 0.08, 120), 90); },
  flip() { tone(440, 0.18, 'sawtooth', 0.07, -200); },
  jump() { tone(300, 0.08, 'triangle', 0.04, 120); tone(420, 0.05, 'triangle', 0.03, 80); },
  fail() { tone(180, 0.3, 'sawtooth', 0.1, -100); },
  win() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'sine', 0.09, 60), i * 110)); },
};
