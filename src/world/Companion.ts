import * as THREE from 'three';
import { BalloonKit } from './Balloons';

const STRING_POINTS = 12;
const STRING_SPACING = 0.075;
const KNOT_OFFSET = -1.2;
const LEAN_PER_SPEED = 0.1;
const MAX_LEAN = 0.55;

export const FRIENDS = {
  leaf: { name: 'Listek', color: 0x35c46b },
  comet: { name: 'Kometka', color: 0x9a63ff },
  pearl: { name: 'Perełka', color: 0xffb3d1 },
} as const;

export class Companion {
  public readonly group = new THREE.Group();
  public readonly balloon: THREE.Group;
  public readonly position = new THREE.Vector3();
  private readonly skin: THREE.MeshPhysicalMaterial;
  private readonly line: THREE.Line;
  private readonly points = Array.from({ length: STRING_POINTS }, () => new THREE.Vector3());
  private readonly velocity = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly lean = new THREE.Euler();

  constructor(kit: BalloonKit, color: number, private readonly size = 0.27) {
    this.balloon = kit.createBalloon(color, size, 'pearl');
    this.skin = kit.latex(color, 'pearl');
    this.skin.emissive.setHex(color);
    this.skin.emissiveIntensity = 0;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRING_POINTS * 3), 3));
    this.line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xf3ead8 }));
    this.line.frustumCulled = false;
    this.group.add(this.balloon, this.line);
  }

  public placeAt(position: THREE.Vector3): void {
    this.position.copy(position);
    this.previous.copy(position);
    this.velocity.set(0, 0, 0);
    this.points.forEach((point, i) => point.set(position.x, position.y + KNOT_OFFSET * this.size - i * STRING_SPACING, position.z));
  }

  public carryBy(offset: THREE.Vector3): void {
    this.position.add(offset);
    this.previous.add(offset);
    this.points.forEach((point) => point.add(offset));
  }

  public update(target: THREE.Vector3, sharpness: number, dt: number, glow: number): void {
    this.position.lerp(target, 1 - Math.exp(-dt * sharpness));
    if (dt > 0) {
      const speed = this.previous.sub(this.position).multiplyScalar(-1 / dt);
      this.velocity.lerp(speed, Math.min(1, dt * 6));
    }
    this.previous.copy(this.position);
    const leanBy = (speed: number) => THREE.MathUtils.clamp(speed * LEAN_PER_SPEED, -MAX_LEAN, MAX_LEAN);
    this.lean.set(leanBy(this.velocity.z), 0, -leanBy(this.velocity.x));
    this.balloon.rotation.copy(this.lean);
    this.balloon.position.copy(this.position);
    this.skin.emissiveIntensity = glow * 0.45;
    this.trailString(dt);
  }

  private trailString(dt: number): void {
    this.points[0].set(0, KNOT_OFFSET * this.size, 0).applyEuler(this.lean).add(this.position);
    const follow = 1 - Math.exp(-dt * 14);
    const attribute = this.line.geometry.attributes.position as THREE.BufferAttribute;
    this.points.forEach((point, i) => {
      if (i > 0) {
        const above = this.points[i - 1];
        point.x += (above.x - point.x) * follow;
        point.z += (above.z - point.z) * follow;
        point.y = above.y - STRING_SPACING;
      }
      attribute.setXYZ(i, point.x, point.y, point.z);
    });
    attribute.needsUpdate = true;
  }
}
