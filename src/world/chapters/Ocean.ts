import * as THREE from 'three';
import { Animal, createJellyfish, createWhale } from '../Animals';
import { Companion, FRIENDS } from '../Companion';
import { AutoReact, Chapter, WorldContext, runAutoReacts } from '../Context';
import { SEA, heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { FloatingBalloons } from '../Props';
import { STORY_TIMES } from '../story';
import { createRandom } from '../util/math';
import { createCrab, createDolphin, createSeahorse, createTurtle } from '../Wildlife';
import { buildGate } from './gate';
import { animalTap, hitProxy, placeAnimal, worldOf } from './helpers';

interface School {
  bodies: THREE.InstancedMesh;
  tails: THREE.InstancedMesh;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  offsets: Array<{ phase: number; lane: THREE.Vector3; size: number }>;
  scatter: number;
}

const SEABED = SEA.level + 1 - SEA.depth;
const SUNRAY_LENGTH = 26;
const CLAM_Z = -226;
const CLAM_TAPS = 3;
const CLAM_RIBS = 11;
const CLAM_RIB_COLORS = [0xfff0e2, 0xffe3d0];
const CLAM_GROOVE_COLORS = [0xff7fa6, 0xf0689a];
const CLAM_OPEN_ANGLE = 1.15;

const JELLY_COLORS = [0xff7eb6, 0x8ce1ff, 0xc39bff, 0xffd166, 0x9bf6d8];
const FISH_CLEARANCE = 4;
const PARTY_SIGHT_RADIUS = 1.9;
const PARTY_CENTER_ABOVE_HERO = 0.9;
const BUBBLE_PATH_GAP = 2.3;
const BUBBLE_SPREAD = 2.4;

function besidePath(share: number): number {
  const offset = (share - 0.5) * 2;
  return Math.sign(offset) * (BUBBLE_PATH_GAP + Math.abs(offset) * BUBBLE_SPREAD);
}
const FISH_PALETTES = [
  [0xff7a1a, 0xffffff, 0xff9a3d],
  [0xffd23f, 0x4fc3ff, 0xffe680],
];

export class Ocean extends Chapter {
  private tentacles: THREE.Group[] = [];
  private octopusRoot = new THREE.Group();
  private octopusExcite = 99;
  private jellies: Array<{ animal: Animal; home: THREE.Vector3; phase: number }> = [];
  private whale!: Animal;
  private whaleCenter = new THREE.Vector3();
  private schools: School[] = [];
  private bubbles!: FloatingBalloons;
  private rays: THREE.Mesh[] = [];
  private autos: AutoReact[] = [];
  private bubbleTimer = 0;
  private bubbleColor = new THREE.Color(0xe8fbff);
  private dummy = new THREE.Object3D();
  private ctx!: WorldContext;
  private seahorses: Animal[] = [];
  private readonly clamLid = new THREE.Group();
  private readonly clam = new THREE.Group();
  private pearl!: Companion;
  private readonly pearlHome = new THREE.Vector3();
  private pearlFree = false;
  private clamTaps = 0;
  private clamShake = 99;

  constructor() {
    super('ocean', -174, -252);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    buildGate(ctx, this.group, -197, {
      title: 'WODNY ŚWIAT',
      pillar: [0x4fc3ff, 0xc9ccd3],
      arch: [0x4fc3ff, 0xffffff, 0x1b998b, 0xc9ccd3],
      letters: 0x141414,
      board: [0xffffff],
      finish: 'pearl',
      textHeight: 0.62,
    });
    this.buildOctopus();
    this.buildShip();
    this.buildJellies();
    this.buildWhale();
    this.buildSchools();
    this.buildBubbles();
    this.buildLight();
    this.buildClam();
    this.buildSwimmers();
    this.autos = [
      { at: 73.4, done: false, fire: () => this.exciteOctopus() },
      { at: 76.4, done: false, fire: () => this.whaleSong() },
      { at: 78.6, done: false, fire: () => this.jellies.forEach((j) => j.animal.react()) },
    ];
  }

  public isNear(camera: THREE.Vector3, time: number): boolean {
    return camera.y < 30 && time > 64 && time < 93;
  }

  private buildClam(): void {
    const ctx = this.ctx;
    const x = pathX(CLAM_Z) + 0.3;
    const ground = heightAt(x, CLAM_Z);
    this.clam.position.set(x, ground + 0.25, CLAM_Z);
    this.group.add(this.clam);
    const shell = (up: number) => {
      const mosaic = new BalloonMosaic(ctx.kit, 'pearl', 45);
      const fan = (u: number, v: number, out: THREE.Vector3) => {
        const angle = (u - 0.5) * Math.PI * 1.15;
        const reach = 0.25 + v * 1.75;
        const ridge = 1 + Math.cos(angle * CLAM_RIBS) * 0.07 * v;
        const arch = Math.sin(v * Math.PI * 0.86) * (0.72 + Math.cos(angle * CLAM_RIBS) * 0.1);
        out.set(Math.sin(angle) * reach * ridge, up * arch, Math.cos(angle) * reach * ridge - 0.9);
      };
      const isRib = (u: number) => Math.cos((u - 0.5) * Math.PI * 1.15 * CLAM_RIBS) > 0;
      mosaic.surface(fan, 0.13, CLAM_RIB_COLORS, { skip: (u) => !isRib(u) });
      mosaic.surface(fan, 0.13, CLAM_GROOVE_COLORS, { skip: isRib });
      const built = mosaic.build();
      ctx.culler.add(mosaic);
      return built;
    };
    this.clam.add(shell(-0.5));
    this.clamLid.position.set(0, 0.12, -0.9);
    const lid = shell(1);
    lid.position.z = 0.9;
    this.clamLid.add(lid);
    this.clam.add(this.clamLid);
    this.pearl = new Companion(ctx.kit, FRIENDS.pearl.color);
    this.pearlHome.set(x, ground + 0.62, CLAM_Z + 0.1);
    this.placePearl();
    ctx.placement.reserve(x, CLAM_Z, 2.8);
    const hit = hitProxy(this.clam, new THREE.SphereGeometry(1.9, 10, 8), new THREE.Vector3(0, 0.6, 0));
    ctx.interactions.add({
      id: 'pearl',
      from: STORY_TIMES.pearlHold - 0.8,
      to: STORY_TIMES.pearlHold + 1.6,
      hint: 'Zapukaj w muszlę, aby obudzić Perełkę',
      progress: () => `${this.clamTaps}/${CLAM_TAPS}`,
      blockingAt: STORY_TIMES.pearlHold,
      autoCompleteAfter: 25,
      targets: () => [hit],
      onTap: () => this.knockClam(),
      isDone: () => this.clamTaps >= CLAM_TAPS,
      autoComplete: () => this.knockClam(),
    });
  }

  private placePearl(): void {
    this.pearlFree = false;
    this.pearl.placeAt(this.pearlHome);
    this.group.add(this.pearl.group);
  }

  private freePearl(): void {
    this.pearlFree = true;
    this.ctx.hero.welcome(this.pearl);
  }

  private knockClam(): void {
    if (this.clamTaps >= CLAM_TAPS) return;
    this.clamTaps++;
    this.clamShake = 0;
    const p = worldOf(this.clam, [0, 0.6, 0]);
    this.ctx.audio.bubbles(p, 5);
    this.ctx.audio.chime(p, this.clamTaps * 3);
    if (this.clamTaps < CLAM_TAPS) return;
    this.ctx.audio.chime(p, 14);
    this.ctx.particles.sparks.burst(p, 90, 4, new THREE.Color(0xffe4fb), 0.24, 1.6, -0.5, 1.4);
    window.setTimeout(() => {
      if (this.clamTaps >= CLAM_TAPS) this.freePearl();
    }, 550);
  }

  public skipPast(): void {
    this.clamTaps = CLAM_TAPS;
    this.freePearl();
  }

  private updateClam(dt: number, wallTime: number): void {
    this.clamShake += dt;
    const open = -CLAM_OPEN_ANGLE * (this.clamTaps / CLAM_TAPS) - 0.08 - Math.sin(wallTime * 1.3) * 0.03;
    const rattle = this.clamShake < 0.5 ? Math.sin(this.clamShake * 40) * 0.1 * (1 - this.clamShake * 2) : 0;
    this.clamLid.rotation.x = THREE.MathUtils.lerp(this.clamLid.rotation.x, open, Math.min(1, dt * 5)) + rattle * 0.3;
    this.clam.rotation.z = rattle;
  }

  private buildSwimmers(): void {
    const ctx = this.ctx;
    const turtleRoutes: Array<[number, number, number, number]> = [
      [71.4, -207, 1, 4.4],
      [73.2, -210, 1, 5.6],
      [77.4, -223, -1, 4.6],
    ];
    turtleRoutes.forEach(([at, z, side, height], i) => {
      const cx = pathX(z);
      this.addCrossing(ctx, {
        id: `turtle-${i}`,
        animal: createTurtle(ctx.kit),
        route: [new THREE.Vector3(cx - side * 13, SEABED + height + 1.5, z - 2), new THREE.Vector3(cx, SEABED + height - 0.8, z + 2), new THREE.Vector3(cx + side * 13, SEABED + height + 2, z - 1)],
        at,
        duration: 7,
        gait: 'swim',
        scale: 1.15,
        hint: i === 0 ? 'Dotknij żółwia' : undefined,
        onTap: (p) => ctx.audio.bubbles(p, 8),
      });
    });
    [74.6, 75.1, 78.8].forEach((at, i) => {
      const z = -213 - i * 3.5;
      const side = i % 2 === 0 ? 1 : -1;
      this.addCrossing(ctx, {
        id: `crab-${i}`,
        animal: createCrab(ctx.kit),
        route: [new THREE.Vector3(pathX(z) - side * 6, SEABED, z), new THREE.Vector3(pathX(z), SEABED, z + 0.6), new THREE.Vector3(pathX(z) + side * 6, SEABED, z)],
        at,
        duration: 5,
        gait: 'waddle',
        scale: 1.25,
        hint: i === 0 ? 'Dotknij kraba' : undefined,
        onTap: (p) => ctx.audio.squeak(p, 0.2),
      });
    });
    [87.3, 87.9, 88.5].forEach((at, i) => {
      const z = -241.5 - i * 1.2;
      const cx = pathX(z);
      this.addCrossing(ctx, {
        id: `dolphin-${i}`,
        animal: createDolphin(ctx.kit),
        route: [new THREE.Vector3(cx - 8, -4, z), new THREE.Vector3(cx - 4, 0.6, z), new THREE.Vector3(cx, 3.1, z), new THREE.Vector3(cx + 4, 0.6, z), new THREE.Vector3(cx + 8, -4, z)],
        at,
        duration: 2.8,
        gait: 'swim',
        hint: i === 0 ? 'Dotknij delfina' : undefined,
        onStart: () => ctx.audio.splash(new THREE.Vector3(cx - 4, SEA.level, z), 0.8),
        onTap: (p) => ctx.audio.squeak(p, 0.22),
      });
    });
    const spots: Array<[number, number, number]> = [
      [-203, 2.4, 0xffb347],
      [-216.5, -2.3, 0xff7eb6],
      [-222.6, 1.9, 0x9bf6d8],
    ];
    spots.forEach(([z, dx, color], i) => {
      const seahorse = createSeahorse(ctx.kit, color);
      const x = pathX(z) + dx;
      placeAnimal(ctx, this.group, seahorse, x, z, 0.8, { y: heightAt(x, z) + 1.5, scale: 1.2, collide: false, face: new THREE.Vector3(pathX(z), 0, z + 5) });
      this.seahorses.push(seahorse);
      animalTap(ctx, `seahorse-${i}`, seahorse, 70, 86, 'Dotknij konika morskiego', () => ctx.audio.chime(seahorse.root.position, 9 + i * 2));
    });
  }

  private buildOctopus(): void {
    const ctx = this.ctx;
    const z = -211;
    const cx = pathX(z) - 9.5;
    const ground = heightAt(cx, z);
    const headY = 5.2;
    this.octopusRoot.position.set(cx, ground, z);
    this.octopusRoot.rotation.y = 0.5;
    this.group.add(this.octopusRoot);
    const skin = [0xd8346a, 0xe0507e, 0xc62a5e];
    const head = new BalloonMosaic(ctx.kit, 'pearl', 60);
    head.sphere([0, headY, 0], 2.3, 0.26, skin, { squash: [1, 1.25, 1] });
    head.sphere([0, headY - 1.6, 0], 1.7, 0.24, skin, { squash: [1.1, 0.55, 1.1], maxY: 0.2 });
    [-0.85, 0.85].forEach((dz) => {
      head.sphere([1.95, headY - 0.6, dz], 0.55, 0.12, [0xffffff], { finish: 'pearl' });
      head.ball([2.45, headY - 0.6, dz], 0.24, 0x111111, { finish: 'chrome' });
      head.ball([2.62, headY - 0.48, dz + 0.06], 0.07, 0xffffff, { finish: 'glow' });
    });
    this.octopusRoot.add(head.build());
    ctx.culler.add(head);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(angle) * 1.2, headY - 2.0, Math.sin(angle) * 1.2);
      pivot.rotation.y = -angle;
      const arm = new BalloonMosaic(ctx.kit, 'pearl', 55);
      const reach = 4.2 + (i % 3) * 0.6;
      const curl = i % 2 === 0 ? 1 : -1;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(reach * 0.35, -1.6, 0),
        new THREE.Vector3(reach * 0.75, -headY + 2.6, curl * 0.4),
        new THREE.Vector3(reach, -headY + 2.3, curl * 1.0),
        new THREE.Vector3(reach * 0.88, -headY + 3.1, curl * 1.5),
      ]);
      arm.curve(curve, (t) => 0.46 - t * 0.33, skin, { cluster: true });
      for (let k = 2; k < 14; k++) {
        const t = k / 15;
        const p = curve.getPointAt(t);
        arm.ball(p.add(new THREE.Vector3(0, -0.42 + t * 0.3, 0)), 0.1 - t * 0.04, 0xffc2d4);
      }
      pivot.add(arm.build());
      ctx.culler.add(arm);
      this.octopusRoot.add(pivot);
      this.tentacles.push(pivot);
    }
    ctx.physics.addSphere(new THREE.Vector3(cx, ground + headY, z), 2.6);
    ctx.placement.reserve(cx, z, 6);
    const hit = hitProxy(this.octopusRoot, new THREE.SphereGeometry(3.4, 10, 8), new THREE.Vector3(0, headY - 0.8, 0));
    ctx.interactions.add({
      id: 'octopus',
      from: 71,
      to: 80,
      hint: 'Dotknij ośmiornicy',
      friend: true,
      targets: () => [hit],
      onTap: () => this.exciteOctopus(),
      isDone: () => false,
    });
  }

  private exciteOctopus(): void {
    if (this.octopusExcite < 1.5) return;
    this.octopusExcite = 0;
    const p = worldOf(this.octopusRoot, [0, 5, 0]);
    this.ctx.audio.bubbles(p, 14);
    this.ctx.audio.squeak(p, 0.18);
  }

  private buildShip(): void {
    const ctx = this.ctx;
    const z = -222;
    const cx = pathX(z) + 9.5;
    const ground = heightAt(cx, z);
    const ship = new THREE.Group();
    ship.position.set(cx, ground - 0.3, z);
    ship.rotation.set(0.12, -0.7, -0.18);
    const m = new BalloonMosaic(ctx.kit, 'latex', 55);
    const hullLength = 9;
    const hullWood = [0x6b4a2e, 0x7a5636, 0x5c3e26];
    m.surface(
      (u, v, out) => {
        const x = (u - 0.5) * hullLength;
        const taper = 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 0.85;
        const angle = Math.PI * (0.05 + v * 0.9);
        out.set(x, 1.9 - Math.sin(angle) * 1.7 * (0.6 + taper * 0.4), Math.cos(angle) * 1.9 * taper);
      },
      0.22,
      hullWood,
      { skip: (u, v) => u > 0.62 && u < 0.78 && v > 0.35 && v < 0.62 }
    );
    m.panel([-hullLength * 0.42, 1.95, 1.3], new THREE.Vector3(hullLength * 0.84, 0, 0), new THREE.Vector3(0, 0, -2.6), 0.18, [0x8a6a44, 0x9a7a50]);
    m.line([0.6, 1.9, 0], [1.4, 7.2, 0.3], 0.17, [0x5c3e26], { cluster: true });
    m.line([0.95, 5.6, -1.6], [1.2, 5.6, 1.9], 0.1, [0x5c3e26]);
    m.panel([1.1, 3.0, -1.3], new THREE.Vector3(0.15, 0, 2.6), new THREE.Vector3(0.1, 2.4, 0), 0.13, [0xf1ead8, 0xe2d8c0], {
      finish: 'pearl',
      skip: (u, v) => u > 0.55 && v > 0.6 - (u - 0.55),
    });
    m.ball([-3.2, 2.4, 0.2], 0.45, 0xf2b230, { finish: 'chrome' });
    m.sphere([-3.2, 2.0, 0.2], 0.6, 0.14, [0x8a5a2b], { minY: -0.2 });
    ship.add(m.build());
    ctx.culler.add(m);
    this.group.add(ship);
    ctx.placement.reserve(cx, z, 5.5);
    ship.updateMatrixWorld(true);
    const a = new THREE.Vector3(-hullLength * 0.4, 1.2, 0).applyMatrix4(ship.matrixWorld);
    const b = new THREE.Vector3(hullLength * 0.4, 1.2, 0).applyMatrix4(ship.matrixWorld);
    ctx.physics.addCapsule(a, b, 1.9);
  }

  private buildJellies(): void {
    const ctx = this.ctx;
    const random = createRandom(77);
    for (let i = 0; i < 7; i++) {
      const z = -188 - i * 4.2;
      const side = i % 2 === 0 ? 1 : -1;
      const home = new THREE.Vector3(pathX(z) + side * (3.2 + random() * 3), SEABED + 3.4 + random() * 3.2, z);
      const jelly = createJellyfish(ctx.kit, JELLY_COLORS[i % JELLY_COLORS.length]);
      jelly.root.scale.setScalar(0.9 + random() * 0.6);
      jelly.root.position.copy(home);
      this.group.add(jelly.root);
      this.jellies.push({ animal: jelly, home, phase: random() * 10 });
      animalTap(ctx, `jelly-${i}`, jelly, 69.5, 80, i === 0 ? 'Dotknij meduzy' : undefined, () => ctx.audio.chime(jelly.root.position, 5 + (i % 3) * 2), 0.8);
    }
  }

  private buildWhale(): void {
    const ctx = this.ctx;
    this.whale = createWhale(ctx.kit);
    this.whale.root.scale.setScalar(1.5);
    this.whaleCenter.set(pathX(-212), SEABED + 11, -212);
    this.group.add(this.whale.root);
    animalTap(ctx, 'whale', this.whale, 73, 86, 'Dotknij wieloryba', () => this.whaleSong(), 3);
  }

  private whaleSong(): void {
    this.whale.react();
    this.ctx.audio.whale(this.whale.root.position);
    setTimeout(() => this.ctx.audio.bubbles(this.whale.root.position, 8), 400);
  }

  private buildSchools(): void {
    const ctx = this.ctx;
    const random = createRandom(9);
    const centers = [new THREE.Vector3(pathX(-198) + 2, SEABED + 3.2, -198), new THREE.Vector3(pathX(-218) - 2, SEABED + 7.5, -218)];
    centers.forEach((center, s) => {
      const count = ctx.quality === 'low' ? 14 : 26;
      const palette = FISH_PALETTES[s % FISH_PALETTES.length];
      const bodies = new THREE.InstancedMesh(ctx.kit.roundGeometry, ctx.kit.instanced('pearl'), count);
      const tails = new THREE.InstancedMesh(ctx.kit.roundMidGeometry, ctx.kit.instanced('latex'), count);
      const color = new THREE.Color();
      const offsets: School['offsets'] = [];
      for (let i = 0; i < count; i++) {
        bodies.setColorAt(i, color.setHex(palette[i % palette.length]));
        tails.setColorAt(i, color.setHex(palette[(i + 2) % palette.length]));
        offsets.push({ phase: random() * Math.PI * 2, lane: new THREE.Vector3((random() - 0.5) * 2.4, (random() - 0.5) * 1.6, (random() - 0.5) * 2.4), size: 0.75 + random() * 0.5 });
      }
      [bodies, tails].forEach((m) => {
        m.frustumCulled = false;
        m.castShadow = true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        this.group.add(m);
      });
      const school: School = { bodies, tails, center, radius: 5 + s, speed: 0.35 + s * 0.08, offsets, scatter: 0 };
      this.schools.push(school);
      ctx.interactions.add({
        id: `school-${s}`,
        from: 69.5,
        to: 80,
        hint: s === 0 ? 'Spłosz ławicę ryb' : undefined,
        friend: true,
        targets: () => [bodies],
        anchor: () => center,
        onTap: (point) => {
          school.scatter = 2.2;
          ctx.audio.bubbles(point ?? center, 10);
        },
        isDone: () => false,
      });
    });
    this.updateSchools(0, 0);
  }

  private keepClearOfViewer(position: THREE.Vector3): void {
    const viewer = this.ctx.camera.position;
    const away = position.clone().sub(viewer);
    const distance = away.length();
    if (distance >= FISH_CLEARANCE || distance < 0.001) return;
    position.copy(viewer).addScaledVector(away, (FISH_CLEARANCE * 0.6 + distance * 0.4) / distance);
  }

  private keepPartyInSight(position: THREE.Vector3): void {
    const viewer = this.ctx.camera.position;
    const partyCenter = this.ctx.hero.body.position.clone();
    partyCenter.y += PARTY_CENTER_ABOVE_HERO;
    const sightLine = new THREE.Line3(viewer, partyCenter);
    const nearest = sightLine.closestPointToPoint(position, true, new THREE.Vector3());
    const away = position.clone().sub(nearest);
    const distance = away.length();
    if (distance >= PARTY_SIGHT_RADIUS || distance < 0.001) return;
    position.copy(nearest).addScaledVector(away, (PARTY_SIGHT_RADIUS * 0.7 + distance * 0.3) / distance);
  }

  private updateSchools(wallTime: number, dt: number): void {
    const forward = new THREE.Vector3();
    for (const school of this.schools) {
      school.scatter = Math.max(0, school.scatter - dt);
      const spread = 1 + school.scatter * 0.9;
      school.offsets.forEach((o, i) => {
        const a = wallTime * school.speed * (1 + school.scatter * 0.6) + o.phase * 0.15 + i * 0.05;
        const p = new THREE.Vector3(
          school.center.x + Math.cos(a) * school.radius + o.lane.x * spread,
          school.center.y + Math.sin(a * 2 + o.phase) * 0.5 + o.lane.y * spread,
          school.center.z + Math.sin(a) * school.radius * 0.7 + o.lane.z * spread
        );
        this.keepClearOfViewer(p);
        this.keepPartyInSight(p);
        forward.set(-Math.sin(a), 0, Math.cos(a) * 0.7).normalize();
        const yaw = Math.atan2(-forward.z, forward.x);
        const wiggle = Math.sin(wallTime * 9 + o.phase) * 0.25;
        this.dummy.position.copy(p);
        this.dummy.rotation.set(0, yaw + wiggle * 0.3, 0);
        this.dummy.scale.set(0.34 * o.size, 0.2 * o.size, 0.13 * o.size);
        this.dummy.updateMatrix();
        school.bodies.setMatrixAt(i, this.dummy.matrix);
        const tail = p.clone().addScaledVector(forward, -0.36 * o.size);
        this.dummy.position.copy(tail);
        this.dummy.rotation.set(0, yaw - wiggle, 0);
        this.dummy.scale.set(0.06 * o.size, 0.16 * o.size, 0.03 * o.size);
        this.dummy.updateMatrix();
        school.tails.setMatrixAt(i, this.dummy.matrix);
      });
      school.bodies.instanceMatrix.needsUpdate = true;
      school.tails.instanceMatrix.needsUpdate = true;
      school.bodies.computeBoundingSphere();
    }
  }

  private buildBubbles(): void {
    const ctx = this.ctx;
    const random = createRandom(303);
    const homes: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const z = -192 - random() * 30;
      homes.push(new THREE.Vector3(pathX(z) + besidePath(random()), SEABED + 1.6 + random() * 2.8, z));
    }
    this.bubbles = new FloatingBalloons(ctx.kit, ctx.physics, homes, [0xe8fbff, 0xc6f0ff, 0xf4f8ff, 0xd8ccff], 0.3, true);
    this.bubbles.mesh.material = ctx.kit.instanced('pearl');
    this.group.add(this.bubbles.mesh);
    ctx.interactions.add({
      id: 'sea-bubbles',
      from: 70,
      to: 80,
      hint: 'Przebij bąbelki',
      anchor: () => this.bubbles.nearestAhead(ctx.camera),
      targets: () => [this.bubbles.mesh],
      onTap: (_p, _o, instanceId) => {
        this.bubbles.pop(instanceId ?? this.bubbles.nearestIndexAhead(ctx.camera), ctx.particles, ctx.audio);
      },
      isDone: () => false,
    });
  }

  private buildLight(): void {
    const rayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0 } },
      vertexShader: `
        varying float vHeight;
        void main() {
          vHeight = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying float vHeight;
        void main() {
          gl_FragColor = vec4(vec3(0.6, 0.92, 1.0), pow(vHeight, 1.6) * uOpacity);
        }`,
    });
    const random = createRandom(55);
    for (let i = 0; i < 9; i++) {
      const z = -188 - i * 6;
      const geo = new THREE.CylinderGeometry(1.4 + random(), 0.3, SUNRAY_LENGTH, 10, 1, true);
      geo.translate(0, SUNRAY_LENGTH / 2, 0);
      const ray = new THREE.Mesh(geo, rayMat);
      ray.position.set(pathX(z) + (random() - 0.5) * 18, SEABED, z);
      ray.rotation.set(-0.12 + (random() - 0.5) * 0.1, 0, 0.25 + (random() - 0.5) * 0.15);
      ray.userData.phase = random() * 10;
      ray.userData.noCollide = true;
      this.rays.push(ray);
      this.group.add(ray);
    }
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    runAutoReacts(this.autos, time);
    ctx.physics.windStrength = 0.25;
    ctx.physics.gustiness = 0.15;
    const underwater = ctx.atmosphere.underwater;

    this.octopusExcite += dt;
    const excite = this.octopusExcite < 3 ? Math.exp(-this.octopusExcite * 0.9) : 0;
    this.tentacles.forEach((pivot, i) => {
      pivot.rotation.z = Math.sin(wallTime * (0.8 + excite * 4) + i * 0.9) * (0.12 + excite * 0.35);
      pivot.rotation.x = Math.cos(wallTime * 0.7 + i * 1.3) * (0.08 + excite * 0.2);
    });
    this.octopusRoot.position.y = heightAt(this.octopusRoot.position.x, this.octopusRoot.position.z) + Math.sin(wallTime * 0.8) * 0.15 + excite * 0.6;
    if (this.octopusExcite < 1.2) {
      const origin = worldOf(this.octopusRoot, [0, 3.4, 0]);
      for (let i = 0; i < 4; i++) {
        ctx.particles.water.emit(origin, new THREE.Vector3((Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2), this.bubbleColor, 0.14 + Math.random() * 0.12, 2.2, -2.5, 0.8);
      }
    }

    this.jellies.forEach(({ animal, home, phase }) => {
      const t = wallTime * 0.6 + phase;
      const boost = animal.reactAge < 1.5 ? Math.sin(animal.reactAge * 2.1) * 0.8 : 0;
      animal.root.position.set(home.x + Math.sin(t * 0.7) * 0.5, home.y + Math.sin(t) * 0.6 + boost, home.z + Math.cos(t * 0.5) * 0.5);
      animal.update(wallTime + phase, dt);
    });

    const wa = wallTime * 0.16;
    const whalePos = new THREE.Vector3(this.whaleCenter.x + Math.cos(wa) * 16, this.whaleCenter.y + Math.sin(wa * 2) * 1.2, this.whaleCenter.z + Math.sin(wa) * 7);
    const heading = new THREE.Vector3(-Math.sin(wa) * 16, 0, Math.cos(wa) * 7);
    this.whale.root.position.copy(whalePos);
    this.whale.root.rotation.set(0, Math.atan2(-heading.z, heading.x), Math.sin(wa * 2) * 0.08);
    this.whale.update(wallTime, dt);

    this.updateClam(dt, wallTime);
    if (!this.pearlFree) this.pearl.update(this.pearlHome, 6, dt, 0.8);
    this.seahorses.forEach((seahorse, i) => {
      seahorse.root.position.y = seahorse.root.userData.baseY + Math.sin(wallTime * 1.1 + i * 2) * 0.25;
      seahorse.update(wallTime + i, dt);
    });
    this.updateSchools(wallTime, dt);
    this.bubbles.sync(wallTime);

    this.bubbleTimer -= dt;
    if (underwater > 0.5 && this.bubbleTimer <= 0) {
      this.bubbleTimer = 0.05;
      const cam = ctx.camera.position;
      const origin = new THREE.Vector3(cam.x + (Math.random() - 0.5) * 14, heightAt(cam.x, cam.z) + 0.2, cam.z - 2 - Math.random() * 14);
      ctx.particles.water.emit(origin, new THREE.Vector3((Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.3), this.bubbleColor, 0.06 + Math.random() * 0.1, 5, -1.2, 0.4);
    }

    this.rays.forEach((ray) => {
      (ray.material as THREE.ShaderMaterial).uniforms.uOpacity.value = underwater * 0.12;
      ray.scale.x = 1 + Math.sin(wallTime * 0.5 + ray.userData.phase) * 0.15;
    });
  }

  public reset(): void {
    this.autos.forEach((a) => (a.done = false));
    this.octopusExcite = 99;
    this.clamTaps = 0;
    this.placePearl();
    this.bubbles.reset(true);
  }
}
