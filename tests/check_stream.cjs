// Exercise the same live worker across every preset and playback change.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../docs');
const engine = vm.createContext({self:{}, crypto:{getRandomValues:() => [42]}});
engine.importScripts = (...names) => names.forEach(name => vm.runInContext(
  fs.readFileSync(path.join(root, 'engine', name), 'utf8'), engine,
));
engine.importScripts('live-worker.js');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const presets = [...html.matchAll(/data-mode="([a-z-]+)"/g)].map(m => m[1]);
assert.equal(presets.length,28);
const block = new Float32Array(4096);
let resets = 0;
const port = {postMessage(data) {
  if (data.first) resets++;
  assert.equal(data.first || data,block);
}};
for (const playback of ['continuous','arp','groove']) {
  for (const preset of presets) {
    const settings = {playback,preset,energy:50,brightness:50,chaos:50,bpm:133};
    engine.self.onmessage({data:{port,rate:48000,settings,reset:true}});
    let peak = 0;
    for (let i=0; i<10; i++) {
      if (i===5) engine.self.onmessage({data:{settings:{...settings,energy:80},reset:false}});
      port.onmessage({data:block});
      for (const x of block) peak = Math.max(peak,Math.abs(x));
    }
    assert(Number.isFinite(peak) && peak > .01, preset + ' ' + playback);
  }
}
assert.equal(resets,84);

// A replacement must arrive with playable samples. Simulate a delayed worker
// and check that old audio lasts until the new block is available.
let Processor;
const context = vm.createContext({
  sampleRate:48000,
  AudioWorkletProcessor:class {constructor() {this.port = {postMessage() {}};}},
  registerProcessor(name, ctor) {Processor = ctor;},
});
vm.runInContext(fs.readFileSync(path.join(root,'engine/live-processor.js'),'utf8'),context);
const audio = new Processor();
const pool = [];
const channel = {postMessage(data) {pool.push(data);}, close() {}};
audio.port.onmessage({data:{port:channel}});
assert.equal(pool.length,4);
channel.onmessage({data:{first:pool.pop().fill(.6)}});
channel.onmessage({data:pool.pop().fill(.6)});
const channels = [new Float32Array(128),new Float32Array(128)];
assert(audio.process([], [channels]));
assert(channels[0].every(x => x === 0));
channel.onmessage({data:pool.pop().fill(.6)});
for (let i=0; i<33; i++) {
  assert(audio.process([], [channels]));
  assert(channels.every(c => c[127] > 0));
}
assert.equal(pool.length,3);
channel.onmessage({data:{first:pool.pop().fill(-.6)}});
assert.equal(pool.length,2);
for (let i=0; i<15; i++) audio.process([], [channels]);
assert.equal(pool.length,3);
audio.process([], [channels]);
assert(channels.every(c => c[127] < 0));
audio.port.onmessage({data:'stop'});
assert.equal(audio.process([], [channels]),false);
