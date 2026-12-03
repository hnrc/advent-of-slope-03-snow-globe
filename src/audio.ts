// All sound is synthesised with the Web Audio API: no files to download. It stays silent until the visitor
// switches it on, because browsers only allow sound after a click.

export interface SoundState {
  energy: number; // how shaken the water is, 0 to 1.6
  accel: number; // how hard the glass is being thrown around
  weather: number; // 0 clear, 1 flurries, 2 blizzard
  night: number; // 0 day, 1 night
}

// Carols in the public domain, in C major, written as [note, beats]. 'R' is a rest.
const SEMI: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const freqOf = (name: string, shift: number): number => 440 * 2 ** ((SEMI[name[0]!]! + (Number(name[1]) - 4 + shift) * 12) / 12);
const song = (beat: number, shift: number, notes: string): { beat: number; shift: number; notes: Array<[string, number]> } => ({
  beat,
  shift,
  notes: notes.split(' ').map((n): [string, number] => {
    const [name, b] = n.split(':');
    return [name!, Number(b)];
  }),
});
const SONGS = [
  // Jingle Bells
  song(0.4, 1, 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1 F4:1 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4'),
  // We Wish You a Merry Christmas
  song(0.42, 0, 'G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3'),
  // Silent Night
  song(0.62, 0, 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:3'),
];

export class Sound {
  on = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private rattleGain!: GainNode;
  private rumbleGain!: GainNode;
  private skateGain!: GainNode;
  private skateFilter!: BiquadFilterNode;
  private nextNote = 0;
  private songIdx = Math.floor(Math.random() * 3);
  private pos = 0;
  private flip = 0;

  async toggle(): Promise<boolean> {
    if (!this.ctx) this.init();
    const ctx = this.ctx!;
    this.on = !this.on;
    if (this.on) await ctx.resume();
    this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, ctx.currentTime, 0.08);
    if (this.on) this.ping(784, 1.4, 0.07, 0);
    return this.on;
  }

  setHidden(hidden: boolean): void {
    if (!this.ctx || !this.on) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }

  private init(): void {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    const len = ctx.sampleRate * 3;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = b * 0.97 + w * 0.03; // a little pink-brown, softer than white
      d[i] = w * 0.5 + b * 6;
    }

    const loop = (type: BiquadFilterType, freq: number, q: number): { gain: GainNode; filter: BiquadFilterNode } => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.start(0, Math.random() * 2);
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      return { gain, filter };
    };
    const wind = loop('bandpass', 380, 0.7);
    this.windGain = wind.gain;
    this.windFilter = wind.filter;
    this.rattleGain = loop('bandpass', 6200, 1.8).gain;
    this.rumbleGain = loop('lowpass', 170, 0.7).gain;
    const sk = loop('bandpass', 3400, 4);
    this.skateGain = sk.gain;
    this.skateFilter = sk.filter;
  }

  private burst(type: BiquadFilterType, freq: number, q: number, dur: number, gain: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2, dur + 0.05);
  }

  private sweep(from: number, to: number, dur: number, gain: number, q = 1.2): void {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2, dur + 0.05);
  }

  // A music box tine: a sine with a couple of inharmonic partials and a long, soft decay.
  private ping(freq: number, dur: number, gain: number, delay: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const t = ctx.currentTime + delay;
    for (const [mul, level] of [
      [1, 1],
      [2.01, 0.28],
      [4.17, 0.1],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * level, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (mul > 1 ? mul * 0.7 : 1));
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }

  private thump(gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.3);
    this.burst('lowpass', 700, 0.7, 0.18, gain * 0.7);
  }

  event(name: string, strength = 1): void {
    if (!this.on) return;
    switch (name) {
      case 'shake': {
        const base = [784, 988, 1175, 1568];
        for (let i = 0; i < 4; i++) this.ping(base[(i + this.flip) % 4]!, 1.3, 0.05 * strength, i * 0.085);
        this.flip++;
        this.burst('bandpass', 5200, 2, 0.35, 0.12 * strength);
        break;
      }
      case 'thump':
        this.thump(Math.min(0.4, 0.12 + 0.2 * strength));
        break;
      case 'slide':
        this.sweep(500, 2600, 1.5, 0.06, 1);
        break;
      case 'jump':
        this.sweep(1200, 3800, 0.4, 0.07, 1.4);
        break;
      case 'land':
        this.thump(0.12);
        this.sweep(2200, 500, 0.7, 0.05, 0.9);
        break;
      case 'pass':
        this.burst('highpass', 3600, 2, 0.03, 0.09);
        break;
      case 'catch':
        this.burst('bandpass', 2200, 3, 0.035, 0.12);
        this.burst('lowpass', 400, 1, 0.05, 0.06);
        break;
      case 'train': {
        this.sweep(90, 240, 3.2, 0.07, 0.8);
        for (const f of [196, 247]) {
          const ctx = this.ctx!;
          const t = ctx.currentTime;
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 700;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.035, t + 0.08);
          g.gain.setValueAtTime(0.035, t + 0.55);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
          o.connect(lp).connect(g).connect(this.master);
          o.start(t);
          o.stop(t + 1);
        }
        break;
      }
      case 'bell': {
        const f = 2500 + Math.random() * 2400;
        this.ping(f, 0.45, 0.012 + Math.random() * 0.01, 0);
        this.burst('highpass', 6500, 1, 0.06, 0.025);
        break;
      }
      case 'weather':
        this.sweep(300, 1400, 1.2, 0.09, 0.7);
        break;
      case 'click':
        this.burst('bandpass', 2600, 4, 0.025, 0.06);
        break;
    }
  }

  update(s: SoundState, t: number, dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const now = ctx.currentTime;
    const gust = 0.6 + 0.4 * Math.sin(t * 0.37) * Math.sin(t * 0.91 + 1.3);
    this.windGain.gain.setTargetAtTime((0.018 + 0.06 * s.weather + 0.025 * s.energy + 0.012 * s.night) * gust, now, 0.25);
    this.windFilter.frequency.setTargetAtTime(280 + 260 * s.weather + 120 * Math.sin(t * 0.5), now, 0.3);
    this.rattleGain.gain.setTargetAtTime(Math.min(0.2, s.energy ** 1.6 * 0.08 + s.accel * 0.0012), now, 0.05);
    this.rumbleGain.gain.setTargetAtTime(0.035, now, 0.5);
    this.skateGain.gain.setTargetAtTime(0.008 + 0.004 * Math.sin(t * 1.7) ** 2, now, 0.3);
    this.skateFilter.frequency.setTargetAtTime(3000 + 700 * Math.sin(t * 0.8), now, 0.4);

    // The campfire: random pops and crackles, a bit livelier at night.
    if (Math.random() < dt * (13 + 8 * s.night)) {
      const big = Math.random() < 0.18;
      this.burst('bandpass', 1800 + Math.random() * 3500, 1.4, big ? 0.07 : 0.018 + Math.random() * 0.03, (big ? 0.14 : 0.05) + Math.random() * 0.06);
    }
    // Sparkles of glass snow while the water is moving.
    if (Math.random() < dt * s.energy * 26) this.ping(2300 + Math.random() * 3200, 0.25, 0.012 + Math.random() * 0.018, 0);
    // A music box that plays the carols one after another. It hushes while the globe is being thrown about.
    if (now >= this.nextNote) {
      const calm = 1 - Math.min(1, s.energy * 0.7);
      const sg = SONGS[this.songIdx]!;
      const [name, beats] = sg.notes[this.pos]!;
      if (name !== 'R') this.ping(freqOf(name, sg.shift), Math.min(2.6, 0.8 + beats * sg.beat * 0.9), 0.062 * (0.3 + 0.7 * calm), 0);
      this.nextNote = Math.max(now, this.nextNote) + beats * sg.beat;
      this.pos++;
      if (this.pos >= sg.notes.length) {
        this.pos = 0;
        this.songIdx = (this.songIdx + 1) % SONGS.length;
        this.nextNote += 3.5;
      }
    }
  }
}
