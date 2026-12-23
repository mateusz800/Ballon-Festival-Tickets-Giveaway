import * as THREE from 'three';
import { BalloonKit, LatexFinish, SwayUniforms } from './Balloons';
import { Biome, biomeAt, heightAt, houseMask, pathX, plazaMask } from './Layout';
import { ChunkedInstances, CullRegistry, InstanceRecord } from './Instancing';
import { PhysicsWorld } from './Physics';
import { Placement } from './Placement';
import { createRandom } from './util/math';

type Kind = 'round' | 'link';

interface Primitive {
  kind: Kind;
  finish: LatexFinish;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  color: number;
  sway: number;
}

interface Plant {
  primitives: Primitive[];
  trunk?: { height: number; radius: number };
  canopy?: { center: THREE.Vector3; radius: number };
  footprint: number;
}

type Species = (random: () => number) => Plant;

const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const LEAF = [0x2f9a3e, 0x3fb04a, 0x1f7a36, 0x6cc04a, 0x2a8a52];
const TRUNK = [0x8a5a2b, 0xb3803f];

class PlantBuilder {
  public readonly primitives: Primitive[] = [];

  public ball(at: THREE.Vector3, radius: number, color: number, options: { finish?: LatexFinish; stretch?: number; normal?: THREE.Vector3; sway?: number } = {}): void {
    const quaternion = new THREE.Quaternion();
    if (options.normal) quaternion.setFromUnitVectors(UP, options.normal.clone().normalize());
    this.primitives.push({
      kind: 'round',
      finish: options.finish ?? 'latex',
      position: at.clone(),
      quaternion,
      scale: new THREE.Vector3(radius, radius * (options.stretch ?? 1), radius),
      color,
      sway: options.sway ?? 0,
    });
  }

  public link(from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number, options: { finish?: LatexFinish; sway?: number } = {}): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const length = dir.length();
    this.primitives.push({
      kind: 'link',
      finish: options.finish ?? 'latex',
      position: from.clone().add(to).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.normalize()),
      scale: new THREE.Vector3(radius, radius, length * 0.5),
      color,
      sway: options.sway ?? 0,
    });
  }

  public chain(curve: THREE.Curve<THREE.Vector3>, links: number, radius: number, colors: number[], sway: (t: number) => number): void {
    for (let i = 0; i < links; i++) {
      const a = curve.getPointAt(i / links);
      const b = curve.getPointAt((i + 1) / links);
      this.link(a, b, radius, colors[i % colors.length], { sway: sway((i + 0.5) / links) });
    }
  }

  public cluster(center: THREE.Vector3, radius: number, ballRadius: number, colors: number[], random: () => number, options: { minY?: number; sway?: number; finish?: LatexFinish } = {}): void {
    const area = 4 * Math.PI * radius * radius;
    const total = Math.max(5, Math.round((area / (Math.PI * ballRadius * ballRadius)) * 0.95));
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      if (y < (options.minY ?? -1)) continue;
      const r = Math.sqrt(1 - y * y);
      const normal = new THREE.Vector3(Math.cos(golden * i) * r, y, Math.sin(golden * i) * r);
      const jitter = 1 + (random() - 0.5) * 0.12;
      this.ball(center.clone().addScaledVector(normal, radius * jitter), ballRadius * (0.9 + random() * 0.2), colors[Math.floor(random() * colors.length)], {
        normal,
        sway: options.sway,
        finish: options.finish,
      });
    }
  }
}

const palm: Species = (random) => {
  const b = new PlantBuilder();
  const height = 4.2 + random() * 2.2;
  const lean = new THREE.Vector3((random() - 0.5) * 1.6, 0, (random() - 0.5) * 1.6);
  const trunk = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(lean.x * 0.2, height * 0.55, lean.z * 0.2), new THREE.Vector3(lean.x, height, lean.z));
  const steps = Math.round(height / 0.3);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = trunk.getPointAt(t);
    b.ball(p, 0.23 - t * 0.05, TRUNK[i % 2], { normal: trunk.getTangentAt(t), stretch: 0.8, sway: t * t * 0.03 });
  }
  const top = trunk.getPointAt(1);
  const fronds = 8 + Math.floor(random() * 3);
  for (let f = 0; f < fronds; f++) {
    const angle = (f / fronds) * Math.PI * 2 + random() * 0.4;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const length = 2.2 + random() * 0.9;
    const curve = new THREE.QuadraticBezierCurve3(
      top.clone().add(new THREE.Vector3(0, 0.1, 0)),
      top.clone().addScaledVector(out, length * 0.55).add(new THREE.Vector3(0, 0.9, 0)),
      top.clone().addScaledVector(out, length).add(new THREE.Vector3(0, -0.6 - random() * 0.6, 0))
    );
    const shade = [LEAF[f % LEAF.length], LEAF[(f + 2) % LEAF.length]];
    b.chain(curve, 5, 0.12, shade, (t) => 0.03 + t * 0.07);
  }
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    b.ball(top.clone().add(new THREE.Vector3(Math.cos(a) * 0.25, -0.3, Math.sin(a) * 0.25)), 0.17, 0x5c3a1e, { sway: 0.03 });
  }
  return { primitives: b.primitives, trunk: { height, radius: 0.3 }, canopy: { center: top, radius: 1.4 }, footprint: 1.3 };
};

const jungleTree: Species = (random) => {
  const b = new PlantBuilder();
  const height = 2.6 + random() * 1.2;
  for (let y = 0.2; y < height; y += 0.34) b.ball(new THREE.Vector3(0, y, 0), 0.27, TRUNK[Math.round(y * 3) % 2], { stretch: 0.85 });
  const top = new THREE.Vector3(0, height, 0);
  const blobs = 3 + Math.floor(random() * 2);
  const leaves = [LEAF[Math.floor(random() * LEAF.length)], LEAF[Math.floor(random() * LEAF.length)], LEAF[Math.floor(random() * LEAF.length)]];
  let maxR = 0;
  for (let k = 0; k < blobs; k++) {
    const a = (k / blobs) * Math.PI * 2 + random();
    const center = top.clone().add(new THREE.Vector3(Math.cos(a) * 0.8, 0.7 + random() * 0.8, Math.sin(a) * 0.8));
    const radius = 0.9 + random() * 0.4;
    maxR = Math.max(maxR, radius);
    b.link(top, center, 0.12, TRUNK[0]);
    b.cluster(center, radius, 0.3, leaves, random, { sway: 0.03 });
  }
  b.cluster(top.clone().add(new THREE.Vector3(0, 1.7, 0)), 1.0, 0.3, leaves, random, { sway: 0.04 });
  return { primitives: b.primitives, trunk: { height, radius: 0.32 }, canopy: { center: top.clone().add(new THREE.Vector3(0, 1.1, 0)), radius: 1.9 }, footprint: 2.0 };
};

const bush = (colors: number[], flowers: boolean): Species => (random) => {
  const b = new PlantBuilder();
  const radius = 0.55 + random() * 0.4;
  b.cluster(new THREE.Vector3(0, radius * 0.55, 0), radius, 0.24, colors, random, { minY: -0.35, sway: 0.015 });
  if (flowers) {
    const tint = [0xff4f7b, 0xffd23f, 0xff7a3d, 0xffffff][Math.floor(random() * 4)];
    for (let i = 0; i < 5; i++) {
      const a = random() * Math.PI * 2;
      const y = random() * 0.6 + 0.2;
      const n = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
      b.ball(new THREE.Vector3(0, radius * 0.55, 0).addScaledVector(n, radius + 0.18), 0.15, tint, { normal: n, sway: 0.02 });
    }
  }
  return { primitives: b.primitives, canopy: { center: new THREE.Vector3(0, radius * 0.5, 0), radius }, footprint: radius + 0.3 };
};

const fern: Species = (random) => {
  const b = new PlantBuilder();
  const blades = 6 + Math.floor(random() * 3);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + random() * 0.4;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const length = 1.0 + random() * 0.6;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.05, 0), out.clone().multiplyScalar(length * 0.35).setY(length * 0.9), out.clone().multiplyScalar(length).setY(0.35));
    b.chain(curve, 3, 0.11, [LEAF[i % LEAF.length]], (t) => t * 0.05);
  }
  return { primitives: b.primitives, footprint: 1.0 };
};

const topiary: Species = (random) => {
  const b = new PlantBuilder();
  const stem = 1.1 + random() * 0.5;
  b.link(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, stem, 0), 0.09, TRUNK[0]);
  const greens = [0x2f8a3a, 0x3fa348, 0x2a7a40];
  if (random() < 0.5) {
    b.cluster(new THREE.Vector3(0, stem + 0.75, 0), 0.8, 0.22, greens, random, { sway: 0.012 });
  } else {
    for (let ring = 0; ring < 6; ring++) {
      const r = 0.75 * (1 - ring / 6);
      const y = stem + ring * 0.3;
      const count = Math.max(1, Math.round((Math.PI * 2 * r) / 0.4));
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + ring * 0.3;
        b.ball(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 0.22, greens[(k + ring) % greens.length], { sway: 0.01 });
      }
    }
  }
  return { primitives: b.primitives, trunk: { height: stem + 1.4, radius: 0.7 }, footprint: 1.0 };
};

const coral: Species = (random) => {
  const b = new PlantBuilder();
  const palettes = [
    [0xff6f91, 0xff9671],
    [0xffc75f, 0xff8066],
    [0xb36bff, 0xe08cff],
    [0xff5e78, 0xffffff],
  ];
  const colors = palettes[Math.floor(random() * palettes.length)];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, length: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, length);
    b.link(from, to, 0.1 + depth * 0.025, colors[depth % colors.length], { sway: 0.01 + (3 - depth) * 0.008 });
    if (depth === 0) {
      b.ball(to, 0.13, colors[1], { sway: 0.035 });
      return;
    }
    for (let k = 0; k < 2; k++) {
      const next = dir.clone().add(new THREE.Vector3((random() - 0.5) * 1.1, 0.35, (random() - 0.5) * 1.1)).normalize();
      grow(to, next, length * 0.78, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), UP.clone(), 0.55 + random() * 0.3, 3);
  if (random() < 0.5) b.cluster(new THREE.Vector3(0.5, 0.2, 0.3), 0.4, 0.15, [0xffb3c6, 0xff8fab], random, { minY: -0.2 });
  return { primitives: b.primitives, footprint: 1.1 };
};

const kelp: Species = (random) => {
  const b = new PlantBuilder();
  const height = 2.8 + random() * 2.6;
  const colors = [0x3f8f3a, 0x6aa84f, 0x2f7a5a];
  const steps = Math.round(height / 0.26);
  const phase = random() * Math.PI * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * height + 0.1;
    const p = new THREE.Vector3(Math.sin(t * 5 + phase) * 0.22 * t, y, Math.cos(t * 4 + phase) * 0.15 * t);
    b.ball(p, 0.15 - t * 0.04, colors[i % colors.length], { stretch: 1.25, sway: t * t * 0.18 });
  }
  return { primitives: b.primitives, footprint: 0.6 };
};

const anemone: Species = (random) => {
  const b = new PlantBuilder();
  const tint = [0xff7eb6, 0x8ce1ff, 0xffd166, 0xc39bff][Math.floor(random() * 4)];
  const arms = 10 + Math.floor(random() * 5);
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize();
    const tip = dir.clone().multiplyScalar(0.7 + random() * 0.3);
    b.link(new THREE.Vector3(0, 0.1, 0), tip, 0.06, tint, { sway: 0.03 });
    b.ball(tip, 0.08, 0xffffff, { finish: 'glow', sway: 0.05 });
  }
  b.cluster(new THREE.Vector3(0, 0.12, 0), 0.22, 0.1, [tint], random, { minY: -0.1 });
  return { primitives: b.primitives, footprint: 0.8 };
};

const crystal: Species = (random) => {
  const b = new PlantBuilder();
  const tints = [0x8f6bff, 0x5fd4ff, 0xff7ad9, 0xc0f0ff];
  const shards = 5 + Math.floor(random() * 4);
  for (let i = 0; i < shards; i++) {
    const a = random() * Math.PI * 2;
    const tilt = i === 0 ? 0 : 0.35 + random() * 0.5;
    const n = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
    const size = (i === 0 ? 0.42 : 0.24 + random() * 0.14) * (0.9 + random() * 0.4);
    b.ball(n.clone().multiplyScalar(size * 1.9), size, tints[Math.floor(random() * tints.length)], { finish: 'chrome', stretch: 2.6, normal: n });
  }
  b.ball(new THREE.Vector3(0, 0.25, 0), 0.12, 0xffffff, { finish: 'glow' });
  return { primitives: b.primitives, canopy: { center: new THREE.Vector3(0, 0.8, 0), radius: 0.7 }, footprint: 1.0 };
};

const glowMushroom: Species = (random) => {
  const b = new PlantBuilder();
  const height = 0.8 + random() * 1.1;
  b.link(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height, 0), 0.08, 0xe8e2ff);
  const tint = [0x5fd4ff, 0xff7ad9, 0x9bff8a, 0xffd166][Math.floor(random() * 4)];
  b.cluster(new THREE.Vector3(0, height, 0), 0.42, 0.13, [tint], random, { minY: 0.05, finish: 'glow' });
  return { primitives: b.primitives, footprint: 0.6 };
};

const boulder = (colors: number[], finish: LatexFinish): Species => (random) => {
  const b = new PlantBuilder();
  const radius = 0.5 + random() * 0.6;
  b.cluster(new THREE.Vector3(0, radius * 0.4, 0), radius, 0.26, colors, random, { minY: -0.4, finish });
  return { primitives: b.primitives, canopy: { center: new THREE.Vector3(0, radius * 0.4, 0), radius: radius * 0.95 }, footprint: radius + 0.2 };
};

interface Population {
  biome: Biome;
  species: Species;
  count: number;
  variants: number;
  near: number;
  far: number;
  scale: [number, number];
}

const POPULATIONS: Population[] = [
  { biome: 'jungle', species: palm, count: 70, variants: 6, near: 3.2, far: 34, scale: [0.9, 1.25] },
  { biome: 'jungle', species: jungleTree, count: 55, variants: 5, near: 4.5, far: 40, scale: [0.9, 1.3] },
  { biome: 'jungle', species: bush(LEAF, true), count: 110, variants: 6, near: 2.4, far: 26, scale: [0.8, 1.3] },
  { biome: 'jungle', species: fern, count: 90, variants: 4, near: 2.2, far: 22, scale: [0.8, 1.3] },
  { biome: 'jungle', species: boulder([0x6b7a5a, 0x8a9474, 0x5a6a4a], 'latex'), count: 25, variants: 4, near: 3, far: 30, scale: [0.8, 1.4] },
  { biome: 'city', species: topiary, count: 60, variants: 6, near: 2.6, far: 28, scale: [0.9, 1.2] },
  { biome: 'city', species: bush([0x2f8a3a, 0x3fa348], true), count: 60, variants: 4, near: 2.3, far: 24, scale: [0.8, 1.1] },
  { biome: 'city', species: boulder([0xb5bac2, 0xd6d9de, 0x9aa0a8], 'pearl'), count: 15, variants: 3, near: 3, far: 30, scale: [0.8, 1.2] },
  { biome: 'ocean', species: coral, count: 110, variants: 8, near: 2.3, far: 28, scale: [0.9, 1.6] },
  { biome: 'ocean', species: kelp, count: 140, variants: 6, near: 2.6, far: 32, scale: [0.9, 1.4] },
  { biome: 'ocean', species: anemone, count: 70, variants: 4, near: 2.2, far: 22, scale: [0.9, 1.4] },
  { biome: 'ocean', species: boulder([0xf1e8d6, 0xe2d4b6, 0xd8c8a8], 'pearl'), count: 35, variants: 4, near: 3, far: 30, scale: [0.8, 1.5] },
  { biome: 'cosmos', species: crystal, count: 80, variants: 6, near: 2.4, far: 32, scale: [0.9, 1.7] },
  { biome: 'cosmos', species: glowMushroom, count: 60, variants: 5, near: 2.2, far: 24, scale: [0.8, 1.4] },
  { biome: 'cosmos', species: boulder([0x2a2550, 0x4a3f7a, 0x1c1a3a], 'chrome'), count: 45, variants: 4, near: 3, far: 32, scale: [0.8, 1.6] },
  { biome: 'festival', species: bush([0xff4f7b, 0xffd23f, 0xffffff], false), count: 24, variants: 3, near: 3, far: 20, scale: [0.8, 1.1] },
];

const BIOME_RANGE: Record<Biome, [number, number]> = {
  jungle: [-9, -62],
  city: [-66, -124],
  ocean: [-128, -186],
  cosmos: [-190, -242],
  festival: [-246, -330],
};

export class Flora {
  public readonly group = new THREE.Group();

  constructor(kit: BalloonKit, placement: Placement, physics: PhysicsWorld, sway: SwayUniforms, quality: 'high' | 'medium' | 'low', culler: CullRegistry) {
    const density = quality === 'high' ? 1 : quality === 'medium' ? 0.7 : 0.4;
    const buckets = new Map<string, InstanceRecord[]>();
    const random = createRandom(2024);
    const matrix = new THREE.Matrix4();
    const placeMatrix = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    const color = new THREE.Color();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    for (const pop of POPULATIONS) {
      const variants = Array.from({ length: pop.variants }, (_, i) => pop.species(createRandom(pop.count * 31 + i * 7 + pop.biome.length)));
      const [zStart, zEnd] = BIOME_RANGE[pop.biome];
      const target = Math.round(pop.count * density);
      let placed = 0;
      let attempts = 0;
      while (placed < target && attempts < target * 40) {
        attempts++;
        const z = zStart + (zEnd - zStart) * random();
        if (biomeAt(z) !== pop.biome) continue;
        const bias = Math.pow(random(), 1.6);
        const offset = pop.near + bias * (pop.far - pop.near);
        const x = pathX(z) + (random() < 0.5 ? -1 : 1) * offset;
        if (plazaMask(x, z) > 0.02 || houseMask(x, z) > 0.4) continue;
        const plant = variants[Math.floor(random() * variants.length)];
        const s = pop.scale[0] + random() * (pop.scale[1] - pop.scale[0]);
        if (!placement.tryReserve(x, z, plant.footprint * s, pop.near - 0.4)) continue;
        placed++;
        const y = heightAt(x, z);
        rotation.setFromAxisAngle(UP, random() * Math.PI * 2);
        placeMatrix.compose(position.set(x, y, z), rotation, scale.setScalar(s));
        for (const prim of plant.primitives) {
          local.compose(prim.position, prim.quaternion, prim.scale);
          matrix.multiplyMatrices(placeMatrix, local);
          const key = `${prim.kind}|${prim.finish}`;
          let list = buckets.get(key);
          if (!list) {
            list = [];
            buckets.set(key, list);
          }
          color.setHex(prim.color).offsetHSL(0, 0, (random() - 0.5) * 0.05);
          list.push({ matrix: matrix.clone(), color: color.clone(), sway: prim.sway * s });
        }
        const nearPath = offset < 30;
        if (nearPath && plant.trunk) {
          physics.addCapsule(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + plant.trunk.height * s, z), plant.trunk.radius * s);
        }
        if (nearPath && plant.canopy) {
          const c = plant.canopy.center.clone().applyMatrix4(placeMatrix);
          physics.addSphere(c, plant.canopy.radius * s);
        }
      }
    }
    buckets.forEach((records, key) => {
      const [kind, finish] = key.split('|') as [Kind, LatexFinish];
      const round = kind === 'round';
      const near = quality === 'high' ? 20 : 14;
      const chunked = new ChunkedInstances(round ? kit.roundGeometry : kit.linkGeometry, kit.instanced(finish, sway), records, quality === 'high' ? 130 : 95, {
        levels: [
          { geometry: round ? kit.roundMidGeometry : kit.linkMidGeometry, from: near },
          { geometry: round ? kit.roundLowGeometry : kit.linkLowGeometry, from: near * 2.8 },
        ],
        castShadow: quality !== 'low',
        chunkSize: 20,
      });
      culler.add(chunked);
      this.group.add(chunked.group);
    });
  }

  public dispose(): void {
    this.group.clear();
  }
}
