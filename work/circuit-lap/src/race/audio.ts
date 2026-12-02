export class EngineAudio {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private rumble: OscillatorNode | null = null;
  private noiseGain: GainNode | null = null;
  private master: GainNode | null = null;
  private started = false;

  ensure(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    this.osc = this.ctx.createOscillator();
    this.osc.type = "sawtooth";
    this.osc.frequency.value = 90;
    const oscGain = this.ctx.createGain();
    oscGain.gain.value = 0.08;
    this.osc.connect(oscGain);
    oscGain.connect(this.master);

    this.rumble = this.ctx.createOscillator();
    this.rumble.type = "triangle";
    this.rumble.frequency.value = 48;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.12;
    this.rumble.connect(rumbleGain);
    rumbleGain.connect(this.master);

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.04;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 400;
    noise.connect(filter);
    filter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);

    this.osc.start();
    this.rumble.start();
    noise.start();
    this.started = true;
  }

  resume(): void {
    this.ensure();
    void this.ctx?.resume();
  }

  setRacing(active: boolean, speed: number, throttle: number): void {
    if (!this.ctx || !this.master || !this.osc || !this.rumble || !this.noiseGain) return;
    const targetVol = active ? 0.22 + throttle * 0.12 : 0;
    this.master.gain.value += (targetVol - this.master.gain.value) * 0.08;
  const spd = Math.max(0, Math.abs(speed));
    const rpm = 75 + spd * 11 + throttle * 25;
    this.osc.frequency.value += (rpm - this.osc.frequency.value) * 0.15;
    this.rumble.frequency.value = 38 + spd * 4;
    this.noiseGain.gain.value = 0.03 + throttle * 0.06 + spd * 0.001;
  }

  dispose(): void {
    if (!this.started) return;
    this.osc?.stop();
    this.rumble?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}