// Synthesised WebAudio: no audio files, every sound is built from oscillators.
let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, gain = 0.08, delay = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

export function playEvent(event) {
  switch (event.type) {
    case 'step': noiseBurst(0.05, 0.018); break;
    case 'chalk': noiseBurst(0.12, 0.05); break;
    case 'clickwalk': tone(660, 0.08, { type: 'triangle', gain: 0.06 }); break;
    case 'key':
      tone(880, 0.16, { type: 'triangle', gain: 0.14 });
      tone(1318, 0.28, { type: 'triangle', gain: 0.14, delay: 0.09 });
      break;
    case 'gem': tone(990 + (event.combo || 1) * 110, 0.14, { type: 'sine', gain: 0.11 }); break;
    case 'oil': tone(420, 0.25, { type: 'sine', gain: 0.1, slideTo: 720 }); break;
    case 'brazier': noiseBurst(0.35, 0.07); tone(196, 0.4, { type: 'triangle', gain: 0.08 }); break;
    case 'hint': tone(523, 0.12, { type: 'triangle', gain: 0.08 }); tone(784, 0.18, { type: 'triangle', gain: 0.08, delay: 0.1 }); break;
    case 'alert': tone(146, 0.35, { type: 'sawtooth', gain: 0.09, slideTo: 110 }); break;
    case 'caught': noiseBurst(0.3, 0.16); tone(220, 0.45, { type: 'sawtooth', gain: 0.12, slideTo: 55 }); break;
    case 'denied': tone(185, 0.16, { type: 'square', gain: 0.05 }); break;
    case 'portal':
      [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.12, delay: i * 0.09 }));
      break;
    case 'win':
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.13, delay: i * 0.13 }));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.12, delay: i * 0.16 }));
      break;
    default: break;
  }
}
