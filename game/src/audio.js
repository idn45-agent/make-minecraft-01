// Sound is synthesized with Web Audio, so the entry ships no audio files and needs no network.
// The AudioContext is built lazily on the first real gesture; a headless screenshot pass never
// creates one, which keeps capture cheap and silent.

let ctx = null;
let hiss = null;

function audio() {
  if (ctx) return ctx;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

function noiseBuffer(ac) {
  if (hiss && hiss.sampleRate === ac.sampleRate) return hiss;
  hiss = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return hiss;
}

/** One shaped oscillator note. `sweep` slides the pitch; `lowpass` darkens the tone. */
function note(freq, { sweep = 0, dur = 0.12, wave = 'triangle', level = 0.06, wait = 0, lowpass = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const at = ac.currentTime + wait;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, at);
  if (sweep) osc.frequency.exponentialRampToValueAtTime(Math.max(30, sweep), at + dur);
  let tail = osc;
  if (lowpass) {
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    osc.connect(filter);
    tail = filter;
  }
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(level, at + Math.min(0.02, dur * 0.3));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  tail.connect(amp).connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** A burst of filtered noise — dirt, stone, boots. */
function grit({ dur = 0.1, level = 0.07, band = 1200, wait = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const at = ac.currentTime + wait;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.playbackRate.value = 1.4;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = band;
  filter.Q.value = 0.8;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(level, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(at);
  src.stop(at + dur + 0.02);
}

export const sfx = {
  /** Call from the first key press or click so the browser lets audio start. */
  unlock() {
    const ac = audio();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  },

  dig(id) {
    const heavy = id === 3 || id === 10;
    grit({ dur: heavy ? 0.12 : 0.08, band: heavy ? 700 : 1600 });
    note(heavy ? 150 : 240, { sweep: 90, dur: 0.08, wave: 'square', level: 0.025 });
  },

  place() {
    note(340, { sweep: 250, dur: 0.07, level: 0.05 });
    grit({ dur: 0.05, level: 0.03, band: 900 });
  },

  jump() {
    note(300, { sweep: 460, dur: 0.09, level: 0.035 });
  },

  land() {
    grit({ dur: 0.06, level: 0.04, band: 500 });
  },

  flip(goingUp) {
    note(goingUp ? 300 : 700, {
      sweep: goingUp ? 900 : 220, dur: 0.24, wave: 'sawtooth', level: 0.05, lowpass: 1800,
    });
    note(goingUp ? 900 : 300, {
      sweep: goingUp ? 300 : 900, dur: 0.3, wave: 'sine', level: 0.05, wait: 0.04,
    });
    grit({ dur: 0.18, level: 0.04, band: 500 });
  },

  gem() {
    note(660, { dur: 0.16, wave: 'sine', level: 0.06 });
    note(880, { dur: 0.16, wave: 'sine', level: 0.06, wait: 0.07 });
    note(1320, { dur: 0.16, wave: 'sine', level: 0.06, wait: 0.14 });
  },

  crystal() {
    note(1040, { sweep: 1560, dur: 0.1, wave: 'sine', level: 0.04 });
  },

  charge() {
    note(420, { sweep: 620, dur: 0.12, level: 0.05 });
    note(840, { dur: 0.09, wave: 'sine', level: 0.03, wait: 0.06 });
  },

  hurt() {
    note(220, { sweep: 70, dur: 0.32, wave: 'sawtooth', level: 0.08, lowpass: 700 });
    grit({ dur: 0.2, level: 0.06, band: 320 });
  },

  deny() {
    note(160, { sweep: 120, dur: 0.1, wave: 'square', level: 0.03 });
  },

  win() {
    [523, 659, 784, 1046].forEach((f, i) => note(f, { dur: 0.26, wave: 'sine', level: 0.07, wait: i * 0.11 }));
  },

  lose() {
    [392, 330, 262, 196].forEach((f, i) => note(f, { dur: 0.3, level: 0.06, wait: i * 0.14 }));
  },
};
