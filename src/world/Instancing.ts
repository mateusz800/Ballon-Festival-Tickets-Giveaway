import * as THREE from 'three';

export interface InstanceRecord {
  matrix: THREE.Matrix4;
  color?: THREE.Color;
  sway?: number;
}

export interface Cullable {
  update(camera: THREE.Vector3): void;
}

export interface LodLevel {
  geometry: THREE.BufferGeometry;
  from: number;
}

export interface ChunkOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  levels?: LodLevel[];
  chunkSize?: number;
}

const DEFAULT_CHUNK = 24;
const tmpPos = new THREE.Vector3();

interface Chunk {
  meshes: THREE.InstancedMesh[];
}

export class ChunkedInstances implements Cullable {
  public readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private readonly thresholds: number[];

  constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    records: InstanceRecord[],
    private readonly maxDistance: number,
    options: ChunkOptions = {}
  ) {
    const levels = options.levels ?? [];
    this.thresholds = levels.map((l) => l.from);
    const size = options.chunkSize ?? DEFAULT_CHUNK;
    const buckets = new Map<string, InstanceRecord[]>();
    for (const r of records) {
      tmpPos.setFromMatrixPosition(r.matrix);
      const key = `${Math.floor(tmpPos.x / size)}:${Math.floor(tmpPos.z / size)}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(r);
    }
    const withSway = records.some((r) => r.sway !== undefined);
    buckets.forEach((list) => {
      const sway = withSway ? new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1) : null;
      const high = new THREE.InstancedMesh(sway ? shareGeometryWithSway(geometry, sway) : geometry, material, list.length);
      list.forEach((r, i) => {
        high.setMatrixAt(i, r.matrix);
        if (r.color) high.setColorAt(i, r.color);
        if (sway) sway.setX(i, r.sway ?? 0);
      });
      high.instanceMatrix.needsUpdate = true;
      if (high.instanceColor) high.instanceColor.needsUpdate = true;
      high.computeBoundingSphere();
      const meshes = [high, ...levels.map((l) => twinMesh(high, sway ? shareGeometryWithSway(l.geometry, sway) : l.geometry))];
      meshes.forEach((mesh, i) => {
        mesh.castShadow = i === 0 && (options.castShadow ?? false);
        mesh.receiveShadow = options.receiveShadow ?? true;
        this.group.add(mesh);
      });
      this.chunks.push({ meshes });
    });
  }

  public update(camera: THREE.Vector3): void {
    for (const chunk of this.chunks) {
      const sphere = chunk.meshes[0].boundingSphere!;
      const d = sphere.center.distanceTo(camera) - sphere.radius;
      const level = d >= this.maxDistance ? -1 : lodIndex(this.thresholds, d);
      for (let i = 0; i < chunk.meshes.length; i++) chunk.meshes[i].visible = i === level;
    }
  }
}

export function lodIndex(thresholds: number[], distance: number): number {
  let level = 0;
  while (level < thresholds.length && distance >= thresholds[level]) level++;
  return level;
}

function shareGeometryWithSway(geometry: THREE.BufferGeometry, sway: THREE.InstancedBufferAttribute): THREE.BufferGeometry {
  const shared = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) shared.setAttribute(name, geometry.attributes[name]);
  shared.setIndex(geometry.index);
  shared.setAttribute('aSway', sway);
  return shared;
}

export function twinMesh(source: THREE.InstancedMesh, geometry: THREE.BufferGeometry): THREE.InstancedMesh {
  const twin = new THREE.InstancedMesh(geometry, source.material, source.count);
  twin.instanceMatrix = source.instanceMatrix;
  twin.instanceColor = source.instanceColor;
  twin.boundingSphere = source.boundingSphere;
  twin.frustumCulled = source.frustumCulled;
  return twin;
}

export class CullRegistry {
  private items: Cullable[] = [];

  public add<T extends Cullable>(item: T): T {
    this.items.push(item);
    return item;
  }

  public update(camera: THREE.Vector3): void {
    for (const item of this.items) item.update(camera);
  }
}
