import * as THREE from 'three';

export interface Interactable {
  id: string;
  from: number;
  to: number;
  hint?: string;
  blockingAt?: number;
  autoCompleteAfter?: number;
  targets(): THREE.Object3D[];
  onTap(point: THREE.Vector3 | null, object: THREE.Object3D | null, instanceId?: number): void;
  onHold?(dt: number): void;
  tapAnywhere?: boolean;
  isDone(): boolean;
  autoComplete?(): void;
  reset?(): void;
}

export class InteractionSystem {
  private items: Interactable[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = false;
  private time = 0;
  private holdTimer = 0;
  private lastHoldId: string | null = null;

  private readonly downHandler = (e: PointerEvent) => this.handleDown(e);
  private readonly moveHandler = (e: PointerEvent) => this.handleMove(e);
  private readonly upHandler = () => {
    this.pointerDown = false;
  };

  constructor(private readonly canvas: HTMLCanvasElement, private readonly camera: THREE.Camera, private readonly onFirstGesture: () => void) {
    canvas.addEventListener('pointerdown', this.downHandler);
    canvas.addEventListener('pointermove', this.moveHandler);
    window.addEventListener('pointerup', this.upHandler);
    window.addEventListener('pointercancel', this.upHandler);
  }

  public add(item: Interactable): void {
    this.items.push(item);
  }

  private active(item: Interactable): boolean {
    return !item.isDone() && this.time >= item.from && this.time <= item.to;
  }

  private setPointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  }

  private handleDown(e: PointerEvent): void {
    this.onFirstGesture();
    this.pointerDown = true;
    this.setPointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let best: { item: Interactable; hit: THREE.Intersection } | null = null;
    let blockingBest: { item: Interactable; hit: THREE.Intersection } | null = null;
    for (const item of this.items) {
      if (!this.active(item)) continue;
      const targets = item.targets();
      if (!targets.length) continue;
      const hits = this.raycaster.intersectObjects(targets, true);
      if (!hits.length) continue;
      const candidate = { item, hit: hits[0] };
      if (item.blockingAt !== undefined) {
        if (!blockingBest || hits[0].distance < blockingBest.hit.distance) blockingBest = candidate;
      } else if (!best || hits[0].distance < best.hit.distance) best = candidate;
    }
    const chosen = blockingBest ?? best;
    if (chosen) {
      chosen.item.onTap(chosen.hit.point, chosen.hit.object, chosen.hit.instanceId);
      return;
    }
    for (const item of this.items) {
      if (item.tapAnywhere && this.active(item)) {
        item.onTap(null, null);
        return;
      }
    }
  }

  private handleMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    this.setPointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let hover = false;
    for (const item of this.items) {
      if (!this.active(item)) continue;
      const targets = item.targets();
      if (targets.length && this.raycaster.intersectObjects(targets, true).length) {
        hover = true;
        break;
      }
    }
    this.canvas.style.cursor = hover ? 'pointer' : 'default';
  }

  public blockingTime(time: number): number | null {
    for (const item of this.items) {
      if (item.blockingAt === undefined || item.isDone()) continue;
      if (time >= item.blockingAt && time <= item.to) return item.blockingAt;
    }
    return null;
  }

  public update(time: number, dt: number, holding: boolean): string | null {
    this.time = time;
    let blockingHint: string | null = null;
    let hint: string | null = null;
    let holdingItem: Interactable | null = null;
    for (const item of this.items) {
      if (!this.active(item)) continue;
      if (this.pointerDown && item.onHold) item.onHold(dt);
      if (item.blockingAt !== undefined && time >= item.blockingAt - 0.05) {
        blockingHint = item.hint ?? null;
        holdingItem = item;
      } else if (item.hint && !hint) hint = item.hint;
    }
    if (holdingItem && holding) {
      if (this.lastHoldId !== holdingItem.id) {
        this.lastHoldId = holdingItem.id;
        this.holdTimer = 0;
      }
      this.holdTimer += dt;
      if (holdingItem.autoCompleteAfter !== undefined && this.holdTimer > holdingItem.autoCompleteAfter) {
        holdingItem.autoComplete?.();
      }
    } else if (!holdingItem) {
      this.lastHoldId = null;
      this.holdTimer = 0;
    }
    return blockingHint ?? hint;
  }

  public reset(): void {
    this.holdTimer = 0;
    this.lastHoldId = null;
    this.items.forEach((i) => i.reset?.());
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.downHandler);
    this.canvas.removeEventListener('pointermove', this.moveHandler);
    window.removeEventListener('pointerup', this.upHandler);
    window.removeEventListener('pointercancel', this.upHandler);
  }
}
