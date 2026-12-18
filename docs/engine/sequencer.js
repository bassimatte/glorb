// Beat offsets and accents mirror the Python four-beat templates.
const grooves = {
  'four-on-floor': [[0,1],[1,1],[2,1],[3,1]],
  breakbeat: [[0,1],[.75,.7],[1.5,.85],[2,.9],[2.5,.6],[3.25,1],[3.5,.65]],
  swing16: [[0,1],[2/3,.7],[1,.9],[5/3,.7],[2,1],[8/3,.7],[3,.9],[11/3,.7]],
  polyrhythm: [[0,1],[4/3,.8],[8/3,.8]],
  sparse: [[0,1],[1.25,.6],[3,.8]],
};
const scales = {
  minor: [0,2,3,5,7,8,10], major: [0,2,4,5,7,9,11],
  dorian: [0,2,3,5,7,9,10], pentatonic: [0,3,5,7,10],
  diminished: [0,2,3,5,6,8,9,11],
};
const roots = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const patterns = [[0,1,2,3],[3,2,1,0],[0,2,1,3,2,4],[0,2,4,2,0,2],
                  [0,1,2,3,2,1],[0,3,1,4,2,5]];

function synthNote(hz, duration, wave) {
  const attack = Math.min(.008,duration*.1), decay = Math.min(.03,duration*.2);
  const release = Math.min(.04,duration*.3);
  return [duration, t => {
    const p = hz*t % 1;
    const value = wave === 'tri' ? 1-4*Math.abs(p-.5) :
      wave === 'saw' ? 2*p-1 : Math.tanh(4*Math.sin(tau*p));
    const env = t < attack ? t/attack :
      t < attack+decay ? 1-.3*(t-attack)/decay : .7*Math.min(1,(duration-t)/release);
    return value * env;
  }];
}

function* stepsFor(body, rate, frames, random) {
  const pick = values => values[Math.floor(random()*values.length)];
  const groove = body.playback === 'groove';
  const bpm = body.bpm ?? (groove ? 90 : mix(65,175,random()));
  const beat = 60 / Math.min(200, Math.max(40, bpm));
  const grid = groove && Object.hasOwn(grooves, body.groove_template)
    ? grooves[body.groove_template] : grooves['four-on-floor'];
  const root = roots.indexOf(body.arp_root?.toUpperCase());
  const midi = root < 0 ? 48 + Math.floor(random()*25) : 60 + root;
  const scale = Object.hasOwn(scales, body.arp_scale) ? scales[body.arp_scale] : pick(Object.values(scales));
  const wave = body.arp_wave || pick(['tri','saw','square']);
  const pattern = pick(patterns);
  // Round absolute positions once to avoid accumulating error over long takes.
  for (let step=0; ; step++) {
    const index = step % grid.length;
    const [offset, velocity] = grid[index];
    const position = groove ? Math.floor(step/grid.length)*4 + offset : step/2;
    const start = Math.round(position*beat*rate);
    if (start >= frames) break;
    const spacing = groove ? (grid[index+1]?.[0] ?? 4)-offset : .5;
    const seconds = groove ? Math.min(.35,spacing*beat-.005) : spacing*beat*.94;
    const count = Math.min(frames-start, Math.round(seconds*rate));
    const degree = pattern[step%pattern.length];
    const note = midi + scale[degree%scale.length] + 12*Math.floor(degree/scale.length);
    const hz = 440 * 2**((note-69)/12);
    const next = Math.round((position+spacing)*beat*rate);
    yield [start, count, groove ? velocity : 1, hz, wave, next-start];
  }
}

function sequence(body, rate, frames, random, emit) {
  for (const step of stepsFor(body, rate, frames, random)) emit(...step);
}
