// Textures use the same seeded event interface as the shorter voices.
function environmentVoices({rate, range, integer, pick, sine, band, echo}, variant, energy) {
  const arch = x => Math.sin(Math.PI*x);
  const noise = () => range(-1,1);

  // Mix overlapping events into a bounded mono buffer, even for long takes.
  function scatter(duration, event, spacing) {
    const data = new Float32Array(Math.round(duration*rate));
    for (let start=0; start<data.length;) {
      const [length, sample] = event();
      const n = Math.round(length*rate);
      const gain = range(.3,1);
      for (let i=0; i<n && start+i<data.length; i++) {
        data[start+i] += gain*sample(i/rate, i/n);
      }
      start += Math.max(1, Math.round(rate*spacing(length)));
    }
    return [duration, t => data[Math.round(t*rate)] ?? 0];
  }

  let scene = variant;
  function nature(duration = 2) {
    if (!['rain','fire','insects'].includes(scene)) scene = pick(['rain','fire','insects']);
    const density = mix(1.6,.45,energy);
    if (scene === 'fire') {
      const roar = band(40,650), speed = range(.3,1.2);
      const [, pops] = scatter(duration, () => [range(.002,.015), (t,x) => noise()*Math.exp(-14*x)],
        () => range(.005,.06)*density);
      return [duration, t => roar()*(.6+.4*sine(speed*t)) + .7*pops(t)];
    }
    if (scene === 'insects') {
      return scatter(duration, () => {
        const f = range(2000,8000);
        return [range(.005,.04), (t,x) => sine(f*t)*arch(x)**2];
      }, () => range(.002,.05)*density);
    }
    const wash = band(300,6000);
    const [, drops] = scatter(duration, () => {
      const drop = band(range(800,2000),range(4000,8000)), decay = range(8,25);
      return [range(.008,.04), (t,x) => drop()*Math.exp(-decay*x)];
    }, () => range(.001,.02)*density);
    return [duration, t => .18*wash() + drops(t)];
  }

  function bubble() {
    const f = range(100,260), end = range(f+80,800);
    return [range(.01,.04), (t,x) => sine(t*mix(f,end,x/2))*Math.exp(-5*x)];
  }

  function underwater() {
    const choice = integer(1,13);
    if (choice <= 2) {
      const f = range(200,600);
      return echo([range(.12,.28), (t,x) => sine(f*t)*Math.exp(-8*x)], .08,.38);
    }
    if (choice <= 6) return bubble();
    if (choice <= 9) return scatter(range(.12,.35),bubble,() => range(.004,.02));
    if (choice <= 11) {
      const bed = band(30,320), f = range(35,90), speed = range(.15,.5);
      return [range(.3,.8), (t,x) => (.5*bed()+sine(f*t+.11*sine(speed*t)))*arch(x)];
    }
    const f = range(50,110), end = range(180,400), speed = range(1.2,3.5);
    return [range(.12,.45), (t,x) =>
      sine(t*mix(f,end,x/2)+.45*sine(speed*t))*Math.exp(-5*x)];
  }

  function weather() {
    const choice = integer(1,13);
    if (choice <= 2) {
      const wind = band(80,1200), speed = range(.4,1.5);
      return [range(.3,.8), (t,x) => wind()*arch(x)*(.65+.35*sine(speed*t-.25))];
    }
    if (choice === 3) {
      const low = band(24,160), crack = band(200,2200), attack = range(.05,.2);
      return [range(.5,2), (t,x) =>
        low()*Math.min(1,t/attack)*Math.exp(-3*x) + .25*crack()*Math.exp(-24*x)];
    }
    if (choice <= 8) {
      const f = range(1200,2800);
      return [range(.02,.07), (t,x) => (sine(f*t)+.4*noise())*Math.exp(-18*x)];
    }
    if (choice <= 11) return scatter(range(.08,.22),
      () => [range(.002,.008), (t,x) => noise()*Math.exp(-22*x)], () => range(.001,.01));
    return [range(.01,.03), (t,x) => noise()*Math.exp(-35*x)];
  }

  function grain(kind, center) {
    const f = center ? center*range(.96,1.04) : range(160,2800);
    const source = kind === 'noise' ? band(range(200,1500),range(1800,6000)) : t => sine(f*t);
    return [center ? range(.01,.035) : range(.005,.02), (t,x) => source(t)*arch(x)**2];
  }

  function granular() {
    const choice = integer(1,13);
    if (choice <= 2) return grain('sine');
    if (choice <= 4) return grain('noise');
    const duration = range(.15,.7), center = choice > 10 ? range(180,900) : null;
    const sparse = choice === 9 || choice === 10;
    const interval = duration/integer(20,60);
    return scatter(duration, () => grain(center ? 'sine' : pick(['sine','noise']), center),
      length => sparse ? length + range(.01,.08) : interval*range(.2,1.8));
  }

  function lofi() {
    const choice = integer(1,12);
    if (choice <= 3) {
      const f = range(320,880), g = range(900,1800), speed = range(4,10);
      return [range(.08,.22), t => (sine(f*t)+.45*sine(g*t))*(.6+.4*sine(speed*t))+.04*noise()];
    }
    if (choice <= 6) {
      const hiss = band(400,6500);
      const [, clicks] = scatter(.35, () => [range(.0001,.0004), noise], () => range(.005,.03));
      return [range(.12,.35), t => .1*hiss()+clicks(t)];
    }
    if (choice <= 8) {
      const tape = band(80,3200), speed = range(.2,.9);
      return [range(.15,.5), t => tape()*(.4+.6*sine(speed*t))+.1*sine(440*t+.3*sine(t))];
    }
    if (choice <= 10) {
      const f = pick([50,60]);
      return [range(.12,.3), (t,x) => (sine(f*t)+.45*sine(3*f*t)+.2*sine(5*f*t))*Math.exp(-1.5*x)];
    }
    const pause = range(.01,.04);
    return [pause+range(.02,.08), t => t < pause ? 0 : noise()*Math.exp(-220*(t-pause))];
  }

  function cave() {
    const choice = integer(1,12);
    if (choice <= 5) {
      const f = range(500,1100), end = range(180,420);
      return echo([range(.3,.85), (t,x) =>
        sine(end*t+(f-end)*.04*(1-Math.exp(-25*t)))*Math.exp(-18*x)], .13,.55);
    }
    if (choice <= 8) {
      const f = range(70,240);
      return echo([range(.35,1.1), (t,x) =>
        (sine(f*t)+.6*sine(1.83*f*t)+.3*sine(3.1*f*t)+.2*noise())*Math.exp(-25*x)], .09,.5);
    }
    if (choice <= 10) {
      const low = band(25,150);
      return [range(.5,1.8), (t,x) => (low()+.08*sine(54*t))*arch(x)];
    }
    const wind = band(120,900), speed = range(.2,.7);
    return [range(.5,1.4), (t,x) => wind()*(.3+.7*arch(x))*(.75+.25*sine(speed*t))];
  }
  return {nature, underwater, weather, granular, lofi, cave};
}
