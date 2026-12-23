import lines from '../narration/lines.json';

type SpeechKind = 'story' | 'prompt';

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
const WARMTH = { frequency: 190, gain: 3 };
const SOFTNESS = { frequency: 6500, gain: -3 };
const ROOM_LEVEL = 0.14;

function allClips(): string[] {
  return [
    ...lines.story.map((line) => line.id),
    lines.finale.id,
    ...Object.keys(lines.prompts).map((id) => `prompt-${id}`),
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
  private prompt: string | null = null;
  private promptDelay = 0;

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
    if (!this.playing || this.playing.kind === 'story') return;
    this.promptDelay = 0;
    this.interrupt();
  }

  public waitForTouch(interactionId: string | null): void {
    if (interactionId === this.prompt) return;
    this.prompt = interactionId;
    this.promptDelay = PROMPT_PATIENCE_SECONDS;
  }

  public update(dt: number): void {
    this.promptDelay -= dt;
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
    this.prompt = null;
    this.promptDelay = 0;
  }

  public dispose(): void {
    this.silence();
    this.voices.clear();
    this.ctx = null;
    this.output = null;
  }
}
