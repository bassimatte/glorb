// One worker per take. All randomness, including PCM dither, uses the take seed.
function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const formats = {
  standard: [44100, 16], high: [44100, 24],
  studio: [48000, 24], float: [44100, 32], preview: [22050, 16],
};
const tau = 2 * Math.PI;
const mix = (a, b, amount) => a + (b - a) * amount;

function synthesize(body, rate, frames, random, single = false) {
  const knob = name => Math.min(100, Math.max(0, body[name] ?? 50)) / 100;
  const energy = knob('energy'), brightness = knob('brightness'), chaos = knob('chaos');
  const between = (lo, hi) => mix(lo, hi, random());
  const pick = values => values[Math.floor(random() * values.length)];
  let stereo = single ? null : new Float32Array(frames * 2);
  const low = mix(80, 400, brightness), high = mix(400, 3500, brightness);
  const drive = mix(1.1, 3.5, chaos);
  let start = 0;
  while (start < frames) {
    const band = random() * 6;
    const freq = band < 1 ? between(low, low * 2.5) :
      band < 4 ? between(low * 2.5, high * 0.7) : between(high * 0.7, high);
    const n = Math.round(rate * between(mix(.004, .04, energy), mix(.02, .18, energy)));
    const attack = Math.min(n - 1, Math.round(rate * between(.001, .005)));
    const decay = between(20, 80);
    const style = random() * 8;
    const echo = style >= 3 && style < 6;
    const delay = Math.round(rate * between(.04, .12));
    const feedback = between(.25, .5);
    const samples = new Float32Array(n + (echo ? delay * 3 : 0));
    const ring = pick([1.41, 2.73, 3.14]);
    const ratio = pick([1.41, 2.0, 2.5, 3.0]);
    const index = between(1.5, 4);
    const sweep = pick([.5, 1.5, 2, .75, 3]);
    const wave = random() * (8 + 1.5 * chaos);
    const wobble = between(4, 10);
    let peak = 0;
    for (let i = 0; i < samples.length; i++) {
      let value = 0;
      if (i < n) {
        const t = i / rate;
        const phase = tau * freq * t * (1 + mix(.001, .012, chaos) * Math.sin(tau * wobble * t));
        if (wave < 3) value = Math.sin(phase + index * Math.sin(phase * ratio));
        else if (wave < 5) {
          for (let h = 1; h <= 6 && h * freq < rate / 2; h++) value += Math.sin(h * phase) / h;
        } else if (wave < 6 + 3 * chaos) {
          value = Math.sin(phase * (1 + (sweep - 1) * i / (2 * n)));
        } else value = Math.sin(phase);
        if (style < 3) value = .7 * value + .3 * Math.sin(phase * ring);
        const envelope = i < attack ? i / attack : Math.exp(-decay * (i - attack) / (n - attack));
        value = Math.tanh(value * drive) * envelope;
      }
      if (echo && i >= delay) value += feedback * samples[i - delay];
      samples[i] = value;
      peak = Math.max(peak, Math.abs(value));
    }

    // Haas widening with alternating lead channel and unequal levels.
    const lag = Math.round(rate * between(.001, .012));
    const level = between(.85, .98);
    if (single) stereo = new Float32Array(samples.length * 2);
    const lead = random() < .5 ? 0 : 1;
    for (let i = 0; i < samples.length && start + i < frames; i++) {
      const noise = between(-1, 1) * mix(.001, .015, chaos);
      const value = .7 * samples[i] / (peak || 1) + noise;
      stereo[2 * (start + i) + lead] = value;
      if (start + i + lag < frames) stereo[2 * (start + i + lag) + 1 - lead] = level * value;
    }
    start += samples.length + Math.round(rate * between(mix(.22, .003, energy), mix(.8, .06, energy)));
    if (single) return {samples:stereo, interval:start};
  }
  return stereo;
}

function master(audio, rate) {
  // Stereo-linked peak limiter with immediate attack and 50 ms release.
  let gain = 1, peak = 0;
  for (let i = 0; i < audio.length; i += 2) {
    const level = Math.max(Math.abs(audio[i]), Math.abs(audio[i + 1]));
    gain = Math.min(1, gain + 20 / rate, .98 / (level || 1e-12));
    audio[i] *= gain;
    audio[i + 1] *= gain;
    peak = Math.max(peak, level * gain);
  }
  const scale = .9886 / (peak || 1);
  for (let i = 0; i < audio.length; i++) audio[i] *= scale;
}

function encodeWav(samples, rate, bits, random) {
  const floating = bits === 32;
  const header = floating ? 56 : 44;
  const stride = bits / 8;
  const bytes = new ArrayBuffer(header + samples.length * stride);
  const view = new DataView(bytes);
  let offset = 0;
  function tag(name) { for (const c of name) view.setUint8(offset++, c.charCodeAt(0)); }
  function u16(n) { view.setUint16(offset, n, true); offset += 2; }
  function u32(n) { view.setUint32(offset, n, true); offset += 4; }
  tag('RIFF'); u32(bytes.byteLength - 8); tag('WAVE');
  tag('fmt '); u32(16); u16(floating ? 3 : 1); u16(2);
  u32(rate); u32(rate * 2 * stride); u16(2 * stride); u16(bits);
  if (floating) { tag('fact'); u32(4); u32(samples.length / 2); }
  tag('data'); u32(samples.length * stride);
  const scale = 2 ** (bits - 1);
  for (let i = 0; i < samples.length; i++, offset += stride) {
    if (floating) view.setFloat32(offset, samples[i], true);
    else {
      const value = Math.round(samples[i] * scale + random() - random());
      view.setUint16(offset, value, true);
      if (bits === 24) view.setUint8(offset + 2, value >> 16);
    }
  }
  return bytes;
}

importScripts('presets.js');

self.onmessage = ({data: body}) => {
  const [rate, bits] = formats[body.preview ? 'preview' : body.quality];
  const seconds = body.preview ? 2 : Math.max(1, Math.min(300, body.duration));
  const random = randomSource(body.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
  const preset = body.preset ?? body.mode;
  const frames = Math.round(seconds * rate);
  let samples, clips, archive;
  if (preset === 'glorb' && (!body.playback || body.playback === 'continuous')) {
    samples = synthesize(body, rate, frames, random);
    master(samples, rate);
  } else {
    ({samples, clips} = renderSequence(preset, body, rate, frames, random));
  }
  if (clips && !body.preview) {
    importScripts('zip.js');
    const files = {};
    for (const [name, clip] of Object.entries(clips)) files[name] = encodeWav(clip, rate, bits, random);
    archive = packWavs(files);
  }
  const bytes = encodeWav(samples, rate, bits, random);
  self.postMessage({bytes, archive}, archive ? [bytes, archive] : [bytes]);
};
