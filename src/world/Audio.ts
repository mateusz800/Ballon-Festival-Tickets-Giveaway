import * as THREE from 'three';
import { Narrator } from './Narrator';
import { ChapterId } from './story';

type Vec = THREE.Vector3 | null;

interface AmbientLayer {
  gain: GainNode;
  target: number;
}

interface MusicCue {
  bpm: number;
  chords: number[][];
  melody: number[];
  pad: number;
  pluck: number;
  bass: number;
  pulse: number;
}

const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);

const MUSIC: Record<ChapterId, MusicCue> = {
  prologue: { bpm: 66, chords: [[-21, -14, -9, -5], [-24, -17, -12, -8], [-19, -12, -7, -3], [-22, -15, -10, -7]], melody: [3, 0, 7, 0, 10, 0, 7, 5], pad: 0.12, pluck: 0.1, bass: 0.05, pulse: 0 },
  jungle: { bpm: 84, chords: [[-21, -14, -9, -5], [-16, -9, -4, 0], [-19, -12, -7, -3], [-14, -7, -2, 2]], melody: [3, 7, 10, 12, 10, 7, 5, 7], pad: 0.11, pluck: 0.13, bass: 0.08, pulse: 0.03 },
  city: { bpm: 92, chords: [[-16, -9, -4, 0], [-14, -7, -2, 2], [-21, -14, -9, -5], [-19, -12, -7, -3]], melody: [7, 10, 12, 10, 14, 12, 10, 7], pad: 0.1, pluck: 0.13, bass: 0.1, pulse: 0.06 },
  sky: { bpm: 96, chords: [[-16, -9, -4, 0], [-11, -4, 1, 5], [-14, -7, -2, 2], [-9, -2, 3, 7]], melody: [7, 12, 14, 16, 14, 12, 16, 19], pad: 0.13, pluck: 0.13, bass: 0.09, pulse: 0.05 },
  dive: { bpm: 100, chords: [[-9, -2, 3, 7], [-14, -7, -2, 2], [-16, -9, -4, 0], [-21, -14, -9, -5]], melody: [19, 16, 14, 12, 14, 12, 9, 7], pad: 0.12, pluck: 0.13, bass: 0.1, pulse: 0.07 },
  ocean: { bpm: 76, chords: [[-21, -14, -9, -4], [-17, -10, -5, -1], [-19, -12, -7, -2], [-14, -7, -3, 2]], melody: [12, 0, 10, 7, 0, 5, 7, 0], pad: 0.13, pluck: 0.11, bass: 0.07, pulse: 0.02 },
  cosmos: { bpm: 70, chords: [[-24, -17, -12, -9], [-25, -18, -13, -9], [-22, -15, -10, -6], [-26, -19, -14, -10]], melody: [0, 0, -2, 0, 3, 0, 1, 0], pad: 0.15, pluck: 0.03, bass: 0.13, pulse: 0.1 },
  festival: { bpm: 104, chords: [[-16, -9, -4, 0], [-11, -4, 1, 5], [-21, -14, -9, -5], [-14, -7, -2, 3]], melody: [12, 14, 15, 19, 17, 15, 14, 12], pad: 0.12, pluck: 0.15, bass: 0.12, pulse: 0.09 },
};

const SFX_LEVEL = 0.75;
const MUSIC_LEVEL = 0.7;
const AMBIENT_LEVEL = 0.8;
const REVERB_LEVEL = 0.5;
const MUSIC_LOOKAHEAD_SECONDS = 0.25;
const SPEECH_DUCKING = { sfx: 0.5, music: 0.35, ambient: 0.45, reverb: 0.35 } as const;
const DUCK_IN_SECONDS = 0.2;
const DUCK_OUT_SECONDS = 0.9;
const ARRIVAL_RISE_SECONDS = 1.6;
const ARRIVAL_FADE_SECONDS = 3.4;
const OPEN_AIR_CUTOFF_HZ = 19000;
const SUBMERGED_CUTOFF_HZ = 620;
const OPEN_AIR_RESONANCE = 0.7;
const SUBMERGED_RESONANCE = 2.2;
const MEDIUM_GLIDE_SECONDS = 0.12;
const ECHO_SECONDS = 0.34;
const ECHO_FEEDBACK = 0.34;
const ECHO_LEVEL = 0.5;
const ECHO_DAMPING_HZ = 2600;
const ECHO_PAN = 0.8;
const FLIGHT_RUSH_LEVEL = 0.13;
const DEEP_RUMBLE_LEVEL = 0.16;
const LEAD_ECHO_SEND = 0.28;
const LEAD_PAN_WIDTH = 0.45;
const LEAD_LEVEL = 1.15;
const PAD_PAN_WIDTH = 0.6;
const REVERB_SECONDS = 3.2;
const REVERB_EARLY_REFLECTIONS = 9;

type Overtone = [ratio: number, level: number, decay: number];

interface LeadVoice {
  overtones: Overtone[];
  attack: number;
  decay: number;
  vibrato: number;
}

const LEAD_VOICES: Record<ChapterId, LeadVoice> = {
  prologue: { overtones: [[1, 1, 1], [3, 0.22, 0.5], [5.4, 0.07, 0.25]], attack: 0.004, decay: 1.5, vibrato: 0 },
  jungle: { overtones: [[1, 1, 1], [3.9, 0.32, 0.16], [9.2, 0.06, 0.08]], attack: 0.003, decay: 0.7, vibrato: 0 },
  city: { overtones: [[1, 1, 1], [2, 0.3, 0.8], [4, 0.14, 0.4]], attack: 0.006, decay: 1.5, vibrato: 4.5 },
  sky: { overtones: [[1, 1, 1], [2.76, 0.3, 0.6], [5.4, 0.12, 0.35]], attack: 0.003, decay: 1.9, vibrato: 0 },
  cosmos: { overtones: [[1, 1, 1], [1.5, 0.35, 1.1], [3.5, 0.18, 0.5], [6.3, 0.07, 0.3]], attack: 0.02, decay: 2.8, vibrato: 0 },
  dive: { overtones: [[1, 1, 1], [2.76, 0.3, 0.6], [5.4, 0.12, 0.35]], attack: 0.003, decay: 1.7, vibrato: 0 },
  ocean: { overtones: [[1, 1, 1], [2, 0.18, 0.7]], attack: 0.05, decay: 2.2, vibrato: 3 },
  festival: { overtones: [[1, 1, 1], [2, 0.45, 0.7], [3, 0.2, 0.45], [4, 0.1, 0.3]], attack: 0.004, decay: 1.3, vibrato: 0 },
};

export class AudioEngine {
  public readonly narrator = new Narrator();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private ambient: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private medium: BiquadFilterNode | null = null;
  private underwater = 0;
  private flight = 0;
  private leadSide = 1;
  private noise: AudioBuffer | null = null;
  private brown: AudioBuffer | null = null;
  private layers = new Map<string, AmbientLayer>();
  private muted = false;
  private chapter: ChapterId = 'prologue';
  private nextStepAt = 0;
  private step = 0;
  private chirpTimer = 1;
  private cricketTimer = 0.5;
  private clockTimer = 1;
  private clockTick = false;
  private owlTimer = 4;
  private distantTimer = 3;
  private storm = 0;
  private indoor = 1;
  private suspendedByVisibility = false;

  public get isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended' && !this.suspendedByVisibility) void this.ctx.resume();
  }

  private init(): void {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.25;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(compressor).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.music = ctx.createGain();
    this.ambient = ctx.createGain();
    this.sfx.gain.value = SFX_LEVEL;
    this.music.gain.value = MUSIC_LEVEL;
    this.ambient.gain.value = AMBIENT_LEVEL;
    this.medium = ctx.createBiquadFilter();
    this.medium.type = 'lowpass';
    this.medium.frequency.value = OPEN_AIR_CUTOFF_HZ;
    this.medium.Q.value = OPEN_AIR_RESONANCE;
    this.medium.connect(this.master);
    this.sfx.connect(this.medium);
    this.music.connect(this.medium);
    this.ambient.connect(this.medium);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(REVERB_SECONDS, 2.2);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = REVERB_LEVEL;
    this.reverbSend.connect(this.reverb).connect(this.medium);
    this.echoSend = this.createEcho(this.music);
    this.noise = this.makeNoise(false);
    this.brown = this.makeNoise(true);
    this.createAmbientLayers();
    this.narrator.connect(ctx, this.master, this.reverb);
  }

  private impulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let damped = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const brightness = 0.55 * Math.pow(1 - t, 3) + 0.04;
        damped += (Math.random() * 2 - 1 - damped) * brightness;
        data[i] = damped * Math.pow(1 - t, decay) * (i < 400 ? i / 400 : 1) * 2.2;
      }
      for (let r = 0; r < REVERB_EARLY_REFLECTIONS; r++) {
        const at = Math.floor(ctx.sampleRate * (0.007 + Math.random() * 0.075));
        data[at] += (Math.random() < 0.5 ? -1 : 1) * (0.7 - r * 0.06);
      }
    }
    return buffer;
  }

  private createEcho(destination: AudioNode): GainNode {
    const ctx = this.ctx!;
    const send = ctx.createGain();
    const left = ctx.createDelay(1);
    const right = ctx.createDelay(1);
    left.delayTime.value = ECHO_SECONDS;
    right.delayTime.value = ECHO_SECONDS;
    const feedback = ctx.createGain();
    feedback.gain.value = ECHO_FEEDBACK;
    const damping = ctx.createBiquadFilter();
    damping.type = 'lowpass';
    damping.frequency.value = ECHO_DAMPING_HZ;
    const level = ctx.createGain();
    level.gain.value = ECHO_LEVEL;
    send.connect(left);
    left.connect(right);
    right.connect(damping).connect(feedback).connect(left);
    left.connect(this.panned(-ECHO_PAN, level));
    right.connect(this.panned(ECHO_PAN, level));
    level.connect(destination);
    level.connect(this.reverbSend!);
    return send;
  }

  private panned(pan: number, destination: AudioNode): AudioNode {
    const ctx = this.ctx!;
    if (!ctx.createStereoPanner) return destination;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(destination);
    return panner;
  }

  private makeNoise(brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else data[i] = white;
    }
    return buffer;
  }

  private loopNoise(brown = false): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = brown ? this.brown : this.noise;
    src.loop = true;
    src.loopStart = Math.random();
    src.start(0, Math.random() * 2.5);
    return src;
  }

  private createAmbientLayers(): void {
    const ctx = this.ctx!;
    const make = (name: string, build: (out: GainNode) => void) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.ambient!);
      build(gain);
      this.layers.set(name, { gain, target: 0 });
    };
    make('wind', (out) => {
      const src = this.loopNoise(true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.8;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
      src.connect(filter).connect(out);
    });
    make('gust', (out) => {
      const src = this.loopNoise(false);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.31;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 600;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
      const amp = ctx.createGain();
      amp.gain.value = 0.5;
      const ampLfo = ctx.createOscillator();
      ampLfo.frequency.value = 0.21;
      const ampDepth = ctx.createGain();
      ampDepth.gain.value = 0.45;
      ampLfo.connect(ampDepth).connect(amp.gain);
      ampLfo.start();
      src.connect(filter).connect(amp).connect(out);
    });
    make('rain', (out) => {
      const src = this.loopNoise(false);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1200;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 7000;
      src.connect(hp).connect(lp).connect(out);
    });
    make('water', (out) => {
      const src = this.loopNoise(true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 1.2;
      const amp = ctx.createGain();
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.4;
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      amp.gain.value = 0.6;
      lfo.connect(depth).connect(amp.gain);
      lfo.start();
      src.connect(filter).connect(amp).connect(out);
    });
    make('crowd', (out) => {
      const src = this.loopNoise(false);
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 520;
      f1.Q.value = 1.4;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 1400;
      f2.Q.value = 2;
      const mix = ctx.createGain();
      mix.gain.value = 0.8;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 1.7;
      const depth = ctx.createGain();
      depth.gain.value = 0.25;
      lfo.connect(depth).connect(mix.gain);
      lfo.start();
      src.connect(f1).connect(mix);
      src.connect(f2).connect(mix);
      mix.connect(out);
    });
    make('rush', (out) => {
      const src = this.loopNoise(false);
      const body = ctx.createBiquadFilter();
      body.type = 'bandpass';
      body.frequency.value = 520;
      body.Q.value = 0.5;
      const whistle = ctx.createBiquadFilter();
      whistle.type = 'bandpass';
      whistle.frequency.value = 1900;
      whistle.Q.value = 3;
      const whistleLevel = ctx.createGain();
      whistleLevel.gain.value = 0.22;
      const flutter = ctx.createOscillator();
      flutter.frequency.value = 0.37;
      const flutterDepth = ctx.createGain();
      flutterDepth.gain.value = 500;
      flutter.connect(flutterDepth).connect(whistle.frequency);
      flutter.start();
      src.connect(body).connect(out);
      src.connect(whistle).connect(whistleLevel).connect(out);
    });
    make('deep', (out) => {
      const src = this.loopNoise(true);
      const rumble = ctx.createBiquadFilter();
      rumble.type = 'lowpass';
      rumble.frequency.value = 140;
      const swell = ctx.createGain();
      swell.gain.value = 0.7;
      const tide = ctx.createOscillator();
      tide.frequency.value = 0.11;
      const tideDepth = ctx.createGain();
      tideDepth.gain.value = 0.3;
      tide.connect(tideDepth).connect(swell.gain);
      tide.start();
      src.connect(rumble).connect(swell).connect(out);
    });
    make('room', (out) => {
      const src = this.loopNoise(true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      src.connect(filter).connect(out);
    });
    make('cicada', (out) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 4200;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 5200;
      bp.Q.value = 6;
      const am = ctx.createGain();
      am.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 48;
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      lfo.connect(depth).connect(am.gain);
      const swell = ctx.createGain();
      swell.gain.value = 0.5;
      const swellLfo = ctx.createOscillator();
      swellLfo.frequency.value = 0.09;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 0.45;
      swellLfo.connect(swellDepth).connect(swell.gain);
      osc.start();
      lfo.start();
      swellLfo.start();
      osc.connect(bp).connect(am).connect(swell).connect(out);
    });
  }

  private setLayer(name: string, target: number): void {
    const layer = this.layers.get(name);
    if (layer) layer.target = target;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  public setSuspendedByVisibility(hidden: boolean): void {
    this.suspendedByVisibility = hidden;
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  public setStorm(value: number): void {
    this.storm = value;
  }

  public setIndoor(value: number): void {
    this.indoor = value;
  }

  public setSurroundings(underwater: number, flight: number): void {
    this.underwater = underwater;
    this.flight = flight;
  }

  public update(dt: number, chapter: ChapterId, camera: THREE.Camera, playing: boolean): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.chapter = chapter;
    const listener = ctx.listener;
    const p = camera.position;
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    const up = camera.up;
    if (listener.positionX) {
      const t = ctx.currentTime;
      listener.positionX.setTargetAtTime(p.x, t, 0.05);
      listener.positionY.setTargetAtTime(p.y, t, 0.05);
      listener.positionZ.setTargetAtTime(p.z, t, 0.05);
      listener.forwardX.setTargetAtTime(fwd.x, t, 0.05);
      listener.forwardY.setTargetAtTime(fwd.y, t, 0.05);
      listener.forwardZ.setTargetAtTime(fwd.z, t, 0.05);
      listener.upX.setTargetAtTime(up.x, t, 0.05);
      listener.upY.setTargetAtTime(up.y, t, 0.05);
      listener.upZ.setTargetAtTime(up.z, t, 0.05);
    } else {
      listener.setPosition(p.x, p.y, p.z);
      listener.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }

    const outdoor = 1 - this.indoor;
    const storm = this.storm;
    this.setLayer('room', this.indoor * 0.05);
    this.setLayer('wind', outdoor * (0.06 + storm * 0.22) + this.indoor * 0.015);
    this.setLayer('gust', outdoor * storm * 0.3 + outdoor * 0.012);
    this.setLayer('rain', outdoor * storm * 0.22);
    this.setLayer('water', chapter === 'ocean' ? 0.09 : 0);
    this.setLayer('crowd', chapter === 'festival' ? 0.06 : 0);
    this.setLayer('cicada', chapter === 'jungle' ? 0.03 : 0);
    this.setLayer('rush', outdoor * this.flight * FLIGHT_RUSH_LEVEL * (1 - this.underwater));
    this.setLayer('deep', this.underwater * DEEP_RUMBLE_LEVEL);
    const cutoff = OPEN_AIR_CUTOFF_HZ * Math.pow(SUBMERGED_CUTOFF_HZ / OPEN_AIR_CUTOFF_HZ, this.underwater);
    this.medium!.frequency.setTargetAtTime(cutoff, ctx.currentTime, MEDIUM_GLIDE_SECONDS);
    this.medium!.Q.setTargetAtTime(OPEN_AIR_RESONANCE + this.underwater * (SUBMERGED_RESONANCE - OPEN_AIR_RESONANCE), ctx.currentTime, MEDIUM_GLIDE_SECONDS);
    this.layers.forEach((layer) => layer.gain.gain.setTargetAtTime(layer.target, ctx.currentTime, 0.9));

    this.narrator.update(dt);
    this.duckForSpeech();

    if (!playing) return;
    this.scheduleMusic();
    this.scheduleNature(dt, camera);
  }

  private duckForSpeech(): void {
    const now = this.ctx!.currentTime;
    const speaking = this.narrator.isSpeaking;
    const glide = speaking ? DUCK_IN_SECONDS : DUCK_OUT_SECONDS;
    const settle = (node: GainNode, level: number, ducked: number) => node.gain.setTargetAtTime(speaking ? level * ducked : level, now, glide);
    settle(this.sfx!, SFX_LEVEL, SPEECH_DUCKING.sfx);
    settle(this.music!, MUSIC_LEVEL, SPEECH_DUCKING.music);
    settle(this.ambient!, AMBIENT_LEVEL, SPEECH_DUCKING.ambient);
    settle(this.reverbSend!, REVERB_LEVEL, SPEECH_DUCKING.reverb);
  }

  private scheduleMusic(): void {
    const now = this.ctx!.currentTime;
    if (this.nextStepAt < now) this.nextStepAt = now + 0.05;
    while (this.nextStepAt < now + MUSIC_LOOKAHEAD_SECONDS) {
      const cue = MUSIC[this.chapter];
      const stepDur = 60 / cue.bpm / 2;
      this.playMusicStep(cue, stepDur, this.nextStepAt);
      this.nextStepAt += stepDur;
    }
  }

  private playMusicStep(cue: MusicCue, stepDur: number, t: number): void {
    const bar = Math.floor(this.step / 8);
    const chord = cue.chords[bar % cue.chords.length];
    const inBar = this.step % 8;
    if (inBar === 0) {
      chord.forEach((n, i) => this.pad(NOTE(n), t, stepDur * 8.2, cue.pad * (i === 0 ? 0.8 : 0.55)));
      this.bassNote(NOTE(chord[0] - 12), t, stepDur * 3, cue.bass);
    }
    if (inBar === 4 && cue.bass > 0.09) this.bassNote(NOTE(chord[0] - 12), t, stepDur * 2, cue.bass * 0.7);
    const arp = chord[(inBar * 3) % chord.length] + 24;
    if (cue.pluck > 0 && inBar % 2 === 0) this.pluck(NOTE(arp), t, cue.pluck * 0.6, false, inBar % 4 === 0 ? -LEAD_PAN_WIDTH : LEAD_PAN_WIDTH);
    const mel = cue.melody[this.step % cue.melody.length];
    if (mel !== 0 && (this.step % 16 >= 8 || this.chapter === 'festival')) this.lead(NOTE(chord[0] + mel + 12), t, cue.pluck * LEAD_LEVEL);
    if (cue.pulse > 0 && inBar % 2 === 0) this.softKick(t, cue.pulse);
    if (cue.pulse > 0.05 && inBar % 2 === 1) this.shaker(t, cue.pulse * 0.5);
    this.step++;
  }

  private pad(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(vol * 0.8, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const brightness = 760 + (this.chapter === 'festival' ? 600 : 0);
    lp.frequency.setValueAtTime(brightness * 0.7, t);
    lp.frequency.linearRampToValueAtTime(brightness * 1.5, t + dur * 0.45);
    lp.frequency.linearRampToValueAtTime(brightness * 0.8, t + dur);
    lp.Q.value = 0.5;
    [-7, 7].forEach((detune) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(this.panned(Math.sign(detune) * PAD_PAN_WIDTH, lp));
      o.start(t);
      o.stop(t + dur + 0.05);
    });
    lp.connect(g);
    g.connect(this.music!);
    g.connect(this.reverbSend!);
  }

  private lead(freq: number, t: number, vol: number): void {
    const ctx = this.ctx!;
    const voice = LEAD_VOICES[this.chapter];
    this.leadSide = -this.leadSide;
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.panned(this.leadSide * LEAD_PAN_WIDTH, this.music!));
    out.connect(this.reverbSend!);
    const echo = ctx.createGain();
    echo.gain.value = LEAD_ECHO_SEND;
    out.connect(echo).connect(this.echoSend!);
    voice.overtones.forEach(([ratio, level, decay]) => {
      const ends = t + voice.attack + voice.decay * decay;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      if (voice.vibrato > 0) {
        const wobble = ctx.createOscillator();
        wobble.frequency.value = voice.vibrato;
        const depth = ctx.createGain();
        depth.gain.value = freq * ratio * 0.006;
        wobble.connect(depth).connect(o.frequency);
        wobble.start(t);
        wobble.stop(ends + 0.05);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + voice.attack);
      g.gain.exponentialRampToValueAtTime(0.0008, ends);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(ends + 0.05);
    });
  }

  private pluck(freq: number, t: number, vol: number, bright = false, pan = 0): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.005;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + (bright ? 1.6 : 0.9));
    const g2 = ctx.createGain();
    g2.gain.value = bright ? 0.35 : 0.18;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(pan === 0 ? this.music! : this.panned(pan, this.music!));
    g.connect(this.reverbSend!);
    o.start(t);
    o2.start(t);
    o.stop(t + 1.7);
    o2.stop(t + 1.7);
  }

  private bassNote(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.music!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private softKick(t: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(this.music!);
    o.start(t);
    o.stop(t + 0.25);
  }

  private shaker(t: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(hp).connect(g).connect(this.music!);
    src.start(t, Math.random() * 2);
    src.stop(t + 0.08);
  }

  private scheduleNature(dt: number, camera: THREE.Camera): void {
    const around = (dist: number, height = 3) => {
      const a = Math.random() * Math.PI * 2;
      return new THREE.Vector3(camera.position.x + Math.cos(a) * dist, camera.position.y + height * Math.random(), camera.position.z + Math.sin(a) * dist);
    };
    if (this.indoor > 0.5) {
      this.clockTimer -= dt;
      if (this.clockTimer <= 0) {
        this.clockTimer += 1;
        this.clockTick = !this.clockTick;
        this.click(new THREE.Vector3(-3.4, 2.1, -2.5), this.clockTick ? 3200 : 2600, 0.05);
      }
    }
    const nightish = this.chapter === 'prologue' || this.chapter === 'festival';
    if (nightish) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 0.35 + Math.random() * 0.9;
        this.cricket(around(8 + Math.random() * 10, 0.5), this.indoor > 0.5 ? 0.012 : 0.03);
      }
    }
    if (this.chapter === 'prologue') {
      this.owlTimer -= dt;
      if (this.owlTimer <= 0) {
        this.owlTimer = 7 + Math.random() * 5;
        this.owl(new THREE.Vector3(-14, 6, -22), this.indoor > 0.5 ? 0.1 : 0.2);
      }
    }
    if (this.chapter === 'jungle' || this.chapter === 'city' || this.chapter === 'sky') {
      this.chirpTimer -= dt;
      if (this.chirpTimer <= 0) {
        this.chirpTimer = this.chapter !== 'jungle' ? 2 + Math.random() * 3 : 0.5 + Math.random() * 1.4;
        this.birdSong(around(10 + Math.random() * 18, 6), 0.05 + Math.random() * 0.05);
      }
    }
    if (this.chapter === 'jungle') {
      this.distantTimer -= dt;
      if (this.distantTimer <= 0) {
        this.distantTimer = 3.5 + Math.random() * 4;
        if (Math.random() < 0.5) this.monkey(around(18 + Math.random() * 14, 7), 0.35);
        else this.parrot(around(14 + Math.random() * 10, 6), 0.4);
      }
    }
    if (this.chapter === 'ocean') {
      this.distantTimer -= dt;
      if (this.distantTimer <= 0) {
        this.distantTimer = 0.4 + Math.random() * 1.1;
        this.bubble(around(3 + Math.random() * 8, -1), 0.06 + Math.random() * 0.05);
      }
    }
    if (this.chapter === 'cosmos') {
      this.distantTimer -= dt;
      if (this.distantTimer <= 0) {
        this.distantTimer = 2.5 + Math.random() * 3.5;
        this.spacePing(around(20 + Math.random() * 20, 10), 0.08);
      }
    }
  }

  private out(position: Vec, reverb = 0.25, ref = 3): AudioNode {
    const ctx = this.ctx!;
    const input = ctx.createGain();
    let tail: AudioNode = input;
    if (position) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = ref;
      panner.rolloffFactor = 1;
      panner.maxDistance = 200;
      if (panner.positionX) {
        panner.positionX.value = position.x;
        panner.positionY.value = position.y;
        panner.positionZ.value = position.z;
      } else {
        panner.setPosition(position.x, position.y, position.z);
      }
      input.connect(panner);
      tail = panner;
    }
    tail.connect(this.sfx!);
    if (reverb > 0) {
      const send = ctx.createGain();
      send.gain.value = reverb;
      tail.connect(send).connect(this.reverbSend!);
    }
    return input;
  }

  private ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private noiseBurst(dest: AudioNode, t: number, dur: number, filterType: BiquadFilterType, freq: number, q: number, vol: number, attack = 0.001): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.02);
  }

  private tone(dest: AudioNode, type: OscillatorType, t: number, freqs: Array<[number, number]>, env: Array<[number, number]>): OscillatorNode {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freqs[0][1], t + freqs[0][0]);
    for (let i = 1; i < freqs.length; i++) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqs[i][1]), t + freqs[i][0]);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    env.forEach(([time, value]) => g.gain.linearRampToValueAtTime(value, t + time));
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + env[env.length - 1][0] + 0.05);
    return o;
  }

  public pop(position: Vec, size = 1): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.35, 4);
    const v = 0.9 * size;
    this.noiseBurst(out, t, 0.05 + 0.03 * size, 'highpass', 900 + Math.random() * 600, 0.7, v, 0.0005);
    this.noiseBurst(out, t, 0.12, 'bandpass', 1800 + Math.random() * 1400, 0.9, v * 0.7, 0.0005);
    this.noiseBurst(out, t + 0.004, 0.25, 'lowpass', 600, 0.5, v * 0.25, 0.002);
    this.tone(out, 'sine', t, [[0, 160], [0.07, 45]], [[0.001, v * 0.6], [0.09, 0]]);
    for (let i = 0; i < 4; i++) {
      this.noiseBurst(out, t + 0.03 + Math.random() * 0.12, 0.02, 'highpass', 3000, 1, 0.08 * size, 0.0005);
    }
  }

  public squeak(position: Vec, vol = 0.12): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.15);
    const base = 700 + Math.random() * 500;
    const o = this.tone(out, 'sawtooth', t, [[0, base], [0.08, base * 1.6], [0.2, base * 1.2]], [[0.01, vol], [0.18, vol * 0.6], [0.24, 0]]);
    const lfo = this.ctx!.createOscillator();
    lfo.frequency.value = 38;
    const depth = this.ctx!.createGain();
    depth.gain.value = base * 0.08;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + 0.3);
  }

  public inflate(position: Vec, progress: number): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.2);
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(500 + progress * 900, t);
    f.frequency.exponentialRampToValueAtTime(900 + progress * 1600, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + 0.45);
    this.squeak(position, 0.05);
  }

  public whoosh(position: Vec, vol = 0.25): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.3);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(1800, t + 0.5);
    f.frequency.exponentialRampToValueAtTime(400, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.45);
    g.gain.linearRampToValueAtTime(0, t + 1.2);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + 1.25);
  }

  public bark(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const out = this.out(position, 0.2, 4);
    [0, 0.26].forEach((offset, k) => {
      const t = ctx.currentTime + offset;
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 620;
      f1.Q.value = 3;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 1350;
      f2.Q.value = 4;
      const mix = ctx.createGain();
      mix.gain.value = 1;
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.distortionCurve(18);
      f1.connect(mix);
      f2.connect(mix);
      mix.connect(shaper).connect(out);
      const base = k === 0 ? 300 : 270;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.8, t);
      o.frequency.linearRampToValueAtTime(base * 1.15, t + 0.035);
      o.frequency.exponentialRampToValueAtTime(base * 0.6, t + 0.15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.5, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      o.connect(g);
      g.connect(f1);
      g.connect(f2);
      o.start(t);
      o.stop(t + 0.2);
      this.noiseBurst(f1, t, 0.08, 'bandpass', 900, 1, 0.3);
    });
  }

  public chirp(position: Vec, vol = 0.12): void {
    if (!this.ready()) return;
    const t0 = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 3);
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2800 + Math.random() * 1600;
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (0.08 + Math.random() * 0.05);
      const f = base * (0.9 + Math.random() * 0.35);
      this.tone(out, 'sine', t, [[0, f], [0.025, f * 1.45], [0.06, f * 0.85]], [[0.006, vol], [0.05, vol * 0.5], [0.07, 0]]);
    }
  }

  private birdSong(position: THREE.Vector3, vol: number): void {
    const kind = Math.random();
    if (kind < 0.6) this.chirp(position, vol);
    else {
      const t0 = this.ctx!.currentTime;
      const out = this.out(position, 0.35, 3);
      const f = 2200 + Math.random() * 800;
      for (let i = 0; i < 6; i++) {
        const t = t0 + i * 0.11;
        this.tone(out, 'sine', t, [[0, f * (1 + i * 0.04)], [0.08, f * (1.2 + i * 0.04)]], [[0.01, vol * 0.8], [0.08, 0]]);
      }
    }
  }

  private cricket(position: THREE.Vector3, vol: number): void {
    if (!this.ready()) return;
    const t0 = this.ctx!.currentTime;
    const out = this.out(position, 0.15, 2);
    const f = 4300 + Math.random() * 500;
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.045;
      this.tone(out, 'sine', t, [[0, f], [0.025, f]], [[0.004, vol], [0.025, 0]]);
    }
  }

  private owl(position: THREE.Vector3, vol: number): void {
    if (!this.ready()) return;
    const t0 = this.ctx!.currentTime;
    const out = this.out(position, 0.6, 5);
    [[0, 0.32], [0.55, 0.22], [0.85, 0.7]].forEach(([offset, dur]) => {
      const t = t0 + offset;
      this.tone(out, 'sine', t, [[0, 360], [dur * 0.3, 390], [dur, 330]], [[0.06, vol], [dur * 0.8, vol * 0.7], [dur, 0]]);
    });
  }

  public trumpet(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.4, 6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 1.6;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve(40);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.08);
    g.gain.linearRampToValueAtTime(0.42, t + 0.6);
    g.gain.linearRampToValueAtTime(0.0, t + 1.25);
    bp.connect(shaper).connect(g).connect(out);
    [1, 1.5, 2.01].forEach((mult, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(380 * mult, t);
      o.frequency.linearRampToValueAtTime(560 * mult, t + 0.25);
      o.frequency.linearRampToValueAtTime(610 * mult, t + 0.8);
      o.frequency.linearRampToValueAtTime(470 * mult, t + 1.2);
      const vib = ctx.createOscillator();
      vib.frequency.value = 7;
      const vd = ctx.createGain();
      vd.gain.value = 14 * mult;
      vib.connect(vd).connect(o.frequency);
      const og = ctx.createGain();
      og.gain.value = 0.35 / (i + 1);
      o.connect(og).connect(bp);
      o.start(t);
      vib.start(t);
      o.stop(t + 1.3);
      vib.stop(t + 1.3);
    });
    this.noiseBurst(bp, t, 1.1, 'bandpass', 1500, 1, 0.2, 0.1);
  }

  public roar(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.45, 6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.linearRampToValueAtTime(1300, t + 0.4);
    lp.frequency.linearRampToValueAtTime(380, t + 1.7);
    lp.Q.value = 2.5;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve(60);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.6, t + 0.25);
    g.gain.linearRampToValueAtTime(0.45, t + 1.1);
    g.gain.linearRampToValueAtTime(0, t + 1.8);
    lp.connect(shaper).connect(g).connect(out);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    o.frequency.linearRampToValueAtTime(130, t + 0.4);
    o.frequency.linearRampToValueAtTime(60, t + 1.8);
    const jitter = ctx.createOscillator();
    jitter.type = 'square';
    jitter.frequency.value = 23;
    const jd = ctx.createGain();
    jd.gain.value = 18;
    jitter.connect(jd).connect(o.frequency);
    o.connect(lp);
    o.start(t);
    jitter.start(t);
    o.stop(t + 1.9);
    jitter.stop(t + 1.9);
    const src = ctx.createBufferSource();
    src.buffer = this.brown;
    const ng = ctx.createGain();
    ng.gain.value = 1.2;
    src.connect(ng).connect(lp);
    src.start(t, Math.random());
    src.stop(t + 1.9);
  }

  public quack(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const out = this.out(position, 0.2, 3);
    [0, 0.22, 0.4].forEach((offset) => {
      const t = ctx.currentTime + offset;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1250;
      bp.Q.value = 7;
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.value = 2600;
      bp2.Q.value = 6;
      const mix = ctx.createGain();
      bp.connect(mix);
      bp2.connect(mix);
      mix.connect(out);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(330, t);
      o.frequency.exponentialRampToValueAtTime(240, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g);
      g.connect(bp);
      g.connect(bp2);
      o.start(t);
      o.stop(t + 0.18);
    });
  }

  public croak(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.25, 3);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(115, t);
    o.frequency.linearRampToValueAtTime(95, t + 0.35);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const am = ctx.createGain();
    am.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 28;
    const ld = ctx.createGain();
    ld.gain.value = 0.35;
    lfo.connect(ld).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.8, t + 0.03);
    g.gain.linearRampToValueAtTime(0, t + 0.38);
    o.connect(lp).connect(am).connect(g).connect(out);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.4);
    lfo.stop(t + 0.4);
  }

  public whale(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.85, 10);
    this.tone(out, 'sine', t, [[0, 260], [0.6, 520], [1.4, 420], [2.4, 210]], [[0.3, 0.35], [1.8, 0.28], [2.5, 0]]);
    this.tone(out, 'triangle', t + 0.2, [[0, 390], [0.8, 700], [2.0, 330]], [[0.4, 0.08], [1.5, 0.06], [2.1, 0]]);
  }

  public splash(position: Vec, size = 1): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.4, 6);
    this.noiseBurst(out, t, 0.9 * size, 'lowpass', 1400, 0.6, 0.6 * size, 0.01);
    this.noiseBurst(out, t + 0.02, 0.5, 'bandpass', 3200, 0.8, 0.25 * size, 0.005);
    for (let i = 0; i < 6; i++) {
      const tt = t + 0.1 + Math.random() * 0.6;
      const f = 500 + Math.random() * 900;
      this.tone(out, 'sine', tt, [[0, f], [0.05, f * 1.8]], [[0.005, 0.07], [0.06, 0]]);
    }
  }

  public spray(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 4);
    this.noiseBurst(out, t, 1.2, 'highpass', 2500, 0.5, 0.18, 0.12);
  }

  public thunder(intensity: number, delay: number): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const out = this.out(null, 0.6);
    if (intensity > 0.6) this.noiseBurst(out, t, 0.25, 'highpass', 1500, 0.5, 0.5 * intensity, 0.002);
    const src = ctx.createBufferSource();
    src.buffer = this.brown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 3.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1.6 * intensity, t + 0.08);
    for (let i = 1; i < 6; i++) g.gain.linearRampToValueAtTime((0.6 + Math.random() * 0.9) * intensity * (1 - i / 6), t + i * 0.5);
    g.gain.linearRampToValueAtTime(0, t + 4);
    src.connect(lp).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + 4.1);
  }

  public crack(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.25, 4);
    for (let i = 0; i < 5; i++) {
      this.noiseBurst(out, t + i * 0.018 + Math.random() * 0.01, 0.04, 'bandpass', 1800 + Math.random() * 1500, 1.2, 0.5, 0.0005);
    }
    this.noiseBurst(out, t, 0.18, 'lowpass', 500, 1, 0.3, 0.001);
  }

  public fireworkLaunch(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 8);
    this.tone(out, 'sine', t, [[0, 700], [1.0, 1900]], [[0.05, 0.05], [0.9, 0.04], [1.0, 0]]);
    this.noiseBurst(out, t, 0.9, 'bandpass', 2500, 1, 0.08, 0.1);
  }

  public fireworkBurst(position: THREE.Vector3, listener: THREE.Vector3): void {
    if (!this.ready()) return;
    const delay = Math.min(0.6, position.distanceTo(listener) / 343);
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const out = this.out(position, 0.7, 10);
    this.noiseBurst(out, t, 0.6, 'lowpass', 300, 0.7, 1.2, 0.003);
    this.tone(out, 'sine', t, [[0, 90], [0.4, 35]], [[0.005, 0.7], [0.5, 0]]);
    for (let i = 0; i < 18; i++) {
      this.noiseBurst(out, t + 0.25 + Math.random() * 1.1, 0.025, 'highpass', 4000, 1, 0.12, 0.0005);
    }
  }

  public burner(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.4, 10);
    this.noiseBurst(out, t, 1.6, 'bandpass', 380, 0.9, 0.5, 0.08);
    this.noiseBurst(out, t, 1.4, 'bandpass', 1400, 1.4, 0.12, 0.08);
  }

  public chestOpen(position: Vec): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const out = this.out(position, 0.4, 4);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    o.frequency.linearRampToValueAtTime(110, t + 0.7);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 5;
    const am = ctx.createGain();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 17;
    const ld = ctx.createGain();
    ld.gain.value = 0.25;
    am.gain.value = 0.25;
    lfo.connect(ld).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.1);
    g.gain.linearRampToValueAtTime(0, t + 0.8);
    o.connect(bp).connect(am).connect(g).connect(out);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.85);
    lfo.stop(t + 0.85);
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => {
      this.pluck(NOTE(n + 3), t + 0.6 + i * 0.09, 0.12, true);
    });
  }

  public monkey(position: Vec, vol = 0.5): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.35, 5);
    const calls = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < calls; i++) {
      const tt = t + i * 0.16;
      const f = 520 + i * 90 + Math.random() * 60;
      this.tone(out, 'sawtooth', tt, [[0, f * 0.7], [0.06, f * 1.35], [0.13, f]], [[0.01, 0.06 * vol], [0.12, 0.04 * vol], [0.15, 0]]);
      this.tone(out, 'sine', tt, [[0, f * 0.7], [0.06, f * 1.35], [0.13, f]], [[0.01, 0.22 * vol], [0.12, 0.14 * vol], [0.15, 0]]);
    }
    this.tone(out, 'triangle', t + calls * 0.16, [[0, 900], [0.25, 1500], [0.45, 700]], [[0.02, 0.18 * vol], [0.4, 0.1 * vol], [0.5, 0]]);
  }

  public parrot(position: Vec, vol = 0.5): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 5);
    for (let i = 0; i < 2; i++) {
      const tt = t + i * 0.22;
      this.tone(out, 'square', tt, [[0, 1400], [0.05, 2600], [0.16, 1100]], [[0.005, 0.05 * vol], [0.15, 0.02 * vol], [0.18, 0]]);
      this.noiseBurst(out, tt, 0.16, 'bandpass', 2400, 3, 0.12 * vol, 0.004);
    }
  }

  public bell(position: Vec, strikes = 2): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.9, 14);
    for (let s = 0; s < strikes; s++) {
      const tt = t + s * 1.1;
      const base = s % 2 === 0 ? 196 : 247;
      [[1, 0.32], [2.4, 0.14], [3.0, 0.1], [4.2, 0.06], [5.4, 0.04]].forEach(([ratio, vol]) => {
        this.tone(out, 'sine', tt, [[0, base * ratio], [3.0, base * ratio * 0.998]], [[0.004, vol], [0.6, vol * 0.5], [3.0, 0]]);
      });
    }
  }

  public bubble(position: Vec, vol = 0.1): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.5, 3);
    const f = 300 + Math.random() * 500;
    this.tone(out, 'sine', t, [[0, f], [0.07, f * 2.6]], [[0.005, vol], [0.08, 0]]);
  }

  public bubbles(position: Vec, count = 10): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.5, 4);
    for (let i = 0; i < count; i++) {
      const tt = t + Math.random() * 0.8;
      const f = 250 + Math.random() * 700;
      this.tone(out, 'sine', tt, [[0, f], [0.06, f * 2.4]], [[0.005, 0.12], [0.07, 0]]);
    }
  }

  public spacePing(position: Vec, vol = 0.1): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.95, 20);
    const f = [659, 784, 988, 1175][Math.floor(Math.random() * 4)];
    this.tone(out, 'sine', t, [[0, f], [1.6, f * 0.995]], [[0.01, vol], [1.6, 0]]);
    this.tone(out, 'sine', t + 0.01, [[0, f * 1.5], [1.2, f * 1.49]], [[0.01, vol * 0.3], [1.2, 0]]);
  }

  public rocket(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.5, 12);
    this.noiseBurst(out, t, 3.4, 'lowpass', 500, 0.6, 1.1, 0.25);
    this.noiseBurst(out, t + 0.1, 3.0, 'bandpass', 1600, 0.8, 0.25, 0.3);
    this.tone(out, 'sawtooth', t, [[0, 55], [3.0, 90]], [[0.3, 0.08], [2.6, 0.06], [3.2, 0]]);
  }

  public meteor(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.6, 15);
    this.noiseBurst(out, t, 1.1, 'bandpass', 900, 0.7, 0.35, 0.2);
    this.tone(out, 'sine', t, [[0, 1200], [1.0, 180]], [[0.1, 0.06], [1.0, 0]]);
    this.noiseBurst(out, t + 1.0, 0.8, 'lowpass', 260, 0.7, 0.8, 0.004);
  }

  public honk(position: Vec): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 5);
    [0, 0.28].forEach((d) => {
      this.tone(out, 'square', t + d, [[0, 392], [0.2, 380]], [[0.01, 0.06], [0.2, 0.05], [0.22, 0]]);
      this.tone(out, 'square', t + d, [[0, 494], [0.2, 480]], [[0.01, 0.05], [0.2, 0.04], [0.22, 0]]);
    });
  }

  public chime(position: Vec, base = 0): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.6);
    [0, 7, 12].forEach((n, i) => {
      this.tone(out, 'sine', t + i * 0.07, [[0, NOTE(base + n + 15)], [0.5, NOTE(base + n + 15)]], [[0.005, 0.08], [1.2, 0]]);
    });
  }

  public landArrival(chapter: ChapterId): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const chord = MUSIC[chapter].chords[0];
    const peak = t + ARRIVAL_RISE_SECONDS;
    chord.forEach((n) => this.stringSwell(NOTE(n), t, 0.09));
    this.stringSwell(NOTE(chord[0] + 24), t, 0.05);
    this.bassNote(NOTE(chord[0] - 12), peak, ARRIVAL_FADE_SECONDS, 0.3);
    [...chord, ...chord.map((n) => n + 12)].forEach((n, i) => this.pluck(NOTE(n + 24), peak + i * 0.09, 0.06, true));
  }

  private stringSwell(freq: number, t: number, vol: number): void {
    const ctx = this.ctx!;
    const peak = t + ARRIVAL_RISE_SECONDS;
    const end = peak + ARRIVAL_FADE_SECONDS;
    const brightness = ctx.createBiquadFilter();
    brightness.type = 'lowpass';
    brightness.frequency.setValueAtTime(350, t);
    brightness.frequency.exponentialRampToValueAtTime(2600, peak);
    brightness.frequency.exponentialRampToValueAtTime(500, end);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(vol, peak);
    level.gain.linearRampToValueAtTime(0, end);
    [-9, 0, 8].forEach((detune) => {
      const string = ctx.createOscillator();
      string.type = 'sawtooth';
      string.frequency.value = freq;
      string.detune.value = detune;
      string.connect(brightness);
      string.start(t);
      string.stop(end);
    });
    brightness.connect(level);
    level.connect(this.music!);
    level.connect(this.reverbSend!);
  }

  private click(position: THREE.Vector3, freq: number, vol: number): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const out = this.out(position, 0.3, 2);
    this.noiseBurst(out, t, 0.03, 'bandpass', freq, 6, vol, 0.0005);
  }

  private distortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const n = 512;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
    }
    return curve;
  }

  public resetTimers(): void {
    this.step = 0;
    this.nextStepAt = 0;
  }

  public dispose(): void {
    this.narrator.dispose();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.layers.clear();
  }
}
