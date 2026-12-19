// Tone.js 即時合成音訊：五聲音階配樂、環境底噪（風／海浪）、互動音效
const T = () => window.Tone;
const SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5'];
const CHORDS = [['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['G2', 'D3', 'B3']];

export const audio = {
  ready: false, on: false, nodes: {}, sea: 0,
  async start() {
    if (!T()) return false;
    if (!this.ready) {
      await T().start();
      const Tone = T();
      const master = new Tone.Volume(-8).toDestination();
      const rev = new Tone.Reverb({ decay: 5, wet: 0.35 }).connect(master);
      const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 2.5, decay: 1, sustain: 0.6, release: 4 }, volume: -22 }).connect(rev);
      const pluck = new Tone.PluckSynth({ attackNoise: 0.6, dampening: 3800, resonance: 0.92, volume: -10 }).connect(rev);
      const bell = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 1.4, release: 0.4 }, harmonicity: 3.1, modulationIndex: 16, resonance: 1800, octaves: 1.2, volume: -26 }).connect(rev);
      const chirp = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.01, decay: 0.15, sustain: 0, release: 0.1 }, volume: -12 }).connect(rev);
      const drum = new Tone.MembraneSynth({ volume: -10 }).connect(master);
      const horn = new Tone.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.05, decay: 0.2, sustain: 0.7, release: 0.5 }, volume: -24 }).connect(new Tone.Filter(900, 'lowpass').connect(rev));
      const pop = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -18 }).connect(master);
      // 風／海浪底噪：粉紅雜訊經低通濾波，由 LFO 調變形成浪潮起伏
      const noise = new Tone.Noise('pink').start();
      const filt = new Tone.AutoFilter({ frequency: 0.08, baseFrequency: 200, octaves: 2.5 }).connect(master).start();
      const nvol = new Tone.Volume(-34); noise.connect(nvol); nvol.connect(filt);
      let step = 0;
      const loop = new Tone.Loop((time) => {
        if (step % 8 === 0) pad.triggerAttackRelease(CHORDS[(step / 8) % 4], '2m', time);
        if (Math.random() < 0.55) pluck.triggerAttackRelease(SCALE[Math.floor(Math.random() * SCALE.length)], '8n', time);
        step++;
      }, '4n');
      Tone.Transport.bpm.value = 72; loop.start(0);
      this.nodes = { master, pad, pluck, bell, chirp, drum, horn, pop, nvol };
      this.ready = true;
    }
    T().Transport.start(); this.nodes.master.mute = false; this.on = true; this.setAmbience(this.sea);
    return true;
  },
  stop() { if (!this.ready) return; T().Transport.pause(); this.nodes.master.mute = true; this.on = false; },
  setAmbience(sea = 0, wind = 0.3) { this.sea = sea; if (!this.ready) return; this.nodes.nvol.volume.rampTo(-36 + sea * 12 + wind * 6, 1.5); },
  sfx(kind) {
    if (!this.ready || !this.on) return;
    const n = this.nodes; const now = T().now();
    try {
      if (kind === 'person') { n.chirp.triggerAttackRelease(['E5', 'G5', 'A5', 'C6'][Math.floor(Math.random() * 4)], '16n', now); n.chirp.triggerAttackRelease('E6', '16n', now + 0.12); }
      else if (kind === 'act') n.bell.triggerAttackRelease('C5', '8n', now);
      else if (kind === 'temple') { n.bell.triggerAttackRelease('G4', '2n', now); n.bell.triggerAttackRelease('G4', '2n', now + 0.9); }
      else if (kind === 'train') { n.horn.triggerAttackRelease('A3', 0.6, now); n.horn.triggerAttackRelease('F3', 0.9, now + 0.7); }
      else if (kind === 'drum') for (let i = 0; i < 6; i++) n.drum.triggerAttackRelease(i % 2 ? 'C2' : 'G1', '16n', now + i * 0.18);
      else if (kind === 'firework') for (let i = 0; i < 8; i++) n.pop.triggerAttackRelease('16n', now + Math.random() * 1.2);
      else n.pluck.triggerAttackRelease('G4', '8n', now);
    } catch (e) { /* 音訊排程衝突時略過 */ }
  },
};
