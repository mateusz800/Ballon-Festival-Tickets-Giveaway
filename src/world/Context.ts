import * as THREE from 'three';
import { Atmosphere } from './Atmosphere';
import { AudioEngine } from './Audio';
import { BalloonKit } from './Balloons';
import { Crossing, CrossingOptions } from './Crossing';
import { Hero } from './Hero';
import { CullRegistry } from './Instancing';
import { InteractionSystem } from './Interactions';
import { CLOUD_DECK } from './Layout';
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

const VIEW_AHEAD = 105;
const VIEW_BEHIND = 30;
const CORRIDOR_SAMPLES = 14;
const CORRIDOR_RADIUS = 0.8;

export abstract class Chapter {
  public readonly group = new THREE.Group();
  private readonly crossings: Crossing[] = [];

  constructor(public readonly id: ChapterId, public readonly zNear: number, public readonly zFar: number) {}

  public abstract build(ctx: WorldContext): void;
  public abstract update(time: number, dt: number, wallTime: number, ctx: WorldContext): void;
  public abstract reset(ctx: WorldContext): void;

  public isNear(camera: THREE.Vector3, _time: number): boolean {
    return camera.y < CLOUD_DECK.height && camera.z - VIEW_AHEAD < this.zNear && camera.z + VIEW_BEHIND > this.zFar;
  }

  protected addCrossing(ctx: WorldContext, options: CrossingOptions): Crossing {
    const crossing = new Crossing(options);
    this.crossings.push(crossing);
    this.group.add(crossing.animal.root);
    if (crossing.onGround) crossing.sampleRoute(CORRIDOR_SAMPLES).forEach((p) => ctx.placement.reserve(p.x, p.z, CORRIDOR_RADIUS));
    ctx.interactions.add({
      id: options.id,
      from: options.at,
      to: options.at + options.duration + 1,
      hint: options.hint,
      friend: true,
      targets: () => (crossing.running ? [crossing.animal.root] : []),
      onTap: () => {
        crossing.animal.react();
        options.onTap?.(crossing.animal.root.position);
      },
      isDone: () => false,
    });
    return crossing;
  }

  public updateCrossings(time: number, dt: number, wallTime: number): void {
    this.crossings.forEach((crossing) => crossing.update(time, dt, wallTime));
  }

  public resetCrossings(): void {
    this.crossings.forEach((crossing) => crossing.reset());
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
