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
  if (data === 'reset') resets++;
  else assert.equal(data,block);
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
