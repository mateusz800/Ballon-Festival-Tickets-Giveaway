import * as THREE from 'three';
import { createBird, createDog, createDuck } from '../Animals';
import { AutoReact, Chapter, WorldContext, runAutoReacts } from '../Context';
import { heightAt, pathX } from '../Layout';
import { GlowSource } from '../Lights';
import { BalloonMosaic } from '../Mosaic';
import { buildGate } from './gate';
import { createCat, createPony } from '../Wildlife';
import { hitProxy } from './helpers';

const BRICK = [0xa8472f, 0x8f3a26, 0xb85a3c];
const TIMBER = [0x3a2a20, 0x4a3426];
const EIFFEL = [0xf2b8c8, 0xe8a0b8, 0xf6d4de, 0xd9c2cf];
const STONE = [0xe8d8b0, 0xd8c49a, 0xcdb48a, 0xf0e4c4];
const TENEMENTS: Array<{ z: number; side: number; wall: number[]; trim: number }> = [
  { z: -71.5, side: 1, wall: [0xe8743b, 0xf08a52], trim: 0xffffff },
  { z: -75.6, side: 1, wall: [0x4fa3a5, 0x62b8b8], trim: 0xfff1c8 },
  { z: -79.7, side: 1, wall: [0xf2c14e, 0xf7d277], trim: 0xffffff },
  { z: -91.5, side: -1, wall: [0xd9577a, 0xe87a97], trim: 0xffffff },
  { z: -95.6, side: -1, wall: [0x5b7fc7, 0x7a9bdb], trim: 0xfff1c8 },
  { z: -99.7, side: -1, wall: [0x7fb069, 0x99c585], trim: 0xffffff },
];
const CAROUSEL_Z = -124;
const BIGBEN = [0xd9b36a, 0xc89b4e, 0xe6c88a];

function boxShell(m: BalloonMosaic, center: THREE.Vector3, size: THREE.Vector3, y0: number, r: number, colors: number[], top = false): void {
  const { x: sx, y: sy, z: sz } = size;
  const up = new THREE.Vector3(0, sy, 0);
  m.panel([center.x - sx / 2, y0, center.z + sz / 2], new THREE.Vector3(sx, 0, 0), up, r, colors, { scatter: true });
  m.panel([center.x + sx / 2, y0, center.z - sz / 2], new THREE.Vector3(-sx, 0, 0), up, r, colors, { scatter: true });
  m.panel([center.x + sx / 2, y0, center.z + sz / 2], new THREE.Vector3(0, 0, -sz), up, r, colors, { scatter: true });
  m.panel([center.x - sx / 2, y0, center.z - sz / 2], new THREE.Vector3(0, 0, sz), up, r, colors, { scatter: true });
  if (top) m.panel([center.x - sx / 2, y0 + sy, center.z + sz / 2], new THREE.Vector3(sx, 0, 0), new THREE.Vector3(0, 0, -sz), r, colors, { scatter: true });
}

function cylinderShell(m: BalloonMosaic, center: THREE.Vector3, rx: number, rz: number, y0: number, height: number, r: number, colors: number[], skip?: (u: number, v: number) => boolean): void {
  m.surface((u, v, out) => out.set(center.x + Math.cos(u * Math.PI * 2) * rx, y0 + v * height, center.z + Math.sin(u * Math.PI * 2) * rz), r, colors, {
    closedU: true,
    skip: skip ? (u, v) => skip(u, v) : undefined,
  });
}

export class City extends Chapter {
  private autos: AutoReact[] = [];
  private eiffelSparkle = 99;
  private eiffelBase = new THREE.Vector3();
  private clockHands: { minute: THREE.Group; hour: THREE.Group } | null = null;
  private bellTime = 99;
  private car = new THREE.Group();
  private carBounce = 99;
  private carLights: GlowSource[] = [];
  private ctx!: WorldContext;
  private readonly carousel = new THREE.Group();
  private carouselSpeed = 0.6;
  private ponies: THREE.Object3D[] = [];

  constructor() {
    super('city', -62, -134);
  }

  private finish(m: BalloonMosaic): THREE.Group {
    this.ctx.culler.add(m);
    return m.build();
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    buildGate(ctx, this.group, -66, {
      title: 'ARCHITEKTURA',
      pillar: [0xffca30, 0xffffff],
      arch: [0xffca30, 0xffffff, 0xff7fb5, 0x4fb3e8],
      letters: 0x141414,
      board: [0xffffff],
      textHeight: 0.62,
    });
    this.buildCrane();
    this.buildEiffel();
    this.buildBigBen();
    this.buildColosseum();
    this.buildCar();
    this.buildLamps();
    this.buildTenements();
    this.buildCarousel();
    this.buildStreetLife();

    this.autos = [
      { at: 26.4, done: false, fire: () => this.sparkleEiffel() },
      { at: 28.9, done: false, fire: () => this.ringBell() },
    ];
  }

  private buildTenements(): void {
    const ctx = this.ctx;
    const width = 3.7;
    TENEMENTS.forEach(({ z, side, wall, trim }, i) => {
      const height = 5.6 + (i % 3) * 0.8;
      const front = pathX(z) + side * 6.8;
      const ground = heightAt(front, z);
      const depth = side * 2.4;
      const m = new BalloonMosaic(ctx.kit, 'latex', 50);
      const facadeStart: THREE.Vector3Tuple = [front, ground, z + (side * -width) / 2];
      const along = new THREE.Vector3(0, 0, side * width);
      const isOpening = (u: number, v: number) => {
        const column = (u * 3) % 1;
        const row = (v * 3) % 1;
        return column > 0.28 && column < 0.72 && row > 0.3 && row < 0.8;
      };
      m.panel(facadeStart, along, new THREE.Vector3(0, height, 0), 0.19, wall, { scatter: true, skip: isOpening });
      for (let floor = 0; floor < 3; floor++) {
        for (let column = 0; column < 3; column++) {
          m.ball([front + side * 0.08, ground + ((floor + 0.55) / 3) * height, facadeStart[2] + along.z * ((column + 0.5) / 3)], 0.27, 0xffe6a0, { finish: 'glow', stretch: 1.5 });
        }
        m.line([front - side * 0.12, ground + ((floor + 1) / 3) * height, z - width / 2], [front - side * 0.12, ground + ((floor + 1) / 3) * height, z + width / 2], 0.13, trim);
      }
      const steps = 4;
      for (let step = 0; step < steps; step++) {
        const half = (width / 2) * (1 - (step + 1) / (steps + 0.6));
        const y = ground + height + 0.3 + step * 0.42;
        m.line([front, y, z - half], [front, y, z + half], 0.21, step % 2 ? [trim] : wall);
      }
      m.ball([front, ground + height + 0.45 + steps * 0.42, z], 0.26, 0xf2b230, { finish: 'chrome' });
      [-1, 1].forEach((end) => m.panel([front, ground, z + (end * width) / 2], new THREE.Vector3(depth, 0, 0), new THREE.Vector3(0, height, 0), 0.24, wall, { scatter: true }));
      this.group.add(this.finish(m));
      ctx.placement.reserve(front + depth / 2, z, 2.4);
      const nearEdge = Math.min(front, front + depth);
      ctx.physics.addBox(new THREE.Vector3(nearEdge, ground, z - width / 2), new THREE.Vector3(nearEdge + Math.abs(depth), ground + height, z + width / 2));
    });
  }

  private buildCarousel(): void {
    const ctx = this.ctx;
    const x = pathX(CAROUSEL_Z) - 5.6;
    const ground = heightAt(x, CAROUSEL_Z);
    this.carousel.position.set(x, ground, CAROUSEL_Z);
    this.group.add(this.carousel);
    const m = new BalloonMosaic(ctx.kit, 'pearl', 50);
    const radius = 2.7;
    m.sphere([0, 0.12, 0], radius, 0.26, [0xff8fab, 0xffffff], { squash: [1, 0.08, 1], minY: 0 });
    m.line([0, 0.2, 0], [0, 4.1, 0], 0.22, [0xffd23f, 0xffffff], { cluster: true });
    m.surface((u, v, out) => out.set(Math.cos(u * Math.PI * 2) * radius * 1.12 * (1 - v), 3.6 + v * 1.5, Math.sin(u * Math.PI * 2) * radius * 1.12 * (1 - v)), 0.24, (p) => (Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (Math.PI * 2)) * 12) % 2 ? 0xff4f7b : 0xffffff), { closedU: true });
    m.ring([0, 3.55, 0], radius * 1.12, new THREE.Vector3(0, 1, 0), 0.17, [0xffd23f, 0xfff1b8], { finish: 'glow' });
    m.ball([0, 5.3, 0], 0.32, 0xffd23f, { finish: 'chrome' });
    const coats: Array<[number, number]> = [
      [0xffffff, 0xff5d8f],
      [0xbfe3ff, 0x2364aa],
      [0xffe0a3, 0xe8743b],
      [0xe3ccff, 0x7b4ea3],
      [0xcdf5c9, 0x3a9d5d],
    ];
    coats.forEach(([coat, mane], i) => {
      const angle = (i / coats.length) * Math.PI * 2;
      const px = Math.cos(angle) * radius * 0.78;
      const pz = Math.sin(angle) * radius * 0.78;
      m.line([px, 0.3, pz], [px, 3.5, pz], 0.05, 0xffd23f);
      const pony = createPony(ctx.kit, coat, mane);
      pony.sculpture.bake();
      pony.root.position.set(px, 0.4, pz);
      pony.root.rotation.y = -angle - Math.PI / 2;
      pony.root.scale.setScalar(0.85);
      this.carousel.add(pony.root);
      this.ponies.push(pony.root);
    });
    this.carousel.add(this.finish(m));
    ctx.placement.reserve(x, CAROUSEL_Z, 3.6);
    ctx.physics.addCapsule(new THREE.Vector3(x, ground, CAROUSEL_Z), new THREE.Vector3(x, ground + 4, CAROUSEL_Z), 3);
    const hit = hitProxy(this.carousel, new THREE.CylinderGeometry(2.9, 2.9, 5, 10), new THREE.Vector3(0, 2.5, 0));
    ctx.interactions.add({
      id: 'carousel',
      from: 28.5,
      to: 36,
      hint: 'Rozkręć karuzelę',
      friend: true,
      targets: () => [hit],
      onTap: () => {
        this.carouselSpeed = 4;
        ctx.audio.chime(this.carousel.position, 4);
        window.setTimeout(() => ctx.audio.chime(this.carousel.position, 9), 220);
      },
      isDone: () => false,
    });
  }

  private buildStreetLife(): void {
    const ctx = this.ctx;
    const chase = (z: number) => [new THREE.Vector3(pathX(z) + 5.4, 0, z - 3.5), new THREE.Vector3(pathX(z) + 1, 0, z), new THREE.Vector3(pathX(z) - 3, 0, z + 0.5), new THREE.Vector3(pathX(z) - 9, 0, z - 3)];
    this.addCrossing(ctx, { id: 'street-cat', animal: createCat(ctx.kit, 0xf28c28), route: chase(-84.5), at: 24.0, duration: 3.4, gait: 'run', scale: 1.7, hint: 'Dotknij kota', onTap: (p) => ctx.audio.squeak(p, 0.22) });
    this.addCrossing(ctx, {
      id: 'street-dog',
      animal: createDog(ctx.kit, 0x4fb3e8),
      route: chase(-84.5),
      at: 24.7,
      duration: 3.4,
      gait: 'run',
      scale: 1.1,
      hint: 'Dotknij psa',
      onStart: (p) => ctx.audio.bark(p),
      onTap: (p) => ctx.audio.bark(p),
    });
    for (let i = 0; i < 5; i++) {
      this.addCrossing(ctx, {
        id: `duck-${i}`,
        animal: createDuck(ctx.kit),
        route: [new THREE.Vector3(pathX(-102) + 5, 0, -103), new THREE.Vector3(pathX(-102), 0, -101.5), new THREE.Vector3(pathX(-102) - 5, 0, -103)],
        at: 26.8 + i * 0.55,
        duration: 6,
        gait: 'waddle',
        scale: i === 0 ? 1.7 : 1.05,
        hint: i === 0 ? 'Dotknij kaczki' : undefined,
        onTap: (p) => ctx.audio.quack(p),
      });
    }
    for (let i = 0; i < 6; i++) {
      const start = new THREE.Vector3(pathX(-74) + (i - 2.5) * 0.7, 0.4, -74 - (i % 3) * 0.6);
      this.addCrossing(ctx, {
        id: `pigeon-${i}`,
        animal: createBird(ctx.kit, [0xc9ccd3, 0xffffff, 0x9aa7bd][i % 3]),
        route: [start, start.clone().add(new THREE.Vector3((i - 2.5) * 0.9, 3, -5)), start.clone().add(new THREE.Vector3((i - 2.5) * 3.5, 9, -18))],
        at: 22.2 + i * 0.08,
        duration: 3.6,
        gait: 'fly',
        scale: 1.3,
        onStart: i === 0 ? (p) => ctx.audio.whoosh(p, 0.15) : undefined,
        onTap: (p) => ctx.audio.chirp(p, 0.2),
      });
    }
  }

  private buildCrane(): void {
    const ctx = this.ctx;
    const z = -75;
    const cx = pathX(z) - 11;
    const ground = heightAt(cx, z);
    const m = new BalloonMosaic(ctx.kit, 'latex', 55);
    [-2.3, 2.3].forEach((dz) => {
      const c = new THREE.Vector3(cx, 0, z + dz);
      cylinderShell(m, c, 1.5, 1.5, ground, 7.2, 0.22, BRICK);
      m.ring([cx, ground + 7.3, z + dz], 1.55, new THREE.Vector3(0, 1, 0), 0.2, [0xf3eee4]);
      m.sphere([cx, ground + 7.6, z + dz], 1.2, 0.2, [0x3d5a40, 0x4b6b4e], { minY: 0 });
      ctx.physics.addCapsule(new THREE.Vector3(cx, ground, z + dz), new THREE.Vector3(cx, ground + 7.6, z + dz), 1.6);
    });
    const house = new THREE.Vector3(cx + 0.9, 0, z);
    boxShell(m, house, new THREE.Vector3(3.4, 6.2, 3.2), ground + 6.6, 0.22, TIMBER);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const y = ground + 12.8 + t * 2.4;
      const half = 1.9 * (1 - t);
      m.line([house.x - 1.7, y, z - half], [house.x - 1.7, y, z + half], 0.2, [0x2a1c14]);
      m.line([house.x + 1.7, y, z - half], [house.x + 1.7, y, z + half], 0.2, [0x2a1c14]);
    }
    m.line([house.x - 1.7, ground + 15.2, z], [house.x + 1.7, ground + 15.2, z], 0.2, [0x2a1c14]);
    for (let i = 0; i < 3; i++) {
      m.panel([house.x + 1.72, ground + 7.6 + i * 1.7, z - 0.4], new THREE.Vector3(0, 0, 0.8), new THREE.Vector3(0, 0.9, 0), 0.1, [0xffe6a0], { finish: 'glow' });
    }
    m.line([house.x + 1.8, ground + 13.5, z], [house.x + 5.2, ground + 12.6, z], 0.15, [0x2a1c14], { cluster: true });
    m.line([house.x + 5.2, ground + 12.6, z], [house.x + 5.2, ground + 7.5, z], 0.05, [0xd8d0c0]);
    m.sphere([house.x + 5.2, ground + 7.2, z], 0.35, 0.12, [0x8a5a2b]);
    ctx.physics.addBox(new THREE.Vector3(house.x - 1.8, ground + 6.5, z - 1.7), new THREE.Vector3(house.x + 1.8, ground + 15.4, z + 1.7));
    ctx.placement.reserve(cx, z, 5);
    this.group.add(this.finish(m));
  }

  private buildEiffel(): void {
    const ctx = this.ctx;
    const z = -95;
    const cx = pathX(z) + 15;
    const ground = heightAt(cx, z);
    this.eiffelBase.set(cx, ground, z);
    const height = 24;
    const m = new BalloonMosaic(ctx.kit, 'pearl', 70);
    const halfAt = (h: number) => 5.2 * Math.pow(1 - h / height, 1.9) + 0.45;
    const corners: Array<[number, number]> = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ];
    corners.forEach(([sx, sz]) => {
      const pts = Array.from({ length: 9 }, (_, i) => {
        const h = (i / 8) * (height - 2);
        const w = halfAt(h);
        return new THREE.Vector3(cx + sx * w, ground + h, z + sz * w);
      });
      m.curve(new THREE.CatmullRomCurve3(pts), (t) => 0.24 - t * 0.1, EIFFEL, { cluster: true });
    });
    const braceLevels = [2.2, 4.4, 8.5, 11, 15.5, 18.5];
    braceLevels.forEach((h, level) => {
      const w = halfAt(h);
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k];
        const [bx, bz] = corners[(k + 1) % 4];
        const hb = braceLevels[level + 1] ?? h + 2.4;
        const wb = halfAt(hb);
        m.line([cx + ax * w, ground + h, z + az * w], [cx + bx * wb, ground + hb, z + bz * wb], 0.1, [0xd9c2cf]);
        m.line([cx + bx * w, ground + h, z + bz * w], [cx + ax * wb, ground + hb, z + az * wb], 0.1, [0xd9c2cf]);
      }
    });
    [6.2, 13.2].forEach((h) => {
      const w = halfAt(h) + 0.4;
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k];
        const [bx, bz] = corners[(k + 1) % 4];
        m.line([cx + ax * w, ground + h, z + az * w], [cx + bx * w, ground + h, z + bz * w], 0.2, [0xffffff, 0xf2b8c8], { cluster: true });
        m.line([cx + ax * w, ground + h + 0.35, z + az * w], [cx + bx * w, ground + h + 0.35, z + bz * w], 0.08, [0xffe6a0], { finish: 'glow', spacing: 3.2 });
      }
    });
    [0, 1, 2, 3].forEach((k) => {
      const [ax, az] = corners[k];
      const [bx, bz] = corners[(k + 1) % 4];
      const w = halfAt(0.2);
      const arch = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx + ax * w * 0.92, ground + 0.4, z + az * w * 0.92),
        new THREE.Vector3(cx + (ax + bx) * w * 0.3, ground + 4.6, z + (az + bz) * w * 0.3),
        new THREE.Vector3(cx + bx * w * 0.92, ground + 0.4, z + bz * w * 0.92),
      ]);
      m.curve(arch, 0.13, [0xf6d4de]);
    });
    m.line([cx, ground + height - 2, z], [cx, ground + height + 2.5, z], 0.14, [0xffffff, 0xf2b8c8]);
    m.ball([cx, ground + height + 2.8, z], 0.32, 0xfff1b8, { finish: 'glow' });
    this.group.add(this.finish(m));
    ctx.placement.reserve(cx, z, 7);
    ctx.physics.addCapsule(new THREE.Vector3(cx, ground, z), new THREE.Vector3(cx, ground + height, z), 2.5);
    const eiffelHit = hitProxy(this.group, new THREE.CylinderGeometry(1.5, 5.5, height + 3, 8), new THREE.Vector3(cx, ground + (height + 3) / 2, z));
    ctx.interactions.add({
      id: 'eiffel',
      from: 22,
      to: 33,
      hint: 'Dotknij Wieży Eiffla',
      friend: true,
      targets: () => [eiffelHit],
      onTap: () => this.sparkleEiffel(),
      isDone: () => false,
    });
  }

  private sparkleEiffel(): void {
    if (this.eiffelSparkle < 1.2) return;
    this.eiffelSparkle = 0;
    this.ctx.audio.chime(this.eiffelBase.clone().setY(this.eiffelBase.y + 12), 7);
    setTimeout(() => this.ctx.audio.chime(this.eiffelBase.clone().setY(this.eiffelBase.y + 16), 12), 250);
  }

  private buildBigBen(): void {
    const ctx = this.ctx;
    const z = -108;
    const cx = pathX(z) - 12.5;
    const ground = heightAt(cx, z);
    const m = new BalloonMosaic(ctx.kit, 'latex', 60);
    const c = new THREE.Vector3(cx, 0, z);
    boxShell(m, c, new THREE.Vector3(3.4, 11, 3.4), ground, 0.24, BIGBEN);
    for (let y = 1.8; y < 11; y += 1.8) {
      m.line([cx - 1.75, ground + y, z + 1.75], [cx + 1.75, ground + y, z + 1.75], 0.12, [0xf3e3b8]);
      m.line([cx + 1.75, ground + y, z + 1.75], [cx + 1.75, ground + y, z - 1.75], 0.12, [0xf3e3b8]);
    }
    boxShell(m, c, new THREE.Vector3(4.0, 3.6, 4.0), ground + 11, 0.24, [0xe6c88a, 0xd9b36a]);
    const clockY = ground + 12.8;
    const faces: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)],
      [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)],
    ];
    faces.forEach(([normal, right]) => {
      const center = new THREE.Vector3(cx, clockY, z).addScaledVector(normal, 2.12);
      for (let ring = 0; ring < 4; ring++) {
        const rr = ring * 0.33;
        if (ring === 0) m.ball(center, 0.18, 0xfff6e0, { finish: 'glow' });
        else m.ring(center, rr, normal, 0.15, [0xfff6e0], { finish: 'glow' });
      }
      m.ring(center, 1.36, normal, 0.13, [0x2a2a2a]);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        m.ball(center.clone().addScaledVector(right, Math.cos(a) * 1.12).add(new THREE.Vector3(0, Math.sin(a) * 1.12, 0)).addScaledVector(normal, 0.1), 0.06, 0x1c1c1c);
      }
    });
    boxShell(m, c, new THREE.Vector3(3.0, 2.0, 3.0), ground + 14.6, 0.2, [0x2f4a3a, 0x3a5a46]);
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const half = 1.5 * (1 - t);
      const y = ground + 16.6 + t * 4.6;
      m.line([cx - half, y, z - half], [cx + half, y, z - half], 0.13, [0x2f4a3a]);
      m.line([cx - half, y, z + half], [cx + half, y, z + half], 0.13, [0x2f4a3a]);
      m.line([cx - half, y, z - half], [cx - half, y, z + half], 0.13, [0x2f4a3a]);
      m.line([cx + half, y, z - half], [cx + half, y, z + half], 0.13, [0x2f4a3a]);
    }
    m.ball([cx, ground + 21.6, z], 0.22, 0xf2b230, { finish: 'chrome' });
    this.group.add(this.finish(m));
    ctx.placement.reserve(cx, z, 3.5);
    ctx.physics.addBox(new THREE.Vector3(cx - 2.1, ground, z - 2.1), new THREE.Vector3(cx + 2.1, ground + 16.6, z + 2.1));

    const pivot = new THREE.Group();
    pivot.position.set(cx + 2.3, clockY, z);
    pivot.rotation.y = Math.PI / 2;
    const handMosaic = (length: number, radius: number) => {
      const holder = new THREE.Group();
      const hm = new BalloonMosaic(ctx.kit, 'latex', 40);
      hm.line([0, 0, 0], [0, length, 0], radius, [0x111111], { spacing: 1.5 });
      holder.add(hm.build(false));
      ctx.culler.add(hm);
      pivot.add(holder);
      return holder;
    };
    const minute = handMosaic(1.05, 0.06);
    const hour = handMosaic(0.7, 0.075);
    hour.position.z = 0.06;
    this.clockHands = { minute, hour };
    this.group.add(pivot);
    const bigBenHit = hitProxy(this.group, new THREE.BoxGeometry(4.2, 22, 4.2), new THREE.Vector3(cx, ground + 11, z));
    ctx.interactions.add({
      id: 'bigben',
      from: 24,
      to: 33,
      hint: 'Dotknij Big Bena',
      friend: true,
      targets: () => [bigBenHit],
      onTap: () => this.ringBell(),
      isDone: () => false,
    });
  }

  private ringBell(): void {
    if (this.bellTime < 2.4) return;
    this.bellTime = 0;
    const p = this.clockHands ? this.clockHands.minute.getWorldPosition(new THREE.Vector3()) : null;
    this.ctx.audio.bell(p, 3);
  }

  private buildColosseum(): void {
    const ctx = this.ctx;
    const z = -122;
    const cx = pathX(z) + 17;
    const ground = heightAt(cx, z);
    const m = new BalloonMosaic(ctx.kit, 'pearl', 70);
    const c = new THREE.Vector3(cx, 0, z);
    const rx = 8.5;
    const rz = 6.6;
    const height = 6.0;
    const tiers = 3;
    const bays = 34;
    const ruined = (u: number) => u > 0.52 && u < 0.9;
    cylinderShell(m, c, rx, rz, ground, height, 0.21, STONE, (u, v) => {
      const tierPos = v * tiers;
      const tierFrac = tierPos - Math.floor(tierPos);
      const bayFrac = u * bays - Math.floor(u * bays);
      const inArch = tierFrac > 0.12 && tierFrac < 0.8 && Math.abs(bayFrac - 0.5) < 0.3 - Math.max(0, tierFrac - 0.62) * 1.1;
      const broken = ruined(u) && v > 0.42 + Math.abs(u - 0.71) * 2.4;
      return inArch || broken;
    });
    for (let t = 1; t <= tiers; t++) {
      const y = ground + (t / tiers) * height;
      m.surface((u, _v, out) => out.set(cx + Math.cos(u * Math.PI * 2) * (rx + 0.22), y, z + Math.sin(u * Math.PI * 2) * (rz + 0.22)), 0.13, [0xf6ecd2], {
        closedU: true,
        skip: (u) => t > 1 && ruined(u) && t / tiers > 0.42 + Math.abs(u - 0.71) * 2.4,
      });
    }
    cylinderShell(m, c, rx - 2.6, rz - 2.2, ground, 2.6, 0.21, [0xd8c49a, 0xc9b080]);
    this.group.add(this.finish(m));
    ctx.placement.reserve(cx, z, 9);
    ctx.physics.addSphere(new THREE.Vector3(cx, ground + 2, z), 7);
  }

  private buildCar(): void {
    const ctx = this.ctx;
    const z = -85;
    const cx = pathX(z) - 3.9;
    const ground = heightAt(cx, z);
    const m = new BalloonMosaic(ctx.kit, 'chrome', 40);
    m.sphere([0, 0.85, 0], 1.0, 0.17, [0x2fbf5a, 0x3fd06a, 0x28a84e], { squash: [2.1, 0.55, 1.05], finish: 'chrome' });
    m.sphere([-0.2, 1.35, 0], 0.75, 0.15, [0x9ad8ff, 0xc6ecff], { squash: [1.25, 0.7, 0.95], minY: -0.1, finish: 'pearl' });
    [-1.25, 1.25].forEach((x) => {
      [-0.95, 0.95].forEach((zz) => {
        m.ring([x, 0.45, zz], 0.36, new THREE.Vector3(0, 0, 1), 0.14, [0x1a1a1a], { finish: 'latex' });
        m.ball([x, 0.45, zz], 0.16, 0xd0d4da, { finish: 'chrome' });
      });
    });
    m.ball([2.05, 0.95, 0.5], 0.16, 0xfff6c8, { finish: 'glow' });
    m.ball([2.05, 0.95, -0.5], 0.16, 0xfff6c8, { finish: 'glow' });
    m.ball([-2.05, 0.95, 0.55], 0.12, 0xff3040, { finish: 'glow' });
    m.ball([-2.05, 0.95, -0.55], 0.12, 0xff3040, { finish: 'glow' });
    this.car.add(m.build());
    ctx.culler.add(m);
    this.car.position.set(cx, ground, z);
    this.car.rotation.y = Math.PI / 2 + 0.2;
    this.group.add(this.car);
    [0.5, -0.5].forEach((dz) => {
      const light = new GlowSource(0xfff0c0, 0, 7, 2);
      light.position.set(2.3, 0.95, dz);
      this.car.add(light);
      this.carLights.push(light);
    });
    ctx.placement.reserve(cx, z, 2.6);
    ctx.physics.addCapsule(
      new THREE.Vector3(cx, ground + 0.9, z).add(new THREE.Vector3(1.4, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y)),
      new THREE.Vector3(cx, ground + 0.9, z).add(new THREE.Vector3(-1.4, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y)),
      1.0
    );
    const carHit = hitProxy(this.car, new THREE.BoxGeometry(4.4, 2.2, 2.4), new THREE.Vector3(0, 1.0, 0));
    ctx.interactions.add({
      id: 'car',
      from: 21,
      to: 30,
      hint: 'Zatrąb balonowym autem',
      friend: true,
      targets: () => [carHit],
      onTap: () => {
        if (this.carBounce < 0.7) return;
        this.carBounce = 0;
        ctx.audio.honk(this.car.position.clone().setY(ground + 1));
      },
      isDone: () => false,
    });
  }

  private buildLamps(): void {
    const ctx = this.ctx;
    const m = new BalloonMosaic(ctx.kit, 'latex', 45);
    let side = 1;
    for (let z = -70; z > -126; z -= 9) {
      const x = pathX(z) + side * 2.3;
      const ground = heightAt(x, z);
      if (!ctx.placement.tryReserve(x, z, 0.5)) continue;
      m.line([x, ground, z], [x, ground + 3.2, z], 0.08, [0x1c1c1c, 0x2a2a2a], { spacing: 1.6 });
      m.ring([x, ground + 3.25, z], 0.22, new THREE.Vector3(0, 1, 0), 0.09, [0x1c1c1c]);
      m.ball([x, ground + 3.55, z], 0.26, 0xfff1c8, { finish: 'glow' });
      ctx.physics.addCapsule(new THREE.Vector3(x, ground, z), new THREE.Vector3(x, ground + 3.6, z), 0.28);
      side = -side;
    }
    this.group.add(this.finish(m));
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    runAutoReacts(this.autos, time);
    this.eiffelSparkle += dt;
    if (this.eiffelSparkle < 1.6) {
      const color = new THREE.Color().setHSL(0.9 + Math.random() * 0.15, 0.6, 0.8);
      for (let i = 0; i < 6; i++) {
        const h = Math.random() * 24;
        const w = 5.2 * Math.pow(1 - h / 24, 1.9) + 0.6;
        const a = Math.random() * Math.PI * 2;
        const p = this.eiffelBase.clone().add(new THREE.Vector3(Math.cos(a) * w, h, Math.sin(a) * w));
        ctx.particles.sparks.emit(p, new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6), color, 0.3 + Math.random() * 0.3, 0.9, 0.2, 0.5);
      }
    }
    this.bellTime += dt;
    if (this.clockHands) {
      const swing = this.bellTime < 2.4 ? Math.sin(this.bellTime * 6) * 0.05 * (1 - this.bellTime / 2.4) : 0;
      this.clockHands.minute.rotation.z = -wallTime * 0.35 + swing;
      this.clockHands.hour.rotation.z = -wallTime * 0.03 - 1.2;
    }
    this.carouselSpeed = THREE.MathUtils.lerp(this.carouselSpeed, 0.6, Math.min(1, dt * 0.6));
    this.carousel.rotation.y += this.carouselSpeed * dt;
    this.ponies.forEach((pony, i) => (pony.position.y = 0.5 + Math.sin(wallTime * 2.4 + i * 1.3) * 0.22));
    this.carBounce += dt;
    const bounce = this.carBounce < 0.9 ? Math.sin(this.carBounce * 18) * 0.05 * (1 - this.carBounce / 0.9) : 0;
    this.car.scale.set(1 - bounce * 0.5, 1 + bounce, 1 - bounce * 0.5);
    const lightsOn = this.carBounce < 0.8 ? (Math.floor(this.carBounce * 8) % 2 === 0 ? 4 : 0) : 0;
    this.carLights.forEach((l) => (l.intensity = lightsOn));
  }

  public reset(): void {
    this.autos.forEach((a) => (a.done = false));
    this.eiffelSparkle = 99;
    this.bellTime = 99;
    this.carBounce = 99;
  }
}
