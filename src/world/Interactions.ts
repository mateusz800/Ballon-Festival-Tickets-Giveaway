import * as THREE from 'three';

export type TouchGesture = 'tap' | 'swipe-up' | 'swipe-down';

export interface Interactable {
  id: string;
  from: number;
  to: number;
  hint?: string;
  blockingAt?: number;
  autoCompleteAfter?: number;
  gesture?: TouchGesture;
  friend?: boolean;
  targets(): THREE.Object3D[];
  anchor?(): THREE.Vector3 | null;
  progress?(): string | null;
  onTap(point: THREE.Vector3 | null, object: THREE.Object3D | null, instanceId?: number): void;
  onHold?(dt: number): void;
  tapAnywhere?: boolean;
  isDone(): boolean;
  autoComplete?(): void;
  reset?(): void;
}

export interface TouchMarker {
  id: string;
  x: number;
  y: number;
  required: boolean;
  gesture: TouchGesture;
}

export interface InteractionPrompt {
  id: string;
  text: string;
  required: boolean;
  progress: string | null;
}

export interface InteractionEvents {
  onFirstGesture(): void;
  onTouched(id: string, point: THREE.Vector3 | null): void;
  onFriendsChanged(count: number): void;
}

const MAX_OPTIONAL_MARKERS = 2;
const OPTIONAL_MARKER_RANGE = 30;
const FINGER_RADIUS_PX = 54;
const SWIPE_DISTANCE_PX = 28;
const REQUIRED_EDGE_X = 0.78;
const REQUIRED_EDGE_Y = 0.5;

interface Located {
  item: Interactable;
  position: THREE.Vector3;
  ndc: THREE.Vector3;
  distance: number;
  inView: boolean;
}

export class InteractionSystem {
  private items: Interactable[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = false;
  private pressStart: { y: number; item: Interactable } | null = null;
  private time = 0;
  private holdTimer = 0;
  private lastHoldId: string | null = null;
  private touchedIds = new Set<string>();
  private friendIds = new Set<string>();
  private localCenters = new WeakMap<THREE.Object3D, THREE.Vector3>();
  private bounds = new THREE.Box3();
  private viewPoint = new THREE.Vector3();
  public enabled = false;
  public markers: TouchMarker[] = [];

  private readonly downHandler = (e: PointerEvent) => this.handleDown(e);
  private readonly moveHandler = (e: PointerEvent) => this.handleMove(e);
  private readonly upHandler = () => this.handleUp();
  private readonly cancelHandler = () => {
    this.pointerDown = false;
    this.pressStart = null;
  };

  constructor(private readonly canvas: HTMLCanvasElement, private readonly camera: THREE.PerspectiveCamera, private readonly events: InteractionEvents) {
    canvas.addEventListener('pointerdown', this.downHandler);
    window.addEventListener('pointermove', this.moveHandler);
    window.addEventListener('pointerup', this.upHandler);
    window.addEventListener('pointercancel', this.cancelHandler);
  }

  public add(item: Interactable): void {
    this.items.push(item);
  }

  private active(item: Interactable): boolean {
    return !item.isDone() && this.time >= item.from && this.time <= item.to;
  }

  private waiting(item: Interactable): boolean {
    return item.blockingAt !== undefined && this.active(item) && this.time >= item.blockingAt - 0.05;
  }

  private setPointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  }

  private trigger(item: Interactable, point: THREE.Vector3 | null, object: THREE.Object3D | null, instanceId?: number): void {
    this.touchedIds.add(item.id);
    if (item.friend && !this.friendIds.has(item.id)) {
      this.friendIds.add(item.id);
      this.events.onFriendsChanged(this.friendIds.size);
    }
    this.events.onTouched(item.id, point ?? this.locate(item)?.position ?? null);
    item.onTap(point, object, instanceId);
  }

  private handleDown(e: PointerEvent): void {
    this.events.onFirstGesture();
    if (!this.enabled) return;
    this.pointerDown = true;
    this.setPointer(e);
    const swipeItem = this.items.find((item) => item.gesture && item.gesture !== 'tap' && this.waiting(item));
    if (swipeItem) {
      this.pressStart = { y: e.clientY, item: swipeItem };
      return;
    }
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
      this.trigger(chosen.item, chosen.hit.point, chosen.hit.object, chosen.hit.instanceId);
      return;
    }
    const nearFinger = this.closestToFinger();
    if (nearFinger) {
      this.trigger(nearFinger, null, null);
      return;
    }
    const anywhere = this.items.find((item) => item.tapAnywhere && this.active(item));
    if (anywhere) this.trigger(anywhere, null, null);
  }

  private closestToFinger(): Interactable | null {
    const width = this.canvas.clientWidth / 2;
    const height = this.canvas.clientHeight / 2;
    let closest: Interactable | null = null;
    let best = FINGER_RADIUS_PX;
    for (const item of this.items) {
      if (!this.active(item) || item.gesture === 'swipe-up' || item.gesture === 'swipe-down') continue;
      const located = this.locate(item);
      if (!located?.inView || located.distance > OPTIONAL_MARKER_RANGE) continue;
      const pixels = Math.hypot((located.ndc.x - this.pointer.x) * width, (located.ndc.y - this.pointer.y) * height);
      if (pixels < best) {
        best = pixels;
        closest = item;
      }
    }
    return closest;
  }

  private handleMove(e: PointerEvent): void {
    if (this.pressStart) {
      const travelled = e.clientY - this.pressStart.y;
      const wanted = this.pressStart.item.gesture === 'swipe-up' ? -1 : 1;
      if (travelled * wanted > SWIPE_DISTANCE_PX) this.completePress();
      return;
    }
    if (e.pointerType !== 'mouse' || !this.enabled) return;
    this.setPointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hover = this.items.some((item) => {
      if (!this.active(item)) return false;
      const targets = item.targets();
      return targets.length > 0 && this.raycaster.intersectObjects(targets, true).length > 0;
    });
    this.canvas.style.cursor = hover ? 'pointer' : 'default';
  }

  private completePress(): void {
    const press = this.pressStart;
    this.pressStart = null;
    if (press && this.active(press.item)) this.trigger(press.item, null, null);
  }

  private handleUp(): void {
    this.pointerDown = false;
    this.completePress();
  }

  public blockingTime(time: number): number | null {
    for (const item of this.items) {
      if (item.blockingAt === undefined || item.isDone()) continue;
      if (time >= item.blockingAt && time <= item.to) return item.blockingAt;
    }
    return null;
  }

  private centerOf(object: THREE.Object3D): THREE.Vector3 {
    let local = this.localCenters.get(object);
    if (!local) {
      object.updateWorldMatrix(true, true);
      this.bounds.setFromObject(object);
      local = object.worldToLocal(this.bounds.getCenter(new THREE.Vector3()));
      this.localCenters.set(object, local);
    }
    return object.localToWorld(local.clone());
  }

  private locate(item: Interactable): Located | null {
    let position: THREE.Vector3 | null;
    if (item.anchor) position = item.anchor();
    else {
      const target = item.targets()[0];
      position = target && !(target as THREE.InstancedMesh).isInstancedMesh ? this.centerOf(target) : null;
    }
    if (!position) return null;
    const ahead = this.viewPoint.copy(position).applyMatrix4(this.camera.matrixWorldInverse).z < 0;
    const ndc = position.clone().project(this.camera);
    if (!ahead) ndc.set(-ndc.x, -ndc.y, ndc.z);
    return {
      item,
      position,
      ndc,
      distance: position.distanceTo(this.camera.position),
      inView: ahead && Math.abs(ndc.x) < 0.92 && ndc.y < 0.72 && ndc.y > -0.6,
    };
  }

  private toMarker(located: Located, required: boolean): TouchMarker {
    const limitX = required ? REQUIRED_EDGE_X : 1;
    const limitY = required ? REQUIRED_EDGE_Y : 1;
    const x = THREE.MathUtils.clamp(located.ndc.x, -limitX, limitX);
    const y = THREE.MathUtils.clamp(located.ndc.y, -limitY, limitY);
    return { id: located.item.id, x: (x + 1) / 2, y: (1 - y) / 2, required, gesture: located.item.gesture ?? 'tap' };
  }

  public update(time: number, dt: number, holding: boolean): InteractionPrompt | null {
    this.time = time;
    this.markers = [];
    if (!this.enabled) return null;
    const waiting = this.items.find((item) => this.waiting(item)) ?? null;
    if (this.pointerDown) this.items.forEach((item) => item.onHold && this.active(item) && item.onHold(dt));
    this.runHoldTimer(waiting, dt, holding);
    if (waiting) {
      const located = this.locate(waiting);
      if (located) this.markers.push(this.toMarker(located, true));
      return waiting.hint ? { id: waiting.id, text: waiting.hint, required: true, progress: waiting.progress?.() ?? null } : null;
    }
    const nearby = this.items
      .filter((item) => this.active(item) && !this.touchedIds.has(item.id) && item.blockingAt === undefined)
      .map((item) => this.locate(item))
      .filter((l): l is Located => l !== null && l.inView && l.distance < OPTIONAL_MARKER_RANGE)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, MAX_OPTIONAL_MARKERS);
    this.markers = nearby.map((located) => this.toMarker(located, false));
    const hinted = nearby.find((located) => located.item.hint);
    return hinted ? { id: hinted.item.id, text: hinted.item.hint!, required: false, progress: null } : null;
  }

  private runHoldTimer(waiting: Interactable | null, dt: number, holding: boolean): void {
    if (!waiting) {
      this.lastHoldId = null;
      this.holdTimer = 0;
      return;
    }
    if (!holding) return;
    if (this.lastHoldId !== waiting.id) {
      this.lastHoldId = waiting.id;
      this.holdTimer = 0;
    }
    this.holdTimer += dt;
    if (waiting.autoCompleteAfter !== undefined && this.holdTimer > waiting.autoCompleteAfter) waiting.autoComplete?.();
  }

  public reset(): void {
    this.holdTimer = 0;
    this.lastHoldId = null;
    this.pressStart = null;
    this.touchedIds.clear();
    this.friendIds.clear();
    this.events.onFriendsChanged(0);
    this.items.forEach((i) => i.reset?.());
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.downHandler);
    window.removeEventListener('pointermove', this.moveHandler);
    window.removeEventListener('pointerup', this.upHandler);
    window.removeEventListener('pointercancel', this.cancelHandler);
  }
}
