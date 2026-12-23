import * as THREE from 'three';
import { Animal, createBird } from '../Animals';
import { cameraPositionAt } from '../CameraPath';
import { Chapter, WorldContext } from '../Context';
import { CLOUD_DECK, SEA, SPACE, heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { HotAirBalloon } from '../Props';
import { STORY_TIMES } from '../story';
import { createRandom } from '../util/math';
import { createCloudSheep } from '../Wildlife';
import { animalTap, hitProxy, placeAnimal, worldOf } from './helpers';

const ASCENT_RING_TIMES = [37.2, 38.4, 39.4, 43.2, 44.2];
const DIVE_RING_TIMES = [62.0, 62.9, 65.3, 66.2, 67.1];
const RING_RADIUS = 5.2;
const RING_PASS_LEAD = 0.25;
const RING_PALETTES = [
  [0xffd23f, 0xffffff],
  [0xff5d8f, 0xffffff],
  [0x5fd4ff, 0xffffff],
  [0xb98bff, 0xffffff],
  [0x9bf6bb, 0xffffff],
];
const CLOUD_TINTS = [0xffffff, 0xf4f8ff, 0xffeef4];
const VISIBLE_SPANS: Array<[number, number]> = [
  [28, 47.5],
  [STORY_TIMES.diveHold - 1, 69],
];

interface FlightRing {
  time: number;
  group: THREE.Group;
  passedAt: number;
}

interface Burner {
  balloon: HotAirBalloon;
  home: THREE.Vector3;
  boost: number;
}

export class SkyRoute extends Chapter {
  private rings: FlightRing[] = [];
  private sheep: Animal[] = [];
  private burners: Burner[] = [];
  private boats: THREE.Group[] = [];
  private launched = false;
  private jumped = false;
  private launchBurst = 0;
  private streakTimer = 0;
  private streakColor = new THREE.Color(0xeaf6ff);
  private flameColor = new THREE.Color(0xffc45a);

  constructor() {
    super('sky', 0, 0);
  }

  public isNear(_camera: THREE.Vector3, time: number): boolean {
    return VISIBLE_SPANS.some(([from, to]) => time > from && time < to);
  }

  public build(ctx: WorldContext): void {
    this.buildRings(ctx);
    this.buildClouds(ctx);
    this.buildSheep(ctx);
    this.buildFlocks(ctx);
    this.buildHotAirBalloons(ctx);
    this.buildCoast(ctx);
    ctx.interactions.add({
      id: 'liftoff',
      from: STORY_TIMES.liftHold - 0.6,
      to: STORY_TIMES.liftHold + 2,
      hint: 'Przesuń palcem w górę, aby wzlecieć',
      gesture: 'swipe-up',
      blockingAt: STORY_TIMES.liftHold,
      autoCompleteAfter: 25,
      targets: () => ctx.hero.getHitTargets(),
      anchor: () => ctx.hero.position,
      onTap: () => this.launch(ctx),
      isDone: () => this.launched,
      autoComplete: () => this.launch(ctx),
    });
    ctx.interactions.add({
      id: 'jump',
      from: STORY_TIMES.diveHold - 0.6,
      to: STORY_TIMES.diveHold + 2,
      hint: 'Przesuń palcem w dół, aby zanurkować',
      gesture: 'swipe-down',
      blockingAt: STORY_TIMES.diveHold,
      autoCompleteAfter: 25,
      targets: () => ctx.hero.getHitTargets(),
      anchor: () => ctx.hero.position,
      onTap: () => this.jump(ctx),
      isDone: () => this.jumped,
      autoComplete: () => this.jump(ctx),
    });
  }

  private launch(ctx: WorldContext): void {
    if (this.launched) return;
    this.launched = true;
    this.launchBurst = 1.6;
    ctx.audio.burner(ctx.hero.position);
    ctx.audio.whoosh(ctx.hero.position, 0.4);
    ctx.audio.chime(ctx.hero.position, 4);
  }

  private jump(ctx: WorldContext): void {
    if (this.jumped) return;
    this.jumped = true;
    ctx.audio.whoosh(ctx.hero.position, 0.45);
    ctx.audio.chime(ctx.hero.position, -3);
  }

  private buildRings(ctx: WorldContext): void {
    [...ASCENT_RING_TIMES, ...DIVE_RING_TIMES].forEach((time, i) => {
      const center = cameraPositionAt(time);
      const direction = cameraPositionAt(time + 0.1).sub(cameraPositionAt(time - 0.1)).normalize();
      const group = new THREE.Group();
      group.position.copy(center);
      const mosaic = new BalloonMosaic(ctx.kit, 'pearl', 60);
      mosaic.ring([0, 0, 0], RING_RADIUS, direction, 0.34, RING_PALETTES[i % RING_PALETTES.length], { cluster: true });
      group.add(mosaic.build(false));
      ctx.culler.add(mosaic);
      this.group.add(group);
      this.rings.push({ time, group, passedAt: -1 });
    });
  }

  private cloud(ctx: WorldContext, center: THREE.Vector3, size: number, random: () => number): void {
    const mosaic = new BalloonMosaic(ctx.kit, 'pearl', 80);
    const puffs = 3 + Math.floor(random() * 3);
    for (let i = 0; i < puffs; i++) {
      const spread = i - (puffs - 1) / 2;
      const radius = size * (1 - Math.abs(spread) * 0.22) * (0.85 + random() * 0.25);
      mosaic.sphere([spread * size * 1.05, radius * 0.3, (random() - 0.5) * size * 0.8], radius, radius * 0.27, CLOUD_TINTS, { squash: [1.15, 0.72, 1], minY: -0.65 });
    }
    const cloud = mosaic.build(false);
    cloud.position.copy(center);
    ctx.culler.add(mosaic);
    this.group.add(cloud);
  }

  private buildClouds(ctx: WorldContext): void {
    const random = createRandom(4242);
    const count = ctx.quality === 'low' ? 5 : 9;
    const column = (baseZ: number, fromY: number, toY: number) => {
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const y = THREE.MathUtils.lerp(fromY, toY, i / (count - 1));
        const z = baseZ - 14 - random() * 26;
        this.cloud(ctx, new THREE.Vector3(pathX(baseZ) + side * (10 + random() * 14), y, z), 2.6 + random() * 2.2, random);
      }
    };
    column(-116, 26, 176);
    column(-192, 22, 180);
  }

  private buildSheep(ctx: WorldContext): void {
    const spots: Array<[number, number, number, number]> = [
      [-122, -5.5, 52, 38],
      [-124, 5.8, 74, 39],
      [-198, -5.5, 62, 64],
      [-199, 5.5, 142, 62],
    ];
    const random = createRandom(88);
    spots.forEach(([z, dx, y, around], i) => {
      const x = pathX(z) + dx;
      this.cloud(ctx, new THREE.Vector3(x, y - 1.9, z), 2.3, random);
      const sheep = createCloudSheep(ctx.kit);
      placeAnimal(ctx, this.group, sheep, x, z, 0, { y: y, scale: 1.7, collide: false, face: new THREE.Vector3(pathX(z), y, z + 12) });
      this.sheep.push(sheep);
      animalTap(ctx, `cloud-sheep-${i}`, sheep, around - 3, around + 3, 'Dotknij chmurkowej owieczki', () => {
        ctx.audio.squeak(sheep.root.position, 0.2);
        ctx.audio.chime(sheep.root.position, 6 + i);
      });
    });
  }

  private buildFlocks(ctx: WorldContext): void {
    const flock = (id: string, at: number, from: THREE.Vector3, to: THREE.Vector3, colors: number[], hint: string) => {
      const side = new THREE.Vector3().subVectors(to, from).cross(new THREE.Vector3(0, 1, 0)).normalize();
      const back = new THREE.Vector3().subVectors(from, to).normalize();
      for (let i = 0; i < 7; i++) {
        const rank = Math.ceil(i / 2);
        const offset = side.clone().multiplyScalar((i % 2 === 0 ? 1 : -1) * rank * 1.5).addScaledVector(back, rank * 1.5);
        const middle = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 1.5, 0));
        this.addCrossing(ctx, {
          id: `${id}-${i}`,
          animal: createBird(ctx.kit, colors[i % colors.length]),
          route: [from, middle, to].map((p) => p.clone().add(offset)),
          at,
          duration: 5,
          gait: 'fly',
          scale: 2.2,
          hint: i === 0 ? hint : undefined,
          onTap: (p) => ctx.audio.chirp(p, 0.2),
        });
      }
    };
    flock('geese', 36.6, new THREE.Vector3(pathX(-132) - 24, 30, -134), new THREE.Vector3(pathX(-132) + 26, 50, -138), [0xffffff, 0xe9edf5], 'Pomachaj żurawiom');
    flock('gulls', 64.6, new THREE.Vector3(pathX(-200) + 24, 40, -204), new THREE.Vector3(pathX(-200) - 26, 26, -206), [0xffffff, 0xcfe4f2], 'Dotknij mew');
  }

  private buildHotAirBalloons(ctx: WorldContext): void {
    const spots: Array<{ at: THREE.Vector3; palette: number[]; from: number; to: number }> = [
      { at: new THREE.Vector3(pathX(-140) + 8, 36, -142), palette: [0xd7263d, 0xf6c95b, 0xffffff, 0xf6c95b], from: 35.5, to: 40 },
      { at: new THREE.Vector3(pathX(-140) - 10, 62, -146), palette: [0x2364aa, 0x4fb3e8, 0xffffff, 0x4fb3e8], from: 37.5, to: 41 },
      { at: new THREE.Vector3(pathX(-208) + 9, 48, -212), palette: [0x7b4ea3, 0xf28fad, 0xffffff, 0xf28fad], from: 64, to: 68 },
    ];
    spots.forEach(({ at, palette, from, to }, i) => {
      const balloon = new HotAirBalloon(ctx.kit, palette, ctx.textures.glow, false);
      balloon.group.position.copy(at);
      this.group.add(balloon.group);
      const burner: Burner = { balloon, home: at, boost: 0 };
      this.burners.push(burner);
      const hit = hitProxy(balloon.group, new THREE.SphereGeometry(4.4, 10, 8), new THREE.Vector3(0, 5.6, 0));
      ctx.interactions.add({
        id: `sky-balloon-${i}`,
        from,
        to,
        hint: 'Odpal palnik balonu',
        friend: true,
        targets: () => [hit],
        onTap: () => {
          burner.boost = 2.5;
          balloon.burning = 1.6;
          ctx.audio.burner(balloon.group.position);
        },
        isDone: () => false,
      });
    });
  }

  private buildCoast(ctx: WorldContext): void {
    const lighthouseZ = -136;
    const x = pathX(lighthouseZ) - 15;
    const ground = heightAt(x, lighthouseZ) - 0.4;
    const tower = new BalloonMosaic(ctx.kit, 'latex', 60);
    const towerHeight = 11;
    tower.surface(
      (u, v, out) => {
        const radius = 1.7 - v * 0.6;
        out.set(x + Math.cos(u * Math.PI * 2) * radius, ground + v * towerHeight, lighthouseZ + Math.sin(u * Math.PI * 2) * radius);
      },
      0.26,
      (p) => (Math.floor((p.y - ground) / 1.9) % 2 === 0 ? 0xd7263d : 0xffffff),
      { closedU: true }
    );
    tower.ring([x, ground + towerHeight + 0.2, lighthouseZ], 1.35, new THREE.Vector3(0, 1, 0), 0.2, [0x2a2a3a]);
    tower.sphere([x, ground + towerHeight + 1.1, lighthouseZ], 0.75, 0.24, [0xfff1b8], { finish: 'glow' });
    tower.sphere([x, ground + towerHeight + 2, lighthouseZ], 0.9, 0.22, [0xd7263d], { minY: 0.1 });
    this.group.add(tower.build());
    ctx.culler.add(tower);
    ctx.placement.reserve(x, lighthouseZ, 3);

    const sails = [0xffd23f, 0xff5d8f, 0x5fd4ff, 0xffffff];
    const berths: Array<[number, number]> = [
      [6, -156],
      [-7, -168],
      [13, -182],
      [-16, -206],
    ];
    berths.forEach(([dx, z], i) => {
      const boat = new THREE.Group();
      const m = new BalloonMosaic(ctx.kit, 'latex', 60);
      m.surface((u, v, out) => {
        const taper = 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.4) * 0.9;
        const angle = Math.PI * v;
        out.set((u - 0.5) * 4.4, 0.45 - Math.sin(angle) * 0.75 * taper, Math.cos(angle) * 0.85 * taper);
      }, 0.2, [0x8a5a2b, 0xb3803f]);
      m.line([0, 0.4, 0], [0, 4.6, 0], 0.1, [0x5c3a1e]);
      m.panel([0.15, 0.9, 0], new THREE.Vector3(1.9, 0, 0), new THREE.Vector3(0, 3.5, 0), 0.16, [sails[i], 0xffffff], { skip: (u, v) => u > 1 - v });
      m.panel([-1.5, 0.9, 0], new THREE.Vector3(1.4, 0, 0), new THREE.Vector3(0, 2.8, 0), 0.16, [sails[i]], { skip: (u, v) => u < v });
      boat.add(m.build(false));
      ctx.culler.add(m);
      boat.position.set(pathX(z) + dx, SEA.level + 0.1, z);
      boat.rotation.y = 0.4 + i;
      this.group.add(boat);
      this.boats.push(boat);
    });
  }

  private burnUnderHero(ctx: WorldContext, dt: number): void {
    this.launchBurst = Math.max(0, this.launchBurst - dt);
    if (this.launchBurst <= 0) return;
    const nozzle = worldOf(ctx.hero.balloon, [0, -1.3, 0]);
    for (let i = 0; i < 5; i++) {
      ctx.particles.sparks.emit(nozzle, new THREE.Vector3((Math.random() - 0.5) * 1.6, -3 - Math.random() * 3, (Math.random() - 0.5) * 1.6), this.flameColor, 0.12 + Math.random() * 0.14, 0.7, 0, 0.8);
    }
  }

  private emitWindStreaks(ctx: WorldContext, dt: number, falling: boolean): void {
    this.streakTimer -= dt;
    if (this.streakTimer > 0) return;
    this.streakTimer = falling ? 0.02 : 0.045;
    const camera = ctx.camera.position;
    const origin = new THREE.Vector3(camera.x + (Math.random() - 0.5) * 9, camera.y + (falling ? -9 : 9), camera.z - 2 - Math.random() * 8);
    ctx.particles.sparks.emit(origin, new THREE.Vector3(0, falling ? 6 : -4, 0), this.streakColor, 0.07 + Math.random() * 0.08, 1.2, 0, 0.1);
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    this.burnUnderHero(ctx, dt);
    const rising = time > STORY_TIMES.liftHold + 1.5 && time < 45.5;
    const falling = time > STORY_TIMES.diveHold + 1 && time < 68;
    if (rising || falling) this.emitWindStreaks(ctx, dt, falling);
    this.rings.forEach((ring) => {
      if (ring.passedAt < 0 && time >= ring.time + RING_PASS_LEAD && time < ring.time + 1.5) {
        ring.passedAt = wallTime;
        ctx.audio.chime(ring.group.position, 2 + (this.rings.indexOf(ring) % 5) * 2);
        ctx.particles.sparks.burst(ctx.hero.position, 36, 4, this.flameColor, 0.16, 0.9, 0, 1.4);
      }
      const age = ring.passedAt < 0 ? 99 : wallTime - ring.passedAt;
      ring.group.scale.setScalar(age < 1 ? 1 + Math.sin(age * Math.PI) * 0.35 : 1);
    });
    this.sheep.forEach((sheep, i) => sheep.update(wallTime + i * 1.3, dt));
    this.burners.forEach((burner, i) => {
      burner.boost = Math.max(0, burner.boost - dt);
      const lift = Math.sin(Math.min(1, burner.boost / 2.5) * Math.PI) * 3;
      const p = burner.balloon.group.position;
      p.set(burner.home.x + Math.sin(wallTime * 0.2 + i) * 1.2, THREE.MathUtils.lerp(p.y, burner.home.y + lift + Math.sin(wallTime * 0.5 + i * 2) * 0.8, Math.min(1, dt * 2)), burner.home.z);
      burner.balloon.update(dt, wallTime, null);
    });
    const belowClouds = ctx.camera.position.y < CLOUD_DECK.height;
    this.boats.forEach((boat, i) => {
      boat.visible = belowClouds;
      boat.position.y = SEA.level + 0.1 + Math.sin(wallTime * 1.1 + i * 2) * 0.12;
      boat.rotation.z = Math.sin(wallTime * 0.9 + i) * 0.06;
    });
    if (time > 44 && time < 47 && ctx.camera.position.y > SPACE.floor - 40) ctx.physics.windStrength = 0.2;
  }

  public reset(): void {
    this.launched = false;
    this.jumped = false;
    this.launchBurst = 0;
    this.rings.forEach((ring) => (ring.passedAt = -1));
  }
}
