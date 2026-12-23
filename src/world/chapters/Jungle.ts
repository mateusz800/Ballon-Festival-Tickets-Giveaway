import * as THREE from 'three';
import { Animal, createButterfly, createFrog, createRabbit, createElephant, createGiraffe, createLion, createMonkey, createParrot, trunkTip } from '../Animals';
import { PALETTE } from '../Balloons';
import { AutoReact, Chapter, WorldContext, runAutoReacts } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { BalloonBunch } from '../Props';
import { createFlamingo, createFox, createZebra } from '../Wildlife';
import { buildGate } from './gate';
import { Companion, FRIENDS } from '../Companion';
import { STORY_TIMES } from '../story';
import { Tangle } from '../Tangle';
import { animalTap, placeAnimal, worldOf } from './helpers';

const WATERFALL_DROPS = 110;
const WATERFALL_HEIGHT = 7.5;
const RAINBOW = [0xd7263d, 0xf28c28, 0xf7d046, 0x3a9d5d, 0x2364aa, 0x7b4ea3];

const PARROTS: Array<[number, number, number]> = [
  [0xd7263d, 0x2364aa, 0xf7d046],
  [0x2364aa, 0xf7d046, 0x1b998b],
  [0x3fb04a, 0xd7263d, 0x2364aa],
  [0xf7d046, 0x2364aa, 0xd7263d],
  [0xd7263d, 0x3fb04a, 0xf7d046],
];

const LEAF_Z = -37.5;

export class Jungle extends Chapter {
  private monkey!: Animal;
  private parrots: Animal[] = [];
  private elephant!: Animal;
  private giraffe!: Animal;
  private lion!: Animal;
  private butterflies: Array<{ animal: Animal; home: THREE.Vector3; phase: number }> = [];
  private bunch!: BalloonBunch;
  private ctx!: WorldContext;
  private leaf!: Companion;
  private readonly leafHome = new THREE.Vector3();
  private readonly vines = new Tangle(9);
  private leafFree = false;
  private flockCenter = new THREE.Vector3();
  private flockScatter = 0;
  private autos: AutoReact[] = [];
  private frogs: Animal[] = [];
  private flamingos: Animal[] = [];
  private waterfall!: THREE.InstancedMesh;
  private waterfallTop = new THREE.Vector3();
  private readonly drop = new THREE.Object3D();
  private sprayTime = 99;
  private tip = new THREE.Vector3();
  private sprayColor = new THREE.Color(0xd8ecff);

  constructor() {
    super('jungle', -6, -70);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    const { kit } = ctx;
    this.buildVineTrap();
    buildGate(ctx, this.group, -14, {
      title: 'DŻUNGLA',
      pillar: [0x2f9a3e, 0x6cc04a],
      arch: [0x2f9a3e, 0xf7d046, 0x6cc04a, 0xff7a3d],
      letters: 0x141414,
      board: [0xffffff],
    });

    this.buildMonkeyTree(ctx);

    PARROTS.forEach(([body, wing, tail]) => {
      const parrot = createParrot(kit, body, wing, tail);
      parrot.root.scale.setScalar(1.25);
      this.group.add(parrot.root);
      this.parrots.push(parrot);
    });
    this.flockCenter.set(pathX(-30) - 1, 6.5, -30);
    ctx.interactions.add({
      id: 'parrots',
      from: 11,
      to: 22,
      hint: 'Dotknij papug',
      friend: true,
      targets: () => this.parrots.map((b) => b.root),
      onTap: (point) => {
        this.flockScatter = 2.5;
        this.parrots.forEach((b) => b.react());
        ctx.audio.parrot(point ?? this.flockCenter, 0.6);
      },
      isDone: () => false,
    });

    this.buildSnakeRock(ctx);

    const bz = -33;
    const anchor = new THREE.Vector3(pathX(bz) - 3.4, 0, bz);
    anchor.y = heightAt(anchor.x, anchor.z) + 1.05;
    this.bunch = new BalloonBunch(kit, ctx.physics, anchor, [PALETTE.red, PALETTE.gold, PALETTE.lime, PALETTE.orange, PALETTE.green, PALETTE.yellow, PALETTE.white], 1.9, 0.3);
    ctx.placement.reserve(anchor.x, anchor.z, 1.4);
    this.group.add(this.bunch.group);
    ctx.interactions.add({
      id: 'jungle-bunch',
      from: 12,
      to: 22,
      hint: 'Przebij balony przy ścieżce',
      targets: () => this.bunch.aliveTargets(),
      onTap: (_p, obj) => {
        this.bunch.popTouched(obj, ctx.particles, ctx.audio);
      },
      isDone: () => this.bunch.remaining === 0,
    });

    this.elephant = createElephant(kit);
    const ez = -41;
    placeAnimal(ctx, this.group, this.elephant, pathX(ez) + 6.6, ez, 3.2, { scale: 1.05, face: new THREE.Vector3(pathX(ez + 6), 0, ez + 6) });
    animalTap(ctx, 'elephant', this.elephant, 14, 22, 'Dotknij słonia', () => this.trumpet(ctx), 2.2);

    this.giraffe = createGiraffe(kit);
    const gz = -48;
    placeAnimal(ctx, this.group, this.giraffe, pathX(gz) - 6.8, gz, 2.2, { scale: 1.05 });
    animalTap(ctx, 'giraffe', this.giraffe, 14, 23, undefined, () => {
      ctx.audio.squeak(worldOf(this.giraffe.root, [1.6, 4.8, 0]), 0.2);
      ctx.audio.chime(worldOf(this.giraffe.root, [1.6, 4.8, 0]), -5);
    });

    const lz = -56;
    const lx = pathX(lz) + 5.6;
    const ground = heightAt(lx, lz);
    const rock = new BalloonMosaic(kit, 'pearl', 50);
    rock.sphere([lx, ground + 0.15, lz], 1.5, 0.26, [0x8a8f7a, 0xa3a68e, 0x6f7560], { minY: -0.2, squash: [1.25, 0.6, 1] });
    this.group.add(rock.build());
    ctx.culler.add(rock);
    ctx.physics.addSphere(new THREE.Vector3(lx, ground + 0.15, lz), 1.5);
    this.lion = createLion(kit);
    placeAnimal(ctx, this.group, this.lion, lx, lz, 2.4, { scale: 1.15, y: ground + 1.0 });
    animalTap(ctx, 'lion', this.lion, 15, 24, 'Dotknij lwa', () => ctx.audio.roar(worldOf(this.lion.root, [1, 1.4, 0])), 2);

    const butterflyColors = [PALETTE.yellow, PALETTE.white, PALETTE.orange, PALETTE.sky, PALETTE.pink, PALETTE.magenta];
    for (let i = 0; i < 10; i++) {
      const z = -16 - i * 4;
      const side = i % 2 === 0 ? 1 : -1;
      const home = new THREE.Vector3(pathX(z) + side * (2.2 + (i % 3)), 0, z);
      home.y = heightAt(home.x, home.z) + 0.8;
      const b = createButterfly(kit, butterflyColors[i % butterflyColors.length]);
      b.root.scale.setScalar(1.8);
      this.group.add(b.root);
      this.butterflies.push({ animal: b, home, phase: i * 1.7 });
    }

    this.buildWaterfall(ctx);
    this.buildRunners(ctx);

    this.autos = [
      { at: 13.4, done: false, fire: () => { this.monkey.react(); ctx.audio.monkey(worldOf(this.monkey.root, [0, -1, 0]), 0.7); } },
      { at: 15.6, done: false, fire: () => { this.parrots.forEach((b) => b.react()); this.flockScatter = 2; ctx.audio.parrot(this.flockCenter, 0.5); } },
      { at: 17.4, done: false, fire: () => this.trumpet(ctx) },
      { at: 19.0, done: false, fire: () => { this.giraffe.react(); ctx.audio.squeak(worldOf(this.giraffe.root, [1.6, 4.8, 0]), 0.18); } },
      { at: 20.3, done: false, fire: () => { this.lion.react(); ctx.audio.roar(worldOf(this.lion.root, [1, 1.4, 0])); } },
    ];
  }

  private buildWaterfall(ctx: WorldContext): void {
    const z = -60;
    const x = pathX(z) - 9;
    const ground = heightAt(x, z);
    this.waterfallTop.set(x, ground + WATERFALL_HEIGHT, z);
    const rock = new BalloonMosaic(ctx.kit, 'latex', 60);
    const stone = [0x6b7a5a, 0x8a9474, 0x5a6a4a, 0x7f8a68];
    rock.surface((u, v, out) => {
      const angle = Math.PI * (0.1 + u * 0.8);
      const radius = 4.4 - v * 1.5 + Math.sin(u * 17 + v * 9) * 0.25;
      out.set(x - Math.cos(angle) * radius, ground + v * WATERFALL_HEIGHT, z - 1.2 - Math.sin(angle) * radius * 0.55 + 2.2);
    }, 0.42, stone);
    rock.sphere([x, ground + WATERFALL_HEIGHT + 0.1, z - 1.2], 2.4, 0.4, [0x3fb04a, 0x2f9a3e, 0x6cc04a], { squash: [1.3, 0.35, 0.8] });
    rock.ring([x, ground + 0.12, z + 1.6], 2.7, new THREE.Vector3(0, 1, 0), 0.3, [0xa3a68e, 0x8a8f7a]);
    rock.sphere([x, ground + 0.02, z + 1.6], 2.4, 0.3, [0x4fb3e8, 0x7fd0f2, 0xbfeaff], { squash: [1, 0.06, 1], minY: 0, finish: 'pearl' });
    RAINBOW.forEach((color, i) => rock.ring([x, ground + 0.4, z + 2.2], 6.6 - i * 0.34, new THREE.Vector3(0, 0, 1), 0.19, color, { arc: Math.PI, start: Math.PI, finish: 'pearl' }));
    this.group.add(rock.build());
    ctx.culler.add(rock);
    ctx.placement.reserve(x, z, 5.4);

    this.waterfall = new THREE.InstancedMesh(ctx.kit.roundMidGeometry, ctx.kit.instanced('pearl'), WATERFALL_DROPS);
    this.waterfall.frustumCulled = false;
    this.waterfall.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const tints = [new THREE.Color(0xbfeaff), new THREE.Color(0x7fd0f2), new THREE.Color(0xffffff)];
    for (let i = 0; i < WATERFALL_DROPS; i++) this.waterfall.setColorAt(i, tints[i % tints.length]);
    this.group.add(this.waterfall);

    const flamingoSpots: Array<[number, number]> = [
      [3.4, 3.2],
      [4.6, 1.4],
      [2.6, 4.9],
    ];
    flamingoSpots.forEach(([dx, dz], i) => {
      const flamingo = createFlamingo(ctx.kit);
      placeAnimal(ctx, this.group, flamingo, x + dx, z + dz, 0.6, { scale: 1 + i * 0.12, collide: false });
      this.flamingos.push(flamingo);
      animalTap(ctx, `flamingo-${i}`, flamingo, 16, 23, 'Dotknij flaminga', () => ctx.audio.quack(flamingo.root.position));
    });
  }

  private updateWaterfall(wallTime: number): void {
    for (let i = 0; i < WATERFALL_DROPS; i++) {
      const seed = (i * 0.618) % 1;
      const fall = (wallTime * 0.55 + i / WATERFALL_DROPS + seed) % 1;
      this.drop.position.set(this.waterfallTop.x + (seed - 0.5) * 2.1, this.waterfallTop.y - fall * fall * WATERFALL_HEIGHT, this.waterfallTop.z + 0.9 + Math.sqrt(fall) * 0.8);
      this.drop.scale.set(0.16, 0.2 + fall * 0.22, 0.16);
      this.drop.updateMatrix();
      this.waterfall.setMatrixAt(i, this.drop.matrix);
    }
    this.waterfall.instanceMatrix.needsUpdate = true;
  }

  private buildRunners(ctx: WorldContext): void {
    const across = (z: number, reach: number, side: number) => [
      new THREE.Vector3(pathX(z) - side * reach, 0, z - 1.5),
      new THREE.Vector3(pathX(z), 0, z + 0.8),
      new THREE.Vector3(pathX(z) + side * reach, 0, z - 1),
    ];
    [11.0, 11.5, 12.1].forEach((at, i) => {
      this.addCrossing(ctx, {
        id: `rabbit-${i}`,
        animal: createRabbit(ctx.kit),
        route: across(-18 - i * 0.9, 8, 1),
        at,
        duration: 3.6,
        gait: 'hop',
        scale: 1.25,
        hint: i === 0 ? 'Dotknij królika' : undefined,
        onTap: (p) => ctx.audio.squeak(p, 0.2),
      });
    });
    [16.0, 16.5, 17.0, 17.6].forEach((at, i) => {
      this.addCrossing(ctx, {
        id: `zebra-${i}`,
        animal: createZebra(ctx.kit),
        route: across(-36.6 - (i % 2) * 1.2, 15, -1),
        at,
        duration: 3.8,
        gait: 'run',
        scale: 1.15,
        hint: i === 0 ? 'Dotknij zebry w biegu' : undefined,
        onTap: (p) => ctx.audio.honk(p),
      });
    });
    this.addCrossing(ctx, {
      id: 'fox',
      animal: createFox(ctx.kit),
      route: across(-52, 10, 1),
      at: 19.0,
      duration: 3.4,
      gait: 'run',
      scale: 1.6,
      hint: 'Złap lisa dotykiem',
      onTap: (p) => ctx.audio.bark(p),
    });
    const frogSpots: Array<[number, number]> = [
      [-15.5, 1.9],
      [-24.6, 1.8],
      [-31, 1.9],
      [-44, -2.0],
    ];
    frogSpots.forEach(([z, dx], i) => {
      const frog = createFrog(ctx.kit);
      placeAnimal(ctx, this.group, frog, pathX(z) + dx, z, 0.6, { scale: 2, collide: false });
      this.frogs.push(frog);
      animalTap(ctx, `frog-${i}`, frog, 9.8, 22, 'Dotknij żabki', () => ctx.audio.croak(frog.root.position), 0.7);
    });
  }

  private buildVineTrap(): void {
    const ctx = this.ctx;
    const z = LEAF_Z;
    const cx = pathX(z);
    const greens = [0x2f8a3a, 0x4fae3f, 0x7bc24a];
    this.leafHome.set(cx - 0.5, heightAt(cx, z) + 2.9, z);
    const frame = new BalloonMosaic(ctx.kit, 'latex', 60);
    const top = heightAt(cx, z) + 7;
    [-1, 1].forEach((side) => {
      const x = cx + side * 4.6;
      const ground = heightAt(x, z);
      frame.line([x, ground, z], [x - side * 0.5, top, z], 0.24, [0x7a4a2a, 0x8f5a34], { cluster: true });
      frame.sphere([x - side * 0.5, top + 0.5, z], 1.5, 0.4, greens, { squash: [1.3, 0.8, 1] });
      ctx.physics.addCapsule(new THREE.Vector3(x, ground, z), new THREE.Vector3(x - side * 0.5, top, z), 0.45);
      ctx.placement.reserve(x, z, 1.5);
    });
    frame.curve(new THREE.QuadraticBezierCurve3(new THREE.Vector3(cx - 4.1, top, z), new THREE.Vector3(cx, top - 1.6, z), new THREE.Vector3(cx + 4.1, top, z)), 0.16, greens, { cluster: true });
    this.group.add(frame.build());
    ctx.culler.add(frame);

    [-0.24, 0.02, 0.26].forEach((height, i) => {
      const vine = new THREE.Group();
      vine.position.copy(this.leafHome);
      const m = new BalloonMosaic(ctx.kit, 'latex', 60);
      const tilt = new THREE.Vector3(Math.sin(i * 2.1) * 0.45, 1, Math.cos(i * 2.1) * 0.45);
      m.ring([0, height, 0], 0.36, tilt, 0.055, greens);
      const hang = new THREE.Vector3((i - 1) * 0.36, height, 0.05);
      const branch = new THREE.Vector3((i - 1) * 1.5 + 0.5, top - 0.9 - this.leafHome.y, 0);
      m.curve(new THREE.QuadraticBezierCurve3(hang, new THREE.Vector3((i - 1) * 0.9, 1.6, 0.2), branch), 0.06, greens);
      for (let k = 1; k < 5; k++) {
        const at = hang.clone().lerp(branch, k / 5);
        m.ball(at.add(new THREE.Vector3((k % 2 === 0 ? 1 : -1) * 0.14, 0, 0)), 0.1, 0x7bc24a, { stretch: 1.8, normal: new THREE.Vector3(k % 2 === 0 ? 1 : -1, -0.5, 0).normalize() });
      }
      vine.add(m.build(false));
      ctx.culler.add(m);
      this.group.add(vine);
      this.vines.add(vine);
    });

    this.leaf = new Companion(ctx.kit, FRIENDS.leaf.color);
    this.placeLeaf();
    ctx.interactions.add({
      id: 'vines',
      from: STORY_TIMES.vineHold - 0.8,
      to: STORY_TIMES.vineHold + 1.5,
      hint: 'Stuknij w liany, aby uwolnić Listka',
      progress: () => this.vines.progress,
      blockingAt: STORY_TIMES.vineHold,
      autoCompleteAfter: 25,
      targets: () => [this.leaf.balloon, ...this.vines.targets()],
      anchor: () => this.leafHome,
      onTap: (_p, touched) => this.breakVine(touched),
      isDone: () => this.leafFree,
      autoComplete: () => this.breakVine(null),
    });
  }

  private placeLeaf(): void {
    this.leafFree = false;
    this.leaf.placeAt(this.leafHome);
    this.group.add(this.leaf.group);
  }

  private breakVine(touched: THREE.Object3D | null): void {
    if (this.leafFree) return;
    const { audio, particles } = this.ctx;
    this.vines.breakStrand(touched);
    audio.crack(this.leafHome);
    particles.sparks.burst(this.leafHome, 16, 2, new THREE.Color(0x9bf6bb), 0.16, 0.7, 2, 1.5);
    if (!this.vines.isUndone) return;
    this.leafFree = true;
    this.ctx.hero.welcome(this.leaf);
    audio.chime(this.leafHome, 4);
    audio.chime(this.leafHome, 11);
    particles.sparks.burst(this.leafHome, 80, 3.5, new THREE.Color(0x9bf6bb), 0.24, 1.3, 0.5, 1.5);
  }

  private updateLeaf(dt: number, wallTime: number): void {
    this.vines.update(dt);
    if (this.leafFree) return;
    const tug = this.leafHome.clone();
    tug.x += Math.sin(wallTime * 6) * 0.05;
    tug.y += Math.sin(wallTime * 4.4) * 0.05;
    this.leaf.update(tug, 10, dt, 0);
  }

  public skipPast(): void {
    this.leafFree = true;
    this.vines.clearAway();
    this.ctx.hero.welcome(this.leaf);
  }

  private buildMonkeyTree(ctx: WorldContext): void {
    const z = -22;
    const baseX = pathX(z) - 5.4;
    const ground = heightAt(baseX, z);
    const tree = new BalloonMosaic(ctx.kit, 'latex', 50);
    const bark = [0x8a5a2b, 0xb3803f];
    tree.line([baseX, ground, z], [baseX, ground + 4.6, z], 0.24, bark, { cluster: true });
    const branchEnd = new THREE.Vector3(pathX(z) - 2.5, ground + 4.1, z + 0.2);
    tree.curve(new THREE.QuadraticBezierCurve3(new THREE.Vector3(baseX, ground + 4.2, z), new THREE.Vector3(baseX + 1.4, ground + 4.9, z), branchEnd), 0.17, bark, { cluster: true });
    const leaves = [0x2f9a3e, 0x3fb04a, 0x6cc04a, 0x1f7a36];
    tree.sphere([baseX, ground + 5.6, z], 1.6, 0.3, leaves);
    tree.sphere([baseX + 1.3, ground + 5.3, z - 0.6], 1.1, 0.28, leaves);
    tree.sphere([baseX - 1.1, ground + 5.0, z + 0.7], 1.0, 0.28, leaves);
    const vine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(baseX + 1.6, ground + 4.6, z + 0.1),
      new THREE.Vector3(baseX + 1.9, ground + 3.2, z + 0.3),
      new THREE.Vector3(baseX + 1.7, ground + 2.0, z + 0.1),
    ]);
    tree.curve(vine, 0.07, [0x6cc04a, 0x3fb04a]);
    this.group.add(tree.build());
    ctx.culler.add(tree);
    ctx.physics.addCapsule(new THREE.Vector3(baseX, ground, z), new THREE.Vector3(baseX, ground + 4.6, z), 0.5);
    ctx.physics.addSphere(new THREE.Vector3(baseX, ground + 5.6, z), 1.8);
    ctx.placement.reserve(baseX, z, 2.2);

    this.monkey = createMonkey(ctx.kit);
    this.monkey.root.position.copy(branchEnd).add(new THREE.Vector3(0, -0.12, 0));
    this.monkey.root.rotation.y = -Math.PI / 2 + 0.5;
    this.monkey.root.scale.setScalar(1.2);
    this.group.add(this.monkey.root);
    animalTap(ctx, 'monkey', this.monkey, 10, 20, 'Dotknij małpki', () => ctx.audio.monkey(worldOf(this.monkey.root, [0, -1, 0]), 0.8), 1.4);
  }

  private buildSnakeRock(ctx: WorldContext): void {
    const z = -27;
    const x = pathX(z) + 3.6;
    const ground = heightAt(x, z);
    const snake = new BalloonMosaic(ctx.kit, 'latex', 40);
    snake.sphere([x, ground + 0.1, z], 0.9, 0.22, [0x7a8270, 0x969c88], { minY: -0.1, squash: [1.2, 0.55, 1] });
    const coil = new THREE.CatmullRomCurve3(
      Array.from({ length: 22 }, (_, i) => {
        const t = i / 21;
        const angle = t * Math.PI * 4.2;
        const radius = 0.75 - t * 0.45;
        return new THREE.Vector3(x + Math.cos(angle) * radius, ground + 0.62 + t * 0.55, z + Math.sin(angle) * radius);
      })
    );
    snake.curve(coil, (t) => 0.13 - t * 0.04, (_p, i) => (i % 4 === 0 ? 0xf7d046 : 0x2f9a3e));
    const head = coil.getPointAt(1).add(new THREE.Vector3(0, 0.15, 0.05));
    snake.ball(head, 0.16, 0x2f9a3e, { stretch: 0.8 });
    snake.ball(head.clone().add(new THREE.Vector3(0.1, 0.08, 0.1)), 0.035, PALETTE.black);
    snake.ball(head.clone().add(new THREE.Vector3(-0.08, 0.08, 0.12)), 0.035, PALETTE.black);
    this.group.add(snake.build());
    ctx.culler.add(snake);
    ctx.physics.addSphere(new THREE.Vector3(x, ground + 0.4, z), 1.0);
    ctx.placement.reserve(x, z, 1.4);
  }

  private trumpet(ctx: WorldContext): void {
    this.elephant.react();
    this.sprayTime = 0;
    ctx.audio.trumpet(worldOf(this.elephant.root, [2.2, 2.2, 0]));
    setTimeout(() => ctx.audio.spray(worldOf(this.elephant.root, [2.2, 2.2, 0])), 450);
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    runAutoReacts(this.autos, time);
    this.updateLeaf(dt, wallTime);
    this.monkey.update(wallTime, dt);
    this.elephant.update(wallTime, dt);
    this.giraffe.update(wallTime, dt);
    this.lion.update(wallTime, dt);
    this.bunch.update(dt);
    this.updateWaterfall(wallTime);
    this.frogs.forEach((frog, i) => frog.update(wallTime + i, dt));
    this.flamingos.forEach((flamingo, i) => flamingo.update(wallTime + i * 1.4, dt));

    this.flockScatter = Math.max(0, this.flockScatter - dt);
    const speed = 0.42 + this.flockScatter * 0.5;
    this.parrots.forEach((bird, i) => {
      const a = wallTime * speed + (i / this.parrots.length) * Math.PI * 2;
      const radius = 5.5 + Math.sin(i * 1.7) * 1.5 + this.flockScatter * 1.5;
      const p = new THREE.Vector3(
        this.flockCenter.x + Math.cos(a) * radius,
        this.flockCenter.y + Math.sin(a * 2 + i) * 0.7 + i * 0.3 + this.flockScatter,
        this.flockCenter.z + Math.sin(a) * radius * 0.7
      );
      const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a) * 0.7);
      bird.root.position.copy(p);
      bird.root.rotation.set(0, Math.atan2(-tangent.z, tangent.x), Math.sin(a * 2) * 0.15);
      bird.update(wallTime + i, dt);
    });

    this.butterflies.forEach(({ animal, home, phase }) => {
      const t = wallTime * 0.8 + phase;
      animal.root.position.set(home.x + Math.sin(t) * 0.8 + Math.sin(t * 2.3) * 0.2, home.y + Math.sin(t * 3.1) * 0.25, home.z + Math.cos(t * 0.7) * 0.8);
      animal.root.rotation.y = -t + Math.PI / 2;
      animal.update(wallTime + phase, dt);
    });

    this.sprayTime += dt;
    if (this.sprayTime > 0.45 && this.sprayTime < 1.7) {
      trunkTip(this.elephant, this.tip);
      const forward = new THREE.Vector3(1, 1.6, 0).applyQuaternion(this.elephant.root.quaternion).normalize();
      const v = new THREE.Vector3();
      for (let i = 0; i < 14; i++) {
        v.copy(forward).multiplyScalar(5 + Math.random() * 2.5);
        v.x += (Math.random() - 0.5) * 1.2;
        v.y += (Math.random() - 0.5) * 1.2;
        v.z += (Math.random() - 0.5) * 1.2;
        ctx.particles.water.emit(this.tip, v, this.sprayColor, 0.12 + Math.random() * 0.1, 1.4, 9.81, 0.4);
      }
    }
  }

  public reset(): void {
    this.vines.reset();
    this.placeLeaf();
    this.bunch.reset();
    this.autos.forEach((a) => (a.done = false));
    this.flockScatter = 0;
    this.sprayTime = 99;
  }
}
