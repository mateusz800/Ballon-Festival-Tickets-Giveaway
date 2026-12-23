import * as THREE from 'three';
import { SwayUniforms } from './Balloons';
import { Biome, BIOMES, WORLD, biomeWeights, heightAt, houseMask, pathMask, pathX, plazaMask } from './Layout';
import { ChunkedInstances, CullRegistry, InstanceRecord } from './Instancing';
import { createRandom, noise2 } from './util/math';

export type WindUniforms = SwayUniforms;

interface FloorStyle {
  base: number;
  patch: number;
  path: number;
  glow: number;
}

const FLOOR: Record<Biome, FloorStyle> = {
  jungle: { base: 0x3c9a3c, patch: 0x86c440, path: 0xe2b457, glow: 0 },
  city: { base: 0xb7bac2, patch: 0x8fc46a, path: 0xf3eee4, glow: 0 },
  coast: { base: 0xefd59a, patch: 0xf9e8bd, path: 0xffffff, glow: 0 },
  ocean: { base: 0x2a8ba8, patch: 0xe7d6a8, path: 0xf1ead8, glow: 0.12 },
  festival: { base: 0xffca30, patch: 0xffffff, path: 0xffffff, glow: 0.05 },
};

const GRASS: Partial<Record<Biome, number[]>> = {
  jungle: [0x2f8f3a, 0x48b043, 0x1f7034, 0x7cc23f],
  city: [0x58a845, 0x76bd4c],
  ocean: [0x2f9c8c, 0x5db08a, 0x7a9a3a],
  festival: [0x48a850],
};

const FLOWER_COLORS = [0xff4f7b, 0xffd23f, 0xffffff, 0xb57bff, 0xff7a3d, 0x4fc3ff];

const FLOOR_SHADER_COMMON = `
uniform float uTime;
uniform float uCell;
uniform float uCaustic;
uniform vec3 uRingA;
uniform vec3 uRingB;
uniform vec3 uRingC;
varying vec3 vFloorWorld;
varying vec3 vFloorNormal;
varying vec3 vPathColor;
varying float vGlow;
float floorStep(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float floorPathX(float z) {
  float meander = sin(z * 0.034) * 5.2 + sin(z * 0.012 + 1.3) * 3.4;
  return meander * floorStep(-7.0, -24.0, z) * (1.0 - floorStep(-226.0, -250.0, z));
}
float floorPlaza(vec2 p) {
  float along = floorStep(${(WORLD.plazaStartZ + 6).toFixed(1)}, ${(WORLD.plazaStartZ - 4).toFixed(1)}, p.y);
  float across = 1.0 - floorStep(${(WORLD.plazaHalfWidth - 4).toFixed(1)}, ${(WORLD.plazaHalfWidth + 2).toFixed(1)}, abs(p.x));
  float end = 1.0 - floorStep(-318.0, -326.0, p.y);
  return along * across * end;
}
float floorHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
vec4 floorHex(vec2 uv) {
  const vec2 r = vec2(1.0, 1.7320508);
  const vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  return vec4(gv, uv - gv);
}
`;

function createFloorMaterial(uniforms: { uTime: { value: number }; uCaustic: { value: number } }): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, envMapIntensity: 1.05 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uCaustic = uniforms.uCaustic;
    shader.uniforms.uCell = { value: 0.44 };
    shader.uniforms.uRingA = { value: new THREE.Color(0xffffff) };
    shader.uniforms.uRingB = { value: new THREE.Color(0xffca30) };
    shader.uniforms.uRingC = { value: new THREE.Color(0xe0187c) };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aPathColor;
        attribute float aGlow;
        varying vec3 vFloorWorld;
        varying vec3 vFloorNormal;
        varying vec3 vPathColor;
        varying float vGlow;`
      )
      .replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
        vFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFloorNormal = normalize(mat3(modelMatrix) * objectNormal);
        vPathColor = aPathColor;
        vGlow = aGlow;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FLOOR_SHADER_COMMON}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 floorUv = vFloorWorld.xz / uCell;
        vec4 floorCell = floorHex(floorUv);
        vec2 floorGv = floorCell.xy;
        vec2 floorCenter = floorCell.zw * uCell;
        float floorH1 = floorHash(floorCell.zw);
        float floorH2 = floorHash(floorCell.zw + 17.31);
        float floorH3 = floorHash(floorCell.zw + 41.7);
        float floorD = length(floorGv) * 2.0;
        float floorAA = fwidth(floorUv.x) + fwidth(floorUv.y);
        float floorDetail = 1.0 - smoothstep(0.18, 0.7, floorAA);
        float floorLateral = abs(floorCenter.x - floorPathX(floorCenter.y));
        float floorOnPath = step(floorLateral, 1.25) * step(floorCenter.y, -3.6);
        float floorBorder = step(floorLateral, 1.25 + uCell) * (1.0 - floorOnPath) * step(floorCenter.y, -3.6);
        float floorPlazaMask = step(0.5, floorPlaza(floorCenter));
        vec3 floorBase = diffuseColor.rgb;
        vec3 floorCellColor = floorBase * (0.8 + 0.36 * floorH2);
        float floorGrey = dot(floorCellColor, vec3(0.3333));
        floorCellColor = mix(vec3(floorGrey), floorCellColor, 0.85 + floorH1 * 0.35);
        if (floorH3 > 0.965) floorCellColor = mix(floorCellColor, vec3(1.0), 0.45);
        vec3 floorPath = vPathColor * (0.86 + 0.22 * floorH2);
        if (floorH3 > 0.9) floorPath = mix(floorPath, vec3(1.0), 0.5);
        floorCellColor = mix(floorCellColor, floorPath, floorOnPath * (1.0 - floorPlazaMask));
        floorCellColor = mix(floorCellColor, vPathColor * 0.55, floorBorder * (1.0 - floorPlazaMask));
        float floorRing = mod(floor(length(floorCenter - vec2(0.0, ${WORLD.chestZ.toFixed(1)})) / 1.35), 3.0);
        vec3 floorRingColor = floorRing < 0.5 ? uRingA : floorRing < 1.5 ? uRingB : uRingC;
        floorCellColor = mix(floorCellColor, floorRingColor * (0.88 + 0.2 * floorH2), floorPlazaMask);
        float floorGap = smoothstep(0.9, 1.08, floorD) * floorDetail;
        vec3 floorFar = mix(floorBase, mix(floorBase, vPathColor, floorOnPath), 1.0 - floorPlazaMask) * 0.92;
        floorFar = mix(floorFar, uRingB * 0.85, floorPlazaMask);
        diffuseColor.rgb = mix(floorFar, floorCellColor, floorDetail) * (1.0 - floorGap * 0.72);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float floorBulge = sqrt(max(0.0, 1.0 - min(floorD, 1.0) * min(floorD, 1.0)));
        vec3 floorBump = normalize(vec3(floorGv.x * 2.0, floorBulge + 0.05, floorGv.y * 2.0));
        vec3 floorWorldNormal = normalize(floorBump + normalize(vFloorNormal) - vec3(0.0, 1.0, 0.0));
        floorWorldNormal = normalize(mix(normalize(vFloorNormal), floorWorldNormal, floorDetail * (1.0 - smoothstep(0.95, 1.1, floorD))));
        normal = normalize((viewMatrix * vec4(floorWorldNormal, 0.0)).xyz);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float floorStar = step(1.0 - vGlow * 0.07, floorH1) * (1.0 - smoothstep(0.4, 1.0, floorD)) * floorDetail;
        vec3 floorStarColor = mix(vec3(1.0, 0.82, 0.42), vec3(0.45, 0.8, 1.0), floorH2);
        totalEmissiveRadiance += floorStarColor * floorStar * (0.7 + 0.3 * sin(uTime * 2.0 + floorH3 * 30.0));
        totalEmissiveRadiance += vPathColor * floorOnPath * vGlow * 0.35 * (1.0 - floorPlazaMask);
        vec2 causticUv = vFloorWorld.xz * 0.32;
        float causticA = sin(causticUv.x * 2.1 + uTime * 1.2 + sin(causticUv.y * 1.7 + uTime * 0.9));
        float causticB = sin(causticUv.y * 2.4 - uTime * 1.05 + sin(causticUv.x * 1.3 - uTime * 0.6));
        float caustic = pow(max(0.0, 1.0 - abs(causticA + causticB) * 0.55), 5.0);
        totalEmissiveRadiance += vec3(0.55, 0.95, 1.0) * caustic * uCaustic * 0.4;`
      );
  };
  material.customProgramCacheKey = () => 'balloon-floor';
  return material;
}

export function injectWind(material: THREE.Material, uniforms: WindUniforms): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uWind;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windOrigin = instanceMatrix[3].xyz;
        #else
          vec3 windOrigin = vec3(0.0);
        #endif
        float windBend = uv.y * uv.y;
        float windPhase = uTime * 1.7 + windOrigin.x * 0.32 + windOrigin.z * 0.21;
        transformed.x += sin(windPhase) * 0.12 * windBend * uWind;
        transformed.z += cos(windPhase * 0.8) * 0.08 * windBend * uWind;`
      );
  };
  material.customProgramCacheKey = () => 'balloon-grass';
}

function twistedBalloonTuft(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const random = createRandom(23);
  for (let i = 0; i < 3; i++) {
    const length = 0.45 + random() * 0.3;
    const blade = new THREE.CapsuleGeometry(0.042, length, 2, 5);
    const pos = blade.attributes.position as THREE.BufferAttribute;
    const uv = blade.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k) + length / 2 + 0.04;
      const twist = Math.sin(y * 26) * 0.012;
      pos.setXYZ(k, pos.getX(k) + twist, y, pos.getZ(k));
      uv.setY(k, y / (length + 0.1));
    }
    blade.computeVertexNormals();
    const angle = (i / 3) * Math.PI * 2 + random() * 0.5;
    blade.rotateZ(0.22 + random() * 0.18);
    blade.rotateY(angle);
    parts.push(blade);
  }
  return mergeSimple(parts);
}

function simpleTuft(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.CylinderGeometry(0.03, 0.045, 0.62, 3, 1);
    blade.translate(0, 0.33, 0);
    const uv = blade.attributes.uv as THREE.BufferAttribute;
    const pos = blade.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, pos.getY(k) / 0.66);
    blade.rotateZ(0.28);
    blade.rotateY((i / 3) * Math.PI * 2);
    parts.push(blade);
  }
  return mergeSimple(parts);
}

function balloonFlowerHead(): THREE.BufferGeometry {
  const petals: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 5; p++) {
    const petal = new THREE.SphereGeometry(0.075, 7, 5);
    petal.scale(1.25, 0.75, 1);
    const a = (p / 5) * Math.PI * 2;
    petal.rotateY(-a);
    petal.translate(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09);
    petals.push(petal);
  }
  const head = mergeSimple(petals);
  head.translate(0, 0.42, 0);
  return head;
}

export class Terrain {
  public readonly group = new THREE.Group();
  public readonly wind: WindUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  private readonly floorUniforms = { uTime: { value: 0 }, uCaustic: { value: 0 } };
  private disposables: Array<{ dispose(): void }> = [];
  private readonly floorMaterial = this.track(createFloorMaterial(this.floorUniforms));

  constructor(
    private readonly quality: 'high' | 'medium' | 'low',
    private readonly culler: CullRegistry
  ) {
    this.buildGround();
    this.buildGrass();
    this.buildFlowers();
  }

  private track<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildGround(): void {
    const width = WORLD.maxX - WORLD.minX;
    const depth = WORLD.startZ - WORLD.endZ;
    const segX = this.quality === 'low' ? 90 : 150;
    const segZ = this.quality === 'low' ? 140 : 230;
    const geo = this.track(new THREE.PlaneGeometry(width, depth, segX, segZ));
    geo.rotateX(-Math.PI / 2);
    geo.translate((WORLD.minX + WORLD.maxX) / 2, 0, (WORLD.startZ + WORLD.endZ) / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const pathColors = new Float32Array(pos.count * 3);
    const glows = new Float32Array(pos.count);
    const c = new THREE.Color();
    const patch = new THREE.Color();
    const path = new THREE.Color();
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, heightAt(x, z));
      const w = biomeWeights(z);
      c.setRGB(0, 0, 0);
      patch.setRGB(0, 0, 0);
      path.setRGB(0, 0, 0);
      let glow = 0;
      for (const biome of BIOMES) {
        const style = FLOOR[biome];
        c.add(tmp.setHex(style.base).multiplyScalar(w[biome]));
        patch.add(tmp.setHex(style.patch).multiplyScalar(w[biome]));
        path.add(tmp.setHex(style.path).multiplyScalar(w[biome]));
        glow += style.glow * w[biome];
      }
      const patchiness = THREE.MathUtils.smoothstep(noise2(x * 0.045, z * 0.045) + noise2(x * 0.13, z * 0.13) * 0.35, 0.15, 0.55);
      c.lerp(patch, patchiness * 0.75);
      const distance = Math.abs(x - pathX(z));
      c.multiplyScalar(1 - THREE.MathUtils.smoothstep(distance, 25, 90) * 0.25);
      colors.set([c.r, c.g, c.b], i * 3);
      pathColors.set([path.r, path.g, path.b], i * 3);
      glows[i] = glow;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPathColor', new THREE.BufferAttribute(pathColors, 3));
    geo.setAttribute('aGlow', new THREE.BufferAttribute(glows, 1));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.floorMaterial);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildGrass(): void {
    const geo = this.track(twistedBalloonTuft());
    const mat = this.track(new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0, envMapIntensity: 1.2 }));
    injectWind(mat, this.wind);
    const max = this.quality === 'high' ? 12000 : this.quality === 'medium' ? 7000 : 3000;
    const records: InstanceRecord[] = [];
    const random = createRandom(31);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let attempts = 0;
    while (records.length < max && attempts < max * 6) {
      attempts++;
      const z = -4 - random() * 318;
      const spread = random() < 0.8 ? 1.7 + Math.abs(random() + random() + random() - 1.5) * 8 : 3 + random() * 26;
      const x = pathX(z) + (random() < 0.5 ? -1 : 1) * spread;
      if (pathMask(x, z) > 0.05 || plazaMask(x, z) > 0.05 || houseMask(x, z) > 0.75) continue;
      const w = biomeWeights(z);
      const biome = BIOMES.reduce((best, b) => (w[b] > w[best] ? b : best), 'jungle' as Biome);
      const palette = GRASS[biome];
      if (!palette) continue;
      if (biome === 'city' && noise2(x * 0.08, z * 0.08) < 0.1) continue;
      if (biome === 'festival' && random() < 0.7) continue;
      dummy.position.set(x, heightAt(x, z) - 0.02, z);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      const tall = biome === 'ocean' ? 1.8 + random() * 1.2 : biome === 'jungle' ? 1.1 + random() * 0.6 : 0.9 + random() * 0.3;
      dummy.scale.set(1, tall, 1);
      dummy.updateMatrix();
      color.setHex(palette[Math.floor(random() * palette.length)]);
      color.offsetHSL(0, 0, (random() - 0.5) * 0.06);
      records.push({ matrix: dummy.matrix.clone(), color: color.clone() });
    }
    const low = this.track(simpleTuft());
    const grass = this.culler.add(new ChunkedInstances(geo, mat, records, this.quality === 'high' ? 44 : 32, { levels: [{ geometry: low, from: 12 }], chunkSize: 16 }));
    this.group.add(grass.group);
  }

  private buildFlowers(): void {
    const count = this.quality === 'high' ? 1600 : this.quality === 'medium' ? 900 : 350;
    const head = this.track(balloonFlowerHead());
    const stem = this.track(new THREE.CapsuleGeometry(0.018, 0.36, 2, 5));
    stem.translate(0, 0.2, 0);
    const center = this.track(new THREE.SphereGeometry(0.05, 6, 5));
    center.translate(0, 0.43, 0);
    const shiny = { roughness: 0.25, metalness: 0, envMapIntensity: 1.2 };
    const headMat = this.track(new THREE.MeshStandardMaterial(shiny));
    const stemMat = this.track(new THREE.MeshStandardMaterial({ ...shiny, color: 0x3c9a3c }));
    const centerMat = this.track(new THREE.MeshStandardMaterial({ ...shiny, color: 0xffd23f }));
    const records: InstanceRecord[] = [];
    const random = createRandom(57);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let attempts = 0;
    while (records.length < count && attempts < count * 8) {
      attempts++;
      const z = -5 - random() * 300;
      const w = biomeWeights(z);
      if (w.jungle + w.city * 0.7 + w.festival * 0.5 < random()) continue;
      const x = pathX(z) + (random() < 0.5 ? -1 : 1) * (1.8 + random() * 14);
      if (pathMask(x, z) > 0.05 || plazaMask(x, z) > 0.05 || houseMask(x, z) > 0.75) continue;
      const clump = noise2(x * 0.15, z * 0.15);
      if (clump < -0.05) continue;
      dummy.position.set(x, heightAt(x, z), z);
      dummy.rotation.set((random() - 0.5) * 0.25, random() * Math.PI * 2, (random() - 0.5) * 0.25);
      dummy.scale.setScalar(0.9 + random() * 0.8);
      dummy.updateMatrix();
      color.setHex(FLOWER_COLORS[Math.floor((clump + 1) * 3 + random() * 1.5) % FLOWER_COLORS.length]);
      records.push({ matrix: dummy.matrix.clone(), color: color.clone() });
    }
    const plain = records.map((r) => ({ matrix: r.matrix }));
    [
      new ChunkedInstances(head, headMat, records, 38, { castShadow: true, chunkSize: 16 }),
      new ChunkedInstances(stem, stemMat, plain, 30, { chunkSize: 16 }),
      new ChunkedInstances(center, centerMat, plain, 38, { chunkSize: 16 }),
    ].forEach((c) => this.group.add(this.culler.add(c).group));
  }

  public update(wallTime: number, windStrength: number, caustic: number): void {
    this.wind.uTime.value = wallTime;
    this.wind.uWind.value = THREE.MathUtils.lerp(this.wind.uWind.value, windStrength, 0.03);
    this.floorUniforms.uTime.value = wallTime;
    this.floorUniforms.uCaustic.value = caustic;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

export function mergeSimple(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  const attrs = ['position', 'normal', 'uv'];
  const merged = new THREE.BufferGeometry();
  for (const name of attrs) {
    const parts = nonIndexed.map((g) => g.getAttribute(name) as THREE.BufferAttribute | undefined);
    if (parts.some((p) => !p)) continue;
    const itemSize = parts[0]!.itemSize;
    const total = parts.reduce((sum, p) => sum + p!.array.length, 0);
    const array = new Float32Array(total);
    let offset = 0;
    for (const p of parts) {
      array.set(p!.array as Float32Array, offset);
      offset += p!.array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  }
  geometries.forEach((g) => g.dispose());
  return merged;
}
