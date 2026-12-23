import * as THREE from 'three';
import { Animal, createAstronaut } from '../Animals';
import { PALETTE } from '../Balloons';
import { Companion, FRIENDS } from '../Companion';
import { Chapter, WorldContext } from '../Context';
import { CLOUD_DECK, SPACE, pathX } from '../Layout';
import { GlowSource } from '../Lights';
import { BalloonMosaic } from '../Mosaic';
import { BalloonBunch } from '../Props';
import { STORY_TIMES } from '../story';
import { Tangle } from '../Tangle';
import { createRandom, smoothstep } from '../util/math';
import { createCat, createUfo } from '../Wildlife';
import { animalTap, hitProxy, placeAnimal, worldOf } from './helpers';

interface Meteor {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  life: number;
}

const METEOR_TIMES = [47.4, 48.6, 49.5, 50.6, 52.2, 54.4];
const LAUNCH_TIME = 53.3;
const STATION_HEIGHT = 2.9;
const COMET_CALL = 'Stuknij w anteny, aby uwolnić Kometkę';
const FLOAT_SPIN = 0.16;

interface Drifter {
  root: THREE.Object3D;
  home: THREE.Vector3;
  phase: number;
}

export class Cosmos extends Chapter {
  private readonly antennas = new Tangle(0);
  private comet!: Companion;
  private drifters: Drifter[] = [];
  private snag = new THREE.Vector3();
  private freed = false;
  private bunch!: BalloonBunch;
  private popTimes = [47.8, 48.4, 49.0, 49.7, 50.3, 50.9];
  private popIndex = 0;
  private meteorIndex = 0;
  private meteors: Meteor[] = [];
  private meteorMaterial = new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false });
  private milkyWay!: THREE.Mesh;
  private planets: THREE.Group[] = [];
  private rocket = new THREE.Group();
  private rocketBase = new THREE.Vector3();
  private rocketLaunchedAt = -1;
  private rocketSkipped = false;
  private storyTime = 0;
  private rocketLight!: GlowSource;
  private astronaut!: Animal;
  private windSounded = false;
  private dustTimer = 0;
  private dustColor = new THREE.Color(0xbfd8ff);
  private flameColor = new THREE.Color(0xffb347);
  private smokeColor = new THREE.Color(0xc9c6d8);
  private blink: GlowSource[] = [];
  private ctx!: WorldContext;

  constructor() {
    super('cosmos', -124, -250);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    this.buildWelcomeRing();
    this.buildDeepSpace();
    this.buildPlanets();
    this.buildSatellite();
    this.buildRocket();
    this.astronaut = createAstronaut(ctx.kit);
    const az = -143;
    const astronautHome = new THREE.Vector3(pathX(az) + 3.6, SPACE.floor + 1.6, az);
    placeAnimal(ctx, this.group, this.astronaut, astronautHome.x, az, 0, { scale: 1.35, y: astronautHome.y, collide: false });
    this.drifters.push({ root: this.astronaut.root, home: astronautHome, phase: 1 });
    animalTap(ctx, 'astronaut', this.astronaut, 47, 57, 'Pomachaj astronaucie', () => ctx.audio.spacePing(worldOf(this.astronaut.root, [0, 2, 0]), 0.25), 1.2);

    const bz = -147;
    const anchor = new THREE.Vector3(pathX(bz) - 3.4, 0, bz);
    anchor.y = SPACE.floor + 1.05;
    this.bunch = new BalloonBunch(ctx.kit, ctx.physics, anchor, [PALETTE.purple, PALETTE.sky, PALETTE.white, PALETTE.magenta, PALETTE.teal, PALETTE.gold, PALETTE.pink], 2.0, 0.3);
    this.group.add(this.bunch.group);
    ctx.interactions.add({
      id: 'cosmos-bunch',
      from: 47,
      to: 57,
      targets: () => this.bunch.aliveTargets(),
      onTap: (_p, obj) => {
        this.bunch.popTouched(obj, ctx.particles, ctx.audio);
      },
      isDone: () => this.bunch.remaining === 0,
    });
    ctx.interactions.add({
      id: 'untangle',
      from: 49.5,
      to: STORY_TIMES.untangleHold + 5,
      hint: COMET_CALL,
      progress: () => this.antennas.progress,
      blockingAt: STORY_TIMES.untangleHold,
      autoCompleteAfter: 25,
      targets: () => [...this.antennas.targets(), this.comet.balloon],
      onTap: (_p, obj) => this.breakAntenna(obj),
      isDone: () => this.freed,
      autoComplete: () => this.breakAntenna(null),
    });
    this.buildMilkyWay();
    this.comet = new Companion(ctx.kit, FRIENDS.comet.color);
    this.placeComet();
    this.buildVisitors();
  }

  public isNear(camera: THREE.Vector3, time: number): boolean {
    return camera.y >= CLOUD_DECK.height && time > 38 && time < 68;
  }

  private placeComet(): void {
    this.comet.placeAt(this.snag);
    this.group.add(this.comet.group);
  }

  private buildWelcomeRing(): void {
    const ctx = this.ctx;
    const center = new THREE.Vector3(pathX(-130), SPACE.floor + 3, -130);
    const m = new BalloonMosaic(ctx.kit, 'chrome', 55);
    m.ring(center, 4.6, new THREE.Vector3(0, 0, 1), 0.27, [0x8f6bff, 0x5fd4ff, 0xe8ecff, 0x2a2550], { cluster: true });
    m.text('KOSMOS', [center.x, center.y + 6.2, center.z], 1.1, new THREE.Vector3(1, 0, 0), 0.06, 0xffca30, { finish: 'glow' });
    this.group.add(m.build(false));
    ctx.culler.add(m);
  }

  private addDrifting(mosaic: BalloonMosaic, home: THREE.Vector3, phase: number): void {
    const root = new THREE.Group();
    root.add(mosaic.build(false));
    root.position.copy(home);
    this.group.add(root);
    this.ctx.culler.add(mosaic);
    this.drifters.push({ root, home, phase });
  }

  private buildDeepSpace(): void {
    const ctx = this.ctx;
    const random = createRandom(909);
    const around = (near: number, far: number) => {
      const z = -124 - random() * 76;
      const angle = random() * Math.PI * 2;
      const distance = near + random() * (far - near);
      return new THREE.Vector3(pathX(z) + Math.cos(angle) * distance, SPACE.floor + 2.5 + Math.sin(angle) * distance * 0.8, z);
    };
    const rocks = [[0xb9a8ff, 0x9a86e8, 0xd6ccff], [0xffb7d8, 0xe895c0, 0xffd6ea], [0x9fd0ff, 0x7fb4ec, 0xc8e6ff]];
    const asteroidCount = ctx.quality === 'low' ? 10 : 20;
    for (let i = 0; i < asteroidCount; i++) {
      const m = new BalloonMosaic(ctx.kit, 'pearl', 60);
      const size = 0.5 + random() * 1.3;
      m.sphere([0, 0, 0], size, size * 0.3, rocks[i % rocks.length], { squash: [1.3, 0.8 + random() * 0.3, 1] });
      m.sphere([size * 0.8, size * 0.3, 0], size * 0.55, size * 0.24, rocks[i % rocks.length]);
      this.addDrifting(m, around(6.5, 24), random() * 10);
    }
    const starTints = [[0xffd23f, 0xffe680], [0x9be8ff, 0xffffff], [0xffb3d1, 0xffffff]];
    for (let i = 0; i < 12; i++) {
      const m = new BalloonMosaic(ctx.kit, 'glow', 60);
      for (let point = 0; point < 5; point++) {
        const angle = (point / 5) * Math.PI * 2 + Math.PI / 2;
        for (let k = 0; k < 4; k++) m.ball([Math.cos(angle) * k * 0.22, Math.sin(angle) * k * 0.22, 0], 0.24 - k * 0.045, starTints[i % starTints.length]);
      }
      this.addDrifting(m, around(5, 16), random() * 10);
    }
    const nebulae: Array<[number, number, number, number, number]> = [
      [-60, 30, -250, 120, 0x7a3cff],
      [55, -10, -245, 110, 0x2f7fff],
      [-20, -45, -230, 100, 0xff4fa0],
      [75, 55, -215, 90, 0x28c8c0],
      [-85, -15, -190, 100, 0x4a5cff],
    ];
    nebulae.forEach(([x, y, z, size, color]) => {
      const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.textures.glow, color, transparent: true, opacity: 0.3, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      cloud.position.set(x, SPACE.floor + y, z);
      cloud.scale.set(size * 1.5, size, 1);
      this.group.add(cloud);
    });
  }

  private buildVisitors(): void {
    const ctx = this.ctx;
    const y = SPACE.floor;
    this.addCrossing(ctx, {
      id: 'ufo',
      animal: createUfo(ctx.kit),
      route: [new THREE.Vector3(pathX(-160) + 22, y + 12, -166), new THREE.Vector3(pathX(-158) + 3, y + 5.4, -160), new THREE.Vector3(pathX(-158) - 5, y + 6.2, -162), new THREE.Vector3(pathX(-164) - 26, y + 16, -172)],
      at: 48.2,
      duration: 6.5,
      gait: 'fly',
      hint: 'Przywitaj kosmitę',
      onStart: (p) => ctx.audio.spacePing(p, 0.3),
      onTap: (p) => {
        ctx.audio.spacePing(p, 0.3);
        ctx.audio.squeak(p, 0.2);
      },
    });
    this.addCrossing(ctx, {
      id: 'space-cat',
      animal: createCat(ctx.kit, 0x8f6bff),
      route: [new THREE.Vector3(pathX(-166) - 9, y + 2.4, -169.5), new THREE.Vector3(pathX(-168) - 0.5, y + 1.6, -172), new THREE.Vector3(pathX(-168) + 10, y + 4, -170)],
      at: 54.2,
      duration: 4,
      gait: 'swim',
      scale: 1.3,
      hint: 'Dotknij kosmicznego kota',
      onTap: (p) => ctx.audio.squeak(p, 0.22),
    });
  }

  private buildPlanets(): void {
    const ctx = this.ctx;
    const saturn = new THREE.Group();
    saturn.position.set(pathX(-152) - 26, SPACE.floor + 15, -154);
    const s = new BalloonMosaic(ctx.kit, 'pearl', 90);
    s.sphere([0, 0, 0], 6, 0.42, (p) => {
      const band = Math.floor((p.y + 6) * 1.3) % 3;
      return [0xe8c27a, 0xd9a85a, 0xf2dca0][band];
    });
    const ringAxis = new THREE.Vector3(0.25, 1, 0.15).normalize();
    [9.2, 10.1, 11.0].forEach((r, i) => s.ring([0, 0, 0], r, ringAxis, 0.32, [[0xf2dca0, 0xd9c08a], [0xc9a870, 0xe8d2a0], [0xb89a6a, 0xd8c090]][i], { finish: 'pearl' }));
    saturn.add(s.build(false));
    ctx.culler.add(s);
    this.group.add(saturn);
    this.planets.push(saturn);

    const jupiter = new THREE.Group();
    jupiter.position.set(pathX(-178) + 30, SPACE.floor + 22, -190);
    const j = new BalloonMosaic(ctx.kit, 'pearl', 90);
    j.sphere([0, 0, 0], 7.5, 0.5, (p) => {
      const local = p;
      if (local.x > 4.5 && Math.abs(local.y + 2.2) < 1.2 && local.z > 0) return 0xc8462e;
      const band = Math.floor((local.y + 7.5) * 0.9) % 4;
      return [0xe7c9a0, 0xc98a5a, 0xf2e2c8, 0xb8704a][band];
    });
    jupiter.add(j.build(false));
    ctx.culler.add(j);
    this.group.add(jupiter);
    this.planets.push(jupiter);

    const small: Array<[number, number, number, number, number[], 'pearl' | 'chrome']> = [
      [pathX(-140) + 12, 9, -142, 1.8, [0xc84a32, 0xe0643c, 0xa83a2a], 'pearl'],
      [pathX(-168) - 15, 10, -170, 3.0, [0x2f7fd6, 0x3fb04a, 0x2364aa, 0xffffff], 'pearl'],
      [pathX(-135) - 9, 12, -138, 1.4, [0xc9ccd3, 0xa8acb5], 'chrome'],
      [pathX(-150) - 14, -9, -158, 3.4, [0x28b0a8, 0x5fe0d0, 0x1b7f88], 'pearl'],
      [pathX(-165) + 15, -11, -176, 4.2, [0xff7eb6, 0xffb3d1, 0xd8508c], 'pearl'],
      [pathX(-140) + 11, -10, -146, 2.2, [0xffb347, 0xffd98a, 0xe0803c], 'pearl'],
    ];
    small.forEach(([x, y, z, r, colors, finish]) => {
      const planet = new THREE.Group();
      planet.position.set(x, SPACE.floor + y, z);
      const m = new BalloonMosaic(ctx.kit, finish, 70);
      m.sphere([0, 0, 0], r, 0.28, colors);
      planet.add(m.build(false));
      ctx.culler.add(m);
      this.group.add(planet);
      this.planets.push(planet);
    });
  }

  private buildSatellite(): void {
    const ctx = this.ctx;
    const z = -154;
    const sx = pathX(z) + 3.9;
    const bodyY = SPACE.floor + STATION_HEIGHT;
    const m = new BalloonMosaic(ctx.kit, 'chrome', 45);
    const half = 0.75;
    for (let face = 0; face < 6; face++) {
      const n = [
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, -1),
      ][face];
      const u = Math.abs(n.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const v = new THREE.Vector3().crossVectors(n, u);
      const origin = new THREE.Vector3(sx, bodyY, z).addScaledVector(n, half).addScaledVector(u, -half).addScaledVector(v, -half);
      m.panel(origin, u.clone().multiplyScalar(half * 2), v.clone().multiplyScalar(half * 2), 0.15, [0xf2b230, 0xe0a020, 0xffd36a]);
    }
    [-1, 1].forEach((side) => {
      m.line([sx, bodyY, z + side * half], [sx, bodyY, z + side * 1.4], 0.08, [0xc9ccd3]);
      m.panel([sx - 0.7, bodyY - 0.55, z + side * 1.4], new THREE.Vector3(1.4, 0, 0), new THREE.Vector3(0, 0, side * 3.0), 0.13, [0x2364aa, 0x2f7fd6, 0x1d3557], { finish: 'chrome' });
    });
    m.sphere([sx - 0.2, bodyY + 1.25, z], 0.55, 0.11, [0xf4f1ea], { finish: 'pearl', minY: -0.1 });
    m.line([sx - 0.2, bodyY + 0.75, z], [sx - 0.2, bodyY + 1.1, z], 0.06, [0xc9ccd3]);
    this.group.add(m.build());
    ctx.culler.add(m);
    ctx.physics.addBox(new THREE.Vector3(sx - 0.8, bodyY - 0.8, z - 0.8), new THREE.Vector3(sx + 0.8, bodyY + 0.8, z + 0.8));

    this.snag.set(pathX(z) + 1.75, SPACE.floor + 2.65, z + 0.2);
    const ends = [
      new THREE.Vector3(this.snag.x - 0.45, this.snag.y + 0.45, z + 0.65),
      new THREE.Vector3(this.snag.x - 0.55, this.snag.y - 0.35, z - 0.45),
      new THREE.Vector3(this.snag.x - 0.3, this.snag.y + 0.1, z + 1.05),
    ];
    ends.forEach((end, i) => {
      const group = new THREE.Group();
      const start = new THREE.Vector3(sx - half, bodyY + (i - 1) * 0.35, z + (i - 1) * 0.3);
      group.position.copy(start);
      const local = end.clone().sub(start);
      const a = new BalloonMosaic(ctx.kit, 'chrome', 30);
      a.line([0, 0, 0], local, 0.06, [0xe8ecff, 0xc9ccd3], { spacing: 1.5 });
      const dir = local.clone().normalize();
      for (let k = 1; k < 4; k++) {
        const p = local.clone().multiplyScalar(k / 4);
        const spike = new THREE.Vector3(-dir.y, dir.x, dir.z * 0.5).normalize();
        a.ball(p.clone().addScaledVector(spike, 0.12), 0.05, 0xffffff, { stretch: 2.6, normal: spike });
        a.ball(p.clone().addScaledVector(spike, -0.12), 0.05, 0xffffff, { stretch: 2.6, normal: spike.clone().negate() });
      }
      a.ball(local.clone().addScaledVector(dir, 0.1), 0.1, 0xff3a5a, { finish: 'glow' });
      group.add(a.build(false));
      ctx.culler.add(a);
      const light = new GlowSource(0xff3a5a, 0, 3, 2);
      light.position.copy(local);
      group.add(light);
      this.blink.push(light);
      this.group.add(group);
      this.antennas.add(group);
    });
  }

  private buildRocket(): void {
    const ctx = this.ctx;
    const z = -167;
    const x = pathX(z) - 7.5;
    const ground = SPACE.floor - 1.5;
    this.rocketBase.set(x, ground, z);
    const m = new BalloonMosaic(ctx.kit, 'pearl', 55);
    const bodyR = 0.85;
    m.surface((u, v, out) => out.set(Math.cos(u * Math.PI * 2) * bodyR, 0.6 + v * 4.2, Math.sin(u * Math.PI * 2) * bodyR), 0.17, (p) => (p.y > 2.3 && p.y < 2.75 ? 0xd7263d : 0xf4f1ea), { closedU: true });
    m.surface((u, v, out) => {
      const r = bodyR * Math.pow(1 - v, 0.75);
      out.set(Math.cos(u * Math.PI * 2) * r, 4.8 + v * 2.0, Math.sin(u * Math.PI * 2) * r);
    }, 0.15, [0xd7263d, 0xe0303f], { closedU: true });
    m.ring([0, 3.6, 0], 0.32, new THREE.Vector3(1, 0, 0), 0.08, [0xc9ccd3], { finish: 'chrome' });
    m.ball([bodyR, 3.6, 0], 0.26, 0x7fe0ff, { finish: 'glow', normal: new THREE.Vector3(1, 0, 0) });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      m.line(out.clone().multiplyScalar(bodyR).setY(2.0), out.clone().multiplyScalar(bodyR + 0.9).setY(0.3), 0.15, [0xd7263d]);
      m.line(out.clone().multiplyScalar(bodyR).setY(0.7), out.clone().multiplyScalar(bodyR + 0.9).setY(0.3), 0.15, [0xd7263d]);
    }
    m.sphere([0, 0.5, 0], 0.55, 0.12, [0x5a5a6a], { maxY: 0, finish: 'chrome' });
    this.rocket.add(m.build());
    ctx.culler.add(m);
    this.rocket.position.copy(this.rocketBase).setY(ground + 0.35);
    this.group.add(this.rocket);
    this.rocketLight = new GlowSource(0xffa040, 0, 18, 2);
    this.rocketLight.position.set(0, -0.2, 0);
    this.rocket.add(this.rocketLight);
    ctx.physics.addCapsule(new THREE.Vector3(x, ground, z), new THREE.Vector3(x, ground + 7, z), 1.3);
    const hit = hitProxy(this.rocket, new THREE.CylinderGeometry(1.2, 1.4, 7, 8), new THREE.Vector3(0, 3.5, 0));
    ctx.interactions.add({
      id: 'rocket',
      from: 52,
      to: 58,
      hint: 'Odpal rakietę!',
      targets: () => (this.rocketLaunchedAt < 0 && !this.rocketSkipped ? [hit] : []),
      onTap: () => this.launch(),
      isDone: () => this.rocketLaunchedAt >= 0 || this.rocketSkipped,
    });
  }

  private launch(): void {
    if (this.rocketLaunchedAt >= 0 || this.rocketSkipped) return;
    this.rocketLaunchedAt = this.storyTime;
    this.ctx.audio.rocket(this.rocket.position.clone());
  }

  private buildMilkyWay(): void {
    const geo = new THREE.TorusGeometry(95, 9, 8, 200);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uTime;
        varying vec3 vLocal;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main() {
          float r = length(vLocal.xy);
          float t = clamp((r - 86.0) / 18.0, 0.0, 1.0);
          float core = exp(-pow((t - 0.5) * 3.2, 2.0));
          float angle = atan(vLocal.y, vLocal.x);
          vec2 cell = floor(vec2(angle * 260.0, t * 50.0));
          float star = step(0.985, hash(cell)) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(cell + 3.1) * 20.0));
          vec3 color = mix(vec3(0.55, 0.35, 0.95), vec3(0.4, 0.8, 1.0), t) * core * 0.55 + vec3(1.0) * star * core;
          gl_FragColor = vec4(color, uOpacity * (core * 0.5 + star));
        }`,
    });
    this.milkyWay = new THREE.Mesh(geo, mat);
    this.milkyWay.position.set(10, SPACE.floor - 14, -260);
    this.milkyWay.rotation.set(0, 0.15, 0.08);
    this.milkyWay.frustumCulled = false;
    this.group.add(this.milkyWay);
  }

  private breakAntenna(touched: THREE.Object3D | null): void {
    if (this.freed) return;
    this.antennas.breakStrand(touched);
    this.ctx.audio.crack(this.snag);
    this.ctx.particles.sparks.burst(this.snag, 16, 2, new THREE.Color(0x9be8ff), 0.2, 0.6, 0.5, 1.5);
    if (this.antennas.isUndone) this.freeComet();
  }

  private freeComet(): void {
    this.freed = true;
    this.ctx.hero.welcome(this.comet);
    this.ctx.audio.chime(this.snag, 2);
    this.ctx.audio.chime(this.snag, 9);
    this.ctx.audio.whoosh(this.snag, 0.3);
    this.ctx.particles.sparks.burst(this.snag, 80, 3.5, new THREE.Color(0xc9a8ff), 0.3, 1.3, 0.5, 1.5);
  }

  private struggle(dt: number, wallTime: number): void {
    const tug = this.snag.clone();
    tug.x += Math.sin(wallTime * 7) * 0.07;
    tug.y += Math.sin(wallTime * 5.3) * 0.06;
    this.comet.update(tug, 10, dt, 1);
  }

  private spawnMeteor(ctx: WorldContext): void {
    const cam = ctx.camera.position;
    const from = new THREE.Vector3(cam.x - 30 + Math.random() * 50, cam.y + 36 + Math.random() * 15, cam.z - 50 - Math.random() * 30);
    const to = from.clone().add(new THREE.Vector3(18 + Math.random() * 12, -38, 10 + Math.random() * 10));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), this.meteorMaterial);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.meteors.push({ mesh, from, to, age: 0, life: 1.3 });
    ctx.audio.meteor(to);
    ctx.atmosphere.flash = Math.max(ctx.atmosphere.flash, 0.35);
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    this.storyTime = time;
    const solarWind = smoothstep(46.8, 48.2, time) * (1 - smoothstep(52.8, 55.5, time));
    ctx.physics.windStrength = 0.3 + solarWind * 1.4;
    ctx.physics.gustiness = 0.2 + solarWind * 0.8;
    ctx.physics.windDirection.set(0.85, 0, 0.2).normalize();
    ctx.audio.setStorm(solarWind * 0.6);

    while (this.meteorIndex < METEOR_TIMES.length && time >= METEOR_TIMES[this.meteorIndex]) {
      this.spawnMeteor(ctx);
      this.meteorIndex++;
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.age += dt;
      const t = Math.min(1, m.age / m.life);
      m.mesh.position.lerpVectors(m.from, m.to, t);
      for (let k = 0; k < 3; k++) {
        ctx.particles.sparks.emit(m.mesh.position, new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6), this.flameColor, 0.9 + Math.random() * 0.6, 0.7, 0, 1.2);
      }
      if (t >= 1) {
        this.group.remove(m.mesh);
        m.mesh.geometry.dispose();
        this.meteors.splice(i, 1);
      }
    }

    this.dustTimer -= dt;
    if (solarWind > 0.2 && this.dustTimer <= 0) {
      this.dustTimer = 0.02;
      const cam = ctx.camera.position;
      const origin = new THREE.Vector3(cam.x - 10, cam.y + (Math.random() - 0.3) * 5, cam.z - 3 - Math.random() * 12);
      ctx.particles.sparks.emit(origin, new THREE.Vector3(14 + Math.random() * 6, (Math.random() - 0.5), 3), this.dustColor, 0.12 + Math.random() * 0.1, 1.4, 0, 0.1);
    }

    while (this.popIndex < this.popTimes.length && time >= this.popTimes[this.popIndex]) {
      this.bunch.popNext(ctx.particles, ctx.audio);
      this.popIndex++;
    }
    this.bunch.update(dt);

    if (!this.freed) this.struggle(dt, wallTime);
    if (!this.windSounded && time >= 49.4) {
      this.windSounded = true;
      ctx.audio.whoosh(this.snag, 0.35);
    }
    this.antennas.update(dt);
    this.blink.forEach((light, i) => (light.intensity = !this.antennas.isBroken(i) && Math.sin(wallTime * 6 + i * 2) > 0.3 ? 1.5 : 0));
    this.drifters.forEach(({ root, home, phase }) => {
      root.position.y = home.y + Math.sin(wallTime * 0.7 + phase) * 0.35;
      root.rotation.y = wallTime * FLOAT_SPIN + phase;
      root.rotation.z = Math.sin(wallTime * 0.4 + phase) * 0.3;
    });

    if (this.rocketLaunchedAt < 0 && time >= LAUNCH_TIME && this.freed) this.launch();
    if (this.rocketLaunchedAt >= 0) {
      const age = Math.max(0, time - this.rocketLaunchedAt);
      const rise = age < 0.8 ? 0 : Math.pow(age - 0.8, 2) * 3.2;
      const shake = age < 1.2 ? (Math.random() - 0.5) * 0.06 : 0;
      this.rocket.position.set(this.rocketBase.x + shake, this.rocketBase.y + 0.35 + rise, this.rocketBase.z + shake);
      this.rocketLight.intensity = age < 6 ? 6 : 0;
      this.rocket.visible = rise < 120;
      if (age < 6) {
        const nozzle = this.rocket.position.clone();
        for (let k = 0; k < 8; k++) {
          ctx.particles.sparks.emit(nozzle, new THREE.Vector3((Math.random() - 0.5) * 2, -6 - Math.random() * 4, (Math.random() - 0.5) * 2), this.flameColor, 0.6 + Math.random() * 0.5, 0.5, 0, 0.8);
        }
        if (age < 3) {
          for (let k = 0; k < 3; k++) {
            ctx.particles.water.emit(this.rocketBase.clone().setY(this.rocketBase.y + 0.3), new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 1.5, (Math.random() - 0.5) * 7), this.smokeColor, 0.5 + Math.random() * 0.4, 2.4, -0.3, 1.4);
          }
        }
      }
    }

    this.astronaut.update(wallTime, dt);
    this.planets.forEach((p, i) => {
      p.rotation.y = wallTime * (0.03 + i * 0.012);
    });

    const milky = smoothstep(53.5, 57, time);
    const mat = this.milkyWay.material as THREE.ShaderMaterial;
    mat.uniforms.uOpacity.value = milky * (1 - smoothstep(62.5, 64, time));
    mat.uniforms.uTime.value = wallTime;
    this.milkyWay.visible = mat.uniforms.uOpacity.value > 0.001;
  }

  public reset(): void {
    this.freed = false;
    this.placeComet();
    this.windSounded = false;
    this.popIndex = 0;
    this.meteorIndex = 0;
    this.meteors.forEach((m) => {
      this.group.remove(m.mesh);
      m.mesh.geometry.dispose();
    });
    this.meteors = [];
    this.bunch.reset();
    this.rocketLaunchedAt = -1;
    this.rocketSkipped = false;
    this.rocket.visible = true;
    this.rocket.position.copy(this.rocketBase).setY(this.rocketBase.y + 0.35);
    this.rocketLight.intensity = 0;
    this.antennas.reset();
  }

  public skipPast(): void {
    this.ctx.hero.welcome(this.comet);
    this.freed = true;
    this.popIndex = this.popTimes.length;
    this.meteorIndex = METEOR_TIMES.length;
    this.antennas.clearAway();
    this.rocketSkipped = true;
    this.rocket.visible = false;
  }
}
