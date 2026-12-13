// Each voice returns [duration, sample(timeSeconds, fraction)] to renderSequence.
function advancedVoices(rate, random, tone = .5, variant, energy = .5) {
  const range = (a, b) => mix(a, b, random());
  const integer = (a, b) => Math.floor(range(a, b + 1));
  const pick = values => values[integer(0, values.length - 1)];
  const sine = cycles => Math.sin(tau * cycles);
  const white = () => 2 * random() - 1;
  const fade = (t, x, attack, decay) => Math.min(1, t / attack) * Math.exp(-decay * x);

  // Difference of two low-pass filters driven by the same noise sample.
  function band(lo, hi) {
    const a = 1 - Math.exp(-tau * lo / rate);
    const b = 1 - Math.exp(-tau * hi / rate);
    let slow = 0, fast = 0;
    return () => {
      const input = white();
      slow += a * (input - slow);
      fast += b * (input - fast);
      return fast - slow;
    };
  }

  function echo([duration, sample], seconds, feedback) {
    const delay = new Float32Array(Math.round(seconds * rate));
    let cursor = 0;
    return [duration + seconds * 3, t => {
      const dry = t < duration ? sample(t, t / duration) : 0;
      const value = dry + feedback * delay[cursor];
      delay[cursor] = value;
      cursor = (cursor + 1) % delay.length;
      return value;
    }];
  }

  function scifi() {
    const choice = integer(1, 14);
    if (choice <= 4) {
      const f = range(1200, 3000), end = range(.15, .45);
      const depth = range(2, 5), decay = range(15, 40);
      return [range(.04, .12), (t, x) => {
        const phase = tau * f * t * mix(1, end, x / 2);
        return Math.sin(phase + depth * Math.sin(phase / 2)) * Math.exp(-decay * x);
      }];
    }
    if (choice <= 6) {
      const f = range(400, 800), ratio = range(1.5, 3);
      let phase = 0;
      return echo([range(.08, .18), (t, x) => {
        phase += f * ratio ** x / rate;
        return (sine(phase) + .3 * sine(2.5 * phase)) * fade(t, x, .005, 10);
      }], .027, .35);
    }
    if (choice === 7) {
      const f = range(200, 600), end = pick([2, 3, .5]), speed = range(15, 40);
      return echo([range(.2, .5), (t, x) =>
        sine(f * t * mix(1, end, x / 2)) * (.5 + .5 * sine(speed * t)) * sine(x / 2)
      ], range(.04, .08), .35);
    }
    if (choice <= 9) {
      const f = range(800, 2000);
      return echo([range(.15, .35), (t, x) => sine(f*t) * fade(t, x, .002, 12)], .044, .4);
    }
    if (choice <= 13) {
      const f = range(600, 1800), drive = range(2.5, 4.5);
      return [range(.02, .06), (t, x) =>
        Math.tanh(drive * Math.sin(tau*f*t + 3*sine(1.41*f*t)) * fade(t, x, .001, 24)) + .015*white()];
    }
    const cluster = Array.from({length: integer(3, 6)}, () => range(300, 3000));
    const speed = range(8, 20);
    return [range(.12, .28), (t, x) => {
      const warped = t * (1 + .008 * sine(speed*t));
      let sum = 0;
      for (const f of cluster) sum += sine(f * warped);
      return sum * fade(t, x, .02, 8) / cluster.length;
    }];
  }

  function radio() {
    const choice = integer(1, 14);
    const staticNoise = band(range(300, 800), range(2000, 6000));
    if (choice <= 3) {
      const decay = range(2, 10);
      return [range(.02, .15), (t, x) => staticNoise() * Math.exp(-decay*x)];
    }
    if (choice <= 7) {
      const f = range(600, 1400);
      return [range(.04, .12), (t, x) => sine(f*t) * Math.min(1, t/.004, (1-x)*10)];
    }
    if (choice <= 9) {
      const f = range(200, 600), ratio = range(3, 8);
      return [range(.15, .4), (t, x) =>
        (.6*sine(f*t*mix(1, ratio, x/2)) + .3*white()) * Math.min(1, t/.02, (1-x)*4)];
    }
    if (choice <= 11) {
      const scan = range(.1, .2), lock = range(.05, .12);
      const target = range(800, 1600), start = target * range(1.5, 3);
      return [scan + lock, t => t < scan
        ? sine(t * mix(start, target, t/(2*scan))) + .2*white()
        : sine(target*(t-scan)) * fade(t-scan, (t-scan)/lock, .005, 6)];
    }
    let next = 0, end = 0, level = 0;
    return [range(.06, .2), t => {
      if (t >= next) {
        end = t + range(.005, .02);
        next = end + range(.005, .04);
        level = range(.2, .8);
      }
      return t < end ? staticNoise() * level : 0;
    }];
  }

  function glitch() {
    const choice = integer(1, 12);
    const f = range(220, 1600);
    if (choice <= 3) {
      const steps = 2 ** integer(1, 5), decay = range(6, 18);
      return [range(.03, .09), (t, x) => Math.round(steps*sine(f*t))/steps * Math.exp(-decay*x)];
    }
    if (choice <= 6) {
      const grain = range(.006, .018), period = grain + range(.001, .006);
      const pitches = Array.from({length: integer(3, 9)}, () => range(300, 2600));
      return [pitches.length * period, t => {
        const local = t % period;
        return local < grain ? sine(pitches[Math.floor(t/period)] * local) * sine(.5*local/grain) : 0;
      }];
    }
    if (choice <= 8) {
      let hold = 0, value = 0;
      return [range(.03, .12), () => {
        if (hold-- > 0) return value;
        if (random() < .02) {
          hold = integer(1, 60);
          value = range(-.3, .3);
          return value;
        }
        return white() * (random() < .01 ? 2 : .35);
      }];
    }
    if (choice <= 10) {
      const factor = integer(6, 10), hz = range(300, 2200);
      return [range(.04, .08), (t, x) =>
        sine(hz * Math.floor(t*rate/factor)*factor/rate) * Math.exp(-12*x)];
    }
    const grain = range(.006, .02), pause = range(.004, .015);
    const end = pause + grain*integer(4, 12);
    return [end + pause, t => t < pause || t >= end ? 0 : sine(f*((t-pause)%grain))];
  }

  function foley() {
    const choice = integer(1, 14);
    if (choice <= 4) {
      const noise = band(100, 600), f = range(140, 240), decay = range(25, 55);
      return [range(.02, .06), (t, x) => (.8*noise() + .2*sine(f*t)) * Math.exp(-decay*x)];
    }
    if (choice <= 7) {
      const crunch = band(500, 2000), f = range(50, 120);
      return [range(.05, .14), (t, x) => sine(f*t)*Math.exp(-12*x) + crunch()*Math.exp(-26*x)];
    }
    if (choice <= 9) {
      const low = band(200, 1200), high = band(1200, 4000);
      return [range(.08, .2), (t, x) => mix(low(), high(), x)*sine(.5*x)];
    }
    if (choice <= 12) {
      const paper = band(2000, 8000);
      let start = 0, length = range(.002, .009);
      return [range(.06, .18), t => {
        if (t >= start + length) {
          start = t + range(.001, .008);
          length = range(.002, .009);
        }
        return t < start ? 0 : paper()*Math.exp(-12*(t-start)/length);
      }];
    }
    const f = range(90, 180);
    return [range(.03, .12), (t, x) => white()*Math.exp(-30*x) + sine(f*t)*Math.exp(-20*x)];
  }

  function clockwork() {
    const choice = integer(1, 11);
    if (choice > 9) {
      const start = range(120, 260), end = range(700, 1800);
      let phase = 0;
      return [range(.15, .55), (t, x) => {
        phase += mix(start, end, sine(.5*x)**2) / rate;
        return Math.sin(tau*phase + 1.8*sine(.37*phase)) * Math.exp(-7*x);
      }];
    }
    const ticks = choice <= 6 ? 1 : integer(4, 11);
    const spacing = range(.014, .035);
    const duration = ticks === 1 ? range(.018, .055) : ticks*spacing + .05;
    const click = band(1200, 7000);
    const pitches = Array.from({length: ticks}, () => range(900, 2200));
    return [duration, t => {
      const i = Math.min(ticks - 1, Math.floor(t/spacing));
      const local = t - i*spacing;
      return (.65*sine(pitches[i]*local) + .55*click()) * Math.exp(-620*local) * (1-i/(ticks*1.4));
    }];
  }

  // Each partial rings independently. Drop modes near Nyquist on previews.
  function resonator(partials, attack, strength) {
    const modes = partials.filter(([frequency]) => frequency < rate*.45);
    return t => {
      let sum = t < .004 ? strength*attack()*(1-t/.004) : 0;
      for (let i=0; i<modes.length; i++) {
        const mode = modes[i];
        sum += mode[1]*sine(mode[0]*t)*Math.exp(-mode[2]*t);
      }
      return sum;
    };
  }

  function glass() {
    const choice = integer(1, 9);
    if (choice <= 4) {
      const f = range(300, 900), duration = range(.35, 1.1);
      const modes = [1, 2.32, 4.25, 6.63].map((ratio, i) =>
        [f*ratio*range(.996, 1.004), 1/(1+i*.55), 7*(1+i*.32)/duration]);
      return echo([duration, resonator(modes, white, .08)], .029, .22);
    }
    if (choice <= 6) {
      const duration = range(.08, .24), noise = band(1800, Math.min(10000, rate*.45));
      const shards = Array.from({length: integer(3, 8)}, () => ({
        start: range(0, .65*duration), length: range(.01, .05), f: range(1800, 9000),
      }));
      return [duration, (t, x) => {
        let sum = .22*noise()*Math.exp(-28*x);
        for (const shard of shards) {
          const age = t - shard.start;
          if (age >= 0 && age < shard.length) sum += sine(shard.f*age)*Math.exp(-16*age/shard.length);
        }
        return sum;
      }];
    }
    const base = range(420, 1100), speed = range(3, 7);
    let phase = 0;
    return [range(.5, 1.4), (t, x) => {
      phase += base*(1 + .002*sine(speed*t))/rate;
      return (sine(phase) + .35*sine(2.71*phase))*Math.exp(-5*x);
    }];
  }

  function gamelan() {
    const choice = integer(1, 5);
    if (choice === 5) {
      const root = range(55, 110);
      const amps = [1, .6, .4, .25, .15];
      const modes = [1, 1.51, 2.14, 3.17, 4.56].map((ratio, i) =>
        [root*ratio*2**(range(-1.5, 1.5)/1200), amps[i], range(.4, 1.2)*ratio]);
      return [range(1.5, 3.5), resonator(modes, band(100, 800), .4)];
    }
    const root = pick([110, 130.81, 146.83, 164.81, 174.61, 196, 220, 261.63]);
    const paired = choice > 2;
    const duration = paired ? range(.8, 2.2) : range(.6, 2.5);
    const amps = [1, .45, .25, .15, .08];
    const bar = f => [1, 2.756, 5.404, 8.933, 13.37].map((ratio, i) =>
      [f*ratio*2**(range(-.5, .5)/1200), amps[i], range(3, 8)*ratio/duration]);
    const modes = bar(root);
    if (paired) modes.push(...bar(root*2**(range(6, 18)/1200)));
    return echo([duration, resonator(modes, band(2000, 8000), .3)], .037, .4);
  }

  const tools = {rate, tone, range, integer, pick, sine, band, echo};
  return {scifi, radio, glitch, foley, clockwork, glass, gamelan,
    ...organicVoices(tools), ...environmentVoices(tools, variant, energy)};
}
