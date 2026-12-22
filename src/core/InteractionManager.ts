import * as THREE from 'three';
import { MicroInteraction } from '../types/experience';
import { AudioManager } from './AudioManager';

export class InteractionManager {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private lastPointer = new THREE.Vector2();
  private pointerDown = false;
  private interactions: MicroInteraction[] = [];
  private activeWindowTimers = new Map<string, number>();
  private currentElapsed = 0;

  private readonly onPointerDownBound = (e: PointerEvent) => this.handlePointerDown(e);
  private readonly onPointerMoveBound = (e: PointerEvent) => this.handlePointerMove(e);
  private readonly onPointerUpBound = () => {
    this.pointerDown = false;
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
    private readonly audio: AudioManager,
    private readonly onHintChange: (hint: string | null) => void
  ) {
    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
  }

  public register(interaction: MicroInteraction): void {
    this.interactions.push(interaction);
  }

  public resetAll(): void {
    this.activeWindowTimers.clear();
    this.interactions.forEach((i) => i.reset());
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    this.pointerDown = true;
    this.updatePointer(e);
    this.lastPointer.copy(this.pointer);
    this.tryHit();
  }

  private handlePointerMove(e: PointerEvent): void {
    this.updatePointer(e);
    if (this.pointerDown) {
      const vel = new THREE.Vector2().subVectors(this.pointer, this.lastPointer);
      this.lastPointer.copy(this.pointer);
      this.trySwipe(vel);
    } else {
      // Subtelny kursor dłoni przy najechaniu na klikalny obiekt balonowy
      this.canvas.style.cursor = this.hasHoverTarget() ? 'pointer' : 'default';
    }
  }

  private updatePointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private hasHoverTarget(): boolean {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    for (const inter of this.interactions) {
      if (inter.id === 'underwater-ripple') continue;
      if (inter.isCompleted() || !inter.isActiveAt(this.currentElapsed)) continue;
      const targets = inter.getInteractiveObjects();
      if (targets.length === 0) continue;
      if (this.raycaster.intersectObjects(targets, true).length > 0) {
        return true;
      }
    }
    return false;
  }

  private tryHit(): boolean {
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 1. Najwyższy priorytet: obowiązkowe przystanki akcji i skrzynia z biletem
    let bestPriority: { inter: MicroInteraction; hit: THREE.Intersection } | null = null;
    for (const inter of this.interactions) {
      const isPriority = inter.holdAtTime !== undefined || inter.id === 'invitation-chest';
      if (!isPriority || inter.isCompleted() || !inter.isActiveAt(this.currentElapsed)) continue;
      const targets = inter.getInteractiveObjects();
      if (targets.length === 0) continue;

      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        if (!bestPriority || hits[0].distance < bestPriority.hit.distance) {
          bestPriority = { inter, hit: hits[0] };
        }
      }
    }
    if (bestPriority) {
      bestPriority.inter.onTrigger(bestPriority.hit.point);
      return true;
    }

    // 2. Pozostałe klikalne obiekty / zwierzęta — wybieramy najbliższy trafiony obiekt
    let bestOptional: { inter: MicroInteraction; hit: THREE.Intersection } | null = null;
    for (const inter of this.interactions) {
      if (inter.id === 'underwater-ripple') continue;
      if (inter.holdAtTime !== undefined || inter.id === 'invitation-chest') continue;
      if (inter.isCompleted() || !inter.isActiveAt(this.currentElapsed)) continue;
      const targets = inter.getInteractiveObjects();
      if (targets.length === 0) continue;

      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        if (!bestOptional || hits[0].distance < bestOptional.hit.distance) {
          bestOptional = { inter, hit: hits[0] };
        }
      }
    }
    if (bestOptional) {
      bestOptional.inter.onTrigger(bestOptional.hit.point);
      return true;
    }

    // 3. Fallback wyłącznie dla interakcji przytrzymania (nadmuchiwanie w Scenie 1)
    for (const inter of this.interactions) {
      if (inter.isHoldInteraction && !inter.isCompleted() && inter.isActiveAt(this.currentElapsed)) {
        inter.onTrigger();
        return true;
      }
    }

    return false;
  }

  private trySwipe(vel: THREE.Vector2): void {
    if (vel.lengthSq() < 0.0001) return;
    for (const inter of this.interactions) {
      if (
        inter.id === 'underwater-ripple' &&
        !inter.isCompleted() &&
        inter.isActiveAt(this.currentElapsed)
      ) {
        inter.onTrigger(undefined, vel);
      }
    }
  }

  public getBlockingCheckpoint(elapsed: number): number | null {
    for (const inter of this.interactions) {
      if (inter.holdAtTime === undefined || inter.isCompleted()) continue;
      if (elapsed >= inter.holdAtTime && elapsed <= inter.holdAtTime + 1.2) {
        return inter.holdAtTime;
      }
    }
    return null;
  }

  public update(elapsed: number, delta: number): void {
    this.currentElapsed = elapsed;
    let activeHint: string | null = null;
    let blockingHint: string | null = null;

    for (const inter of this.interactions) {
      inter.update(elapsed, delta);

      const inWindow = inter.isActiveAt(elapsed) && !inter.isCompleted();
      if (inWindow) {
        if (inter.isHoldInteraction && this.pointerDown && inter.onHoldProgress) {
          inter.onHoldProgress(delta);
        }

        const prevTimer = this.activeWindowTimers.get(inter.id) ?? 0;
        const nextTimer = prevTimer + delta;
        this.activeWindowTimers.set(inter.id, nextTimer);

        if (inter.hintText) {
          if (
            inter.holdAtTime !== undefined &&
            elapsed >= inter.holdAtTime - 0.15 &&
            elapsed <= inter.holdAtTime + 1.2
          ) {
            blockingHint = inter.hintText;
          } else {
            activeHint = inter.hintText;
          }
        }

        if (inter.holdAtTime === undefined && nextTimer >= inter.autoFallbackDelay) {
          inter.onTrigger();
        }
      }
    }

    this.onHintChange(blockingHint ?? activeHint);
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
  }
}
