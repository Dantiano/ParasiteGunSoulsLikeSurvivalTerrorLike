/**
 * Audio 100% procedural via Web Audio API (sem arquivos externos).
 * Drone de subsolo, tiro, recarga, esquiva, aviso do mutante, poderes e impacto.
 */

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.75;
  private heartbeatTimer = 0;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.64;
      this.masterGain.connect(this.ctx.destination);

      // Buffer de ruido branco reutilizavel
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Drone industrial de subsolo (continuo, muito sutil)
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sawtooth';
      this.droneOsc.frequency.value = 44;
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'sine';
      this.droneOsc2.frequency.value = 65.4;

      this.droneOsc.connect(filter);
      this.droneOsc2.connect(filter);
      filter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      this.droneOsc.start();
      this.droneOsc2.start();

      // Zumbido sutil de lampada fluorescente defeituosa (120 Hz bandpass)
      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'bandpass';
      humFilter.frequency.value = 120;
      humFilter.Q.value = 5.0;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.0;
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'sawtooth';
      this.humOsc.frequency.value = 120;
      this.humOsc.connect(humFilter);
      humFilter.connect(this.humGain);
      this.humGain.connect(this.masterGain);
      this.humOsc.start();
    } catch {
      // audio indisponivel
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume * 0.64, this.ctx.currentTime, 0.04);
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.75));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * 0.64,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  setDroneActive(active: boolean): void {
    if (!this.ctx) return;
    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(active ? 0.14 : 0.02, this.ctx.currentTime, 0.35);
    }
    if (this.humGain) {
      this.humGain.gain.setTargetAtTime(active ? 0.028 : 0.004, this.ctx.currentTime, 0.4);
    }
  }

  tickHeartbeat(dt: number, hpRatio: number, danger: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (hpRatio > 0.45 && !danger) {
      this.heartbeatTimer = 0;
      return;
    }
    const interval = hpRatio <= 0.35 ? 0.62 : 0.92;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = interval;
      this.playBeat(hpRatio <= 0.35 ? 0.24 : 0.12);
    }
  }

  private playBeat(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    for (const [offset, freq, g] of [
      [0, 56, vol],
      [0.14, 48, vol * 0.65],
    ]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.11);
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(g, t + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.14);
    }
  }

  playShot(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const pitch = 0.92 + Math.random() * 0.16;

    // Estouro (ruido filtrado)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(280, t + 0.16);
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.65, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.19);

    // Impacto grave do ferrolho
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    og.gain.setValueAtTime(0.55, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playEmptyClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.03);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playReloadStart(): void {
    this.playClickPair(620, 420, 0.12);
  }

  playReloadFinish(): void {
    this.playClickPair(480, 920, 0.16);
  }

  private playClickPair(f1: number, f2: number, vol: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [off, f] of [
      [0, f1],
      [0.09, f2],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + off);
      osc.frequency.exponentialRampToValueAtTime(f * 0.6, t + off + 0.05);
      g.gain.setValueAtTime(vol, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.065);
    }
  }

  playDodge(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.26);
  }

  playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const pitch = 0.88 + Math.random() * 0.24;

    // Impacto abafado do calcanhar no concreto umido
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((sprinting ? 102 : 84) * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.075);
    og.gain.setValueAtTime(sprinting ? 0.18 : 0.11, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);

    // Atrito curto de sola (reaproveita noiseBuffer)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime((sprinting ? 680 : 520) * pitch, t);
    lp.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(sprinting ? 0.09 : 0.05, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.07);
  }

  playTelegraph(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.42);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, t);
    bp.Q.value = 3.0;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playHit(headshot: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = headshot ? 'square' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 880 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1320 : 120, t + 0.08);
    g.gain.setValueAtTime(headshot ? 0.18 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playPlayerHurt(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  playHeal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [off, f] of [
      [0, 330],
      [0.09, 440],
      [0.18, 554],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.18, t + off + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.36);
    }
  }

  playEnergyShot(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.32);
    osc2.frequency.setValueAtTime(460, t);
    osc2.frequency.exponentialRampToValueAtTime(55, t + 0.34);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.38);
    osc2.stop(t + 0.38);
  }

  playPickup(): void {
    this.playClickPair(587, 880, 0.14);
  }

  playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [off, f] of [
      [0, 261.6],
      [0.18, 329.6],
      [0.36, 392.0],
      [0.54, 523.3],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.18, t + off + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.7);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.72);
    }
  }

  playDefeat(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [off, f] of [
      [0, 196],
      [0.24, 155.6],
      [0.48, 110],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + off);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.2, t + off + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.8);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.82);
    }
  }

  dispose(): void {
    try {
      this.droneOsc?.stop();
      this.droneOsc2?.stop();
      this.humOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
