// Voice callbacks run in sample order. Integrate changing frequencies to keep
// pitch glides continuous, and give every note its own oscillator state.
function organicVoices({rate, tone, range, integer, pick, sine, band, echo}) {
  const arch = x => Math.max(0, sine(.5*x));
  const pitch = (lo, hi) => mix(lo, hi, tone);
  function oscillator() {
    let phase = 0;
    return hz => (phase += hz / rate);
  }

  function phrase(notes, gap) {
    let duration = 0, index = 0;
    const starts = notes.map(([length], i) => {
      if (i) duration += gap(i - 1);
      const start = duration;
      duration += length;
      return start;
    });
    return [duration, t => {
      while (index+1 < starts.length && t >= starts[index+1]) index++;
      const local = t - starts[index];
      const [length, sample] = notes[index];
      return local < length ? sample(local, local/length) : 0;
    }];
  }

  function chirp() {
    const base = range(180,750), rise = range(.4,1.5), shape = range(.7,1.8);
    const speed = range(12,35), depth = range(.01,.045), phase = oscillator();
    return [range(.08,.32), (t,x) => {
      const p = phase(base * (1 + rise * arch(x)**shape) * (1 + depth*sine(speed*t)));
      return (sine(p) + .35*sine(2*p) + .16*sine(3*p)) * arch(x)**.7;
    }];
  }

  function creature() {
    const choice = integer(1,11);
    if (choice <= 4) return chirp();
    if (choice <= 6) {
      const base = range(45,110), speed = range(3,8), phase = oscillator();
      const air = band(80,900);
      return [range(.25,.8), (t,x) => {
        const p = phase(base * (1 + .08*sine(speed*t)));
        const voice = sine(p) + .6*sine(2*p) + .35*sine(3*p) + .2*sine(5*p);
        return Math.tanh(1.8 * (voice + .28*air()) * arch(x));
      }];
    }
    if (choice <= 9) {
      return phrase(Array.from({length: integer(2,5)}, chirp), i => range(.025,.09)*(1+i*.12));
    }
    const breath = band(180,2400);
    return [range(.25,.7), (t,x) => breath()*arch(x)**1.4];
  }

  // Constant-peak bandpass biquad, one per vocal resonance.
  function bandpass(lo, hi, scale = 1) {
    const omega = tau * Math.sqrt(lo*hi) * scale / rate;
    const alpha = Math.sin(omega) * (hi-lo) / (2*Math.sqrt(lo*hi));
    const b = alpha/(1+alpha), a1 = -2*Math.cos(omega)/(1+alpha), a2 = (1-alpha)/(1+alpha);
    let z1 = 0, z2 = 0;
    return input => {
      const y = b*input + z1;
      z1 = z2 - a1*y;
      z2 = -b*input - a2*y;
      return y;
    };
  }

  function feline(duration, contour, nasal, breath) {
    const phase = oscillator(), air = band(350,6500);
    const scale = pitch(.78,1.22);
    const low = bandpass(520,980,scale), mid = bandpass(1000,1750,scale), high = bandpass(2100,3600,scale);
    const weights = Array.from({length:12}, (_,i) => (i+1)**-1.18);
    return [duration, (t,x) => {
      const hz = contour(t,x), p = phase(hz);
      let source = 0;
      for (let h=1; h<=12 && h*hz < rate*.45; h++) source += sine(h*p)*weights[h-1];
      const voice = .22*source + low(source) + nasal*mid(source) + .32*high(source);
      return (voice + breath*air()) * arch(x)**.62;
    }];
  }

  function meow() {
    const base = pitch(230,520)*range(.88,1.12), shape = range(.7,1.25);
    const rise = range(.65,1.25), depth = range(.012,.035), speed = range(5,9);
    return feline(range(.35,.95), (t,x) =>
      base*(.88 + rise*arch(x)**shape)*(1 + depth*sine(speed*t)), range(.65,.95), .025);
  }

  function mewl() {
    const base = pitch(430,820)*range(.92,1.1), speed = range(8,13);
    return feline(range(.18,.48), (t,x) =>
      base*(.92 + .48*arch(x)**.8 - .12*x)*(1 + .025*sine(speed*t)), .92, .018);
  }

  function cat() {
    const choice = integer(1,16);
    if (choice <= 6) return meow();
    if (choice <= 9) return mewl();
    if (choice <= 11) return phrase([mewl(), meow()], () => range(.025,.07));
    if (choice <= 13) {
      const base = pitch(320,700)*range(.9,1.12), speed = range(18,30), end = range(1.05,1.3);
      return feline(range(.18,.5), (t,x) =>
        base*mix(.92,end,x)*(1 + .1*sine(speed*t)), .85, .012);
    }
    if (choice <= 15) {
      const f = range(75,125), speed = range(22,29), rumble = band(45,420), phase = oscillator();
      return [range(.65,1.6), (t,x) => {
        const p = phase(f*(1 + .025*sine(1.3*t)));
        const pulse = .28 + .72*Math.max(0,sine(speed*t))**1.7;
        return ((sine(p) + .45*sine(2*p) + .2*sine(3*p))*pulse + .3*rumble()) * arch(x)**.7;
      }];
    }
    const hiss = band(900,9500), flutter = range(7,14);
    return [range(.3,.85), (t,x) => hiss()*(.82 + .18*sine(flutter*t))*arch(x)**.45];
  }

  function birdTone(duration, contour, speed = 0, breath = .008) {
    const phase = oscillator(), depth = range(.018,.055), air = band(1800,rate*.44);
    return [duration, (t,x) => {
      const f = contour(x)*(1 + depth*sine(speed*t)), p = phase(f);
      let voice = sine(p);
      if (2*f < rate*.45) voice += .22*Math.sin(2*tau*p + .4);
      if (3*f < rate*.45) voice += .07*sine(3*p);
      return (voice + breath*air()) * arch(x)**.48;
    }];
  }

  function peep() {
    const base = pitch(1700,4300)*range(.85,1.18), rise = range(.18,.55);
    return birdTone(range(.055,.16), x => base*(.9 + rise*arch(x)**.8));
  }

  function birds() {
    const choice = integer(1,18);
    if (choice <= 5) return peep();
    if (choice <= 9) return phrase([peep(), peep()], () => range(.025,.075));
    if (choice <= 12) {
      const start = pitch(1300,3600)*range(.85,1.15), sweep = pick([-1,1])*range(.22,.7);
      return birdTone(range(.16,.48), x => Math.max(700,start*(1+sweep*x*x*(3-2*x))), range(4,8));
    }
    if (choice <= 15) {
      const base = pitch(1900,4800)*range(.88,1.12), start = range(.9,1), end = range(1,1.18);
      return birdTone(range(.18,.52), x => base*mix(start,end,x), range(22,38), .004);
    }
    const root = pitch(1400,3500)*range(.9,1.1);
    const pattern = pick([[1,1.28,1.12,1.5], [1.35,1.08,1.42,.96], [1,1.5,1.25,1.68]]);
    const notes = Array.from({length:integer(3,6)}, (_,i) =>
      birdTone(range(.055,.14), x => root*pattern[i%4]*(1+.12*arch(x)), range(7,14), .003));
    return phrase(notes, () => range(.018,.055));
  }

  function insects() {
    const choice = integer(1,13);
    if (choice <= 5) {
      const base = range(3800,5200);
      const pulse = (t,x) => {
        const p = base*t;
        const overtone = 3*base < rate*.45 ? .15*sine(3*p) : 0;
        return (sine(p) + .4*sine(2*p) + overtone)*Math.sqrt(arch(x));
      };
      return phrase(Array.from({length:integer(2,5)}, () => [range(.007,.022), pulse]),
        () => range(.003,.012));
    }
    if (choice <= 8) {
      const f = range(3000,7000), wing = range(100,220), decay = range(1.5,5);
      const buzz = bandpass(.85*f, 1.15*f);
      return [range(.15,.55), (t,x) =>
        buzz(range(-1,1))*(.5+.5*sine(wing*t))*Math.exp(-decay*x)];
    }
    if (choice <= 11) {
      const noise = band(2000,6000);
      let start = 0, length = range(.003,.009), decay = range(15,35);
      return [range(.04,.12), t => {
        if (t >= start+length) {
          start = t + range(.004,.013);
          length = range(.003,.009);
          decay = range(15,35);
        }
        return t < start ? 0 : noise()*Math.exp(-decay*(t-start)/length);
      }];
    }
    const f = range(1800,3800), decay = range(20,50);
    return [range(.015,.045), (t,x) => (sine(f*t)+.5*sine(1.45*f*t))*Math.exp(-decay*x)];
  }

  function electricity() {
    const choice = integer(1,11);
    if (choice <= 4) {
      const gate = range(.72,.9), arc = band(500,Math.min(10000, rate*.45));
      return [range(.04,.22), (t,x) => {
        const noise = arc();
        return range(0,1) > gate ? Math.tanh(2.5*noise*Math.exp(-7*x)) : 0;
      }];
    }
    if (choice <= 6) {
      const mains = pick([50,60]), speed = range(3,9), hiss = band(1200,5000);
      return [range(.25,.8), (t,x) => {
        let hum = 0;
        for (let h=1; h<=6; h++) hum += sine(mains*h*t)/h;
        return hum*(.65+.35*sine(speed*t))*arch(x) + .08*hiss();
      }];
    }
    if (choice <= 9) {
      const f = range(90,180), tick = range(900,2200), noise = band(1200,7000);
      return [range(.04,.11), (t,x) => {
        const click = (.65*sine(tick*t)+.55*noise())*Math.exp(-620*t);
        const thud = sine(f*t) + .65*sine(1.7*f*t) + .48*sine(2.8*f*t);
        return click + .3*thud*Math.exp(-15*x);
      }];
    }
    const start = range(80,180), ratio = range(1800,5000)/start, phase = oscillator();
    return [range(.12,.4), (t,x) => {
      const p = phase(start*ratio**x);
      return (sine(p) + .25*Math.sign(sine(1.013*p)))*x;
    }];
  }

  function horror() {
    const choice = integer(1,11);
    if (choice <= 2) {
      const f = range(30,80), speed = range(.5,2), decay = range(1.5,3.5), grit = band(150,700);
      return [range(.5,2), (t,x) => {
        const drone = sine(f*t) + .4*sine(2*f*t) + .08*grit();
        return Math.tanh(2*drone*(.55+.45*sine(speed*t))*Math.exp(-decay*x));
      }];
    }
    const phase = oscillator();
    if (choice <= 4) {
      const duration = range(.1,.2);
      return [duration, t => {
        const p = phase(200*15**(t/duration));
        const env = t < .01 ? t/.01 : Math.exp(-12*(t-.01)/(duration-.01));
        return Math.tanh(2.6*(sine(p)+.35*sine(2*p))*env);
      }];
    }
    if (choice <= 6) {
      const air = band(500,4000);
      return echo([range(.2,.6), (t,x) =>
        (sine(phase(2000*.05**x)) + .25*air())*arch(x)**.8], .061, .4);
    }
    if (choice <= 9) {
      const whisper = band(200,800), speed = range(.2,.8), offset = range(0,1);
      return [range(.3,1), (t,x) => whisper()*(.5+.5*sine(speed*t+offset))*arch(x)];
    }
    const scratch = band(4000,Math.min(12000,rate*.45)), decay = range(18,45);
    return [range(.02,.08), (t,x) => scratch()*Math.exp(-decay*x)];
  }

  return {creature, cat, birds, insects, electricity, horror};
}
