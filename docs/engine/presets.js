// Event voices return a duration and a mono sample function (seconds, fraction).
// The sequencer supplies stereo width, tone controls and the inter-event gaps.
function makeVoices(rate, random) {
  const range = (a, b) => mix(a, b, random());
  const pick = list => list[Math.floor(random() * list.length)];
  const sine = cycles => Math.sin(tau * cycles);
  const notes = [131,147,165,196,220,262,294,330,392,440,523,587,659,784,880,1046];

  function noise(cutoff) {
    let low = 0;
    const alpha = 1 - Math.exp(-tau * cutoff / rate);
    return () => (low += alpha * (2 * random() - 1 - low));
  }

  function melody(freqs, length, gap = 0, pulse = false, trailingGap = false) {
    const step = length + gap;
    const duty = pick([.25, .5]);
    return [step * freqs.length - (trailingGap ? 0 : gap), t => {
      const local = t % step;
      if (local >= length) return 0;
      const phase = local * freqs[Math.floor(t / step)];
      const wave = pulse ? ((phase % 1 < duty ? 1 : 0) - duty) : sine(phase);
      const attack = pulse ? .002 : .003;
      const decay = pulse ? Math.min(1, 2*(length-local)/length) :
        Math.exp(-8*Math.max(0,local-attack)/(length-attack));
      return wave * Math.min(1, local / attack) * decay;
    }];
  }

  function retro() {
    const type = pick(['coin','coin','jump','power','level','death','error','blip']);
    if (type === 'jump') {
      const f = pick(notes.slice(3, 7));
      return [.18, (t, x) => (t * f * (1 + x) % 1 < .5 ? 1 : -1) * (1 - x)];
    }
    const patterns = {
      coin: [pick(notes.slice(6,10)), pick(notes.slice(9,13))],
      power: notes.slice(5,11), level: notes.slice(7,15),
      death: notes.slice(2,9).reverse(), error: [165,131,165], blip: [pick(notes)],
    };
    return melody(patterns[type], type === 'power' ? .045 : .06, 0, true);
  }

  function haptic() {
    const type = pick(['tap','tap','click','buzz','thud','rumble']);
    const f = range(40,100), interval = range(.015,.04);
    const low = noise(type === 'rumble' ? 150 : 300);
    const high = noise(3000);
    switch (type) {
      case 'tap': return [range(.008,.025), (t,x) => low() * Math.exp(-30*x)];
      case 'click': return [.012, (t,x) => (high()-low()) * Math.exp(-12*x)];
      case 'buzz': return [interval*6, t => low() * Math.exp(-500*(t%interval))];
      case 'thud': return [range(.04,.1), (t,x) => (sine(f*t)+.4*low()) * Math.exp(-20*x)];
      default: return [range(.08,.2), t => low() * (.6+.4*sine(32*t))];
    }
  }

  function bell() {
    const type = pick(['tube','tube','bar','bar','bar','bar','bowl','bowl','bowl','chime','chime']);
    const [duration, f, ratios, decay] = {
      tube: [range(2,4),range(220,720),[1,2.76,5.4,8.93],5],
      bar: [range(.3,.8),range(220,900),[1,4,9.8],12],
      bowl: [range(.4,1.2),range(200,520),[1,2],4],
      chime: [range(.7,1.6),range(220,520),[1,1.25,1.5,2],5],
    }[type];
    const offsets = ratios.map((_,i) => type === 'chime' && i ? range(0,.12) : 0);
    return [duration, (t,x) => {
      const phase = f*t*(type === 'bowl' ? 1+.0025*sine(.35*t) : 1);
      let sum = 0;
      for (let i=0; i<ratios.length; i++) {
        if (t >= offsets[i]) sum += sine((phase-f*offsets[i])*ratios[i]) *
          Math.exp(-(decay+i)*x)/(1+i);
      }
      return sum;
    }];
  }

  function bass() {
    const f = range(40,80), fall = range(.03,.08), low = noise(100);
    switch (pick(['kick','kick','kick','punch','punch','growl','rumble'])) {
      case 'kick': return [range(.3,.8), (t,x) =>
        sine(f*t + (200-f)*fall*(1-Math.exp(-t/fall))) * Math.exp(-5*x)];
      case 'punch': return [range(.12,.35), (t,x) =>
        sine(f*t)*Math.exp(-7*x) + low()*Math.exp(-60*x)];
      case 'growl': return [range(.2,.5), (t,x) =>
        Math.tanh(2*sine(f*t) + sine(3*f*t)*sine(6*t)) * Math.exp(-6*x)];
      default: return [range(.18,.45), (t,x) => low()*Math.exp(-4*x)];
    }
  }

  function pinball() {
    const low = noise(400), f = range(800,2000);
    switch (pick(['flip','flip','flip','flip','hit','hit','hit','roll','roll','drain','target','target','target'])) {
      case 'flip': return [range(.02,.04), (t,x) => (low()+sine(150*t))*Math.exp(-25*x)];
      case 'hit': return [range(.08,.18), (t,x) => (sine(f*t)+.4*sine(2.7*f*t))*Math.exp(-10*x)];
      case 'roll': return [range(.1,.3), (t,x) => low()*(.5+.5*sine(28*t))*Math.exp(-3*x)];
      case 'drain': return melody([523,330,196,110],.055,.012);
      default: {
        const target = pick(notes.slice(4,15));
        return [range(.04,.08), (t,x) => Math.sign(sine(target*t))*Math.exp(-14*x)];
      }
    }
  }

  function modem() {
    const row = pick([697,770,852,941]), col = pick([1209,1336,1477]);
    const f = range(2000,3200);
    switch (pick(['answer','fsk','fsk','dtmf','dtmf','screech'])) {
      case 'answer': return [range(.3,.8), t => sine(2100*t)*(t < .45 ? 1 : -1)];
      case 'dtmf': return [range(.05,.16), t => sine(row*t)+sine(col*t)];
      case 'screech': return [range(.2,.55), t => sine(f*t)*sine(1200*t+.2*sine(450*t))];
      default: {
        let phase = 0, bit = -1, hz;
        return [.4, t => {
          if (t >= .16 && t < .2) return 0;
          const index = Math.floor(t * (t < .2 ? 300 : 1200));
          if (index !== bit) {
            bit = index;
            hz = t < .2 ? pick([1080,1750]) : pick([2025,2225]);
          }
          phase += hz/rate;
          return sine(phase);
        }];
      }
    }
  }

  function uiPack() {
    const confirm = pick([523.3,587.3,659.3]), error = pick([180,200,220]);
    const note = pick([880,1046,1174]), click = range(300,600), low = noise(300);
    let filtered = 0;
    return {
      hover: melody([range(1200,1800)],.015),
      click: [.025, (t,x) => (sine(click*t)+.4*low())*Math.exp(-5*x)],
      confirm: melody([confirm,confirm*1.5],.09,.04),
      error: [.15, (t,x) => Math.tanh(4*(sine(error*t)+.6*sine(1.08*error*t)))*Math.exp(-4*x)],
      success: melody([523.3,659.3,784],.08,.025,false,true),
      notification: melody([note,note*1.25],.07,.03),
      whoosh: [.18, (t,x) => {
        filtered += (1-Math.exp(-tau*(300+3000*x)/rate))*(2*random()-1-filtered);
        return filtered * sine(.5*x);
      }],
    };
  }
  return {retro, haptic, bell, bass, pinball, modem, uiPack};
}

function createRenderer(preset, body, rate, random) {
  const voices = makeVoices(rate, random);
  const knob = name => Math.min(100, Math.max(0, body[name] ?? 50)) / 100;
  const energy = knob('energy'), tone = knob('brightness'), chaos = knob('chaos');
  const cutoff = tone < .5 ? mix(600, rate*.49, tone*2) : 3000;
  const alpha = 1 - Math.exp(-tau * cutoff / rate);

  function write([duration, sample], buffer, start) {
    const count = Math.round(duration * rate);
    const lead = random() < .5 ? 0 : 1;
    const delay = preset === 'birds' ? mix(.0004,.003,random()) : mix(.001,.012,random());
    const lag = Math.min(Math.floor(count/4), Math.round(rate * delay));
    const level = mix(.85,.98,random());
    const drive = preset === 'ui-pack' ? 0 : mix(1,4,chaos);
    let low = 0, peak = 0;
    const length = Math.min(count, buffer.length/2 - start);
    for (let i=0; i<length; i++) {
      const raw = sample(i/rate, i/count);
      low += alpha*(raw-low);
      const shaped = tone < .5 ? low : raw + (raw-low)*(tone-.5);
      const fade = Math.min(1, i/(rate*.0003), (length-i-1)/(rate*.001));
      const value = (drive ? Math.tanh(shaped * drive) : raw) * fade;
      buffer[2*(start+i)+lead] = value;
      peak = Math.max(peak, Math.abs(value));
    }
    for (let i=0; i<length; i++) {
      const pos = 2*(start+i);
      buffer[pos+lead] /= peak || 1;
      if (i >= lag) buffer[pos+1-lead] = buffer[pos+lead-2*lag]*level;
    }
    return count;
  }

  if (!Object.hasOwn(voices, preset) && !['glorb','synth','ui-pack'].includes(preset)) {
    if (typeof advancedVoices === 'undefined') importScripts('organic.js', 'environment.js', 'advanced.js');
    Object.assign(voices, advancedVoices(rate, random, tone, body.variant, energy));
  }
  const pack = preset === 'ui-pack' ? Object.keys(voices.uiPack()) : null;
  function renderSlot(slot, count, velocity, hz, wave) {
    if (preset === 'glorb') {
      slot.set(synthesize(body, rate, count, random));
    } else {
      const voice = preset === 'synth' ? synthNote(hz, count/rate, wave) :
        pack ? voices.uiPack()[pack[Math.floor(random()*pack.length)]] :
        preset === 'nature' ? voices.nature(count/rate) : voices[preset]();
      write(voice, slot, 0);
    }
    for (let i=0; i<count; i++) {
      const gain = velocity * Math.min(1, (count-i-1)/64);
      slot[2*i] *= gain;
      slot[2*i+1] *= gain;
    }
  }
  return {voices, write, renderSlot};
}

function eventGap(preset, rate, random, energy) {
  const [min, max] = {
    retro:[.04,.25], haptic:[.01,.15], bell:[.15,.8],
    bass:[.05,.3], pinball:[.03,.2], modem:[.03,.22],
    scifi:[.03,.3], radio:[.02,.25], glitch:[.01,.15], foley:[.08,.4],
    clockwork:[.025,.22], glass:[.08,.45], gamelan:[.1,.7],
    creature:[.1,.55], cat:[.25,1.25], birds:[.12,.8],
    insects:[.04,.4], electricity:[.04,.3], horror:[.1,1.5],
    nature:[0,0], weather:[.02,.3], underwater:[.05,.5],
    granular:[.002,.06], lofi:[.02,.2], cave:[.18,.85],
  }[preset];
  return Math.round(rate * mix(min,max,random()) * mix(2.5,.25,energy));
}

function renderSequence(preset, body, rate, frames, random) {
  const {voices, write, renderSlot} = createRenderer(preset, body, rate, random);
  const sequenced = body.playback === 'arp' || body.playback === 'groove';
  if (preset === 'ui-pack' && !sequenced) {
    const clips = {};
    const gap = Math.round(rate*.25)*2;
    let size = 0;
    for (const [name, voice] of Object.entries(voices.uiPack())) {
      const clip = new Float32Array(2*Math.round(voice[0]*rate));
      write(voice, clip, 0);
      master(clip, rate);
      clips[name] = clip;
      size += clip.length + gap;
    }
    const combined = new Float32Array(body.preview ? frames*2 : size-gap);
    let offset = 0;
    for (const clip of Object.values(clips)) {
      if (offset >= combined.length) break;
      combined.set(clip.subarray(0, combined.length-offset), offset);
      offset += clip.length + gap;
    }
    return {samples: combined, clips};
  }

  const out = new Float32Array(frames*2);
  if (sequenced || preset === 'synth') {
    importScripts('sequencer.js');
    sequence(body, rate, frames, random, (start, count, velocity, hz, wave) => {
      const slot = out.subarray(start*2, (start+count)*2);
      renderSlot(slot, count, velocity, hz, wave);
    });
    master(out, rate);
    return {samples:out};
  }
  const energy = Math.min(100, Math.max(0, body.energy ?? 50)) / 100;
  let start = 0;
  while (start < frames) {
    start += write(voices[preset](), out, start);
    start += eventGap(preset, rate, random, energy);
  }
  master(out, rate);
  return {samples: out};
}
