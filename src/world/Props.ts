import * as THREE from 'three';
import { AudioEngine } from './Audio';
import { BalloonKit } from './Balloons';
import { heightAt } from './Layout';
import { GlowSource } from './Lights';
import { Particles } from './Particles';
import { Body, PhysicsWorld, Rope } from './Physics';
import { Textures } from './Textures';

const tmp = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);

export class BalloonBunch {
  public readonly group = new THREE.Group();
  public readonly balloons: THREE.Group[] = [];
  private bodies: Body[] = [];
  private ropes: Rope[] = [];
  private lines: THREE.LineSegments;
  private linePositions: Float32Array;
  private colors: number[];
  private startPositions: THREE.Vector3[] = [];
  private readonly anchor: THREE.Vector3;
  private popped: boolean[] = [];
  private knot = new THREE.Vector3();

  constructor(
    private readonly kit: BalloonKit,
    private readonly physics: PhysicsWorld,
    anchor: THREE.Vector3,
    colors: number[],
    private readonly length = 1.6,
    private readonly size = 0.3,
    withStake = true
  ) {
    this.anchor = anchor.clone();
    this.colors = colors;
    const segs = 9;
    colors.forEach((c, i) => {
      const balloon = kit.createBalloon(c, size * (0.92 + Math.random() * 0.16));
      const a = (i / colors.length) * Math.PI * 2;
      const start = this.anchor.clone().add(new THREE.Vector3(Math.cos(a) * 0.35, length * 0.92, Math.sin(a) * 0.35));
      balloon.position.copy(start);
      this.startPositions.push(start.clone());
      this.group.add(balloon);
      this.balloons.push(balloon);
      const body = physics.createBody({
        position: start,
        radius: size * 0.9,
        mass: 0.2,
        lift: 9.81 + 2.2,
        drag: 1.6,
        restitution: 0.4,
        tether: { anchor: this.anchor, length: length * (0.9 + Math.random() * 0.25) },
      });
      this.bodies.push(body);
      this.ropes.push(new Rope(segs, body.tether!.length / (segs - 1), this.anchor, 0.25));
      this.popped.push(false);
    });
    this.linePositions = new Float32Array(colors.length * (segs - 1) * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.linePositions, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(geo, kit.stringMaterial);
    this.lines.frustumCulled = false;
    this.group.add(this.lines);
    if (withStake) {
      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 })
      );
      stake.position.copy(this.anchor).add(new THREE.Vector3(0, -0.5, 0));
      stake.castShadow = true;
      this.group.add(stake);
    }
  }

  public update(dt: number): void {
    let k = 0;
    for (let i = 0; i < this.balloons.length; i++) {
      const body = this.bodies[i];
      const balloon = this.balloons[i];
      if (!this.popped[i]) {
        balloon.position.copy(body.position);
        tmp.subVectors(body.position, this.anchor).normalize();
        tmpQ.setFromUnitVectors(yAxis, tmp);
        balloon.quaternion.slerp(tmpQ, Math.min(1, dt * 4));
        balloon.updateMatrixWorld();
        this.knot.set(0, -1.2, 0).applyMatrix4(balloon.matrixWorld);
      }
      const rope = this.ropes[i];
      rope.pinnedEnd = !this.popped[i];
      rope.step(dt, this.anchor, this.knot, this.physics, 0.01);
      const pts = rope.points;
      for (let p = 0; p < pts.length - 1; p++) {
        this.linePositions.set([pts[p].x, pts[p].y, pts[p].z, pts[p + 1].x, pts[p + 1].y, pts[p + 1].z], k);
        k += 6;
      }
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }

  public indexOf(object: THREE.Object3D | null): number {
    let node: THREE.Object3D | null = object;
    while (node) {
      const i = this.balloons.indexOf(node as THREE.Group);
      if (i >= 0) return i;
      node = node.parent;
    }
    return -1;
  }

  public pop(index: number, particles: Particles, audio: AudioEngine): boolean {
    if (index < 0 || this.popped[index]) return false;
    this.popped[index] = true;
    const body = this.bodies[index];
    body.alive = false;
    this.balloons[index].visible = false;
    particles.shreds.emit(body.position, 14, [this.colors[index]], 3.5, { size: 0.09, life: 5, flutter: 0.15 });
    audio.pop(body.position, this.size / 0.3);
    return true;
  }

  public popTouched(object: THREE.Object3D | null, particles: Particles, audio: AudioEngine): boolean {
    return object ? this.pop(this.indexOf(object), particles, audio) : this.popNext(particles, audio);
  }

  public popNext(particles: Particles, audio: AudioEngine): boolean {
    const i = this.popped.findIndex((p) => !p);
    return this.pop(i, particles, audio);
  }

  public aliveTargets(): THREE.Object3D[] {
    return this.balloons.filter((_, i) => !this.popped[i]);
  }

  public get remaining(): number {
    return this.popped.filter((p) => !p).length;
  }

  public reset(): void {
    this.balloons.forEach((b, i) => {
      b.visible = true;
      this.popped[i] = false;
      const body = this.bodies[i];
      body.alive = true;
      body.position.copy(this.startPositions[i]);
      body.velocity.set(0, 0, 0);
      this.ropes[i].teleport(this.anchor);
    });
  }
}

export class FloatingBalloons {
  public readonly mesh: THREE.InstancedMesh;
  private bodies: Body[] = [];
  private homes: THREE.Vector3[] = [];
  private colors: number[] = [];
  private active: boolean[] = [];
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();
  public released = false;

  constructor(
    kit: BalloonKit,
    private readonly physics: PhysicsWorld,
    homes: THREE.Vector3[],
    palette: number[],
    private readonly size = 0.32,
    startActive = true
  ) {
    this.mesh = kit.createInstancedBalloons(homes.length, false);
    this.mesh.frustumCulled = false;
    homes.forEach((h, i) => {
      const c = palette[i % palette.length];
      this.colors.push(c);
      this.homes.push(h.clone());
      this.mesh.setColorAt(i, this.color.setHex(c));
      this.bodies.push(
        physics.createBody({
          position: h,
          radius: size * 0.88,
          mass: 0.2,
          lift: 9.81,
          drag: 1.4,
          restitution: 0.45,
          alive: startActive,
          target: h.clone(),
          targetStiffness: 1.2,
        })
      );
      this.active.push(startActive);
    });
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.sync(0);
  }

  public release(origin: THREE.Vector3 | null): void {
    this.released = true;
    this.bodies.forEach((b, i) => {
      if (origin) {
        b.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2));
        b.velocity.set((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6);
        b.alive = true;
        this.active[i] = true;
      }
      b.target = null;
      b.lift = 9.81 + 1.8 + Math.random() * 1.5;
    });
  }

  public sync(time: number): void {
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!this.active[i]) {
        this.dummy.scale.setScalar(0);
      } else {
        if (b.target && !this.released) {
          b.target.copy(this.homes[i]);
          b.target.y += Math.sin(time * 0.8 + i) * 0.25;
        }
        this.dummy.position.copy(b.position);
        tmp.copy(b.velocity).multiplyScalar(0.08);
        tmp.y = 1;
        this.dummy.quaternion.setFromUnitVectors(yAxis, tmp.normalize());
        this.dummy.scale.setScalar(this.size);
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  public pop(instanceId: number, particles: Particles, audio: AudioEngine, confetti = false): boolean {
    if (instanceId < 0 || !this.active[instanceId]) return false;
    this.active[instanceId] = false;
    const b = this.bodies[instanceId];
    b.alive = false;
    particles.shreds.emit(b.position, 12, [this.colors[instanceId]], 3.5, { size: 0.09, life: 5 });
    if (confetti) particles.confetti.emit(b.position, 40, [0xf6c95b, 0xff5d8f, 0x4fb3e8, 0x9bc53d, 0xffffff], 3, { size: 0.06, life: 6, flutter: 0.85 });
    audio.pop(b.position);
    return true;
  }

  public nearestAhead(camera: THREE.Camera): THREE.Vector3 | null {
    const index = this.nearestIndexAhead(camera);
    return index < 0 ? null : this.bodies[index].position;
  }

  public nearestIndexAhead(camera: THREE.Camera): number {
    camera.getWorldDirection(tmp);
    let nearest = -1;
    let best = Infinity;
    this.bodies.forEach((body, i) => {
      if (!this.active[i]) return;
      const dx = body.position.x - camera.position.x;
      const dy = body.position.y - camera.position.y;
      const dz = body.position.z - camera.position.z;
      const ahead = dx * tmp.x + dy * tmp.y + dz * tmp.z;
      const distance = Math.hypot(dx, dy, dz);
      if (ahead < distance * 0.85 || distance < 2.5 || distance >= best) return;
      best = distance;
      nearest = i;
    });
    return nearest;
  }

  public reset(startActive: boolean): void {
    this.released = false;
    this.bodies.forEach((b, i) => {
      b.position.copy(this.homes[i]);
      b.velocity.set(0, 0, 0);
      b.alive = startActive;
      b.lift = 9.81;
      b.target = this.homes[i].clone();
      this.active[i] = startActive;
    });
    this.sync(0);
  }
}

export class HotAirBalloon {
  public readonly group = new THREE.Group();
  private flame: THREE.Sprite;
  private light: GlowSource | null;
  private burnTimer = Math.random() * 3;
  public burning = 0;

  constructor(kit: BalloonKit, palette: number[], glow: THREE.Texture, withLight: boolean) {
    const geo = kit.colorizeHotAir(kit.hotAirGeometry, palette);
    const envelope = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: 0xff8a3a, emissiveIntensity: 0 })
    );
    envelope.scale.setScalar(4.2);
    envelope.position.y = 6.2;
    envelope.castShadow = true;
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 })
    );
    basket.position.y = 0.5;
    basket.castShadow = true;
    const ropes = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.6, 1, -0.6), new THREE.Vector3(-0.95, 2.0, -0.95),
        new THREE.Vector3(0.6, 1, -0.6), new THREE.Vector3(0.95, 2.0, -0.95),
        new THREE.Vector3(-0.6, 1, 0.6), new THREE.Vector3(-0.95, 2.0, 0.95),
        new THREE.Vector3(0.6, 1, 0.6), new THREE.Vector3(0.95, 2.0, 0.95),
      ]),
      new THREE.LineBasicMaterial({ color: 0x3a2a1a })
    );
    this.flame = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.flame.position.y = 1.9;
    this.flame.scale.setScalar(0.1);
    this.group.add(envelope, basket, ropes, this.flame);
    this.light = withLight ? new GlowSource(0xff9a40, 0, 16, 1.8) : null;
    if (this.light) {
      this.light.position.y = 2.6;
      this.group.add(this.light);
    }
    this.group.userData.envelope = envelope;
  }

  public update(dt: number, time: number, audio: AudioEngine | null): void {
    this.burnTimer -= dt;
    if (this.burnTimer <= 0) {
      this.burnTimer = 2.5 + Math.random() * 4;
      this.burning = 1.4;
      if (audio) audio.burner(this.group.position.clone().add(new THREE.Vector3(0, 2, 0)));
    }
    this.burning = Math.max(0, this.burning - dt);
    const on = this.burning > 0 ? 1 : 0;
    const flicker = on * (0.8 + Math.sin(time * 40) * 0.2);
    this.flame.scale.setScalar(0.2 + flicker * 1.6);
    (this.flame.material as THREE.SpriteMaterial).opacity = 0.3 + flicker * 0.7;
    const envelope = this.group.userData.envelope as THREE.Mesh;
    (envelope.material as THREE.MeshStandardMaterial).emissiveIntensity = flicker * 0.18;
    if (this.light) this.light.intensity = flicker * 30;
  }
}

const TICKET_DELAY = 0.7;
const TICKET_STAGGER = 0.35;
const TICKET_FLIGHT = 1.3;

export class TreasureChest {
  public readonly group = new THREE.Group();
  public readonly lid = new THREE.Group();
  private readonly tickets: THREE.Mesh[];
  public readonly glow: GlowSource;
  public readonly hitbox: THREE.Mesh;
  private openAmount = 0;
  private flight = 0;
  public opening = false;

  constructor(textures: Textures, private readonly ticketPlaces: THREE.Vector3[]) {
    const wood = new THREE.MeshStandardMaterial({ normalMap: textures.woodNormal, roughness: 0.5, color: 0xffca30 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.3, roughness: 0.32 });
    const inner = new THREE.MeshStandardMaterial({ color: 0x5a1020, roughness: 0.9 });
    const w = 1.5;
    const h = 0.75;
    const d = 0.95;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    const lining = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.1), inner);
    lining.position.y = h - 0.05;
    this.group.add(base, lining);
    [-0.55, 0.55].forEach((x) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.02, d + 0.03), metal);
      band.position.set(x, h / 2, 0);
      band.castShadow = true;
      this.group.add(band);
    });
    this.lid.position.set(0, h, -d / 2);
    const lidShape = new THREE.CylinderGeometry(d / 2, d / 2, w, 24, 1, false, 0, Math.PI);
    lidShape.rotateZ(Math.PI / 2);
    lidShape.rotateX(Math.PI / 2);
    const lidMesh = new THREE.Mesh(lidShape, wood);
    lidMesh.rotation.x = -Math.PI / 2;
    lidMesh.position.set(0, 0, d / 2);
    lidMesh.castShadow = true;
    this.lid.add(lidMesh);
    [-0.55, 0.55].forEach((x) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(d / 2 + 0.01, 0.035, 6, 20, Math.PI), metal);
      band.rotation.y = Math.PI / 2;
      band.position.set(x, 0, d / 2);
      this.lid.add(band);
    });
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.06), metal);
    lock.position.set(0, -0.02, d + 0.01);
    this.lid.add(lock);
    this.group.add(this.lid);
    const ticketGeometry = new THREE.PlaneGeometry(0.82, 0.41);
    const ticketMaterial = new THREE.MeshStandardMaterial({ map: textures.ticket, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide, emissive: 0xffc860, emissiveIntensity: 0.25, emissiveMap: textures.ticket });
    this.tickets = ticketPlaces.map(() => new THREE.Mesh(ticketGeometry, ticketMaterial));
    this.tickets.forEach((ticket) => (ticket.visible = false));
    this.group.add(...this.tickets);
    this.glow = new GlowSource(0xffc46a, 0, 6, 1.5);
    this.glow.position.set(0, h + 0.3, 0.2);
    this.group.add(this.glow);
    this.hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 1.8), new THREE.MeshBasicMaterial({ visible: false }));
    this.hitbox.position.y = 0.8;
    this.group.add(this.hitbox);
  }

  public update(dt: number, time: number): void {
    if (this.opening) {
      this.openAmount = Math.min(1, this.openAmount + dt * 0.9);
    }
    const e = 1 - Math.pow(1 - this.openAmount, 3);
    this.lid.rotation.x = -e * 1.9;
    this.glow.intensity = this.opening ? 2 + e * 5 + Math.sin(time * 6) * 0.4 : 0.6 + Math.sin(time * 3) * 0.3;
    if (!this.opening) return;
    this.flight += dt;
    this.tickets.forEach((ticket, i) => {
      const progress = Math.min(1, Math.max(0, (this.flight - TICKET_DELAY - i * TICKET_STAGGER) / TICKET_FLIGHT));
      const eased = 1 - Math.pow(1 - progress, 3);
      const place = this.ticketPlaces[i];
      ticket.visible = progress > 0;
      ticket.position.set(place.x * eased, 0.65 + (place.y - 0.65) * eased + Math.sin(time * 1.7 + i * 2.1) * 0.05 * eased, place.z * eased);
      ticket.rotation.set((-Math.PI / 2) * (1 - eased), Math.sin(time * 1.2 + i) * 0.18 * eased, 0);
      ticket.scale.setScalar(0.5 + eased * 0.5);
    });
  }

  public reset(): void {
    this.opening = false;
    this.openAmount = 0;
    this.flight = 0;
    this.tickets.forEach((ticket) => (ticket.visible = false));
    this.lid.rotation.x = 0;
  }
}

export function createFence(from: THREE.Vector3, to: THREE.Vector3, physics: PhysicsWorld, textures: Textures): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: textures.wood, color: 0x9c8064, roughness: 0.92 });
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const posts = Math.max(2, Math.round(len / 2.2) + 1);
  const postGeo = new THREE.BoxGeometry(0.12, 1.15, 0.12);
  for (let i = 0; i < posts; i++) {
    const p = from.clone().lerp(to, i / (posts - 1));
    p.y = heightAt(p.x, p.z);
    const post = new THREE.Mesh(postGeo, mat);
    post.position.copy(p).add(new THREE.Vector3(0, 0.55, 0));
    post.rotation.y = Math.random() * 0.1;
    post.castShadow = true;
    group.add(post);
    physics.addCapsule(p, p.clone().add(new THREE.Vector3(0, 1.1, 0)), 0.1);
    if (i < posts - 1) {
      const q = from.clone().lerp(to, (i + 1) / (posts - 1));
      q.y = heightAt(q.x, q.z);
      [0.45, 0.85].forEach((hgt) => {
        const a = p.clone().add(new THREE.Vector3(0, hgt, 0));
        const b = q.clone().add(new THREE.Vector3(0, hgt, 0));
        const seg = new THREE.Vector3().subVectors(b, a);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, seg.length()), mat);
        rail.position.copy(a).add(b).multiplyScalar(0.5);
        rail.lookAt(b);
        rail.castShadow = true;
        group.add(rail);
      });
    }
  }
  return group;
}

export function createStringLights(points: THREE.Vector3[], sag: number, glow: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const wirePts: THREE.Vector3[] = [];
  const bulbs: THREE.Vector3[] = [];
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s];
    const b = points[s + 1];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      wirePts.push(p);
      if (i % 2 === 0 && i > 0 && i < n) bulbs.push(p.clone().add(new THREE.Vector3(0, -0.08, 0)));
    }
  }
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.LineBasicMaterial({ color: 0x1a1a1a }));
  group.add(wire);
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc56a, emissiveIntensity: 3 }),
    bulbs.length
  );
  const dummy = new THREE.Object3D();
  bulbs.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.updateMatrix();
    bulbMesh.setMatrixAt(i, dummy.matrix);
  });
  bulbMesh.computeBoundingSphere();
  group.add(bulbMesh);
  const halos = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(bulbs),
    new THREE.PointsMaterial({ map: glow, color: 0xffb65a, size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })
  );
  group.add(halos);
  return group;
}
