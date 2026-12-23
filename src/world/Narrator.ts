import lines from '../narration/lines.json';

type SpeechKind = 'story' | 'prompt' | 'name';

interface Speech {
  clip: string;
  kind: SpeechKind;
}

interface PlayingSpeech extends Speech {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const VOICE_LEVEL = 1.15;
const INTERRUPT_FADE_SECONDS = 0.08;
const PROMPT_PATIENCE_SECONDS = 2.5;
const PROMPT_REPEAT_SECONDS = 15;
const QUIET_BEFORE_NAME_SECONDS = 5;
const WARMTH = { frequency: 190, gain: 3 };
const SOFTNESS = { frequency: 6500, gain: -3 };
const ROOM_LEVEL = 0.14;
const NAME_PATIENCE_SECONDS = 1.6;

const CREATURE_NAMES: Record<string, string> = {
  'street-cat': 'cat',
  'space-cat': 'cat',
  'street-dog': 'dog',
  pigeon: 'bird',
  geese: 'bird',
  gulls: 'bird',
  eiffel: 'tower',
  bigben: 'clock',
  'cloud-sheep': 'sheep',
  'sky-balloon': 'balloon',
  ufo: 'alien',
  school: 'fish',
  jelly: 'jellyfish',
  'parade-0': 'rabbit',
  'parade-1': 'rabbit',
  'parade-2': 'cat',
  'parade-3': 'zebra',
  'parade-4': 'zebra',
};

function nameClipFor(interactionId: string): string | null {
  const kind = interactionId.replace(/^guest-/, '').replace(/-\d+$/, '');
  const name = CREATURE_NAMES[interactionId] ?? CREATURE_NAMES[kind] ?? kind;
  return name in lines.names ? `name-${name}` : null;
}

function allClips(): string[] {
  return [
    ...lines.story.map((line) => line.id),
    lines.finale.id,
    ...Object.keys(lines.prompts).map((id) => `prompt-${id}`),
    ...Object.keys(lines.names).map((id) => `name-${id}`),
  ];
}

async function download(clip: string): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}voice/${clip}.mp3`);
    return response.ok ? await response.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export class Narrator {
  private ctx: AudioContext | null = null;
  private output: AudioNode | null = null;
  private readonly downloads = new Map(allClips().map((clip) => [clip, download(clip)]));
  private readonly voices = new Map<string, AudioBuffer>();
  private readonly unavailable = new Set<string>();
  private playing: PlayingSpeech | null = null;
  private storyQueue: string[] = [];
  private pendingName: { clip: string; patience: number } | null = null;
  private prompt: string | null = null;
  private promptDelay = 0;
  private quietFor = QUIET_BEFORE_NAME_SECONDS;
  private readonly namesCalled = new Set<string>();

  public get isSpeaking(): boolean {
    return this.playing !== null;
  }

  public connect(ctx: AudioContext, output: AudioNode, room: AudioNode): void {
    this.ctx = ctx;
    const warmth = this.shelf(ctx, 'lowshelf', WARMTH);
    const softness = this.shelf(ctx, 'highshelf', SOFTNESS);
    const roomSend = ctx.createGain();
    roomSend.gain.value = ROOM_LEVEL;
    warmth.connect(softness).connect(output);
    softness.connect(roomSend).connect(room);
    this.output = warmth;
    this.downloads.forEach((pending, clip) => void this.decode(ctx, clip, pending));
  }

  private shelf(ctx: AudioContext, type: BiquadFilterType, tone: { frequency: number; gain: number }): BiquadFilterNode {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = tone.frequency;
    filter.gain.value = tone.gain;
    return filter;
  }

  private async decode(ctx: AudioContext, clip: string, pending: Promise<ArrayBuffer | null>): Promise<void> {
    const encoded = await pending;
    try {
      if (!encoded) throw new Error(`Missing voice clip: ${clip}`);
      this.voices.set(clip, await ctx.decodeAudioData(encoded));
    } catch {
      this.unavailable.add(clip);
    }
    this.downloads.delete(clip);
  }

  public tell(clip: string): void {
    this.storyQueue.push(clip);
    this.pendingName = null;
    if (!this.playing || this.playing.kind === 'story') return;
    if (this.playing.kind === 'prompt') this.promptDelay = 0;
    this.interrupt();
  }

  public callName(interactionId: string): void {
    const clip = nameClipFor(interactionId);
    if (!clip || this.namesCalled.has(clip) || this.quietFor < QUIET_BEFORE_NAME_SECONDS) return;
    this.pendingName = { clip, patience: NAME_PATIENCE_SECONDS };
  }

  public waitForTouch(interactionId: string | null): void {
    if (interactionId === this.prompt) return;
    this.prompt = interactionId;
    this.promptDelay = PROMPT_PATIENCE_SECONDS;
  }

  public update(dt: number): void {
    this.promptDelay -= dt;
    if (this.pendingName) {
      this.pendingName.patience -= dt;
      if (this.pendingName.patience <= 0) this.pendingName = null;
    }
    this.quietFor = this.playing ? 0 : this.quietFor + dt;
    if (this.playing) return;
    const next = this.nextSpeech();
    if (next) this.speak(next);
  }

  private nextSpeech(): Speech | null {
    while (this.storyQueue.length > 0) {
      const clip = this.storyQueue[0];
      if (this.voices.has(clip)) {
        this.storyQueue.shift();
        return { clip, kind: 'story' };
      }
      if (!this.unavailable.has(clip)) return null;
      this.storyQueue.shift();
    }
    if (this.prompt && this.promptDelay <= 0) {
      this.promptDelay = PROMPT_REPEAT_SECONDS;
      return { clip: `prompt-${this.prompt}`, kind: 'prompt' };
    }
    if (this.pendingName) {
      const { clip } = this.pendingName;
      this.pendingName = null;
      this.namesCalled.add(clip);
      return { clip, kind: 'name' };
    }
    return null;
  }

  private speak(speech: Speech): void {
    const voice = this.voices.get(speech.clip);
    if (!voice || !this.ctx || !this.output) return;
    const source = this.ctx.createBufferSource();
    source.buffer = voice;
    const gain = this.ctx.createGain();
    gain.gain.value = VOICE_LEVEL;
    source.connect(gain).connect(this.output);
    const playing: PlayingSpeech = { ...speech, source, gain };
    source.onended = () => {
      gain.disconnect();
      if (this.playing === playing) this.playing = null;
    };
    this.playing = playing;
    source.start();
  }

  private interrupt(): void {
    if (!this.playing || !this.ctx) return;
    const { source, gain } = this.playing;
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, INTERRUPT_FADE_SECONDS / 3);
    source.stop(now + INTERRUPT_FADE_SECONDS);
    this.playing = null;
  }

  public silence(): void {
    this.interrupt();
    this.storyQueue = [];
    this.pendingName = null;
    this.prompt = null;
    this.promptDelay = 0;
    this.quietFor = QUIET_BEFORE_NAME_SECONDS;
    this.namesCalled.clear();
  }

  public dispose(): void {
    this.silence();
    this.voices.clear();
    this.ctx = null;
    this.output = null;
  }
}
