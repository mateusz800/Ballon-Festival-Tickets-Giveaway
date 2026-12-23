import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Textures } from './Textures';

export interface SwayUniforms {
  uTime: { value: number };
  uWind: { value: number };
}

export type LatexFinish = 'latex' | 'pearl' | 'chrome' | 'glow';

export const PALETTE = {
  red: 0xd7263d,
  coral: 0xff6262,
  orange: 0xff7a1f,
  gold: 0xffbf1f,
  yellow: 0xffca30,
  lime: 0x9bd62e,
  green: 0x3a9d5d,
  teal: 0x12b5c4,
  sky: 0x4fb3e8,
  blue: 0x2364aa,
  navy: 0x1d3557,
  purple: 0x7d3fd1,
  pink: 0xff7fb5,
  magenta: 0xe0187c,
  white: 0xf4f1ea,
  silver: 0xc9ccd3,
  brown: 0x7a4a2a,
  black: 0x1c1c1c,
} as const;

export const FESTIVE_COLORS = [
  PALETTE.red,
  PALETTE.gold,
  PALETTE.sky,
  PALETTE.pink,
  PALETTE.lime,
  PALETTE.purple,
  PALETTE.orange,
  PALETTE.teal,
  PALETTE.magenta,
  PALETTE.white,
];

function balloonProfile(): THREE.Vector2[] {
  const control = [
    new THREE.Vector2(0.0, -1.16),
    new THREE.Vector2(0.06, -1.13),
    new THREE.Vector2(0.18, -1.04),
    new THREE.Vector2(0.38, -0.84),
    new THREE.Vector2(0.6, -0.55),
    new THREE.Vector2(0.77, -0.21),
    new THREE.Vector2(0.86, 0.12),
    new THREE.Vector2(0.87, 0.4),
    new THREE.Vector2(0.81, 0.65),
    new THREE.Vector2(0.67, 0.86),
    new THREE.Vector2(0.46, 1.0),
    new THREE.Vector2(0.22, 1.08),
    new THREE.Vector2(0.0, 1.1),
  ];
  return new THREE.SplineCurve(control).getPoints(40);
}

function sausageProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -1 + t * 2;
    const cap = 1 - Math.pow(Math.abs(y), 6);
    const r = Math.sqrt(Math.max(0, cap)) * (0.96 + 0.04 * Math.cos(y * Math.PI));
    pts.push(new THREE.Vector2(r, y));
  }
  pts[0].x = 0;
  pts[pts.length - 1].x = 0;
  return pts;
}

function hotAirProfile(): THREE.Vector2[] {
  const control = [
    new THREE.Vector2(0.0, 1.55),
    new THREE.Vector2(0.45, 1.5),
    new THREE.Vector2(0.82, 1.3),
    new THREE.Vector2(1.0, 0.95),
    new THREE.Vector2(1.02, 0.55),
    new THREE.Vector2(0.9, 0.1),
    new THREE.Vector2(0.66, -0.38),
    new THREE.Vector2(0.4, -0.78),
    new THREE.Vector2(0.27, -1.0),
    new THREE.Vector2(0.24, -1.08),
  ];
  return new THREE.SplineCurve(control).getPoints(36);
}

export class BalloonKit {
  public readonly balloonGeometry: THREE.LatheGeometry;
  public readonly balloonLowGeometry: THREE.LatheGeometry;
  public readonly sausageGeometry: THREE.LatheGeometry;
  public readonly knotGeometry: THREE.BufferGeometry;
  public readonly jointGeometry: THREE.SphereGeometry;
  public readonly hotAirGeometry: THREE.LatheGeometry;
  public readonly stringMaterial: THREE.LineBasicMaterial;
  private materials = new Map<string, THREE.MeshPhysicalMaterial>();
  public readonly instancedLatex: THREE.MeshPhysicalMaterial;
  public readonly roundGeometry: THREE.BufferGeometry;
  public readonly roundMidGeometry: THREE.BufferGeometry;
  public readonly roundLowGeometry: THREE.BufferGeometry;
  public readonly linkGeometry: THREE.BufferGeometry;
  public readonly linkMidGeometry: THREE.BufferGeometry;
  public readonly linkLowGeometry: THREE.BufferGeometry;
  private instancedMaterials = new Map<string, THREE.MeshPhysicalMaterial>();

  constructor(private readonly textures: Textures, private readonly highQuality: boolean) {
    const profile = balloonProfile();
    this.balloonGeometry = new THREE.LatheGeometry(profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1), highQuality ? 28 : 20);
    this.balloonLowGeometry = new THREE.LatheGeometry(profile.filter((_, i) => i % 3 === 0 || i === profile.length - 1), 12);
    this.sausageGeometry = new THREE.LatheGeometry(sausageProfile(), highQuality ? 18 : 12);
    this.sausageGeometry.rotateX(Math.PI / 2);
    const knot = new THREE.CylinderGeometry(0.05, 0.11, 0.12, 10, 1);
    knot.translate(0, -1.2, 0);
    this.knotGeometry = knot;
    this.jointGeometry = new THREE.SphereGeometry(1, 12, 8);
    this.hotAirGeometry = new THREE.LatheGeometry(hotAirProfile(), 24);
    this.applyHotAirStripes(this.hotAirGeometry);
    this.stringMaterial = new THREE.LineBasicMaterial({ color: 0xf5f0e6, transparent: true, opacity: 0.75 });
    this.instancedLatex = this.createLatex(0xffffff, 'latex');
    this.roundGeometry = new THREE.SphereGeometry(1, highQuality ? 12 : 10, highQuality ? 9 : 7);
    this.roundGeometry.scale(1, 1.06, 1);
    this.roundMidGeometry = new THREE.IcosahedronGeometry(1, 1);
    this.roundLowGeometry = new THREE.OctahedronGeometry(1, 0);
    this.linkGeometry = new THREE.LatheGeometry(sausageProfile().filter((_, i) => i % 3 === 0), highQuality ? 9 : 7);
    this.linkGeometry.rotateX(Math.PI / 2);
    this.linkMidGeometry = new THREE.CylinderGeometry(0.85, 0.85, 1.9, 6, 1);
    this.linkMidGeometry.rotateX(Math.PI / 2);
    this.linkLowGeometry = new THREE.CylinderGeometry(0.8, 0.8, 1.8, 3, 1);
    this.linkLowGeometry.rotateX(Math.PI / 2);
  }

  public instanced(finish: LatexFinish = 'latex', sway: SwayUniforms | null = null): THREE.MeshPhysicalMaterial {
    const key = `${finish}-${sway ? 'sway' : 'still'}`;
    let mat = this.instancedMaterials.get(key);
    if (!mat) {
      mat = this.createLatex(0xffffff, finish, sway, true);
      this.instancedMaterials.set(key, mat);
    }
    return mat;
  }

  public painted(finish: LatexFinish = 'latex'): THREE.MeshPhysicalMaterial {
    const key = `${finish}-painted`;
    let mat = this.instancedMaterials.get(key);
    if (!mat) {
      mat = this.createLatex(0xffffff, finish, null, true);
      mat.vertexColors = true;
      this.instancedMaterials.set(key, mat);
    }
    return mat;
  }

  private applyHotAirStripes(geometry: THREE.LatheGeometry): void {
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  public colorizeHotAir(geometry: THREE.BufferGeometry, palette: number[]): THREE.BufferGeometry {
    const g = geometry.clone();
    const pos = g.attributes.position;
    const colors = g.attributes.color as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      const stripe = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 16) % palette.length;
      const band = pos.getY(i) > 0.95 ? 0 : stripe;
      c.setHex(palette[band]);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    colors.needsUpdate = true;
    return g;
  }

  private createLatex(color: number, finish: LatexFinish, sway: SwayUniforms | null = null, instanced = false): THREE.MeshPhysicalMaterial {
    const base = new THREE.Color(color);
    const sheen = base.clone().lerp(new THREE.Color(0xffffff), 0.55);
    const params: THREE.MeshPhysicalMaterialParameters = {
      color: base,
      roughness: 0.3,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.09,
      sheen: 0.6,
      sheenRoughness: 0.35,
      sheenColor: sheen,
      envMapIntensity: 1.15,
      normalMap: this.highQuality ? this.textures.latexNormal : null,
      normalScale: new THREE.Vector2(0.05, 0.05),
    };
    if (finish === 'pearl') {
      params.roughness = 0.22;
      params.iridescence = this.highQuality ? 0.6 : 0;
      params.iridescenceIOR = 1.4;
      params.sheen = 1;
    } else if (finish === 'chrome') {
      params.metalness = 1;
      params.roughness = 0.12;
      params.clearcoat = 0.6;
      params.sheen = 0;
      params.envMapIntensity = 1.6;
    } else if (finish === 'glow') {
      params.roughness = 0.4;
      params.clearcoat = 0.5;
    }
    if (instanced) {
      params.sheen = 0;
      params.normalMap = null;
      params.iridescence = finish === 'pearl' && this.highQuality ? 0.35 : 0;
    }
    const mat = new THREE.MeshPhysicalMaterial(params);
    const selfGlow = finish === 'glow' ? 0.85 : 0;
    mat.onBeforeCompile = (shader) => {
      if (sway) {
        shader.uniforms.uTime = sway.uTime;
        shader.uniforms.uWind = sway.uWind;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform float uWind;
            #ifdef USE_INSTANCING
            attribute float aSway;
            #endif`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
              vec3 swayOrigin = instanceMatrix[3].xyz;
              float swayScale = max(length(instanceMatrix[0].xyz), 0.0001);
              float swayPhase = uTime * 1.3 + swayOrigin.x * 0.21 + swayOrigin.z * 0.17;
              transformed += vec3(sin(swayPhase), sin(swayPhase * 1.7) * 0.25, cos(swayPhase * 0.8)) * aSway * uWind / swayScale;
            #endif`
          );
      }
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float latexFacing = saturate(dot(normal, normalize(-vViewPosition)));
        float latexRim = pow(1.0 - latexFacing, 2.5);
        totalEmissiveRadiance += diffuseColor.rgb * (latexRim * 0.06 + ${selfGlow.toFixed(2)});`
      );
    };
    mat.customProgramCacheKey = () => `latex-${finish}-${sway ? 'sway' : 'still'}`;
    return mat;
  }

  public latex(color: number, finish: LatexFinish = 'latex'): THREE.MeshPhysicalMaterial {
    const key = `${color}-${finish}`;
    let mat = this.materials.get(key);
    if (!mat) {
      mat = this.createLatex(color, finish);
      this.materials.set(key, mat);
    }
    return mat;
  }

  public createBalloon(color: number, size = 0.32, finish: LatexFinish = 'latex'): THREE.Group {
    const group = new THREE.Group();
    const mat = this.latex(color, finish);
    const body = new THREE.Mesh(this.balloonGeometry, mat);
    body.castShadow = true;
    const knot = new THREE.Mesh(this.knotGeometry, mat);
    knot.userData.noCollide = true;
    group.add(body, knot);
    group.scale.setScalar(size);
    return group;
  }

  public createInstancedBalloons(count: number, low = false): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(low || count > 12 ? this.balloonLowGeometry : this.balloonGeometry, this.instancedLatex, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    return mesh;
  }

  public dispose(): void {
    this.materials.forEach((m) => m.dispose());
    this.instancedMaterials.forEach((m) => m.dispose());
    this.instancedLatex.dispose();
    [this.roundGeometry, this.roundMidGeometry, this.roundLowGeometry, this.linkGeometry, this.linkMidGeometry, this.linkLowGeometry].forEach((g) => g.dispose());
    [
      this.balloonGeometry,
      this.balloonLowGeometry,
      this.sausageGeometry,
      this.knotGeometry,
      this.jointGeometry,
      this.hotAirGeometry,
    ].forEach((g) => g.dispose());
    this.stringMaterial.dispose();
  }
}

const up = new THREE.Vector3(0, 0, 1);
const tmpDir = new THREE.Vector3();

export class Sculpture {
  public readonly root = new THREE.Group();
  public readonly parts = new Map<string, THREE.Group>();

  constructor(private readonly kit: BalloonKit, public finish: LatexFinish = 'latex') {}

  public part(name: string, parent?: string, pivot?: THREE.Vector3Tuple): THREE.Group {
    const existing = this.parts.get(name);
    if (existing) return existing;
    const group = new THREE.Group();
    group.name = name;
    if (pivot) group.position.copy(new THREE.Vector3(...pivot).sub(this.offsetOf(parent)));
    (parent ? this.part(parent) : this.root).add(group);
    this.parts.set(name, group);
    return group;
  }

  private offsetOf(partName?: string): THREE.Vector3 {
    const offset = new THREE.Vector3();
    let node: THREE.Object3D | null = partName ? this.part(partName) : null;
    while (node && node !== this.root) {
      offset.add(node.position);
      node = node.parent;
    }
    return offset;
  }

  private localize(p: THREE.Vector3Tuple, partName?: string): THREE.Vector3 {
    return new THREE.Vector3(...p).sub(this.offsetOf(partName));
  }

  public segment(
    from: THREE.Vector3Tuple,
    to: THREE.Vector3Tuple,
    radius: number,
    color: number,
    partName?: string
  ): THREE.Mesh {
    const a = this.localize(from, partName);
    const b = this.localize(to, partName);
    tmpDir.subVectors(b, a);
    const length = tmpDir.length();
    const mesh = new THREE.Mesh(this.kit.sausageGeometry, this.kit.latex(color, this.finish));
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(up, tmpDir.normalize());
    mesh.scale.set(radius, radius, length * 0.5);
    mesh.castShadow = true;
    mesh.userData.capsule = {
      a: new THREE.Vector3(0, 0, -1 + radius / Math.max(length * 0.5, 1e-3)),
      b: new THREE.Vector3(0, 0, 1 - radius / Math.max(length * 0.5, 1e-3)),
      radius: 1,
    };
    (partName ? this.part(partName) : this.root).add(mesh);
    this.addJoint(a, radius * 0.42, color, partName);
    this.addJoint(b, radius * 0.42, color, partName);
    return mesh;
  }

  public bulb(at: THREE.Vector3Tuple, radius: number, color: number, partName?: string, stretch: THREE.Vector3Tuple = [1, 1, 1]): THREE.Mesh {
    const mesh = new THREE.Mesh(this.kit.balloonGeometry, this.kit.latex(color, this.finish));
    mesh.position.copy(this.localize(at, partName));
    mesh.scale.set(radius * stretch[0], radius * stretch[1], radius * stretch[2]);
    mesh.castShadow = true;
    (partName ? this.part(partName) : this.root).add(mesh);
    return mesh;
  }

  public ball(at: THREE.Vector3Tuple, radius: number, color: number, partName?: string, stretch: THREE.Vector3Tuple = [1, 1, 1]): THREE.Mesh {
    const mesh = new THREE.Mesh(this.kit.jointGeometry, this.kit.latex(color, this.finish));
    mesh.position.copy(this.localize(at, partName));
    mesh.scale.set(radius * stretch[0], radius * stretch[1], radius * stretch[2]);
    mesh.castShadow = true;
    (partName ? this.part(partName) : this.root).add(mesh);
    return mesh;
  }

  public bake(): void {
    [this.root, ...this.parts.values()].forEach((group) => this.bakeGroup(group));
  }

  private bakeGroup(group: THREE.Group): void {
    const meshes = group.children.filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh);
    if (meshes.length === 0) return;
    const painted = meshes.map((mesh) => {
      mesh.updateMatrix();
      const geometry = new THREE.BufferGeometry();
      ['position', 'normal', 'uv'].forEach((name) => geometry.setAttribute(name, mesh.geometry.attributes[name].clone()));
      geometry.setIndex(mesh.geometry.index!.clone());
      geometry.applyMatrix4(mesh.matrix);
      const tint = (mesh.material as THREE.MeshPhysicalMaterial).color;
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set([tint.r, tint.g, tint.b], i);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return geometry;
    });
    const merged = mergeGeometries(painted);
    painted.forEach((geometry) => geometry.dispose());
    const mesh = new THREE.Mesh(merged, this.kit.painted(this.finish));
    mesh.castShadow = meshes.some((m) => m.castShadow);
    group.remove(...meshes);
    group.add(mesh);
  }

  private addJoint(p: THREE.Vector3, radius: number, color: number, partName?: string): void {
    const joint = new THREE.Mesh(this.kit.jointGeometry, this.kit.latex(color, this.finish));
    joint.position.copy(p);
    joint.scale.setScalar(radius);
    joint.userData.noCollide = true;
    (partName ? this.part(partName) : this.root).add(joint);
  }
}

export function arcBalloonGarland(
  kit: BalloonKit,
  curve: THREE.Curve<THREE.Vector3>,
  colors: number[],
  clusterSize = 0.26,
  spacing = 0.42,
  low = false
): THREE.InstancedMesh {
  const length = curve.getLength();
  const clusters = Math.max(2, Math.floor(length / spacing));
  const mesh = kit.createInstancedBalloons(clusters * 4, low);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  let index = 0;
  for (let i = 0; i < clusters; i++) {
    const t = i / (clusters - 1);
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, tangent);
    side.crossVectors(tangent, worldUp);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    normal.crossVectors(side, tangent).normalize();
    const twist = i * 0.785;
    for (let k = 0; k < 4; k++) {
      const a = twist + (k * Math.PI) / 2;
      dummy.position
        .copy(p)
        .addScaledVector(side, Math.cos(a) * clusterSize * 0.78)
        .addScaledVector(normal, Math.sin(a) * clusterSize * 0.78);
      tmpDir.subVectors(dummy.position, p).normalize();
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tmpDir.negate());
      dummy.scale.setScalar(clusterSize * 0.92);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      color.setHex(colors[(i + (k % 2)) % colors.length]);
      mesh.setColorAt(index, color);
      index++;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
