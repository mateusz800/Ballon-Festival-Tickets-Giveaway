import * as THREE from 'three';

interface Strand {
  group: THREE.Group;
  home: THREE.Vector3;
  broken: boolean;
  age: number;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
}

const FALL_DURATION = 4;

export class Tangle {
  private readonly strands: Strand[] = [];

  constructor(private readonly gravity: number) {}

  public add(group: THREE.Group): void {
    this.strands.push({ group, home: group.position.clone(), broken: false, age: 0, velocity: new THREE.Vector3(), spin: new THREE.Vector3() });
  }

  public get isUndone(): boolean {
    return this.strands.every((strand) => strand.broken);
  }

  public get progress(): string {
    return `${this.strands.filter((strand) => strand.broken).length}/${this.strands.length}`;
  }

  public isBroken(index: number): boolean {
    return this.strands[index].broken;
  }

  public targets(): THREE.Object3D[] {
    return this.strands.filter((strand) => !strand.broken).map((strand) => strand.group);
  }

  public breakStrand(touched: THREE.Object3D | null): void {
    const strand = this.strandContaining(touched) ?? this.strands.find((candidate) => !candidate.broken);
    if (!strand) return;
    strand.broken = true;
    strand.velocity.set((Math.random() - 0.5) * 2.4, 1.2, (Math.random() - 0.5) * 2);
    strand.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4);
  }

  private strandContaining(touched: THREE.Object3D | null): Strand | undefined {
    for (let node = touched; node; node = node.parent) {
      const strand = this.strands.find((candidate) => candidate.group === node && !candidate.broken);
      if (strand) return strand;
    }
    return undefined;
  }

  public update(dt: number): void {
    this.strands.forEach((strand) => {
      if (!strand.broken || !strand.group.visible) return;
      strand.age += dt;
      strand.velocity.y -= this.gravity * dt;
      strand.group.position.addScaledVector(strand.velocity, dt);
      strand.group.rotation.x += strand.spin.x * dt;
      strand.group.rotation.y += strand.spin.y * dt;
      strand.group.rotation.z += strand.spin.z * dt;
      strand.group.visible = strand.age < FALL_DURATION;
    });
  }

  public clearAway(): void {
    this.strands.forEach((strand) => {
      strand.broken = true;
      strand.group.visible = false;
    });
  }

  public reset(): void {
    this.strands.forEach((strand) => {
      strand.broken = false;
      strand.age = 0;
      strand.group.visible = true;
      strand.group.position.copy(strand.home);
      strand.group.rotation.set(0, 0, 0);
    });
  }
}
