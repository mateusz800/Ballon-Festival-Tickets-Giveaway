import * as THREE from 'three';
import { Animal, createJellyfish, createWhale } from '../Animals';
import { AutoReact, Chapter, WorldContext, runAutoReacts } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';
import { FloatingBalloons } from '../Props';
import { createRandom } from '../util/math';
import { buildGate } from './gate';
import { animalTap, hitProxy, worldOf } from './helpers';

interface School {
  bodies: THREE.InstancedMesh;
  tails: THREE.InstancedMesh;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  offsets: Array<{ phase: number; lane: THREE.Vector3; size: number }>;
  scatter: number;
}

const JELLY_COLORS = [0xff7eb6, 0x8ce1ff, 0xc39bff, 0xffd166, 0x9bf6d8];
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
  private surface!: THREE.Mesh;
  private autos: AutoReact[] = [];
  private bubbleTimer = 0;
  private bubbleColor = new THREE.Color(0xe8fbff);
  private dummy = new THREE.Object3D();
  private ctx!: WorldContext;

  constructor() {
    super('ocean', -122, -196);
  }

  public build(ctx: WorldContext): void {
    this.ctx = ctx;
    buildGate(ctx, this.group, -128, {
      title: 'WODNY ŚWIAT',
      pillar: [0x4fc3ff, 0xc9ccd3],
      arch: [0x4fc3ff, 0xffffff, 0x1b998b, 0xc9ccd3],
      letters: 0xffffff,
      board: [0x1d5f8a, 0x2364aa],
      finish: 'pearl',
      textHeight: 0.7,
    });
    this.buildOctopus();
    this.buildShip();
    this.buildJellies();
    this.buildWhale();
    this.buildSchools();
    this.buildBubbles();
    this.buildLight();
    this.autos = [
      { at: 37.2, done: false, fire: () => this.exciteOctopus() },
      { at: 40.6, done: false, fire: () => this.whaleSong() },
      { at: 42.4, done: false, fire: () => this.jellies.forEach((j) => j.animal.react()) },
    ];
  }

  private buildOctopus(): void {
    const ctx = this.ctx;
    const z = -159;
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
      from: 34,
      to: 45,
      hint: 'Dotknij ośmiornicy',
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
    const z = -170;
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
      const z = -136 - i * 4.2;
      const side = i % 2 === 0 ? 1 : -1;
      const home = new THREE.Vector3(pathX(z) + side * (3.2 + random() * 3), 3.4 + random() * 3.2, z);
      const jelly = createJellyfish(ctx.kit, JELLY_COLORS[i % JELLY_COLORS.length]);
      jelly.root.scale.setScalar(0.9 + random() * 0.6);
      jelly.root.position.copy(home);
      this.group.add(jelly.root);
      this.jellies.push({ animal: jelly, home, phase: random() * 10 });
      animalTap(ctx, `jelly-${i}`, jelly, 33, 45, i === 0 ? 'Dotknij meduzy' : undefined, () => ctx.audio.chime(jelly.root.position, 5 + (i % 3) * 2), 0.8);
    }
  }

  private buildWhale(): void {
    const ctx = this.ctx;
    this.whale = createWhale(ctx.kit);
    this.whale.root.scale.setScalar(1.5);
    this.whaleCenter.set(pathX(-176), 10.5, -176);
    this.group.add(this.whale.root);
    animalTap(ctx, 'whale', this.whale, 36, 45, 'Dotknij wieloryba', () => this.whaleSong(), 3);
  }

  private whaleSong(): void {
    this.whale.react();
    this.ctx.audio.whale(this.whale.root.position);
    setTimeout(() => this.ctx.audio.bubbles(this.whale.root.position, 8), 400);
  }

  private buildSchools(): void {
    const ctx = this.ctx;
    const random = createRandom(9);
    const centers = [new THREE.Vector3(pathX(-146) + 2, 3.2, -146), new THREE.Vector3(pathX(-180) - 2, 4.0, -180)];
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
        from: 33,
        to: 45,
        hint: s === 0 ? 'Spłosz ławicę ryb' : undefined,
        targets: () => [bodies],
        onTap: (point) => {
          school.scatter = 2.2;
          ctx.audio.bubbles(point ?? center, 10);
        },
        isDone: () => false,
      });
    });
    this.updateSchools(0, 0);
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
      const z = -138 - random() * 40;
      homes.push(new THREE.Vector3(pathX(z) + (random() - 0.5) * 7, 1.6 + random() * 2.8, z));
    }
    this.bubbles = new FloatingBalloons(ctx.kit, ctx.physics, homes, [0xe8fbff, 0xc6f0ff, 0xf4f8ff, 0xd8ccff], 0.3, true);
    this.bubbles.mesh.material = ctx.kit.instanced('pearl');
    this.group.add(this.bubbles.mesh);
    ctx.interactions.add({
      id: 'sea-bubbles',
      from: 33.5,
      to: 45,
      hint: 'Przebij bąbelki-balony!',
      targets: () => [this.bubbles.mesh],
      onTap: (_p, _o, instanceId) => {
        if (instanceId !== undefined) this.bubbles.pop(instanceId, ctx.particles, ctx.audio);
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
      const z = -136 - i * 6;
      const geo = new THREE.CylinderGeometry(1.4 + random(), 0.3, 18, 10, 1, true);
      geo.translate(0, 9, 0);
      const ray = new THREE.Mesh(geo, rayMat);
      ray.position.set(pathX(z) + (random() - 0.5) * 18, 0, z);
      ray.rotation.set(-0.12 + (random() - 0.5) * 0.1, 0, 0.25 + (random() - 0.5) * 0.15);
      ray.userData.phase = random() * 10;
      ray.userData.noCollide = true;
      this.rays.push(ray);
      this.group.add(ray);
    }
    const surfaceMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: `
        varying vec2 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vWorld;
        void main() {
          vec2 p = vWorld * 0.18;
          float a = sin(p.x * 3.0 + uTime * 0.9 + sin(p.y * 2.0 + uTime * 0.7));
          float b = sin(p.y * 3.4 - uTime * 0.8 + sin(p.x * 1.6 - uTime * 0.5));
          float ripple = pow(max(0.0, 1.0 - abs(a + b) * 0.5), 4.0);
          vec3 color = mix(vec3(0.12, 0.55, 0.7), vec3(0.85, 1.0, 1.0), ripple);
          gl_FragColor = vec4(color, uOpacity * (0.55 + ripple * 0.45));
        }`,
    });
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(220, 220, 1, 1), surfaceMat);
    this.surface.rotation.x = Math.PI / 2;
    this.surface.position.y = 17;
    this.surface.frustumCulled = false;
    this.surface.userData.noCollide = true;
    this.group.add(this.surface);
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
    const whalePos = new THREE.Vector3(this.whaleCenter.x + Math.cos(wa) * 16, this.whaleCenter.y + Math.sin(wa * 2) * 1.2, this.whaleCenter.z + Math.sin(wa) * 9);
    const heading = new THREE.Vector3(-Math.sin(wa) * 16, 0, Math.cos(wa) * 9);
    this.whale.root.position.copy(whalePos);
    this.whale.root.rotation.set(0, Math.atan2(-heading.z, heading.x), Math.sin(wa * 2) * 0.08);
    this.whale.update(wallTime, dt);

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
    const surfaceMat = this.surface.material as THREE.ShaderMaterial;
    surfaceMat.uniforms.uTime.value = wallTime;
    surfaceMat.uniforms.uOpacity.value = underwater;
    this.surface.visible = underwater > 0.02;
    this.surface.position.x = ctx.camera.position.x;
    this.surface.position.z = ctx.camera.position.z;
  }

  public reset(): void {
    this.autos.forEach((a) => (a.done = false));
    this.octopusExcite = 99;
    this.bubbles.reset(true);
  }
}
