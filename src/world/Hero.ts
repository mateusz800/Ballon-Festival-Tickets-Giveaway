import * as THREE from 'three';
import { BalloonKit, PALETTE } from './Balloons';
import { Companion } from './Companion';
import { Formation } from './Formation';
import { Body, PhysicsWorld, Rope } from './Physics';

const RING = 5;
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpVel = new THREE.Vector3();
const yAxis = new THREE.Vector3(0, 1, 0);

const FRIEND_CLEARANCE = 0.34;
const PARTY_SHARPNESS = 4;
const GATHER_SHARPNESS = 2.4;

const INNER_LIGHT = 0xff9a1f;

export class Hero {
  public readonly group = new THREE.Group();
  public readonly balloon: THREE.Group;
  public readonly body: Body;
  public readonly target = new THREE.Vector3();
  public readonly glow: THREE.PointLight;
  public pinned = true;
  public size = 0.3;
  private readonly rope: Rope;
  private readonly stringMesh: THREE.Mesh;
  private readonly stringPositions: Float32Array;
  private tilt = new THREE.Quaternion();
  private knotWorld = new THREE.Vector3();
  private spin = 0;
  private party: Companion[] = [];
  private gathering: THREE.Vector3[] | null = null;
  public lying = 1;
  private readonly skin: THREE.MeshPhysicalMaterial;

  constructor(kit: BalloonKit, private readonly physics: PhysicsWorld, private readonly formation: Formation) {
    this.balloon = kit.createBalloon(PALETTE.gold, 1, 'pearl');
    this.skin = kit.latex(PALETTE.gold, 'pearl');
    this.skin.emissive.setHex(INNER_LIGHT);
    this.skin.emissiveIntensity = 0;
    this.balloon.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
      }
    });
    this.group.add(this.balloon);
    this.glow = new THREE.PointLight(0xffc25a, 0, 4, 1.6);
    this.balloon.add(this.glow);

    this.body = physics.createBody({
      position: new THREE.Vector3(0.4, 1.0, -1.4),
      radius: 0.3,
      mass: 0.6,
      lift: 9.81,
      drag: 2.4,
      restitution: 0.55,
      targetStiffness: 9,
    });
    this.body.target = this.target;

    this.rope = new Rope(18, 0.065, this.body.position, 0.5);
    const segments = this.rope.points.length;
    this.stringPositions = new Float32Array(segments * RING * 3);
    const indices: number[] = [];
    for (let i = 0; i < segments - 1; i++) {
      for (let k = 0; k < RING; k++) {
        const a = i * RING + k;
        const b = i * RING + ((k + 1) % RING);
        const c = (i + 1) * RING + k;
        const d = (i + 1) * RING + ((k + 1) % RING);
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.stringPositions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(indices);
    this.stringMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.7 }));
    this.stringMesh.frustumCulled = false;
    this.stringMesh.castShadow = true;
    this.group.add(this.stringMesh);
  }

  public carryBy(offset: THREE.Vector3): void {
    if (this.pinned) return;
    this.body.position.add(offset);
    this.rope.translate(offset);
    this.party.forEach((friend) => friend.carryBy(offset));
  }

  public welcome(friend: Companion): void {
    if (this.party.includes(friend)) return;
    this.group.add(friend.group);
    this.party.push(friend);
  }

  public get friends(): number {
    return this.party.length;
  }

  public farewell(): void {
    this.party = [];
    this.gathering = null;
  }

  public gatherAt(places: THREE.Vector3[] | null): void {
    this.gathering = places;
  }

  private partyPlace(index: number, wallTime: number): THREE.Vector3 {
    const bob = Math.sin(wallTime * 1.7 + index * 2.1) * 0.06;
    if (this.gathering) return tmpA.copy(this.gathering[index]).setY(this.gathering[index].y + bob);
    const place = this.formation.friendPlace(index, this.body.position, bob, tmpA);
    this.physics.pushPointOut(place, FRIEND_CLEARANCE);
    return place;
  }

  private updateParty(dt: number, wallTime: number, glowAmount: number): void {
    const sharpness = this.gathering ? GATHER_SHARPNESS : PARTY_SHARPNESS;
    this.party.forEach((friend, i) => friend.update(this.partyPlace(i, wallTime), sharpness, dt, glowAmount));
  }

  public placeAt(position: THREE.Vector3): void {
    this.body.position.copy(position);
    this.body.velocity.set(0, 0, 0);
    this.target.copy(position);
    this.rope.teleport(position);
    this.party.forEach((friend, i) => friend.placeAt(this.partyPlace(i, 0)));
  }

  public update(dt: number, wallTime: number, glowAmount: number): void {
    this.body.radius = this.size * 0.86;
    if (this.pinned) {
      this.body.alive = false;
      this.body.position.copy(this.target);
      this.body.velocity.set(0, 0, 0);
    } else {
      this.body.alive = true;
    }

    tmpVel.copy(this.body.velocity);
    const lean = new THREE.Vector3(tmpVel.x * 0.12, 1, tmpVel.z * 0.12).normalize();
    this.tilt.setFromUnitVectors(yAxis, lean);
    this.spin += dt * (0.25 + tmpVel.length() * 0.2);
    const spinQ = new THREE.Quaternion().setFromAxisAngle(yAxis, Math.sin(this.spin) * 0.6);
    const lieQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -this.lying * 1.35);
    const desired = this.tilt.clone().multiply(spinQ).multiply(lieQ);
    if (this.pinned) this.balloon.quaternion.copy(desired);
    else this.balloon.quaternion.slerp(desired, Math.min(1, dt * 5));
    const breathe = 1 + Math.sin(wallTime * 2.1) * 0.012;
    this.balloon.scale.setScalar(this.size * breathe);
    this.balloon.position.copy(this.body.position);
    this.balloon.updateMatrixWorld();
    this.knotWorld.set(0, -1.22, 0).applyMatrix4(this.balloon.matrixWorld);
    this.rope.segmentLength = 0.065 * Math.max(0.35, this.size / 0.3);
    this.rope.step(dt, this.knotWorld, null, this.physics, 0.01);
    this.glow.intensity = glowAmount * 0.9;
    this.skin.emissiveIntensity = this.pinned ? 0 : glowAmount * 0.55;
    this.updateParty(dt, wallTime, glowAmount);
    this.writeString();
  }

  private writeString(): void {
    const pts = this.rope.points;
    const radius = 0.0045;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const prev = pts[Math.max(0, i - 1)];
      tmpA.subVectors(next, prev).normalize();
      tmpB.set(1, 0, 0);
      if (Math.abs(tmpA.dot(tmpB)) > 0.9) tmpB.set(0, 0, 1);
      tmpC.crossVectors(tmpA, tmpB).normalize();
      tmpB.crossVectors(tmpC, tmpA).normalize();
      for (let k = 0; k < RING; k++) {
        const a = (k / RING) * Math.PI * 2;
        const o = (i * RING + k) * 3;
        this.stringPositions[o] = p.x + (tmpB.x * Math.cos(a) + tmpC.x * Math.sin(a)) * radius;
        this.stringPositions[o + 1] = p.y + (tmpB.y * Math.cos(a) + tmpC.y * Math.sin(a)) * radius;
        this.stringPositions[o + 2] = p.z + (tmpB.z * Math.cos(a) + tmpC.z * Math.sin(a)) * radius;
      }
    }
    const geo = this.stringMesh.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }

  public get position(): THREE.Vector3 {
    return this.body.position;
  }

  public getHitTargets(): THREE.Object3D[] {
    return [this.balloon];
  }
}
