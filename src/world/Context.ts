import * as THREE from 'three';
import { Atmosphere } from './Atmosphere';
import { AudioEngine } from './Audio';
import { BalloonKit } from './Balloons';
import { Hero } from './Hero';
import { CullRegistry } from './Instancing';
import { InteractionSystem } from './Interactions';
import { Particles } from './Particles';
import { PhysicsWorld } from './Physics';
import { Placement } from './Placement';
import { ChapterId } from './story';
import { Textures } from './Textures';

export type Quality = 'high' | 'medium' | 'low';

export interface WorldContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  kit: BalloonKit;
  textures: Textures;
  physics: PhysicsWorld;
  placement: Placement;
  particles: Particles;
  audio: AudioEngine;
  interactions: InteractionSystem;
  hero: Hero;
  atmosphere: Atmosphere;
  quality: Quality;
  culler: CullRegistry;
  heroOverride: THREE.Vector3 | null;
  onChestOpened: () => void;
}

export abstract class Chapter {
  public readonly group = new THREE.Group();

  constructor(public readonly id: ChapterId, public readonly zNear: number, public readonly zFar: number) {}

  public abstract build(ctx: WorldContext): void;
  public abstract update(time: number, dt: number, wallTime: number, ctx: WorldContext): void;
  public abstract reset(ctx: WorldContext): void;

  public isNear(cameraZ: number): boolean {
    return cameraZ - 105 < this.zNear && cameraZ + 30 > this.zFar;
  }
}

export interface AutoReact {
  at: number;
  done: boolean;
  fire: () => void;
}

export function runAutoReacts(list: AutoReact[], time: number): void {
  for (const a of list) {
    if (!a.done && time >= a.at) {
      a.done = true;
      a.fire();
    }
  }
}
