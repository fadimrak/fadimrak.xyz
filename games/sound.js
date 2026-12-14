// All effects are synthesized locally, with no audio downloads.
export class Sound {
  enabled = true;

  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (this.ctx) {
      this.ctx.resume().catch(() => {});
      return;
    }
    const ctx = (this.ctx = new AudioContext());
    this.output = ctx.createGain();
    this.output.gain.value = 0.46;
    this.output.connect(ctx.destination);
    this.motor = ctx.createGain();
    this.motor.gain.value = 0;
    this.motor.connect(this.output);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.connect(this.motor);
    this.voices = ['sawtooth', 'triangle'].map((type) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.connect(this.filter);
      osc.start();
      return osc;
    });
    const data = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = data.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = data;
    wind.loop = true;
    this.rush = ctx.createGain();
    this.rush.connect(this.filter);
    wind.connect(this.rush);
    this.spray = ctx.createGain();
    this.spray.gain.value = 0;
    this.scrub = ctx.createBiquadFilter();
    this.scrub.type = 'bandpass';
    wind.connect(this.scrub).connect(this.spray).connect(this.output);
    wind.start();
  }

  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.ctx) this.output.gain.setTargetAtTime(this.enabled ? 0.46 : 0, this.ctx.currentTime, 0.02);
    this.play('click');
  }

  play(name) {
    if (!this.ctx || !this.enabled) return;
    const notes = {
      click: [660],
      count: [440],
      go: [880, 1320],
      boost: [660, 988],
      splash: [440, 554],
      miss: [200],
      bump: [98, 63],
      lap: [523, 784, 1046],
      finish: [523, 659, 784, 1046, 1318],
    }[name];
    notes?.forEach((freq, i) => {
      const ctx = this.ctx,
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      const t = ctx.currentTime + i * (name === 'finish' ? 0.135 : 0.075);
      osc.type = name === 'bump' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (name === 'bump') osc.frequency.exponentialRampToValueAtTime(26, t + 0.17);
      const duration = name === 'click' ? 0.065 : 0.33;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.34, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain).connect(this.output);
      osc.start(t);
      osc.stop(t + duration);
    });
  }

  engine(race) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.motor.gain.setTargetAtTime(race?.player ? 0.105 + race.player.throttle * 0.064 : 0, now, 0.04);
    if (!race) this.spray.gain.setTargetAtTime(0, now, 0.04);
    if (!race) return;
    const { mode, def } = race.track;
    const p = race.player;
    const ratio = p.speed / def.max;
    const rpm = mode === 0 ? p.rpm * (p.shiftTime ? 0.78 : 1) : ratio + (p.jump ? 0.23 : 0);
    const hiss =
      mode === 0
        ? Math.max(0, p.slip - 0.044) * 2.1
        : mode === 1
          ? p.jump
            ? 0
            : 0.15 * ratio + p.spray * 0.54
          : p.braking
            ? 0.14
            : 0;
    this.scrub.frequency.setTargetAtTime(mode === 0 ? 1020 + rpm * 470 : mode === 1 ? 1380 : 480, now, 0.05);
    this.scrub.Q.value = mode === 0 ? 6 : 0.85;
    this.spray.gain.setTargetAtTime(Math.min(0.48, hiss), now, 0.045);
    const base = [62, 36, 95][mode] * (1 + rpm * (mode === 0 ? 3.7 : 2.1));
    this.voices[0].frequency.setTargetAtTime(base, now, 0.054);
    this.voices[1].frequency.setTargetAtTime(base * (mode === 2 ? 2.02 : 1.513), now, 0.05);
    this.filter.frequency.setTargetAtTime([430, 240, 290][mode] + rpm * 450 + p.throttle * 130, now, 0.045);
    this.rush.gain.setTargetAtTime(ratio * [0.58, 2.1, 3.8][mode] + (race.player.turbo ? 2 : 0), now, 0.06);
  }
}
