import * as THREE from 'three';
import { AudioManager } from '../core/AudioManager';
import { MicroInteraction, SceneId } from '../types/experience';

/** Wielokrotnie klikalny obiekt / zwierzę / atrakcja w dowolnym świecie */
export class ClickablePropInteraction implements MicroInteraction {
  readonly autoFallbackDelay = 999999;
  private cooldown = 0;

  constructor(
    public readonly id: string,
    public readonly sceneId: SceneId,
    public readonly triggerTime: number,
    private readonly endTime: number,
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly chimeFreq: number,
    private readonly onClick: () => void,
    public readonly hintText?: string
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= this.endTime;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.cooldown > 0) return;
    this.cooldown = 0.25;
    this.audio.playMagicChime(this.chimeFreq);
    this.onClick();
  }

  update(_time: number, delta: number): void {
    this.cooldown = Math.max(0, this.cooldown - delta);
  }

  isCompleted(): boolean {
    return false;
  }

  reset(): void {
    this.cooldown = 0;
  }
}

/** 1. Scena 1: Wielokrotne klikanie na leżący złoty balonik (film czeka na użytkownika!) */
export class InflateBalloonInteraction implements MicroInteraction {
  readonly id = 'inflate-golden';
  readonly sceneId: SceneId = 'birth';
  readonly triggerTime = 0;
  readonly holdAtTime = 0.0;
  readonly autoFallbackDelay = 999999;
  readonly isHoldInteraction = false;

  public progress = 0;
  public tapCount = 0;
  private readonly requiredTaps = 5;
  private completed = false;
  private stepSoundCooldown = 0;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onBirthBurst: () => void
  ) {}

  get hintText(): string {
    if (this.completed) return '';
    if (this.tapCount === 0) return 'Dotknij balonika kilka razy, aby go nadmuchać';
    const left = Math.max(1, this.requiredTaps - this.tapCount);
    return `Jeszcze ${left}× — nadmuchuj dalej!`;
  }

  isActiveAt(time: number): boolean {
    return time < 3.5 && !this.completed;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.completed) return;
    this.tapCount = Math.min(this.requiredTaps, this.tapCount + 1);
    this.progress = Math.min(1, this.tapCount / this.requiredTaps);
    if (this.stepSoundCooldown <= 0) {
      this.audio.playInflateStep(this.progress);
      this.stepSoundCooldown = 0.08;
    }
    if (this.progress >= 1 && !this.completed) {
      this.completed = true;
      this.audio.playMagicChime(523.25);
      this.audio.playMagicChime(783.99);
      this.onBirthBurst();
    }
  }

  update(_time: number, delta: number): void {
    this.stepSoundCooldown = Math.max(0, this.stepSoundCooldown - delta);
  }

  isCompleted(): boolean {
    return this.completed;
  }

  reset(): void {
    this.progress = 0;
    this.tapCount = 0;
    this.completed = false;
    this.stepSoundCooldown = 0;
  }
}

/** 2. Scena 2: Balonowy motyl — film czeka na kliknięcie i uwalnia rój */
export class ButterflyInteraction implements MicroInteraction {
  readonly id = 'jungle-butterfly';
  readonly sceneId: SceneId = 'jungle';
  readonly triggerTime = 3.5;
  readonly holdAtTime = 4.3;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij balonowego motyla, aby obudzić dżunglę';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onFlyCallback: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 13.6;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(659.25);
    this.onFlyCallback();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** Ukryta niespodzianka w Dżungli: Balonowy słoń */
export class ElephantSurprise implements MicroInteraction {
  readonly id = 'elephant-surprise';
  readonly sceneId: SceneId = 'jungle';
  readonly triggerTime = 3.5;
  readonly autoFallbackDelay = 999999;

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onSurprise: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= 3.5 && time <= 13.6;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(392);
    this.onSurprise();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 3. Scena 3: Przesunięcie palcem w podwodnym świecie (opcjonalny bonus fal) */
export class UnderwaterRippleInteraction implements MicroInteraction {
  readonly id = 'underwater-ripple';
  readonly sceneId: SceneId = 'underwater';
  readonly triggerTime = 13.6;
  readonly autoFallbackDelay = 999999;

  private triggeredCount = 0;
  private cooldown = 0;

  constructor(
    private readonly hitZone: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onRipple: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 24.0;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitZone];
  }

  onTrigger(): void {
    if (this.cooldown > 0) return;
    this.cooldown = 0.22;
    this.triggeredCount++;
    this.audio.playBubblePop();
    this.onRipple();
  }

  update(_time: number, delta: number): void {
    this.cooldown = Math.max(0, this.cooldown - delta);
  }

  isCompleted(): boolean {
    return this.triggeredCount >= 3;
  }

  reset(): void {
    this.triggeredCount = 0;
    this.cooldown = 0;
  }
}

/** 3B. Scena 3: Obowiązkowe obudzenie gigantycznego wieloryba (film czeka!) */
export class WhaleAwakenInteraction implements MicroInteraction {
  readonly id = 'underwater-whale-gate';
  readonly sceneId: SceneId = 'underwater';
  readonly triggerTime = 13.6;
  readonly holdAtTime = 16.2;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij wieloryba, aby uwolnić falę bąbelków';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onAwaken: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 24.0;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playBubblePop();
    this.audio.playMagicChime(523.25);
    this.onAwaken();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** Ukryta niespodzianka Podwodna: Ośmiornica */
export class OctopusSurprise implements MicroInteraction {
  readonly id = 'octopus-surprise';
  readonly sceneId: SceneId = 'underwater';
  readonly triggerTime = 13.6;
  readonly autoFallbackDelay = 999999;

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onTriggerFn: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= 13.6 && time <= 24.0;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playBubblePop();
    this.audio.playMagicChime(587.33);
    this.onTriggerFn();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 4A. Scena 4: Brama zamkowa — film czeka, aż użytkownik ją otworzy! */
export class GateInteraction implements MicroInteraction {
  readonly id = 'fantasy-gate';
  readonly sceneId: SceneId = 'fantasy';
  readonly triggerTime = 24.0;
  readonly holdAtTime = 26.4;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij bramy zamkowej, aby ją otworzyć';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onOpen: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 35.3;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(440);
    this.onOpen();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 4B. Scena 4: Kryształowa fontanna balonów — film czeka na uwolnienie balonów! */
export class FountainInteraction implements MicroInteraction {
  readonly id = 'fantasy-fountain';
  readonly sceneId: SceneId = 'fantasy';
  readonly triggerTime = 27.0;
  readonly holdAtTime = 30.1;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij fontanny, aby uwolnić balony';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onErupt: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 35.3;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(783.99);
    this.onErupt();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 5A. Scena 5: Magiczny kwiat */
export class MagicFlowerInteraction implements MicroInteraction {
  readonly id = 'finale-flower';
  readonly sceneId: SceneId = 'finale';
  readonly triggerTime = 35.3;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij magicznego kwiatu';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onOpen: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 39.2;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(659.25);
    this.onOpen();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 5B. Scena 5: Wielki finałowy wybuch setek balonów (film czeka na kliknięcie!) */
export class BalloonBurstInteraction implements MicroInteraction {
  readonly id = 'finale-burst';
  readonly sceneId: SceneId = 'finale';
  readonly triggerTime = 35.5;
  readonly holdAtTime = 39.1;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij świetlistej kuli balonów';

  private triggered = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onBurst: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && time <= 44.9;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.triggered) return;
    this.triggered = true;
    this.audio.playMagicChime(783.99);
    this.onBurst();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.triggered;
  }

  reset(): void {
    this.triggered = false;
  }
}

/** 6. Scena 6: Otwieranie skrzyni z biletem — wymaga kliknięcia użytkownika! */
export class ChestOpenInteraction implements MicroInteraction {
  readonly id = 'invitation-chest';
  readonly sceneId: SceneId = 'invitation';
  readonly triggerTime = 44.9;
  readonly autoFallbackDelay = 999999;
  readonly hintText = 'Dotknij skrzyni, aby ją otworzyć';

  private opened = false;

  constructor(
    private readonly hitTarget: THREE.Object3D,
    private readonly audio: AudioManager,
    private readonly onOpen: () => void
  ) {}

  isActiveAt(time: number): boolean {
    return time >= this.triggerTime && !this.opened;
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return [this.hitTarget];
  }

  onTrigger(): void {
    if (this.opened) return;
    this.opened = true;
    this.audio.playChestOpen();
    this.onOpen();
  }

  update(): void {}

  isCompleted(): boolean {
    return this.opened;
  }

  reset(): void {
    this.opened = false;
  }
}
