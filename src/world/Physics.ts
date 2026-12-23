import * as THREE from 'three';
import { WORLD, groundAt } from './Layout';
import { noise2 } from './util/math';

export interface SphereCollider {
  kind: 'sphere';
  center: THREE.Vector3;
  radius: number;
}

export interface CapsuleCollider {
  kind: 'capsule';
  a: THREE.Vector3;
  b: THREE.Vector3;
  radius: number;
}

export interface BoxCollider {
  kind: 'box';
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export type StaticCollider = SphereCollider | CapsuleCollider | BoxCollider;

export interface Body {
  uid: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  mass: number;
  lift: number;
  drag: number;
  restitution: number;
  floats: boolean;
  alive: boolean;
  tether: { anchor: THREE.Vector3; length: number } | null;
  target: THREE.Vector3 | null;
  targetStiffness: number;
  collidesWithBodies: boolean;
}

const CELL = 8;
let nextBodyUid = 1;
const tmpClosest = new THREE.Vector3();
const tmpDelta = new THREE.Vector3();
const tmpSeg = new THREE.Vector3();
const tmpWind = new THREE.Vector3();
const tmpProbe = new THREE.Vector3();

function cellKey(ix: number, iz: number): number {
  return (ix + 1000) * 4096 + (iz + 1000);
}

export class PhysicsWorld {
  public readonly bodies: Body[] = [];
  private staticGrid = new Map<number, StaticCollider[]>();
  private bodyGrid = new Map<number, Body[]>();
  public windStrength = 0.4;
  public windDirection = new THREE.Vector3(0.3, 0, -1).normalize();
  public gustiness = 0.3;
  private time = 0;

  public addStatic(collider: StaticCollider): StaticCollider {
    const box = this.colliderBounds(collider);
    const minX = Math.floor(box.min.x / CELL);
    const maxX = Math.floor(box.max.x / CELL);
    const minZ = Math.floor(box.min.z / CELL);
    const maxZ = Math.floor(box.max.z / CELL);
    for (let ix = minX; ix <= maxX; ix++) {
      for (let iz = minZ; iz <= maxZ; iz++) {
        const key = cellKey(ix, iz);
        let list = this.staticGrid.get(key);
        if (!list) {
          list = [];
          this.staticGrid.set(key, list);
        }
        list.push(collider);
      }
    }
    return collider;
  }

  public addSphere(center: THREE.Vector3, radius: number): SphereCollider {
    return this.addStatic({ kind: 'sphere', center: center.clone(), radius }) as SphereCollider;
  }

  public addCapsule(a: THREE.Vector3, b: THREE.Vector3, radius: number): CapsuleCollider {
    return this.addStatic({ kind: 'capsule', a: a.clone(), b: b.clone(), radius }) as CapsuleCollider;
  }

  public addBox(min: THREE.Vector3, max: THREE.Vector3): BoxCollider {
    return this.addStatic({ kind: 'box', min: min.clone(), max: max.clone() }) as BoxCollider;
  }

  public addObjectColliders(object: THREE.Object3D, radiusScale = 0.92): void {
    object.updateWorldMatrix(true, true);
    const sphere = new THREE.Sphere();
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.noCollide) return;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      if (mesh.userData.capsule) {
        const { a, b, radius } = mesh.userData.capsule as { a: THREE.Vector3; b: THREE.Vector3; radius: number };
        const crossScale = new THREE.Vector3().setFromMatrixColumn(mesh.matrixWorld, 0).length();
        this.addCapsule(a.clone().applyMatrix4(mesh.matrixWorld), b.clone().applyMatrix4(mesh.matrixWorld), radius * crossScale * radiusScale);
      } else {
        this.addSphere(sphere.center, sphere.radius * radiusScale);
      }
    });
  }

  public createBody(options: Partial<Omit<Body, 'uid'>> & { position: THREE.Vector3; radius: number }): Body {
    const body: Body = {
      velocity: new THREE.Vector3(),
      mass: 1,
      lift: 0,
      drag: 1.2,
      restitution: 0.35,
      floats: false,
      alive: true,
      tether: null,
      target: null,
      targetStiffness: 0,
      collidesWithBodies: true,
      ...options,
      uid: nextBodyUid++,
      position: options.position.clone(),
    };
    this.bodies.push(body);
    return body;
  }

  public removeBody(body: Body): void {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  public windAt(position: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const gust = 0.6 + noise2(position.x * 0.05 + this.time * 0.4, position.z * 0.05) * this.gustiness + Math.sin(this.time * 0.7) * 0.2;
    out.copy(this.windDirection).multiplyScalar(this.windStrength * gust);
    out.x += noise2(position.z * 0.1, this.time * 0.9) * this.windStrength * 0.6;
    out.y += noise2(position.x * 0.1, this.time * 0.8 + 3) * this.windStrength * 0.3;
    return out;
  }

  public step(dt: number): void {
    if (dt <= 0) return;
    this.time += dt;
    const substeps = dt > 0.02 ? 2 : 1;
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.integrate(h);
      this.rebuildBodyGrid();
      this.solveBodyContacts();
      for (const body of this.bodies) {
        if (body.alive) this.solveStatic(body);
      }
    }
  }

  private integrate(h: number): void {
    for (const body of this.bodies) {
      if (!body.alive) continue;
      const v = body.velocity;
      v.y += (-9.81 + body.lift) * h;
      this.windAt(body.position, tmpWind);
      v.x += (tmpWind.x - v.x) * body.drag * h;
      v.y += (tmpWind.y - v.y) * body.drag * 0.6 * h;
      v.z += (tmpWind.z - v.z) * body.drag * h;
      if (body.target) {
        tmpDelta.subVectors(body.target, body.position);
        v.addScaledVector(tmpDelta, body.targetStiffness * h);
        v.multiplyScalar(Math.max(0, 1 - h * Math.sqrt(body.targetStiffness) * 0.9));
      }
      if (body.floats) {
        const depth = WORLD.waterLevel - (body.position.y - body.radius * 0.35);
        if (depth > 0) {
          v.y += Math.min(depth, body.radius) * 38 * h;
          v.multiplyScalar(1 - 2.2 * h);
        }
      }
      body.position.addScaledVector(v, h);
      if (body.tether) {
        tmpDelta.subVectors(body.position, body.tether.anchor);
        const len = tmpDelta.length();
        if (len > body.tether.length) {
          tmpDelta.multiplyScalar(1 / len);
          body.position.copy(body.tether.anchor).addScaledVector(tmpDelta, body.tether.length);
          const radial = v.dot(tmpDelta);
          if (radial > 0) v.addScaledVector(tmpDelta, -radial);
        }
      }
    }
  }

  private rebuildBodyGrid(): void {
    this.bodyGrid.forEach((list) => (list.length = 0));
    for (const body of this.bodies) {
      if (!body.alive || !body.collidesWithBodies) continue;
      const key = cellKey(Math.floor(body.position.x / 2), Math.floor(body.position.z / 2));
      let list = this.bodyGrid.get(key);
      if (!list) {
        list = [];
        this.bodyGrid.set(key, list);
      }
      list.push(body);
    }
  }

  private solveBodyContacts(): void {
    for (const a of this.bodies) {
      if (!a.alive || !a.collidesWithBodies) continue;
      const cx = Math.floor(a.position.x / 2);
      const cz = Math.floor(a.position.z / 2);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = this.bodyGrid.get(cellKey(cx + ox, cz + oz));
          if (!list) continue;
          for (const b of list) {
            if (b.uid <= a.uid) continue;
            tmpDelta.subVectors(b.position, a.position);
            const minDist = a.radius + b.radius;
            const d2 = tmpDelta.lengthSq();
            if (d2 >= minDist * minDist || d2 < 1e-10) continue;
            const d = Math.sqrt(d2);
            tmpDelta.multiplyScalar(1 / d);
            const overlap = minDist - d;
            const total = a.mass + b.mass;
            a.position.addScaledVector(tmpDelta, -overlap * (b.mass / total));
            b.position.addScaledVector(tmpDelta, overlap * (a.mass / total));
            const relative = tmpSeg.subVectors(b.velocity, a.velocity).dot(tmpDelta);
            if (relative < 0) {
              const e = Math.min(a.restitution, b.restitution);
              const impulse = (-(1 + e) * relative) / (1 / a.mass + 1 / b.mass);
              a.velocity.addScaledVector(tmpDelta, -impulse / a.mass);
              b.velocity.addScaledVector(tmpDelta, impulse / b.mass);
            }
          }
        }
      }
    }
  }

  public solveStatic(body: Body): boolean {
    let hit = false;
    const floor = groundAt(body.position.x, body.position.y, body.position.z);
    if (body.position.y - body.radius < floor) {
      body.position.y = floor + body.radius;
      if (body.velocity.y < 0) body.velocity.y *= -body.restitution;
      body.velocity.x *= 0.92;
      body.velocity.z *= 0.92;
      hit = true;
    }
    const list = this.staticGrid.get(cellKey(Math.floor(body.position.x / CELL), Math.floor(body.position.z / CELL)));
    if (!list) return hit;
    for (const collider of list) {
      if (this.pushOut(body.position, body.radius, collider, tmpDelta)) {
        const vn = body.velocity.dot(tmpDelta);
        if (vn < 0) body.velocity.addScaledVector(tmpDelta, -(1 + body.restitution) * vn);
        hit = true;
      }
    }
    return hit;
  }

  public isClear(point: THREE.Vector3, radius: number): boolean {
    if (point.y < groundAt(point.x, point.y, point.z) + radius) return false;
    const minX = Math.floor((point.x - radius) / CELL);
    const maxX = Math.floor((point.x + radius) / CELL);
    const minZ = Math.floor((point.z - radius) / CELL);
    const maxZ = Math.floor((point.z + radius) / CELL);
    for (let ix = minX; ix <= maxX; ix++) {
      for (let iz = minZ; iz <= maxZ; iz++) {
        const touching = this.staticGrid.get(cellKey(ix, iz))?.some((collider) => this.pushOut(tmpProbe.copy(point), radius, collider, tmpDelta));
        if (touching) return false;
      }
    }
    return true;
  }

  public pushPointOut(point: THREE.Vector3, radius: number): void {
    const list = this.staticGrid.get(cellKey(Math.floor(point.x / CELL), Math.floor(point.z / CELL)));
    if (list) {
      for (const collider of list) this.pushOut(point, radius, collider, tmpDelta);
    }
    const ground = groundAt(point.x, point.y, point.z);
    if (point.y < ground + radius) point.y = ground + radius;
  }

  private pushOut(point: THREE.Vector3, radius: number, collider: StaticCollider, outNormal: THREE.Vector3): boolean {
    if (collider.kind === 'box') {
      tmpClosest.copy(point).clamp(collider.min, collider.max);
      outNormal.subVectors(point, tmpClosest);
      const d2 = outNormal.lengthSq();
      if (d2 > radius * radius) return false;
      if (d2 < 1e-10) {
        const dxMin = point.x - collider.min.x;
        const dxMax = collider.max.x - point.x;
        const dyMax = collider.max.y - point.y;
        const dzMin = point.z - collider.min.z;
        const dzMax = collider.max.z - point.z;
        const m = Math.min(dxMin, dxMax, dyMax, dzMin, dzMax);
        outNormal.set(0, 0, 0);
        if (m === dxMin) outNormal.x = -1;
        else if (m === dxMax) outNormal.x = 1;
        else if (m === dyMax) outNormal.y = 1;
        else if (m === dzMin) outNormal.z = -1;
        else outNormal.z = 1;
        point.addScaledVector(outNormal, m + radius);
        return true;
      }
      const d = Math.sqrt(d2);
      outNormal.multiplyScalar(1 / d);
      point.addScaledVector(outNormal, radius - d);
      return true;
    }
    if (collider.kind === 'sphere') {
      tmpClosest.copy(collider.center);
    } else {
      tmpSeg.subVectors(collider.b, collider.a);
      const t = THREE.MathUtils.clamp(tmpDelta.subVectors(point, collider.a).dot(tmpSeg) / Math.max(1e-6, tmpSeg.lengthSq()), 0, 1);
      tmpClosest.copy(collider.a).addScaledVector(tmpSeg, t);
    }
    outNormal.subVectors(point, tmpClosest);
    const minDist = radius + collider.radius;
    const d2 = outNormal.lengthSq();
    if (d2 >= minDist * minDist) return false;
    const d = Math.sqrt(d2);
    if (d < 1e-6) outNormal.set(0, 1, 0);
    else outNormal.multiplyScalar(1 / d);
    point.addScaledVector(outNormal, minDist - d);
    return true;
  }

  private colliderBounds(collider: StaticCollider): THREE.Box3 {
    const box = new THREE.Box3();
    if (collider.kind === 'box') {
      box.set(collider.min, collider.max);
    } else if (collider.kind === 'sphere') {
      box.setFromCenterAndSize(collider.center, new THREE.Vector3().setScalar(collider.radius * 2));
    } else {
      box.setFromPoints([collider.a, collider.b]).expandByScalar(collider.radius);
    }
    return box.expandByScalar(1.5);
  }

  public reset(): void {
    this.time = 0;
  }
}

export class Rope {
  public readonly points: THREE.Vector3[] = [];
  private previous: THREE.Vector3[] = [];
  public pinnedStart = true;
  public pinnedEnd = false;

  constructor(
    count: number,
    public segmentLength: number,
    start: THREE.Vector3,
    private readonly gravity = 1
  ) {
    for (let i = 0; i < count; i++) {
      const p = start.clone();
      p.y -= i * segmentLength;
      this.points.push(p);
      this.previous.push(p.clone());
    }
  }

  public teleport(start: THREE.Vector3): void {
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].copy(start);
      this.points[i].y -= i * this.segmentLength;
      this.previous[i].copy(this.points[i]);
    }
  }

  public translate(offset: THREE.Vector3): void {
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].add(offset);
      this.previous[i].add(offset);
    }
  }

  public step(dt: number, start: THREE.Vector3, end: THREE.Vector3 | null, physics: PhysicsWorld | null, collideRadius = 0.02): void {
    if (dt <= 0) return;
    const damping = 0.985;
    const g = -9.81 * this.gravity * dt * dt;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      const prev = this.previous[i];
      const vx = (p.x - prev.x) * damping;
      const vy = (p.y - prev.y) * damping;
      const vz = (p.z - prev.z) * damping;
      prev.copy(p);
      p.x += vx;
      p.y += vy + g;
      p.z += vz;
      if (physics) {
        physics.windAt(p, tmpWind);
        p.addScaledVector(tmpWind, dt * dt * 3);
      }
    }
    const last = this.points.length - 1;
    for (let iter = 0; iter < 8; iter++) {
      if (this.pinnedStart) this.points[0].copy(start);
      if (this.pinnedEnd && end) this.points[last].copy(end);
      for (let i = 0; i < last; i++) {
        const a = this.points[i];
        const b = this.points[i + 1];
        tmpDelta.subVectors(b, a);
        const d = tmpDelta.length() || 1e-6;
        const diff = (d - this.segmentLength) / d;
        const aFixed = i === 0 && this.pinnedStart;
        const bFixed = i + 1 === last && this.pinnedEnd && end !== null;
        if (aFixed && bFixed) continue;
        if (aFixed) b.addScaledVector(tmpDelta, -diff);
        else if (bFixed) a.addScaledVector(tmpDelta, diff);
        else {
          a.addScaledVector(tmpDelta, diff * 0.5);
          b.addScaledVector(tmpDelta, -diff * 0.5);
        }
      }
    }
    if (physics) {
      for (let i = 1; i < this.points.length; i++) {
        physics.pushPointOut(this.points[i], collideRadius);
      }
    }
  }
}
