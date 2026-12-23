import * as THREE from 'three';
import { Animal } from './Animals';
import { groundAt } from './Layout';

export type Gait = 'run' | 'hop' | 'waddle' | 'fly' | 'swim';

export interface CrossingOptions {
  id: string;
  animal: Animal;
  route: THREE.Vector3[];
  at: number;
  duration: number;
  gait: Gait;
  scale?: number;
  hint?: string;
  onTap?: (position: THREE.Vector3) => void;
  onStart?: (position: THREE.Vector3) => void;
}

const GROUND_GAITS: Gait[] = ['run', 'hop', 'waddle'];
const STARTLED_BOOST = 1.7;
const STARTLED_SECONDS = 1.6;

export class Crossing {
  public readonly animal: Animal;
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly length: number;
  private progress = -1;
  private started = false;
  private point = new THREE.Vector3();
  private tangent = new THREE.Vector3();

  constructor(public readonly options: CrossingOptions) {
    this.animal = options.animal;
    this.animal.sculpture.bake();
    this.animal.root.scale.setScalar(options.scale ?? 1);
    this.animal.root.visible = false;
    this.curve = new THREE.CatmullRomCurve3(options.route, false, 'centripetal');
    this.length = this.curve.getLength();
  }

  public get running(): boolean {
    return this.progress >= 0 && this.progress < 1;
  }

  public get onGround(): boolean {
    return GROUND_GAITS.includes(this.options.gait);
  }

  public sampleRoute(count: number): THREE.Vector3[] {
    return this.curve.getSpacedPoints(count);
  }

  public update(time: number, dt: number, wallTime: number): void {
    const { at, duration, gait } = this.options;
    if (!this.started && time >= at && time < at + duration + 1) {
      this.started = true;
      this.progress = 0;
      this.options.onStart?.(this.curve.getPointAt(0));
    }
    this.animal.root.visible = this.running;
    if (!this.running) return;
    const boost = this.animal.reactAge < STARTLED_SECONDS ? STARTLED_BOOST : 1;
    this.progress = Math.min(1, this.progress + (dt / duration) * boost);
    this.curve.getPointAt(this.progress, this.point);
    this.curve.getTangentAt(this.progress, this.tangent);
    const travelled = this.progress * this.length;
    const root = this.animal.root;
    root.position.copy(this.point);
    if (this.onGround) root.position.y = groundAt(this.point.x, this.point.y + 2, this.point.z);
    let pitch = 0;
    if (gait === 'hop') {
      const phase = (travelled / 1.5) % 1;
      root.position.y += Math.sin(phase * Math.PI) * 0.55;
      pitch = Math.cos(phase * Math.PI) * 0.35;
    } else if (gait === 'run') {
      root.position.y += Math.abs(Math.sin(travelled * 1.4)) * 0.14;
      pitch = Math.sin(travelled * 2.8) * 0.06;
    } else if (gait === 'waddle') {
      root.position.y += Math.abs(Math.sin(wallTime * 9)) * 0.04;
    } else {
      pitch = Math.asin(THREE.MathUtils.clamp(this.tangent.y, -1, 1));
    }
    const roll = gait === 'waddle' ? Math.sin(wallTime * 9) * 0.14 : 0;
    root.rotation.set(roll, Math.atan2(-this.tangent.z, this.tangent.x), pitch, 'YXZ');
    this.animal.gait = 1;
    this.animal.update(wallTime, dt);
  }

  public reset(): void {
    this.started = false;
    this.progress = -1;
    this.animal.root.visible = false;
  }
}
