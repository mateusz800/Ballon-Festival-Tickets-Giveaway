import * as THREE from 'three';
import { Animal, createAstronaut } from '../Animals';
import { PALETTE } from '../Balloons';
import { Chapter, WorldContext } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { BalloonBunch } from '../Props';
import { STORY_TIMES } from '../story';
import { clamp01, smoothstep } from '../util/math';
import { buildGate } from './gate';
import { animalTap, hitProxy, placeAnimal, worldOf } from './helpers';

interface Antenna {
  group: THREE.Group;
  broken: boolean;
  fall: number;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  homePosition: THREE.Vector3;
}

interface Meteor {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  life: number;
}

const METEOR_TIMES = [46.4, 47.6, 48.5, 49.6, 51.2, 53.4];
const LAUNCH_TIME = 52.3;

export class Cosmos extends Chapter {
  private antennas: Antenna[] = [];
  private snag = new THREE.Vector3();
  private freed = false;
  private freedAt = -1;
  private bunch!: BalloonBunch;
  private popTimes = [46.8, 47.4, 48.0, 48.7, 49.3, 49.9];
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
  private rocketLight!: THREE.PointLight;
  private astronaut!: Animal;
  private heroTarget = new THREE.Vector3();
  private windSounded = false;
  private dustTimer = 0;
  private dustColor = new THREE.Color(0xbfd8ff);
  private flameColor = new THREE.Color(0xffb347);
  private smokeColor = new THREE.Color(0xc9c6d8);
  private blink: THREE.PointLight[] = [];
  private ctx!: WorldContext;

  constructor() {
    super('cosmos', -184, -250);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    buildGate(ctx, this.group, -190, {
      title: 'KOSMOS',
      pillar: [0x2a2550, 0x8f6bff],
      arch: [0x8f6bff, 0x5fd4ff, 0xe8ecff, 0x2a2550],
      letters: 0x9be8ff,
      board: [0x14102e, 0x1d1745],
      finish: 'chrome',
    });
    this.buildPlanets();
    this.buildSatellite();
    this.buildRocket();
    this.astronaut = createAstronaut(ctx.kit);
    const az = -203;
    placeAnimal(ctx, this.group, this.astronaut, pathX(az) + 3.4, az, 1.0, { scale: 1.35 });
    animalTap(ctx, 'astronaut', this.astronaut, 45, 56, 'Pomachaj astronaucie', () => ctx.audio.spacePing(worldOf(this.astronaut.root, [0, 2, 0]), 0.25), 1.2);

    const bz = -207;
    const anchor = new THREE.Vector3(pathX(bz) - 3.4, 0, bz);
    anchor.y = heightAt(anchor.x, anchor.z) + 1.05;
    this.bunch = new BalloonBunch(ctx.kit, ctx.physics, anchor, [PALETTE.purple, PALETTE.sky, PALETTE.white, PALETTE.magenta, PALETTE.teal, PALETTE.gold, PALETTE.pink], 2.0, 0.3);
    ctx.placement.reserve(anchor.x, anchor.z, 1.4);
    this.group.add(this.bunch.group);
    ctx.interactions.add({
      id: 'cosmos-bunch',
      from: 45,
      to: 56,
      targets: () => this.bunch.aliveTargets(),
      onTap: (_p, obj) => {
        this.bunch.pop(this.bunch.indexOf(obj), ctx.particles, ctx.audio);
      },
      isDone: () => this.bunch.remaining === 0,
    });
    ctx.interactions.add({
      id: 'untangle',
      from: 48.5,
      to: STORY_TIMES.untangleHold + 6,
      hint: 'Stuknij w anteny satelity, aby uwolnić Iskierkę!',
      blockingAt: STORY_TIMES.untangleHold,
      autoCompleteAfter: 14,
      targets: () => [...this.antennas.filter((a) => !a.broken).map((a) => a.group), ...ctx.hero.getHitTargets()],
      onTap: (_p, obj) => this.breakAntenna(obj),
      isDone: () => this.freed,
      autoComplete: () => this.antennas.forEach((a) => this.breakAntenna(a.group)),
      reset: () => {
        this.freed = false;
      },
    });
    this.buildMilkyWay();
  }

  private buildPlanets(): void {
    const ctx = this.ctx;
    const saturn = new THREE.Group();
    saturn.position.set(pathX(-212) - 26, 15, -214);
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
    jupiter.position.set(pathX(-238) + 34, 22, -246);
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
      [pathX(-200) + 12, 9, -202, 1.8, [0xc84a32, 0xe0643c, 0xa83a2a], 'pearl'],
      [pathX(-228) - 15, 10, -230, 3.0, [0x2f7fd6, 0x3fb04a, 0x2364aa, 0xffffff], 'pearl'],
      [pathX(-195) - 9, 12, -198, 1.4, [0xc9ccd3, 0xa8acb5], 'chrome'],
    ];
    small.forEach(([x, y, z, r, colors, finish]) => {
      const planet = new THREE.Group();
      planet.position.set(x, y, z);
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
    const z = -214;
    const sx = pathX(z) + 3.9;
    const ground = heightAt(sx, z);
    const bodyY = ground + 2.9;
    const m = new BalloonMosaic(ctx.kit, 'chrome', 45);
    m.line([sx, ground, z], [sx, bodyY - 0.8, z], 0.16, [0x5a5a6a, 0x8a8a9a], { cluster: true });
    m.sphere([sx, ground + 0.2, z], 0.7, 0.18, [0x2a2550], { minY: 0 });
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
    ctx.physics.addCapsule(new THREE.Vector3(sx, ground, z), new THREE.Vector3(sx, bodyY - 0.8, z), 0.35);
    ctx.placement.reserve(sx, z, 2.6);

    this.snag.set(pathX(z) + 1.75, ground + 2.65, z + 0.2);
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
      const light = new THREE.PointLight(0xff3a5a, 0, 3, 2);
      light.position.copy(local);
      group.add(light);
      this.blink.push(light);
      this.group.add(group);
      this.antennas.push({ group, broken: false, fall: 0, velocity: new THREE.Vector3(), spin: new THREE.Vector3(), homePosition: start.clone() });
    });
  }

  private buildRocket(): void {
    const ctx = this.ctx;
    const z = -227;
    const x = pathX(z) - 7.5;
    const ground = heightAt(x, z);
    this.rocketBase.set(x, ground, z);
    const pad = new BalloonMosaic(ctx.kit, 'chrome', 55);
    pad.sphere([x, ground, z], 2.2, 0.24, [0x3a3a4a, 0x5a5a6a], { minY: 0, squash: [1, 0.22, 1] });
    pad.line([x - 2.4, ground, z - 0.6], [x - 2.4, ground + 7.5, z - 0.6], 0.14, [0xd7263d, 0xf4f1ea], { cluster: true });
    pad.line([x - 2.4, ground + 5.5, z - 0.6], [x - 1.0, ground + 5.5, z - 0.2], 0.1, [0xc9ccd3]);
    this.group.add(pad.build());
    ctx.culler.add(pad);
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
    this.rocketLight = new THREE.PointLight(0xffa040, 0, 18, 2);
    this.rocketLight.position.set(0, -0.2, 0);
    this.rocket.add(this.rocketLight);
    ctx.physics.addCapsule(new THREE.Vector3(x, ground, z), new THREE.Vector3(x, ground + 7, z), 1.3);
    ctx.placement.reserve(x, z, 3.2);
    const hit = hitProxy(this.rocket, new THREE.CylinderGeometry(1.2, 1.4, 7, 8), new THREE.Vector3(0, 3.5, 0));
    ctx.interactions.add({
      id: 'rocket',
      from: 49,
      to: 57,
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
    const geo = new THREE.TorusGeometry(95, 9, 8, 120, Math.PI);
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
          float ground = smoothstep(0.0, 18.0, vLocal.y);
          gl_FragColor = vec4(color, ground * uOpacity * (core * 0.5 + star));
        }`,
    });
    this.milkyWay = new THREE.Mesh(geo, mat);
    this.milkyWay.position.set(10, -8, -320);
    this.milkyWay.rotation.set(0, 0.15, 0.08);
    this.milkyWay.frustumCulled = false;
    this.group.add(this.milkyWay);
  }

  private breakAntenna(obj: THREE.Object3D | null): void {
    let antenna = this.antennas.find((a) => {
      let node: THREE.Object3D | null = obj;
      while (node) {
        if (node === a.group) return true;
        node = node.parent;
      }
      return false;
    });
    if (!antenna) antenna = this.antennas.find((a) => !a.broken);
    if (!antenna || antenna.broken) return;
    antenna.broken = true;
    antenna.velocity.set(-1.2 + Math.random(), 1.4, (Math.random() - 0.5) * 2);
    antenna.spin.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    this.ctx.audio.crack(this.snag);
    this.ctx.particles.sparks.burst(this.snag, 16, 2, new THREE.Color(0x9be8ff), 0.2, 0.6, 0.5, 1.5);
    if (this.antennas.every((a) => a.broken) && !this.freed) {
      this.freed = true;
      this.ctx.audio.chime(this.snag, 2);
      this.ctx.audio.whoosh(this.snag, 0.3);
      this.ctx.particles.sparks.burst(this.snag, 60, 3, new THREE.Color(0xffd27a), 0.35, 1.2, 0.5, 1.5);
    }
  }

  private spawnMeteor(ctx: WorldContext): void {
    const cam = ctx.camera.position;
    const from = new THREE.Vector3(cam.x - 30 + Math.random() * 60, 45 + Math.random() * 15, cam.z - 50 - Math.random() * 30);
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
    const solarWind = smoothstep(45.6, 47.2, time) * (1 - smoothstep(51.8, 54.5, time));
    ctx.physics.windStrength = 0.3 + solarWind * 4.2;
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

    const hero = ctx.hero;
    if (!this.freed && time >= 48.4 && time < STORY_TIMES.untangleHold + 6) {
      const k = clamp01((time - 48.4) / 1.4);
      this.heroTarget.copy(this.snag);
      if (k < 1) this.heroTarget.lerp(hero.position, 1 - k * k);
      hero.stuck = hero.position.distanceTo(this.snag) < 0.6;
      ctx.heroOverride = this.heroTarget;
      if (!this.windSounded) {
        this.windSounded = true;
        ctx.audio.whoosh(hero.position, 0.35);
      }
    } else if (this.freed) {
      if (this.freedAt < 0) this.freedAt = time;
      hero.stuck = false;
      ctx.heroOverride = null;
    }

    this.antennas.forEach((a, i) => {
      if (!a.broken) {
        this.blink[i].intensity = Math.sin(wallTime * 6 + i * 2) > 0.3 ? 1.5 : 0;
        return;
      }
      this.blink[i].intensity = 0;
      if (a.fall > 4) {
        a.group.visible = false;
        return;
      }
      a.fall += dt;
      a.velocity.y -= 3.5 * dt;
      a.group.position.addScaledVector(a.velocity, dt);
      a.group.rotation.x += a.spin.x * dt;
      a.group.rotation.y += a.spin.y * dt;
      a.group.rotation.z += a.spin.z * dt;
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
    const planetsVisible = ctx.camera.position.z < -168;
    this.planets.forEach((p, i) => {
      p.visible = planetsVisible;
      p.rotation.y = wallTime * (0.03 + i * 0.012);
    });

    const milky = smoothstep(52.5, 56, time);
    const mat = this.milkyWay.material as THREE.ShaderMaterial;
    mat.uniforms.uOpacity.value = milky * (1 - smoothstep(60, 64, time));
    mat.uniforms.uTime.value = wallTime;
    this.milkyWay.visible = mat.uniforms.uOpacity.value > 0.001;
  }

  public reset(ctx: WorldContext): void {
    this.freed = false;
    this.freedAt = -1;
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
    this.antennas.forEach((a) => {
      a.broken = false;
      a.fall = 0;
      a.group.visible = true;
      a.group.position.copy(a.homePosition);
      a.group.rotation.set(0, 0, 0);
    });
    ctx.hero.stuck = false;
  }

  public skipPast(): void {
    this.freed = true;
    this.freedAt = 0;
    this.popIndex = this.popTimes.length;
    this.meteorIndex = METEOR_TIMES.length;
    this.antennas.forEach((a) => {
      a.broken = true;
      a.fall = 5;
      a.group.visible = false;
    });
    this.rocketSkipped = true;
    this.rocket.visible = false;
  }
}
