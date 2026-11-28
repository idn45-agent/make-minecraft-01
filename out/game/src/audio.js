// Every sound is made with the Web Audio API: no files, no network. The context is only
// created after a real gesture, so a headless screenshot pass stays silent and cheap.

let audio = null;
let noiseBuffer = null;

function context() {
  return audio;
}

function ensure() {
  if (audio) return audio;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
  } catch {
    audio = null;
  }
  return audio;
}

function noise() {
  const ac = context();
  if (!ac) return null;
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function tone({ freq, to = 0, dur = 0.12, type = 'triangle', gain = 0.06, delay = 0, filter = 0 }) {
  const ac = context();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + dur);
  let node = osc;
  if (filter) {
    const biq = ac.createBiquadFilter();
    biq.type = 'lowpass';
    biq.frequency.value = filter;
    node.connect(biq);
    node = biq;
  }
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.02, dur * 0.3));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  node.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function crunch({ dur = 0.1, gain = 0.07, cutoff = 1200, delay = 0 }) {
  const ac = context();
  const buffer = noise();
  if (!ac || !buffer) return;
  const start = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = 1.4;
  const biq = ac.createBiquadFilter();
  biq.type = 'bandpass';
  biq.frequency.value = cutoff;
  biq.Q.value = 0.8;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(biq).connect(amp).connect(ac.destination);
  src.start(start);
  src.stop(start + dur + 0.02);
}

export const sfx = {
  // Called from the first real key or click.
  unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  },
  dig(id) {
    const heavy = id === 3 || id === 10;
    crunch({ dur: heavy ? 0.12 : 0.08, gain: 0.07, cutoff: heavy ? 700 : 1600 });
    tone({ freq: heavy ? 150 : 240, to: 90, dur: 0.08, type: 'square', gain: 0.025 });
  },
  place() {
    tone({ freq: 340, to: 250, dur: 0.07, type: 'triangle', gain: 0.05 });
    crunch({ dur: 0.05, gain: 0.03, cutoff: 900 });
  },
  jump() {
    tone({ freq: 300, to: 460, dur: 0.09, type: 'triangle', gain: 0.035 });
  },
  land() {
    crunch({ dur: 0.06, gain: 0.04, cutoff: 500 });
  },
  flip(up) {
    tone({ freq: up ? 300 : 700, to: up ? 900 : 220, dur: 0.24, type: 'sawtooth', gain: 0.05, filter: 1800 });
    tone({ freq: up ? 900 : 300, to: up ? 300 : 900, dur: 0.3, type: 'sine', gain: 0.05, delay: 0.04 });
    crunch({ dur: 0.18, gain: 0.04, cutoff: 500 });
  },
  gem() {
    [660, 880, 1320].forEach((f, i) => tone({ freq: f, dur: 0.16, type: 'sine', gain: 0.06, delay: i * 0.07 }));
  },
  crystal() {
    tone({ freq: 1040, to: 1560, dur: 0.1, type: 'sine', gain: 0.04 });
  },
  charge() {
    tone({ freq: 420, to: 620, dur: 0.12, type: 'triangle', gain: 0.05 });
    tone({ freq: 840, dur: 0.09, type: 'sine', gain: 0.03, delay: 0.06 });
  },
  hurt() {
    tone({ freq: 220, to: 70, dur: 0.32, type: 'sawtooth', gain: 0.08, filter: 700 });
    crunch({ dur: 0.2, gain: 0.06, cutoff: 320 });
  },
  deny() {
    tone({ freq: 160, to: 120, dur: 0.1, type: 'square', gain: 0.03 });
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.26, type: 'sine', gain: 0.07, delay: i * 0.11 }));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.06, delay: i * 0.14 }));
  },
};
