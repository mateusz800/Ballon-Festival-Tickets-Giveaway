import { SceneId } from '../types/experience';

interface SceneTrack {
  bpm: number;
  bassRoots: number[];
  arps: number[][];
  melody: number[];
  driveLevel: number;
  kickEnabled: boolean;
  hatEnabled: boolean;
}

/**
 * Czysty, radosny sekwencer muzyczny Web Audio API (bez wycia, bez dronów i bez szumu wiatru).
 * Gra lekkie marimbowo-kalimbowe arpeggia, ciepły bas punktowy oraz delikatny rytm festiwalowy.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private currentScene: SceneId = 'birth';
  private stepTimer = 0;
  private stepIndex = 0;
  private chordIndex = 0;
  public isMuted = false;
  private initialized = false;

  private readonly tracks: Record<SceneId, SceneTrack> = {
    birth: {
      bpm: 112,
      bassRoots: [130.81, 146.83],
      arps: [
        [523.25, 659.25, 783.99, 659.25, 1046.5, 783.99, 659.25, 523.25],
        [587.33, 698.46, 880.0, 698.46, 1174.66, 880.0, 698.46, 587.33],
      ],
      melody: [523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0],
      driveLevel: 0.48,
      kickEnabled: false,
      hatEnabled: false,
    },
    jungle: {
      bpm: 126,
      bassRoots: [130.81, 174.61, 196.0, 164.81],
      arps: [
        [523.25, 659.25, 783.99, 523.25, 880.0, 783.99, 659.25, 523.25],
        [349.23, 440.0, 523.25, 349.23, 659.25, 523.25, 440.0, 349.23],
        [392.0, 493.88, 587.33, 392.0, 783.99, 587.33, 493.88, 392.0],
        [329.63, 440.0, 523.25, 329.63, 659.25, 523.25, 440.0, 329.63],
      ],
      melody: [783.99, 0, 880.0, 783.99, 659.25, 0, 523.25, 0],
      driveLevel: 0.72,
      kickEnabled: true,
      hatEnabled: true,
    },
    underwater: {
      bpm: 120,
      bassRoots: [110.0, 98.0, 87.31, 98.0],
      arps: [
        [440.0, 523.25, 659.25, 523.25, 783.99, 659.25, 523.25, 440.0],
        [392.0, 493.88, 587.33, 493.88, 783.99, 587.33, 493.88, 392.0],
        [349.23, 440.0, 523.25, 440.0, 659.25, 523.25, 440.0, 349.23],
        [392.0, 493.88, 587.33, 493.88, 698.46, 587.33, 493.88, 392.0],
      ],
      melody: [659.25, 0, 0, 523.25, 587.33, 0, 493.88, 0],
      driveLevel: 0.65,
      kickEnabled: true,
      hatEnabled: false,
    },
    fantasy: {
      bpm: 130,
      bassRoots: [146.83, 110.0, 123.47, 164.81],
      arps: [
        [587.33, 739.99, 880.0, 587.33, 1174.66, 880.0, 739.99, 587.33],
        [440.0, 554.37, 659.25, 440.0, 880.0, 659.25, 554.37, 440.0],
        [493.88, 587.33, 739.99, 493.88, 987.77, 739.99, 587.33, 493.88],
        [659.25, 783.99, 987.77, 659.25, 1318.51, 987.77, 783.99, 659.25],
      ],
      melody: [880.0, 0, 987.77, 0, 1174.66, 880.0, 739.99, 0],
      driveLevel: 0.78,
      kickEnabled: true,
      hatEnabled: true,
    },
    finale: {
      bpm: 132,
      bassRoots: [130.81, 174.61, 196.0, 220.0],
      arps: [
        [523.25, 659.25, 783.99, 523.25, 1046.5, 783.99, 659.25, 523.25],
        [698.46, 880.0, 1046.5, 698.46, 1396.91, 1046.5, 880.0, 698.46],
        [783.99, 987.77, 1174.66, 783.99, 1567.98, 1174.66, 987.77, 783.99],
        [880.0, 1046.5, 1318.51, 880.0, 1318.51, 1046.5, 880.0, 659.25],
      ],
      melody: [1046.5, 0, 1174.66, 1046.5, 880.0, 0, 783.99, 0],
      driveLevel: 0.85,
      kickEnabled: true,
      hatEnabled: true,
    },
    invitation: {
      bpm: 98,
      bassRoots: [130.81, 110.0],
      arps: [
        [523.25, 659.25, 783.99, 659.25, 523.25, 392.0, 523.25, 659.25],
        [440.0, 523.25, 659.25, 523.25, 440.0, 329.63, 440.0, 523.25],
      ],
      melody: [659.25, 0, 0, 523.25, 0, 0, 392.0, 0],
      driveLevel: 0.42,
      kickEnabled: false,
      hatEnabled: false,
    },
  };

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.42;
    this.musicBus.connect(this.masterGain);

    // Krótki bufor szumu wyłącznie dla miękkiego shakera
    const bufLen = Math.floor(this.ctx.sampleRate * 0.08);
    this.noiseBuffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.initialized = true;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    return this.isMuted;
  }

  public setSuspendedByVisibility(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else if (!this.isMuted) void this.ctx.resume();
  }

  public update(sceneId: SceneId, delta: number): void {
    if (!this.initialized || !this.ctx || this.isMuted) return;

    if (sceneId !== this.currentScene) {
      this.currentScene = sceneId;
      this.stepIndex = 0;
      this.chordIndex = 0;
      this.stepTimer = 0;
    }

    const track = this.tracks[sceneId];
    const eighthDuration = 60 / track.bpm / 2;
    this.stepTimer += delta;

    while (this.stepTimer >= eighthDuration) {
      this.stepTimer -= eighthDuration;
      this.triggerSequencerStep(track);
      this.stepIndex++;
      if (this.stepIndex % 8 === 0) {
        this.chordIndex++;
      }
    }
  }

  private triggerSequencerStep(track: SceneTrack): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const stepInBar = this.stepIndex % 8;
    const arp = track.arps[this.chordIndex % track.arps.length];
    const bassFreq = track.bassRoots[this.chordIndex % track.bassRoots.length];

    // 1. Miękki perkusyjny kick (brak ciągłego buczenia)
    if (track.kickEnabled && stepInBar % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(108, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.09);
      gain.gain.setValueAtTime(0.2 * track.driveLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    // 2. Krótki, sprężysty bas marimbowy
    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 4 || stepInBar === 6) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(stepInBar === 6 ? bassFreq * 1.5 : bassFreq, now);
      gain.gain.setValueAtTime(0.14 * track.driveLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // 3. Ciepła marimba / kalimba (wyraźne, krótkie nuty)
    const noteFreq = arp[stepInBar % arp.length];
    const pluckOsc = this.ctx.createOscillator();
    const pluckGain = this.ctx.createGain();
    pluckOsc.type = 'sine';
    pluckOsc.frequency.setValueAtTime(noteFreq, now);
    pluckGain.gain.setValueAtTime(0.095 * track.driveLevel, now);
    pluckGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    pluckOsc.connect(pluckGain);
    pluckGain.connect(this.musicBus);
    pluckOsc.start(now);
    pluckOsc.stop(now + 0.21);

    // 4. Melodia główna na wyższych oktawach
    const melFreq = track.melody[stepInBar % track.melody.length];
    if (melFreq > 0) {
      const mOsc = this.ctx.createOscillator();
      const mGain = this.ctx.createGain();
      mOsc.type = 'triangle';
      mOsc.frequency.setValueAtTime(melFreq, now);
      mGain.gain.setValueAtTime(0.055 * track.driveLevel, now);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      mOsc.connect(mGain);
      mGain.connect(this.musicBus);
      mOsc.start(now);
      mOsc.stop(now + 0.25);
    }

    // 5. Bardzo lekki shaker na nieparzystych ósemkach
    if (track.hatEnabled && this.noiseBuffer && stepInBar % 2 === 1) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.025 * track.driveLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.musicBus);
      src.start(now);
      src.stop(now + 0.04);
    }
  }

  /** Wyłączony efekt szumu/wycia — metoda zostawiona jako pusta dla kompatybilności. */
  public playSwoosh(): void {
    // Celeste/no-op: usunięto wycie wiatru zgodnie z prośbą użytkownika.
  }

  public playInflateStep(progress: number): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + progress * 180, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBalloonRub(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playMagicChime(baseFreq = 523.25): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    [1, 1.25, 1.5, 2].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * mult, now + idx * 0.045);
      gain.gain.setValueAtTime(0.075, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.36);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.38);
    });
  }

  public playChestOpen(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.095, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.58);
    });
  }

  public playBubblePop(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const start = 360 + Math.random() * 200;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(start * 1.6, now + 0.07);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
