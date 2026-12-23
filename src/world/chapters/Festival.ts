import * as THREE from 'three';
import { FESTIVE_COLORS, PALETTE, Sculpture, arcBalloonGarland } from '../Balloons';
import { Chapter, WorldContext } from '../Context';
import { createFoilFlowers, foilGarland } from '../FoilFlowers';
import { WORLD, heightAt } from '../Layout';
import { SpotSource } from '../Lights';
import { FloatingBalloons, HotAirBalloon, TreasureChest, createStringLights } from '../Props';
import { STORY_TIMES } from '../story';
import { createRandom, smoothstep } from '../util/math';
import { BalloonMosaic } from '../Mosaic';
import { Animal, createDog, createElephant, createGiraffe, createLion, createRabbit } from '../Animals';
import { createCat, createCloudSheep, createFlamingo, createZebra } from '../Wildlife';
import { buildGate } from './gate';
import { animalTap, placeAnimal } from './helpers';

interface Shell {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  fuse: number;
  color: THREE.Color;
  alive: boolean;
}

const SHELL_COLORS = [0xffd27a, 0xff5d8f, 0x6fd3ff, 0xb98bff, 0x9bf6bb, 0xff8f4a, 0xffffff];

const BALLOON_PLACES = [
  new THREE.Vector3(1.12, 2.5, 0.7),
  new THREE.Vector3(-1.12, 2.5, 0.7),
  new THREE.Vector3(-0.44, 3.5, 0.6),
  new THREE.Vector3(0.44, 3.5, 0.6),
];
const TICKET_BELOW_BALLOON = new THREE.Vector3(0, -0.66, 0.12);

export class Festival extends Chapter {
  private chest!: TreasureChest;
  private opened = false;
  private openedAt = -1;
  private hotAir: Array<{ balloon: HotAirBalloon; base: THREE.Vector3; rise: number; drift: number }> = [];
  private floaters!: FloatingBalloons;
  private finale!: FloatingBalloons;
  private shells: Shell[] = [];
  private nextShell = 0;
  private heroTarget = new THREE.Vector3();
  private chestPosition = new THREE.Vector3(0, 0, WORLD.chestZ);
  private hallWindows!: THREE.MeshStandardMaterial;
  private ctx!: WorldContext;
  private guests: Animal[] = [];

  constructor() {
    super('festival', -236, -345);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    const { kit, physics, placement, textures } = ctx;
    const low = ctx.quality === 'low';

    const archZs = [-252, -262, -272, -282];
    archZs.forEach((z, i) => {
      const width = 4.6;
      const height = 5.2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-width, 0.2, z),
        new THREE.Vector3(-width * 0.92, height * 0.6, z),
        new THREE.Vector3(-width * 0.55, height * 0.95, z),
        new THREE.Vector3(0, height, z),
        new THREE.Vector3(width * 0.55, height * 0.95, z),
        new THREE.Vector3(width * 0.92, height * 0.6, z),
        new THREE.Vector3(width, 0.2, z),
      ]);
      const palette = i % 2 === 0 ? [PALETTE.gold, PALETTE.white, PALETTE.pink] : [PALETTE.sky, PALETTE.white, PALETTE.purple];
      const garland = arcBalloonGarland(kit, curve, palette, 0.3, 0.36, low);
      this.group.add(garland);
      [-width, width].forEach((x) => {
        placement.reserve(x, z, 1);
        physics.addCapsule(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.92, height * 0.6, z), 0.45);
      });
      physics.addCapsule(new THREE.Vector3(-width * 0.55, height * 0.95, z), new THREE.Vector3(width * 0.55, height * 0.95, z), 0.45);
    });

    const random = createRandom(5150);
    for (let z = -250; z > -300; z -= 7) {
      [-9.5, 9.5].forEach((x, side) => {
        const column = new THREE.Group();
        const height = 3.6 + random() * 1.2;
        const curve = new THREE.LineCurve3(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, height, 0));
        const colors = [FESTIVE_COLORS[(Math.abs(z) + side * 3) % FESTIVE_COLORS.length], PALETTE.white];
        column.add(arcBalloonGarland(kit, curve, colors, 0.28, 0.34, low));
        const top = kit.createBalloon(colors[0], 0.75, 'pearl');
        top.position.y = height + 0.9;
        column.add(top);
        column.position.set(x, 0, z);
        this.group.add(column);
        placement.reserve(x, z, 1.2);
        physics.addCapsule(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, height + 1.4, z), 0.55);
      });
    }

    for (let z = -253; z > -295; z -= 7) {
      this.group.add(createStringLights([new THREE.Vector3(-9.5, 4.6, z), new THREE.Vector3(9.5, 4.6, z - 3.5)], 1.1, textures.glow));
    }

    [
      [-15, -264, PALETTE.magenta],
      [15.5, -276, PALETTE.orange],
      [-14, -288, PALETTE.sky],
    ].forEach(([x, z, color]) => this.group.add(this.giantFlower(x, z, color, ctx)));

    const homes: THREE.Vector3[] = [];
    for (let i = 0; i < (low ? 24 : 46); i++) {
      const z = -254 - random() * 34;
      const side = random() < 0.5 ? -1 : 1;
      homes.push(new THREE.Vector3(side * (2.6 + random() * 5), 3.2 + random() * 3.6, z));
    }
    this.floaters = new FloatingBalloons(kit, physics, homes, FESTIVE_COLORS, 0.34, true);
    this.group.add(this.floaters.mesh);
    ctx.interactions.add({
      id: 'festival-floaters',
      from: 90,
      to: 140,
      hint: 'Przebij balon z konfetti',
      anchor: () => this.floaters.nearestAhead(ctx.camera),
      targets: () => [this.floaters.mesh],
      onTap: (_p, _obj, instanceId) => {
        this.floaters.pop(instanceId ?? this.floaters.nearestIndexAhead(ctx.camera), ctx.particles, ctx.audio, true);
      },
      isDone: () => false,
    });

    const finaleHomes: THREE.Vector3[] = [];
    for (let i = 0; i < (low ? 24 : 48); i++) finaleHomes.push(new THREE.Vector3(0, -50, WORLD.chestZ));
    this.finale = new FloatingBalloons(kit, physics, finaleHomes, FESTIVE_COLORS, 0.3, false);
    this.group.add(this.finale.mesh);

    this.chest = new TreasureChest(textures, BALLOON_PLACES.map((place) => place.clone().add(TICKET_BELOW_BALLOON)));
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.2, 0.35, 40),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
    );
    stage.position.set(0, 0.175, WORLD.chestZ);
    stage.receiveShadow = true;
    stage.castShadow = true;
    this.group.add(stage);
    this.chest.group.position.set(0, 0.35, WORLD.chestZ);
    this.chestPosition.set(0, 0.35, WORLD.chestZ);
    this.group.add(this.chest.group);
    physics.addBox(new THREE.Vector3(-1.0, 0, WORLD.chestZ - 0.7), new THREE.Vector3(1.0, 1.4, WORLD.chestZ + 0.7));
    placement.reserve(0, WORLD.chestZ, 3);
    const backArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.4, 0.3, WORLD.chestZ - 1.4),
      new THREE.Vector3(-2.2, 2.3, WORLD.chestZ - 1.5),
      new THREE.Vector3(0, 3.4, WORLD.chestZ - 1.6),
      new THREE.Vector3(2.2, 2.3, WORLD.chestZ - 1.5),
      new THREE.Vector3(2.4, 0.3, WORLD.chestZ - 1.4),
    ]);
    this.group.add(arcBalloonGarland(kit, backArc, [PALETTE.gold, PALETTE.white, PALETTE.red], 0.24, 0.3, low));
    const spot = new SpotSource(0xffe2b0, 40, 18, 0.45, 0.6, 1.4);
    spot.position.set(0, 9, WORLD.chestZ + 5);
    spot.target.position.copy(this.chestPosition);
    this.group.add(spot, spot.target);

    ctx.interactions.add({
      id: 'chest',
      from: 98.6,
      to: 999,
      hint: 'Dotknij skrzyni, aby ją otworzyć',
      blockingAt: STORY_TIMES.chestHold,
      autoCompleteAfter: 60,
      targets: () => [this.chest.hitbox],
      onTap: () => this.openChest(),
      isDone: () => this.opened,
      autoComplete: () => this.openChest(),
    });

    const hotAirPalettes = [
      [0xd7263d, 0xf6c95b, 0xd7263d, 0xffffff],
      [0x2364aa, 0x4fb3e8, 0xffffff, 0x4fb3e8],
      [0x3a9d5d, 0xf7d046, 0xf28c28, 0xf7d046],
      [0x7b4ea3, 0xf28fad, 0xffffff, 0xf28fad],
      [0xf28c28, 0xd7263d, 0xf7d046, 0xd7263d],
    ];
    const spots: Array<[number, number, number]> = [
      [-30, -306, 0.2],
      [34, -314, 0.0],
      [-52, -330, 0.5],
      [56, -300, 0.35],
      [12, -345, 0.7],
    ];
    spots.forEach(([x, z, delay], i) => {
      const balloon = new HotAirBalloon(kit, hotAirPalettes[i], textures.glow, i < 2 && !low);
      const base = new THREE.Vector3(x, heightAt(x, z), z);
      balloon.group.position.copy(base);
      balloon.group.scale.setScalar(1.6);
      this.group.add(balloon.group);
      this.hotAir.push({ balloon, base, rise: delay, drift: random() * 6 });
    });

    this.buildGuests(ctx);
    this.buildHall(ctx);
    this.buildPhotoWall(ctx);
    buildGate(ctx, this.group, -247, {
      title: 'FESTIWAL',
      pillar: [0xffc72c, 0x111111],
      arch: [0xffc72c, 0xffffff, 0x111111, 0xff4f7b],
      letters: 0x111111,
      board: [0xffc72c, 0xffd23f],
    }, 4.2);

    for (let i = 0; i < 24; i++) {
      this.shells.push({ position: new THREE.Vector3(), velocity: new THREE.Vector3(), fuse: 0, color: new THREE.Color(), alive: false });
    }
  }

  private buildGuests(ctx: WorldContext): void {
    const audio = ctx.audio;
    const guests: Array<{ id: string; animal: Animal; x: number; z: number; scale: number; sound: (p: THREE.Vector3) => void }> = [
      { id: 'lion', animal: createLion(ctx.kit), x: -5.6, z: -267, scale: 1.1, sound: (p) => audio.roar(p) },
      { id: 'elephant', animal: createElephant(ctx.kit), x: 7, z: -273, scale: 0.85, sound: (p) => audio.trumpet(p) },
      { id: 'giraffe', animal: createGiraffe(ctx.kit), x: -6.8, z: -279, scale: 0.9, sound: (p) => audio.squeak(p, 0.2) },
      { id: 'flamingo', animal: createFlamingo(ctx.kit), x: 3.2, z: -286.5, scale: 1, sound: (p) => audio.quack(p) },
      { id: 'sheep', animal: createCloudSheep(ctx.kit), x: -3.3, z: -287.5, scale: 0.95, sound: (p) => audio.squeak(p, 0.2) },
      { id: 'dog', animal: createDog(ctx.kit, PALETTE.sky), x: 2.6, z: -289.3, scale: 0.8, sound: (p) => audio.bark(p) },
    ];
    guests.forEach(({ id, animal, x, z, scale, sound }) => {
      placeAnimal(ctx, this.group, animal, x, z, 1.2, { scale, face: new THREE.Vector3(0, 0, z + 9) });
      this.guests.push(animal);
      animalTap(ctx, `guest-${id}`, animal, 91, 140, 'Przywitaj przyjaciela', () => sound(animal.root.position));
    });
    const parade = [createRabbit(ctx.kit), createRabbit(ctx.kit), createCat(ctx.kit, PALETTE.orange), createZebra(ctx.kit), createZebra(ctx.kit)];
    parade.forEach((animal, i) => {
      const z = -259 - (i > 2 ? 6 : 0) - i * 0.4;
      const side = i > 2 ? -1 : 1;
      this.addCrossing(ctx, {
        id: `parade-${i}`,
        animal,
        route: [new THREE.Vector3(-side * 9, 0, z), new THREE.Vector3(0, 0, z + 1), new THREE.Vector3(side * 9, 0, z)],
        at: 91.6 + i * 0.7,
        duration: 3.8,
        gait: i < 3 ? 'hop' : 'run',
        scale: 1.2,
        hint: i === 0 ? 'Dotknij gości festiwalu' : undefined,
        onTap: (p) => audio.squeak(p, 0.2),
      });
    });
  }

  private buildPhotoWall(ctx: WorldContext): void {
    const z = WORLD.chestZ - 5.2;
    const width = 12.5;
    const height = 6.6;
    const m = new BalloonMosaic(ctx.kit, 'latex', 60);
    m.panel([-width / 2, 0.1, z], new THREE.Vector3(width, 0, 0), new THREE.Vector3(0, height, 0), 0.13, [0xffffff], { scatter: true });
    const right = new THREE.Vector3(1, 0, 0);
    m.text('WORLD BALLOON', [0, 5.1, z + 0.17], 1.15, right, 0.042, 0x141414, { finish: 'pearl' });
    m.text('FESTIVAL', [0, 4.05, z + 0.17], 1.15, right, 0.042, 0x141414, { finish: 'pearl' });
    m.text('GDAŃSK', [0, 2.05, z + 0.17], 0.55, right, 0.026, 0x141414, { finish: 'pearl' });
    const frame = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-width / 2 - 0.2, 0.1, z + 0.25),
      new THREE.Vector3(-width / 2 - 0.2, height + 0.2, z + 0.25),
      new THREE.Vector3(width / 2 + 0.2, height + 0.2, z + 0.25),
      new THREE.Vector3(width / 2 + 0.2, 0.1, z + 0.25),
    ], false, 'catmullrom', 0.05);
    m.curve(frame, 0.24, [0xffc72c, 0xffffff, 0xffc72c, 0x111111], { cluster: true, finish: 'pearl' });
    [-1, 1].forEach((side) => {
      m.sphere([side * (width / 2 + 0.6), height + 0.6, z + 0.3], 0.9, 0.22, [0xffc72c, 0xffd23f, 0xffffff], { finish: 'chrome' });
    });
    this.group.add(m.build());
    const garlandY = height + 0.35;
    this.group.add(createFoilFlowers(ctx.kit, foilGarland(new THREE.Vector3(-width / 2, garlandY, z + 0.7), new THREE.Vector3(width / 2, garlandY, z + 0.7), 13, 0.75, 0.35)));
    ctx.culler.add(m);
    ctx.physics.addBox(new THREE.Vector3(-width / 2 - 0.6, 0, z - 0.4), new THREE.Vector3(width / 2 + 0.6, height + 0.6, z + 0.5));
    ctx.placement.reserve(0, z, 7);
  }

  private giantFlower(x: number, z: number, color: number, ctx: WorldContext): THREE.Group {
    const s = new Sculpture(ctx.kit, 'pearl');
    const h = 5.5;
    s.segment([0, 0.1, 0], [0.2, h * 0.5, 0], 0.18, PALETTE.green);
    s.segment([0.2, h * 0.5, 0], [0, h, 0], 0.16, PALETTE.green);
    s.segment([0.1, h * 0.35, 0], [0.9, h * 0.5, 0.2], 0.12, PALETTE.lime);
    s.ball([1.1, h * 0.52, 0.25], 0.38, PALETTE.lime, undefined, [1.4, 0.35, 0.8]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.bulb([Math.cos(a) * 0.8, h + 0.1, Math.sin(a) * 0.8], 0.55, color, undefined, [1, 1, 1]);
    }
    s.ball([0, h + 0.25, 0], 0.5, PALETTE.gold);
    s.root.position.set(x, heightAt(x, z), z);
    ctx.placement.reserve(x, z, 2);
    ctx.physics.addCapsule(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h + 0.5, z), 1.4);
    return s.root;
  }

  private buildHall(ctx: WorldContext): void {
    const z = -326;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 32; x++) {
      for (let y = 0; y < 6; y++) {
        const lit = Math.random() > 0.25;
        g.fillStyle = lit ? `rgba(255,${190 + Math.floor(Math.random() * 40)},${120 + Math.floor(Math.random() * 60)},1)` : '#0a0a0a';
        g.fillRect(x * 16 + 2, y * 20 + 4, 12, 15);
      }
    }
    const windows = new THREE.CanvasTexture(canvas);
    windows.colorSpace = THREE.SRGBColorSpace;
    this.hallWindows = new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.2, metalness: 0.6, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0 });
    const shell = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
    const facade = new THREE.Mesh(new THREE.BoxGeometry(60, 13, 1), [shell, shell, shell, shell, this.hallWindows, shell]);
    facade.position.set(0, 6.5, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(62, 14, 26), shell);
    body.position.set(0, 7, z - 13.6);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 64, 32, 1, false, 0, Math.PI), shell);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 1, 0.35);
    roof.position.set(0, 14, z - 13.6);
    [facade, body, roof].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    });
    ctx.placement.reserve(0, z - 12, 36);
  }

  private openChest(): void {
    if (this.opened) return;
    const ctx = this.ctx;
    this.opened = true;
    this.chest.opening = true;
    ctx.audio.chestOpen(this.chestPosition);
    setTimeout(() => {
      const burstAt = this.chestPosition.clone().add(new THREE.Vector3(0, 1.4, 0));
      ctx.particles.confetti.emit(burstAt, ctx.quality === 'low' ? 250 : 600, [0xf6c95b, 0xff5d8f, 0x4fb3e8, 0x9bc53d, 0xffffff, 0xb98bff], 7, { size: 0.07, life: 9, flutter: 0.9, up: 6 });
      ctx.particles.sparks.burst(burstAt, 140, 5, new THREE.Color(0xffd27a), 0.35, 1.6, 1.2, 1.4);
      this.finale.release(burstAt);
      ctx.audio.pop(burstAt, 1.3);
      for (let i = 0; i < 4; i++) setTimeout(() => this.launchShell(true), 300 + i * 380);
      ctx.onChestOpened();
    }, 900);
  }

  private launchShell(close = false): void {
    const shell = this.shells.find((s) => !s.alive);
    if (!shell) return;
    const ctx = this.ctx;
    shell.alive = true;
    const x = (Math.random() - 0.5) * (close ? 30 : 70);
    const z = close ? WORLD.chestZ - 22 - Math.random() * 10 : -318 - Math.random() * 25;
    shell.position.set(x, close ? 1 : 12, z);
    shell.velocity.set((Math.random() - 0.5) * 3, 24 + Math.random() * 8, (Math.random() - 0.5) * 3);
    shell.fuse = 1.1 + Math.random() * 0.5;
    shell.color.setHex(SHELL_COLORS[Math.floor(Math.random() * SHELL_COLORS.length)]);
    ctx.audio.fireworkLaunch(shell.position);
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    const night = smoothstep(90, 97, time);
    this.hallWindows.emissiveIntensity = 0.4 + night * 1.6;
    this.hotAir.forEach((h, i) => {
      const rise = smoothstep(88 + h.rise * 4, 104 + h.rise * 4, time);
      h.balloon.group.position.set(h.base.x + Math.sin(wallTime * 0.1 + h.drift) * 2, h.base.y + 2 + rise * (14 + i * 3), h.base.z);
      h.balloon.update(dt, wallTime, i < 3 ? ctx.audio : null);
    });

    this.guests.forEach((guest, i) => guest.update(wallTime + i, dt));
    this.floaters.sync(wallTime);
    this.finale.sync(wallTime);
    this.chest.update(dt, wallTime);
    if (!this.opened) {
      const pulse = 1 + Math.sin(wallTime * 3.4) * 0.015;
      this.chest.group.scale.setScalar(pulse);
    } else {
      this.chest.group.scale.setScalar(1);
      if (this.openedAt < 0) this.openedAt = time;
    }

    if (time > 87.5) {
      this.nextShell -= dt;
      if (this.nextShell <= 0) {
        this.nextShell = this.opened ? 0.45 + Math.random() * 0.5 : 1.1 + Math.random() * 1.2;
        this.launchShell(false);
      }
    }
    this.shells.forEach((s) => {
      if (!s.alive) return;
      s.velocity.y -= 9.81 * dt;
      s.position.addScaledVector(s.velocity, dt);
      s.fuse -= dt;
      ctx.particles.sparks.emit(s.position, new THREE.Vector3((Math.random() - 0.5) * 0.6, -1, (Math.random() - 0.5) * 0.6), new THREE.Color(1, 0.75, 0.4), 0.35, 0.45, 2, 1);
      if (s.fuse <= 0) {
        s.alive = false;
        const count = ctx.quality === 'low' ? 90 : 200;
        ctx.particles.sparks.burst(s.position, count, 13 + Math.random() * 6, s.color, 1.0, 2.2, 3.2, 1.1);
        ctx.particles.sparks.burst(s.position, 40, 5, new THREE.Color(1, 1, 1), 0.7, 1.2, 2, 1.5);
        ctx.atmosphere.flash = Math.max(ctx.atmosphere.flash, 0.08);
        ctx.audio.fireworkBurst(s.position, ctx.camera.position);
      }
    });

    if (time > 96.5) {
      const [heroPlace, ...friendPlaces] = BALLOON_PLACES.map((place) => place.clone().add(this.chestPosition));
      this.heroTarget.copy(heroPlace).setY(heroPlace.y + Math.sin(wallTime * 1.4) * 0.08);
      if (time > 98.4) {
        ctx.heroOverride = this.heroTarget;
        ctx.hero.gatherAt(friendPlaces);
      }
    }
  }

  public reset(): void {
    this.opened = false;
    this.openedAt = -1;
    this.chest.reset();
    this.floaters.reset(true);
    this.finale.reset(false);
    this.shells.forEach((s) => (s.alive = false));
    this.nextShell = 0;
  }
}
