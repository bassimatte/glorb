// Run with node tests/check_advanced.cjs. Exercise each weighted selection
// slot explicitly so even the rarest voices are covered on every run.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const engine = vm.createContext({self: {}});
engine.importScripts = (...names) => names.forEach(name => vm.runInContext(
  fs.readFileSync(path.join(__dirname, '../docs/engine', name), 'utf8'), engine,
));
engine.importScripts('worker.js');
engine.importScripts('organic.js', 'advanced.js');

const slots = {scifi:14, radio:14, glitch:12, foley:14, clockwork:11, glass:9, gamelan:5,
  creature:11, cat:16, birds:18, insects:13, electricity:11, horror:11};
for (const [preset, weight] of Object.entries(slots)) {
  for (const rate of [22050, 44100, 48000]) {
    for (let slot = 0; slot < weight; slot++) {
      const rng = engine.randomSource(42 + slot);
      let first = true;
      const voices = engine.advancedVoices(rate, () => {
        if (!first) return rng();
        first = false;
        return (slot + .5) / weight;
      });
      const [duration, sample] = voices[preset]();
      const frames = Math.round(duration * rate);
      let peak = 0;
      for (let i = 0; i < frames; i++) {
        peak = Math.max(peak, Math.abs(sample(i / rate, i / frames)));
      }
      assert(Number.isFinite(peak) && peak > .001, preset + ' slot ' + slot + ' at ' + rate);
    }
  }
  const take = seed => engine.renderSequence(preset, {energy:100, brightness:0, chaos:100},
    22050, 44100, engine.randomSource(seed)).samples;
  const samples = take(123);
  assert.deepEqual(samples, take(123));
  assert.notDeepEqual(samples, take(124));
  assert(samples.every(x => Number.isFinite(x) && Math.abs(x) < 1));
}
