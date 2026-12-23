import * as THREE from 'three';
import { BalloonKit, LatexFinish } from './Balloons';
import { Cullable, lodIndex, twinMesh } from './Instancing';

export type Vec = THREE.Vector3 | THREE.Vector3Tuple;
export type ColorFn = (p: THREE.Vector3, index: number) => number;
export type ColorPick = number | number[] | ColorFn;

export interface PlaceOptions {
  finish?: LatexFinish;
  stretch?: number;
  spacing?: number;
  cluster?: boolean;
  scatter?: boolean;
}

interface Entry {
  position: THREE.Vector3;
  radius: number;
  color: number;
  normal: THREE.Vector3 | null;
  stretch: number;
}

interface Lod {
  meshes: THREE.InstancedMesh[];
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpCenter = new THREE.Vector3();

export function vec(v: Vec): THREE.Vector3 {
  return Array.isArray(v) ? new THREE.Vector3(v[0], v[1], v[2]) : v.clone();
}

function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function perpendicular(axis: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const helper = Math.abs(axis.y) < 0.9 ? UP : new THREE.Vector3(1, 0, 0);
  const side = new THREE.Vector3().crossVectors(axis, helper).normalize();
  const other = new THREE.Vector3().crossVectors(side, axis).normalize();
  return [side, other];
}

export class BalloonMosaic implements Cullable {
  public readonly group = new THREE.Group();
  private entries = new Map<LatexFinish, Entry[]>();
  private lods: Lod[] = [];
  private counter = 0;

  constructor(
    private readonly kit: BalloonKit,
    private readonly defaultFinish: LatexFinish = 'latex',
    private readonly lodDistance = 45
  ) {}

  public get count(): number {
    let n = 0;
    this.entries.forEach((list) => (n += list.length));
    return n;
  }

  private pick(color: ColorPick, p: THREE.Vector3, index: number, scatter: boolean): number {
    if (typeof color === 'number') return color;
    if (Array.isArray(color)) {
      const k = scatter ? Math.floor(hash(this.counter) * color.length) : index % color.length;
      return color[Math.min(color.length - 1, k)];
    }
    return color(p, index);
  }

  public ball(at: Vec, radius: number, color: ColorPick, options: PlaceOptions & { normal?: THREE.Vector3; index?: number } = {}): this {
    const position = vec(at);
    const finish = options.finish ?? this.defaultFinish;
    let list = this.entries.get(finish);
    if (!list) {
      list = [];
      this.entries.set(finish, list);
    }
    list.push({
      position,
      radius,
      color: this.pick(color, position, options.index ?? this.counter, options.scatter ?? false),
      normal: options.normal ? options.normal.clone().normalize() : null,
      stretch: options.stretch ?? 1,
    });
    this.counter++;
    return this;
  }

  public line(from: Vec, to: Vec, radius: number, color: ColorPick, options: PlaceOptions = {}): this {
    const a = vec(from);
    const b = vec(to);
    const axis = tmpA.subVectors(b, a);
    const length = axis.length();
    axis.normalize();
    const dir = axis.clone();
    if (options.cluster) {
      const [side, other] = perpendicular(dir);
      const step = radius * (options.spacing ?? 1.45);
      const rings = Math.max(1, Math.round(length / step));
      for (let i = 0; i <= rings; i++) {
        const center = a.clone().lerp(b, i / rings);
        const twist = (i % 2) * (Math.PI / 4);
        for (let k = 0; k < 4; k++) {
          const angle = twist + (k * Math.PI) / 2;
          const offset = side.clone().multiplyScalar(Math.cos(angle) * radius * 0.95).addScaledVector(other, Math.sin(angle) * radius * 0.95);
          this.ball(center.clone().add(offset), radius, color, { ...options, normal: offset, index: i });
        }
      }
      return this;
    }
    const step = radius * (options.spacing ?? 1.8);
    const count = Math.max(1, Math.round(length / step));
    for (let i = 0; i <= count; i++) {
      this.ball(a.clone().lerp(b, i / count), radius, color, { ...options, normal: dir, index: i });
    }
    return this;
  }

  public curve(curve: THREE.Curve<THREE.Vector3>, radius: number | ((t: number) => number), color: ColorPick, options: PlaceOptions = {}): this {
    const length = curve.getLength();
    const radiusAt = typeof radius === 'number' ? () => radius : radius;
    let t = 0;
    let index = 0;
    while (t <= 1.0001) {
      const r = radiusAt(t);
      const p = curve.getPointAt(Math.min(1, t));
      const tangent = curve.getTangentAt(Math.min(1, t));
      if (options.cluster) {
        const [side, other] = perpendicular(tangent);
        const twist = (index % 2) * (Math.PI / 4);
        for (let k = 0; k < 4; k++) {
          const angle = twist + (k * Math.PI) / 2;
          const offset = side.clone().multiplyScalar(Math.cos(angle) * r * 0.95).addScaledVector(other, Math.sin(angle) * r * 0.95);
          this.ball(p.clone().add(offset), r, color, { ...options, normal: offset, index });
        }
        t += (r * (options.spacing ?? 1.45)) / length;
      } else {
        this.ball(p, r, color, { ...options, normal: tangent, index });
        t += (r * (options.spacing ?? 1.8)) / length;
      }
      index++;
    }
    return this;
  }

  public ring(center: Vec, ringRadius: number, axis: THREE.Vector3, radius: number, color: ColorPick, options: PlaceOptions & { arc?: number; start?: number } = {}): this {
    const c = vec(center);
    const n = axis.clone().normalize();
    const [side, other] = perpendicular(n);
    const arc = options.arc ?? Math.PI * 2;
    const start = options.start ?? 0;
    const step = radius * (options.spacing ?? 1.8);
    const count = Math.max(3, Math.round((arc * ringRadius) / step));
    const closed = arc >= Math.PI * 2 - 1e-3;
    for (let i = 0; i < count + (closed ? 0 : 1); i++) {
      const angle = start + (arc * i) / count;
      const radial = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      const p = c.clone().addScaledVector(radial, ringRadius);
      if (options.cluster) {
        const tangent = new THREE.Vector3().crossVectors(n, radial);
        const [s2, o2] = perpendicular(tangent);
        const twist = (i % 2) * (Math.PI / 4);
        for (let k = 0; k < 4; k++) {
          const a = twist + (k * Math.PI) / 2;
          const offset = s2.clone().multiplyScalar(Math.cos(a) * radius * 0.95).addScaledVector(o2, Math.sin(a) * radius * 0.95);
          this.ball(p.clone().add(offset), radius, color, { ...options, normal: offset, index: i });
        }
      } else {
        this.ball(p, radius, color, { ...options, normal: radial, index: i });
      }
    }
    return this;
  }

  public sphere(center: Vec, sphereRadius: number, radius: number, color: ColorPick, options: PlaceOptions & { minY?: number; maxY?: number; squash?: THREE.Vector3Tuple } = {}): this {
    const c = vec(center);
    const area = 4 * Math.PI * sphereRadius * sphereRadius;
    const total = Math.max(6, Math.round((area / (Math.PI * radius * radius)) * 1.05));
    const golden = Math.PI * (3 - Math.sqrt(5));
    const minY = options.minY ?? -1;
    const maxY = options.maxY ?? 1;
    const squash = options.squash ?? [1, 1, 1];
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      if (y < minY || y > maxY) continue;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      const normal = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const p = c.clone().add(new THREE.Vector3(normal.x * squash[0], normal.y * squash[1], normal.z * squash[2]).multiplyScalar(sphereRadius));
      this.ball(p, radius, color, { ...options, normal, index: i, scatter: options.scatter ?? true });
    }
    return this;
  }

  public surface(
    fn: (u: number, v: number, out: THREE.Vector3) => void,
    radius: number,
    color: ColorPick,
    options: PlaceOptions & { closedU?: boolean; skip?: (u: number, v: number, p: THREE.Vector3) => boolean } = {}
  ): this {
    const sampleLength = (along: (s: number) => void, samples: number) => {
      let length = 0;
      along(0);
      tmpB.copy(tmpA);
      for (let k = 1; k <= samples; k++) {
        along(k / samples);
        length += tmpA.distanceTo(tmpB);
        tmpB.copy(tmpA);
      }
      return length;
    };
    const step = radius * (options.spacing ?? 1.75);
    const lengthV = sampleLength((s) => fn(0.5, s, tmpA), 24);
    const rows = Math.max(1, Math.round(lengthV / (step * 0.88)));
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    const p = new THREE.Vector3();
    let index = 0;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const lengthU = sampleLength((s) => fn(s, v, tmpA), 32);
      const closed = options.closedU ?? false;
      const count = Math.max(1, Math.round(lengthU / step));
      const offset = closed ? (row % 2) * 0.5 : 0;
      const total = closed ? count : count + 1;
      for (let k = 0; k < total; k++) {
        const u = closed ? (k + offset) / count : count === 0 ? 0.5 : k / count;
        fn(u, v, p);
        if (options.skip?.(u, v, p)) continue;
        fn(Math.min(1, u + 0.01), v, du);
        fn(Math.max(0, u - 0.01), v, tmpA);
        du.sub(tmpA);
        fn(u, Math.min(1, v + 0.01), dv);
        fn(u, Math.max(0, v - 0.01), tmpA);
        dv.sub(tmpA);
        const normal = new THREE.Vector3().crossVectors(du, dv);
        if (normal.lengthSq() < 1e-10) normal.copy(UP);
        this.ball(p.clone(), radius, color, { ...options, normal, index, scatter: options.scatter ?? true });
        index++;
      }
    }
    return this;
  }

  public panel(origin: Vec, uAxis: THREE.Vector3, vAxis: THREE.Vector3, radius: number, color: ColorPick, options: PlaceOptions & { skip?: (u: number, v: number) => boolean } = {}): this {
    const o = vec(origin);
    const lengthU = uAxis.length();
    const lengthV = vAxis.length();
    const step = radius * (options.spacing ?? 1.8);
    const rowStep = step * 0.87;
    const rows = Math.max(1, Math.round(lengthV / rowStep));
    const normal = new THREE.Vector3().crossVectors(uAxis, vAxis).normalize();
    let index = 0;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const shift = (row % 2) * 0.5;
      const count = Math.max(1, Math.round(lengthU / step));
      for (let k = 0; k <= count - (shift ? 1 : 0); k++) {
        const u = Math.min(1, (k + shift) / count);
        if (options.skip?.(u, v)) continue;
        const p = o.clone().addScaledVector(uAxis, u).addScaledVector(vAxis, v);
        this.ball(p, radius, color, { ...options, normal, index });
        index++;
      }
    }
    return this;
  }

  public text(
    content: string,
    center: Vec,
    height: number,
    right: THREE.Vector3,
    radius: number,
    color: ColorPick,
    options: PlaceOptions & { up?: THREE.Vector3; weight?: number } = {}
  ): number {
    const pitch = radius * 1.7;
    const rows = Math.max(5, Math.round(height / pitch));
    const cellPx = 4;
    const fontPx = rows * cellPx;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = `${options.weight ?? 900} ${fontPx}px "Poppins", "Arial Black", "Segoe UI", sans-serif`;
    ctx.font = font;
    ctx.letterSpacing = `${cellPx}px`;
    const width = Math.ceil(ctx.measureText(content).width + cellPx * 2);
    canvas.width = width;
    canvas.height = Math.ceil(fontPx * 1.3);
    ctx.font = font;
    ctx.letterSpacing = `${cellPx}px`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText(content, cellPx, canvas.height / 2);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const c = vec(center);
    const up = options.up ?? UP;
    const normal = new THREE.Vector3().crossVectors(right, up).normalize();
    const cols = Math.floor(canvas.width / cellPx);
    const rowsPx = Math.floor(canvas.height / cellPx);
    let placed = 0;
    for (let row = 0; row < rowsPx; row++) {
      const shift = (row % 2) * 0.5;
      for (let col = 0; col < cols; col++) {
        const px = Math.floor((col + shift + 0.5) * cellPx);
        const py = Math.floor((row + 0.5) * cellPx);
        if (px >= canvas.width) continue;
        if (data[(py * canvas.width + px) * 4 + 3] < 120) continue;
        const x = (col + shift - cols / 2) * pitch;
        const y = (rowsPx / 2 - row) * pitch * 0.9;
        const p = c.clone().addScaledVector(right, x).addScaledVector(up, y);
        this.ball(p, radius, color, { ...options, normal, index: placed });
        placed++;
      }
    }
    return cols * pitch;
  }

  public build(castShadow = true): THREE.Group {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    this.entries.forEach((list, finish) => {
      if (list.length === 0) return;
      const material = this.kit.instanced(finish);
      const high = new THREE.InstancedMesh(this.kit.roundGeometry, material, list.length);
      list.forEach((e, i) => {
        dummy.position.copy(e.position);
        if (e.normal) dummy.quaternion.setFromUnitVectors(UP, e.normal);
        else dummy.quaternion.identity();
        dummy.scale.set(e.radius, e.radius * e.stretch, e.radius);
        dummy.updateMatrix();
        high.setMatrixAt(i, dummy.matrix);
        high.setColorAt(i, color.setHex(e.color));
      });
      high.instanceMatrix.needsUpdate = true;
      if (high.instanceColor) high.instanceColor.needsUpdate = true;
      high.computeBoundingSphere();
      const meshes = [high, twinMesh(high, this.kit.roundMidGeometry), twinMesh(high, this.kit.roundLowGeometry)];
      meshes.forEach((mesh, i) => {
        mesh.castShadow = castShadow && i === 0;
        mesh.receiveShadow = true;
        mesh.visible = i === 0;
        this.group.add(mesh);
      });
      this.lods.push({ meshes });
    });
    this.entries.clear();
    return this.group;
  }

  public update(camera: THREE.Vector3): void {
    if (!this.group.visible) return;
    const thresholds = [this.lodDistance * 0.45, this.lodDistance * 1.15];
    for (const lod of this.lods) {
      const sphere = lod.meshes[0].boundingSphere!;
      tmpCenter.copy(sphere.center).applyMatrix4(lod.meshes[0].matrixWorld);
      const level = lodIndex(thresholds, Math.max(0, tmpCenter.distanceTo(camera) - sphere.radius * 0.8));
      for (let i = 0; i < lod.meshes.length; i++) lod.meshes[i].visible = i === level;
    }
  }
}
