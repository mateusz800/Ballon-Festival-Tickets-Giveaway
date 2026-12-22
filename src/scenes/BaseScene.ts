import * as THREE from 'three';
import { BalloonArtObjects } from '../core/BalloonArtObjects';
import { BalloonMaterials } from '../core/BalloonMaterials';
import { MicroInteraction, SceneId } from '../types/experience';

export abstract class BaseScene {
  public readonly root = new THREE.Group();
  protected built = false;

  constructor(
    public readonly id: SceneId,
    protected readonly art: BalloonArtObjects,
    protected readonly materials: BalloonMaterials
  ) {}

  public ensureBuilt(): MicroInteraction[] {
    if (this.built) return [];
    this.built = true;
    return this.build();
  }

  protected abstract build(): MicroInteraction[];
  public abstract update(elapsed: number, delta: number): void;
  public reset(): void {}
}
