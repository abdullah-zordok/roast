/** What the film sounds like. Everything is made from noise and simple tones, so there are no sound files. */
export type Mix = {
  /** Steady parts, 0 to 1. */
  fire: number;
  grind: number;
  pour: number;
  /** Events a second. */
  cracks: number;
  snaps: number;
  bubbles: number;
};

export function createSound(ctx: BaseAudioContext) {
  const out = ctx.createGain(),
    limit = ctx.createDynamicsCompressor();
  out.gain.value = 0.75;
  out.connect(limit).connect(ctx.destination);

  const white = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
    brown = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  {
    const w = white.getChannelData(0),
      b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < w.length; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02;
      b[i] = last * 3.5;
    }
  }
  const loop = (buffer: AudioBuffer) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.start();
    return s;
  };
  const filter = (type: BiquadFilterType, hz: number, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };
  const level = (value = 0) => {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  };
  /** Makes a level tremble, so a steady noise sounds like a machine or like water. */
  const tremble = (g: GainNode, hz: number, depth: number) => {
    const o = ctx.createOscillator(),
      d = level(depth);
    o.frequency.value = hz;
    o.connect(d).connect(g.gain);
    o.start();
  };

  // A low roar under the drum.
  const fire = level(),
    draught = level(0.8);
  tremble(draught, 0.7, 0.2);
  loop(brown).connect(filter("lowpass", 420)).connect(draught).connect(fire).connect(out);

  // The motor, and the beans breaking between the burrs.
  const grind = level(),
    motor = filter("lowpass", 640),
    teeth = level(0.42);
  for (const hz of [98, 147.4]) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = hz;
    o.connect(level(0.022)).connect(motor);
    // A motor under load never holds one note.
    const load = ctx.createOscillator(),
      sag = level(hz * 0.035);
    load.frequency.value = 2.3 + hz / 90;
    load.connect(sag).connect(o.frequency);
    load.start();
    o.start();
  }
  motor.connect(grind);
  tremble(teeth, 19, 0.12);
  loop(brown).connect(filter("lowpass", 300)).connect(level(0.5)).connect(grind);
  // Rough, uneven noise: one noise shakes the level of another.
  const rough = level(0.55);
  loop(brown).connect(level(1.6)).connect(rough.gain);
  loop(white).connect(filter("bandpass", 1300, 0.45)).connect(rough).connect(teeth).connect(grind);
  grind.connect(out);

  // Water falling into water.
  const pour = level(),
    splash = level(0.22);
  tremble(splash, 6.3, 0.05);
  loop(white).connect(filter("bandpass", 1150, 0.9)).connect(splash).connect(pour);
  loop(white).connect(filter("highpass", 4200)).connect(level(0.035)).connect(pour);
  pour.connect(out);

  /** A bean cracking: a dry snap with a small knock under it. */
  function pop(at: number, size: number, hz: number) {
    const s = ctx.createBufferSource(),
      g = level(),
      long = 0.012 + size * 0.03;
    s.buffer = white;
    g.gain.setValueAtTime(size, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    s.connect(filter("bandpass", hz, 1.1)).connect(g).connect(out);
    s.start(at, Math.random() * 2, long + 0.02);
    if (size < 0.3) return;
    const o = ctx.createOscillator(),
      k = level();
    o.frequency.setValueAtTime(260, at);
    o.frequency.exponentialRampToValueAtTime(120, at + 0.03);
    k.gain.setValueAtTime(size * 0.35, at);
    k.gain.exponentialRampToValueAtTime(0.0008, at + 0.04);
    o.connect(k).connect(out);
    o.start(at);
    o.stop(at + 0.05);
  }
  function bubble(at: number) {
    const o = ctx.createOscillator(),
      g = level(),
      hz = 380 + Math.random() * 700;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(hz * 1.7, at + 0.05);
    g.gain.setValueAtTime(0.0008, at);
    g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.05, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, at + 0.06);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.07);
  }

  /** Called once a frame. `dt` is the time since the last call. */
  return function play(m: Mix, now: number, dt: number) {
    fire.gain.setTargetAtTime(m.fire * 0.5, now, 0.15);
    grind.gain.setTargetAtTime(m.grind * 0.42, now, 0.09);
    pour.gain.setTargetAtTime(m.pour * 0.8, now, 0.08);
    const soon = () => now + 0.01 + Math.random() * dt;
    if (Math.random() < m.cracks * dt) pop(soon(), 0.35 + Math.random() * 0.45, 1500 + Math.random() * 1400);
    if (Math.random() < m.snaps * dt) pop(soon(), 0.06 + Math.random() * 0.16, 3000 + Math.random() * 3000);
    if (Math.random() < m.bubbles * dt) bubble(soon());
    // Beans breaking between the burrs, several in every frame.
    for (let i = 0; i < 3; i++)
      if (Math.random() < m.grind * 22 * dt) pop(soon(), 0.1 + Math.random() * 0.19, 700 + Math.random() * 1900);
  };
}
