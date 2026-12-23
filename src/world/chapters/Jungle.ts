import * as THREE from 'three';
import { Animal, createButterfly, createElephant, createGiraffe, createLion, createMonkey, createParrot, trunkTip } from '../Animals';
import { PALETTE } from '../Balloons';
import { AutoReact, Chapter, WorldContext, runAutoReacts } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { BalloonBunch } from '../Props';
import { buildGate } from './gate';
import { animalTap, placeAnimal, worldOf } from './helpers';

const PARROTS: Array<[number, number, number]> = [
  [0xd7263d, 0x2364aa, 0xf7d046],
  [0x2364aa, 0xf7d046, 0x1b998b],
  [0x3fb04a, 0xd7263d, 0x2364aa],
  [0xf7d046, 0x2364aa, 0xd7263d],
  [0xd7263d, 0x3fb04a, 0xf7d046],
];

export class Jungle extends Chapter {
  private monkey!: Animal;
  private parrots: Animal[] = [];
  private elephant!: Animal;
  private giraffe!: Animal;
  private lion!: Animal;
  private butterflies: Array<{ animal: Animal; home: THREE.Vector3; phase: number }> = [];
  private bunch!: BalloonBunch;
  private flockCenter = new THREE.Vector3();
  private flockScatter = 0;
  private autos: AutoReact[] = [];
  private sprayTime = 99;
  private tip = new THREE.Vector3();
  private sprayColor = new THREE.Color(0xd8ecff);

  constructor() {
    super('jungle', -6, -70);
  }

  public build(ctx: WorldContext): void {
    const { kit } = ctx;
    buildGate(ctx, this.group, -14, {
      title: 'DŻUNGLA',
      pillar: [0x2f9a3e, 0x6cc04a],
      arch: [0x2f9a3e, 0xf7d046, 0x6cc04a, 0xff7a3d],
      letters: 0xffd23f,
      board: [0x1f6b32, 0x247a3a],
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
      hint: 'Przebij balony przy ścieżce!',
      targets: () => this.bunch.aliveTargets(),
      onTap: (_p, obj) => {
        this.bunch.pop(this.bunch.indexOf(obj), ctx.particles, ctx.audio);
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

    this.autos = [
      { at: 13.4, done: false, fire: () => { this.monkey.react(); ctx.audio.monkey(worldOf(this.monkey.root, [0, -1, 0]), 0.7); } },
      { at: 15.6, done: false, fire: () => { this.parrots.forEach((b) => b.react()); this.flockScatter = 2; ctx.audio.parrot(this.flockCenter, 0.5); } },
      { at: 17.4, done: false, fire: () => this.trumpet(ctx) },
      { at: 19.0, done: false, fire: () => { this.giraffe.react(); ctx.audio.squeak(worldOf(this.giraffe.root, [1.6, 4.8, 0]), 0.18); } },
      { at: 20.3, done: false, fire: () => { this.lion.react(); ctx.audio.roar(worldOf(this.lion.root, [1, 1.4, 0])); } },
    ];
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
    this.monkey.update(wallTime, dt);
    this.elephant.update(wallTime, dt);
    this.giraffe.update(wallTime, dt);
    this.lion.update(wallTime, dt);
    this.bunch.update(dt);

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
    this.bunch.reset();
    this.autos.forEach((a) => (a.done = false));
    this.flockScatter = 0;
    this.sprayTime = 99;
  }
}
