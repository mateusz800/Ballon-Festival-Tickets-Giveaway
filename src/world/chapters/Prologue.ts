import * as THREE from 'three';
import { FESTIVE_COLORS, PALETTE } from '../Balloons';
import { Chapter, WorldContext } from '../Context';
import { createFoilFlowers, foilGarland } from '../FoilFlowers';
import { GlowSource, SpotSource } from '../Lights';
import { BalloonMosaic } from '../Mosaic';
import { BalloonBunch } from '../Props';
import { STORY_TIMES } from '../story';
import { clamp01, easeInOutCubic, smoothstep } from '../util/math';

const ROOM = { half: 4, height: 4, wall: 0.25 };
const WINDOW = { x0: -1.0, x1: 1.0, y0: 1.0, y1: 2.7 };
const FRAME_REVEAL = 0.012;
const SILL = { height: 0.06, drop: 0.012 };
const STUDIO = { white: 0xffffff, floor: 0xf1f1f1, yellow: 0xffca30, black: 0x141414 };
const TABLE_TOP = 0.82;
const HERO_REST = new THREE.Vector3(0.28, TABLE_TOP, -1.5);

export class Prologue extends Chapter {
  private inflate = 0;
  private inflatedAt = -1;
  private lampLight!: SpotSource;
  private bunch!: BalloonBunch;
  private shutterL = new THREE.Group();
  private shutterR = new THREE.Group();
  private target = new THREE.Vector3();
  private pendulum = new THREE.Group();

  constructor() {
    super('prologue', 6, -8);
  }

  public build(ctx: WorldContext): void {
    const { physics, placement } = ctx;
    placement.reserve(0, 0, ROOM.half + 1.5);
    const plaster = new THREE.MeshStandardMaterial({ color: STUDIO.white, roughness: 0.9 });
    const outer = new THREE.MeshStandardMaterial({ color: STUDIO.white, roughness: 0.9 });
    const floorMat = new THREE.MeshStandardMaterial({ color: STUDIO.floor, roughness: 0.35 });
    const blackLacquer = new THREE.MeshStandardMaterial({ color: STUDIO.black, roughness: 0.35 });
    const yellowLacquer = new THREE.MeshStandardMaterial({ color: STUDIO.yellow, roughness: 0.4 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM.half * 2, 0.1, ROOM.half * 2), floorMat);
    floor.position.y = -0.03;
    floor.receiveShadow = true;
    this.group.add(floor);

    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, collide = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      if (collide) physics.addBox(new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2), new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2));
      return m;
    };
    const H = ROOM.height;
    const S = ROOM.half;
    const T = ROOM.wall;
    const wallMats = [outer, outer, outer, outer, plaster, plaster];
    const wall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMats);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      physics.addBox(new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2), new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2));
    };
    wall(S * 2 + T * 2, H, T, 0, H / 2, S + T / 2);
    wall(T, H, S * 2, -S - T / 2, H / 2, 0);
    wall(T, H, S * 2, S + T / 2, H / 2, 0);
    const fz = -S - T / 2;
    wall(WINDOW.x0 + S, H, T, (-S + WINDOW.x0) / 2, H / 2, fz);
    wall(S - WINDOW.x1, H, T, (S + WINDOW.x1) / 2, H / 2, fz);
    wall(WINDOW.x1 - WINDOW.x0, WINDOW.y0, T, 0, WINDOW.y0 / 2, fz);
    wall(WINDOW.x1 - WINDOW.x0, H - WINDOW.y1, T, 0, (H + WINDOW.y1) / 2, fz);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(S * 2 + T * 2, 0.15, S * 2 + T * 2), plaster);
    ceiling.position.set(0, H + 0.075, 0);
    ceiling.receiveShadow = true;
    ceiling.castShadow = true;
    this.group.add(ceiling);
    physics.addBox(new THREE.Vector3(-S, H, -S), new THREE.Vector3(S, H + 0.2, S));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(S * 1.65, 2.4, 4, 1), new THREE.MeshStandardMaterial({ color: STUDIO.yellow, roughness: 0.6 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = H + 1.35;
    roof.castShadow = true;
    this.group.add(roof);

    const frameMat = new THREE.MeshStandardMaterial({ color: STUDIO.black, roughness: 0.4 });
    const fw = 0.08;
    addBox(WINDOW.x1 - WINDOW.x0 + fw * 2, fw, T + 0.06, 0, WINDOW.y0 - fw / 2 + FRAME_REVEAL, fz, frameMat, false);
    addBox(WINDOW.x1 - WINDOW.x0 + fw * 2, fw, T + 0.06, 0, WINDOW.y1 + fw / 2 - FRAME_REVEAL, fz, frameMat, false);
    addBox(fw * 2, WINDOW.y1 - WINDOW.y0, T + 0.06, WINDOW.x0, (WINDOW.y0 + WINDOW.y1) / 2, fz, frameMat, false);
    addBox(fw * 2, WINDOW.y1 - WINDOW.y0, T + 0.06, WINDOW.x1, (WINDOW.y0 + WINDOW.y1) / 2, fz, frameMat, false);
    const sill = addBox(WINDOW.x1 - WINDOW.x0 + 0.4, SILL.height, 0.5, 0, WINDOW.y0 - SILL.height / 2 - SILL.drop, fz + 0.05, blackLacquer, false);
    sill.receiveShadow = true;
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.18, metalness: 0, clearcoat: 1 });
    const casement = (group: THREE.Group, side: number) => {
      const w = (WINDOW.x1 - WINDOW.x0) / 2;
      const h = WINDOW.y1 - WINDOW.y0;
      const frame = new THREE.Group();
      [
        [w, 0.05, 0.04, side * w / 2, 0.025, 0],
        [w, 0.05, 0.04, side * w / 2, h - 0.025, 0],
        [0.05, h, 0.04, side * 0.025, h / 2, 0],
        [0.05, h, 0.04, side * (w - 0.025), h / 2, 0],
        [w, 0.035, 0.03, side * w / 2, h / 2, 0],
      ].forEach(([bw, bh, bd, x, y, z]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), frameMat);
        m.position.set(x, y, z);
        m.castShadow = true;
        frame.add(m);
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), glass);
      pane.position.set(side * w / 2, h / 2, 0);
      frame.add(pane);
      group.add(frame);
      group.position.set(side < 0 ? WINDOW.x1 : WINDOW.x0, WINDOW.y0, fz - T / 2 - 0.02);
      group.rotation.y = side < 0 ? 0.15 : -0.15;
      this.group.add(group);
    };
    casement(this.shutterL, 1);
    casement(this.shutterR, -1);

    addBox(1.8, 0.06, 1.0, HERO_REST.x, TABLE_TOP - 0.03, HERO_REST.z, new THREE.MeshStandardMaterial({ color: STUDIO.black, roughness: 1, envMapIntensity: 0.4 }));
    [[-0.82, -0.42], [0.82, -0.42], [-0.82, 0.42], [0.82, 0.42]].forEach(([dx, dz]) => {
      addBox(0.06, TABLE_TOP - 0.06, 0.06, HERO_REST.x + dx, (TABLE_TOP - 0.06) / 2, HERO_REST.z + dz, yellowLacquer, false);
    });

    const lampMetal = new THREE.MeshStandardMaterial({ color: STUDIO.black, metalness: 0.2, roughness: 0.35 });
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 20), lampMetal);
    lampBase.position.set(HERO_REST.x - 0.62, TABLE_TOP + 0.015, HERO_REST.z - 0.25);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 8), lampMetal);
    arm.position.set(lampBase.position.x + 0.08, TABLE_TOP + 0.28, lampBase.position.z);
    arm.rotation.z = -0.3;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 20, 1, true), lampMetal);
    shade.material = lampMetal.clone();
    (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    shade.position.set(lampBase.position.x + 0.2, TABLE_TOP + 0.55, lampBase.position.z + 0.05);
    shade.rotation.z = 0.8;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshStandardMaterial({ emissive: 0xffd9a0, emissiveIntensity: 6, color: 0xffffff }));
    bulb.position.copy(shade.position).add(new THREE.Vector3(0.03, -0.05, 0));
    [lampBase, arm, shade].forEach((m) => {
      m.castShadow = true;
      this.group.add(m);
    });
    this.group.add(bulb);
    this.lampLight = new SpotSource(0xffc98a, 9, 9, 0.9, 0.55, 1.6);
    this.lampLight.position.copy(bulb.position);
    this.lampLight.target.position.set(HERO_REST.x + 0.1, TABLE_TOP, HERO_REST.z + 0.1);
    this.group.add(this.lampLight, this.lampLight.target);
    const fill = new GlowSource(0xfff4e0, 9, 14, 1.4);
    fill.position.set(1.8, 2.5, 1.4);
    const bounce = new GlowSource(0xffffff, 5, 12, 1.4);
    bounce.position.set(-0.5, 1.6, -3.3);
    this.group.add(fill, bounce);

    const deflatedColors = [PALETTE.red, PALETTE.sky, PALETTE.lime, PALETTE.pink, PALETTE.purple];
    deflatedColors.forEach((c, i) => {
      const flat = new THREE.Mesh(ctx.kit.balloonGeometry, ctx.kit.latex(c));
      flat.scale.set(0.07, 0.11, 0.025);
      flat.rotation.set(-Math.PI / 2, 0, i * 1.1 + 0.4);
      flat.position.set(HERO_REST.x + 0.25 + (i % 3) * 0.15, TABLE_TOP + 0.012, HERO_REST.z + 0.2 - Math.floor(i / 3) * 0.2);
      flat.castShadow = true;
      this.group.add(flat);
    });
    const pump = new THREE.Group();
    const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 14), yellowLacquer);
    pumpBody.position.y = 0.16;
    const pumpHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.03), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    pumpHandle.position.y = 0.33;
    pump.add(pumpBody, pumpHandle);
    pump.position.set(HERO_REST.x + 0.72, TABLE_TOP, HERO_REST.z - 0.2);
    pump.rotation.z = -0.05;
    pump.traverse((o) => (o.castShadow = true));
    this.group.add(pump);

    addBox(0.35, 0.03, 2.6, -S + 0.18, 1.5, -0.4, blackLacquer, false);
    addBox(0.35, 0.03, 2.6, -S + 0.18, 2.1, -0.4, blackLacquer, false);
    const boxColors = [PALETTE.magenta, PALETTE.teal, PALETTE.yellow, PALETTE.lime, PALETTE.orange, PALETTE.purple];
    boxColors.forEach((c, i) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2 + (i % 3) * 0.04, 0.3), new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
      box.position.set(-S + 0.2, (i < 3 ? 1.515 : 2.115) + box.geometry.parameters.height / 2, -1.4 + (i % 3) * 0.75);
      box.castShadow = true;
      box.receiveShadow = true;
      this.group.add(box);
    });

    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 32), new THREE.MeshStandardMaterial({ color: STUDIO.white, roughness: 0.5 }));
    clockFace.rotation.z = Math.PI / 2;
    clockFace.position.set(-S + 0.03, 2.35, -2.5);
    const clockCase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.5), yellowLacquer);
    clockCase.position.set(-S + 0.05, 1.75, -2.5);
    const handMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.16, 0.015), handMat);
    hand1.position.set(-S + 0.06, 2.4, -2.5);
    const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.015), handMat);
    hand2.position.set(-S + 0.06, 2.35, -2.46);
    hand2.rotation.x = 1.2;
    this.pendulum.position.set(-S + 0.1, 1.95, -2.5);
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.6, 0.015), blackLacquer);
    rod.position.y = -0.3;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 18), rod.material);
    bob.rotation.z = Math.PI / 2;
    bob.position.y = -0.6;
    this.pendulum.add(rod, bob);
    [clockCase, clockFace, hand1, hand2].forEach((m) => {
      m.castShadow = true;
      this.group.add(m);
    });
    this.group.add(this.pendulum);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), new THREE.MeshStandardMaterial({ color: STUDIO.yellow, roughness: 0.9 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.9, 0.03, 1.0);
    rug.receiveShadow = true;
    this.group.add(rug);
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), yellowLacquer);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.05), yellowLacquer);
    back.position.set(0, 0.75, 0.23);
    chair.add(seat, back);
    [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), blackLacquer);
      leg.position.set(x, 0.225, z);
      chair.add(leg);
    });
    chair.position.set(2.6, 0, -2.6);
    chair.rotation.y = -0.6;
    chair.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    this.group.add(chair);
    physics.addBox(new THREE.Vector3(2.3, 0, -2.9), new THREE.Vector3(2.9, 1.0, -2.3));
    this.bunch = new BalloonBunch(ctx.kit, physics, new THREE.Vector3(2.6, 0.95, -2.45), FESTIVE_COLORS.slice(0, 6), 1.3, 0.24, false);
    this.group.add(this.bunch.group);

    this.decorateFrontWall(ctx);

    ctx.hero.placeAt(HERO_REST.clone().add(new THREE.Vector3(0, 0.05, 0)));
    ctx.interactions.add({
      id: 'inflate',
      from: 1.5,
      to: STORY_TIMES.windowExit,
      hint: 'Dotykaj balonika, aby go napompować',
      progress: () => `${Math.round(this.inflate * 100)}%`,
      blockingAt: STORY_TIMES.inflateHold,
      autoCompleteAfter: 25,
      targets: () => [ctx.hero.balloon],
      tapAnywhere: true,
      onTap: () => this.pump(ctx, 0.2),
      onHold: (dt) => this.pump(ctx, dt * 0.45, true),
      isDone: () => this.inflate >= 1,
      autoComplete: () => this.pump(ctx, 1),
      reset: () => {
        this.inflate = 0;
      },
    });
    ctx.interactions.add({
      id: 'workshop-bunch',
      from: 0,
      to: STORY_TIMES.windowExit,
      targets: () => this.bunch.aliveTargets(),
      onTap: (_p, obj) => {
        this.bunch.popTouched(obj, ctx.particles, ctx.audio);
      },
      isDone: () => this.bunch.remaining === 0,
    });
  }

  private decorateFrontWall(ctx: WorldContext): void {
    const wallZ = -ROOM.half;
    const right = new THREE.Vector3(1, 0, 0);
    const sign = new BalloonMosaic(ctx.kit, 'latex', 40);
    sign.text('FESTIWAL', [0, 3.28, wallZ + 0.03], 0.44, right, 0.012, STUDIO.black);
    sign.text('BALONÓW', [0, 2.93, wallZ + 0.03], 0.44, right, 0.012, STUDIO.black);
    this.group.add(sign.build(false));
    ctx.culler.add(sign);

    const flowersZ = wallZ + 0.16;
    this.group.add(
      createFoilFlowers(ctx.kit, [
        ...foilGarland(new THREE.Vector3(-3.7, 3.88, flowersZ), new THREE.Vector3(3.7, 3.88, flowersZ), 15, 0.29, 0.1),
        ...foilGarland(new THREE.Vector3(-1.75, 0.9, flowersZ), new THREE.Vector3(-1.75, 2.85, flowersZ), 4, 0.31, 0),
        ...foilGarland(new THREE.Vector3(1.75, 2.85, flowersZ), new THREE.Vector3(1.75, 0.9, flowersZ), 4, 0.31, 0),
      ])
    );
  }

  private lastSound = 0;

  private pump(ctx: WorldContext, amount: number, continuous = false): void {
    if (this.inflate >= 1) return;
    const before = this.inflate;
    this.inflate = Math.min(1, this.inflate + amount);
    const now = performance.now();
    if (!continuous || now - this.lastSound > 380) {
      this.lastSound = now;
      ctx.audio.inflate(ctx.hero.position, this.inflate);
    }
    if (before < 1 && this.inflate >= 1) {
      ctx.audio.squeak(ctx.hero.position, 0.16);
      ctx.audio.chime(ctx.hero.position, 0);
    }
  }

  public update(time: number, dt: number, wallTime: number, ctx: WorldContext): void {
    const hero = ctx.hero;
    this.bunch.update(dt);
    this.pendulum.rotation.x = Math.sin(wallTime * Math.PI) * 0.22;
    this.lampLight.intensity = 1.6 * (1 - smoothstep(9, 12, time));
    if (this.inflate >= 1 && this.inflatedAt < 0) this.inflatedAt = time;
    const size = 0.07 + easeInOutCubic(this.inflate) * 0.23;
    if (time < STORY_TIMES.windowExit + 1.5 || hero.pinned) {
      hero.size = size;
    }
    if (this.inflate < 1) {
      hero.pinned = true;
      const lying = 1 - smoothstep(0.15, 0.6, this.inflate);
      this.target.set(HERO_REST.x, TABLE_TOP + size * (1.16 - lying * 0.9) + 0.01 + Math.sin(wallTime * 3) * 0.004 * this.inflate, HERO_REST.z);
      hero.target.copy(this.target);
      hero.lying = lying;
      ctx.heroOverride = this.target;
      return;
    }
    hero.pinned = false;
    hero.lying = 0;
    const since = time - (this.inflatedAt >= 0 ? this.inflatedAt : time);
    const exitStart = STORY_TIMES.inflateHold + 2.2;
    if (time < exitStart) {
      const k = clamp01(since / 1.6);
      this.target.set(HERO_REST.x - 0.1 * k, TABLE_TOP + 0.4 + k * 1.3, HERO_REST.z - 0.1 * k);
    } else if (time < STORY_TIMES.windowExit + 0.6) {
      const k = easeInOutCubic(clamp01((time - exitStart) / (STORY_TIMES.windowExit + 0.6 - exitStart)));
      const a = new THREE.Vector3(HERO_REST.x - 0.1, TABLE_TOP + 1.7, HERO_REST.z - 0.1);
      const b = new THREE.Vector3(0.05, 1.95, -ROOM.half - 1.2);
      const c = new THREE.Vector3(-0.3, 2.5, -ROOM.half - 4.0);
      this.target.copy(k < 0.6 ? a.clone().lerp(b, k / 0.6) : b.clone().lerp(c, (k - 0.6) / 0.4));
    } else {
      ctx.heroOverride = null;
      return;
    }
    ctx.heroOverride = this.target;
    this.shutterL.rotation.y = THREE.MathUtils.lerp(this.shutterL.rotation.y, time > exitStart ? 1.5 : 0.15, dt * 2);
    this.shutterR.rotation.y = THREE.MathUtils.lerp(this.shutterR.rotation.y, time > exitStart ? -1.5 : -0.15, dt * 2);
  }

  public forceInflated(): void {
    this.inflate = 1;
    this.inflatedAt = 0;
  }

  public indoorFactor(cameraZ: number): number {
    return 1 - smoothstep(-ROOM.half - 0.2, -ROOM.half - 2.5, cameraZ);
  }

  public reset(ctx: WorldContext): void {
    this.inflate = 0;
    this.inflatedAt = -1;
    this.bunch.reset();
    this.shutterL.rotation.y = 0.15;
    this.shutterR.rotation.y = -0.15;
    ctx.hero.pinned = true;
    ctx.hero.lying = 1;
    ctx.hero.placeAt(HERO_REST.clone().add(new THREE.Vector3(0, 0.05, 0)));
  }
}
