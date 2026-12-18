// One event at a time, with a persistent beat clock and random stream.
importScripts('worker.js', 'sequencer.js');

const random = randomSource(crypto.getRandomValues(new Uint32Array(1))[0]);
let replacing = false;
let port, rate, body, renderer, steps, event, offset, packIndex;

function configure(settings, reset) {
  body = settings;
  renderer = createRenderer(body.preset, body, rate, random);
  if (!reset) return;
  event = null;
  packIndex = 0;
  steps = body.playback !== 'continuous' || body.preset === 'synth'
    ? stepsFor(body, rate, Infinity, random) : null;
  replacing = true;
}

function nextEvent() {
  const {preset, energy} = body;
  const {write, voices, renderSlot} = renderer;
  if (steps) {
    const [, count, velocity, hz, wave, interval] = steps.next().value;
    const samples = new Float32Array(count*2);
    renderSlot(samples, count, velocity, hz, wave);
    return {samples, interval};
  }
  if (preset === 'glorb') return synthesize(body, rate, Infinity, random, true);
  const pack = preset === 'ui-pack';
  // Bound scatter work per refill for the continuous Nature textures.
  const voice = pack ? Object.values(voices.uiPack())[packIndex++ % 7] :
    preset === 'nature' ? voices.nature(.5) : voices[preset]();
  const frames = Math.round(voice[0]*rate);
  const samples = new Float32Array(frames*2);
  write(voice, samples, 0);
  const gap = pack ? Math.round(rate*.25) : eventGap(preset, rate, random, energy/100);
  return {samples, interval:frames+gap};
}

// Only refill buffers returned by the audio thread. Silence between events
// uses the interval counter and never allocates a long silent sample.
function fill(block) {
  block.fill(0);
  for (let i=0; i<block.length;) {
    if (!event || offset === event.interval*2) {
      event = nextEvent();
      offset = 0;
    }
    const n = Math.min(block.length-i, event.interval*2-offset);
    if (offset < event.samples.length) block.set(event.samples.subarray(offset, offset+n), i);
    offset += n;
    i += n;
  }
  // The old pattern stays playable until its replacement arrives.
  port.postMessage(replacing ? {first:block} : block, [block.buffer]);
  replacing = false;
}

self.onmessage = ({data}) => {
  if (data.port) {
    rate = data.rate;
    port = data.port;
    port.onmessage = e => fill(e.data);
  }
  configure(data.settings, data.reset);
};
