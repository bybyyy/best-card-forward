// Little synthesized sounds with the Web Audio API: no audio files.
// Off by default; the AudioContext is only created after the player turns
// sound on, which is itself a click (browsers require a user gesture).

let ctx = null;

function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(ac, { freq, start, length, type = "sine", volume = 0.07 }) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function noise(ac, { start, length, volume = 0.05, from = 3000, to = 800 }) {
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(start);
}

const SOUNDS = {
  // Terminal approval: two short rising beeps.
  approved(ac, t) {
    tone(ac, { freq: 1320, start: t, length: 0.07, type: "square", volume: 0.035 });
    tone(ac, { freq: 1760, start: t + 0.09, length: 0.09, type: "square", volume: 0.035 });
  },
  // Paper tearing.
  tear(ac, t) {
    noise(ac, { start: t, length: 0.22, from: 4200, to: 900, volume: 0.06 });
  },
  // A rubber stamp landing.
  stamp(ac, t) {
    tone(ac, { freq: 95, start: t, length: 0.12, volume: 0.12 });
    noise(ac, { start: t, length: 0.06, from: 900, to: 300, volume: 0.05 });
  },
};

// play("approved", { enabled, delay }) — does nothing unless enabled.
export function play(name, { enabled, delay = 0 } = {}) {
  if (!enabled) return;
  try {
    const ac = audio();
    if (ac) SOUNDS[name](ac, ac.currentTime + delay);
  } catch {
    // sound is a nicety; never let it break the game
  }
}
