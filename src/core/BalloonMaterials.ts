import * as THREE from 'three';

export type LatexFinish = 'classic' | 'pearl' | 'metallic' | 'translucent' | 'glow';

export class BalloonMaterials {
  private normalMap: THREE.CanvasTexture;
  private cache = new Map<string, THREE.MeshPhysicalMaterial>();

  public readonly palettes = {
    jungle: [0x2ec4b6, 0x20a43a, 0x70e000, 0xff9f1c, 0xff595e, 0xffca3a, 0x9b5de5],
    underwater: [0x00bbf9, 0x00f5d4, 0x4361ee, 0x7209b7, 0xf72585, 0x4cc9f0, 0x90e0ef],
    fantasy: [0xffafcc, 0xbde0fe, 0xcdb4db, 0xffd166, 0xa2d2ff, 0xfde2e4, 0xf6c95b],
    finale: [0xf6c95b, 0xff595e, 0x1982c4, 0x8ac926, 0x9b5de5, 0xffca3a, 0x00f5d4],
  };

  constructor(private readonly isSoftwareGl = false) {
    this.normalMap = this.createLatexMicroNormalMap();
  }

  private createLatexMicroNormalMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const tension = Math.sin(y * 0.147) * 4.5 + Math.cos(x * 0.123) * 3.5;
        const seam = Math.sin(x * 0.049) * 2.5;
        img.data[i] = 128 + tension + seam;
        img.data[i + 1] = 128 - tension * 0.65;
        img.data[i + 2] = 252;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.repeat.set(2, 2);
    return tex;
  }

  public getInstancedMaterial(finish: LatexFinish = 'classic'): THREE.MeshPhysicalMaterial {
    const key = `instanced:${finish}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const mat = this.buildMaterial(0xffffff, finish);
    this.cache.set(key, mat);
    return mat;
  }

  public getColorMaterial(color: number, finish: LatexFinish = 'classic'): THREE.MeshPhysicalMaterial {
    const key = `${color}:${finish}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const mat = this.buildMaterial(color, finish);
    this.cache.set(key, mat);
    return mat;
  }

  private buildMaterial(color: number, finish: LatexFinish): THREE.MeshPhysicalMaterial {
    const isMetallic = finish === 'metallic';
    const isPearl = finish === 'pearl';
    const isTranslucent = finish === 'translucent';
    const isGlow = finish === 'glow';

    const useTransmission = isTranslucent && !this.isSoftwareGl;

    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: isMetallic ? 0.18 : isPearl ? 0.22 : isGlow ? 0.22 : 0.25,
      metalness: isMetallic ? 0.72 : isPearl ? 0.16 : 0.04,
      clearcoat: isMetallic ? 0.9 : 0.84,
      clearcoatRoughness: 0.12,
      sheen: isPearl ? 0.08 : 0.02,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffffff),
      iridescence: isPearl ? 0.14 : isTranslucent ? 0.14 : 0.0,
      iridescenceIOR: 1.33,
      emissive: isGlow ? new THREE.Color(color === 0xffffff ? 0xffe49e : color) : new THREE.Color(0x000000),
      emissiveIntensity: isGlow ? 0.42 : 0,
      normalMap: this.normalMap,
      normalScale: new THREE.Vector2(0.05, 0.05),
      transmission: useTransmission ? 0.35 : 0,
      transparent: isTranslucent,
      opacity: isTranslucent ? (this.isSoftwareGl ? 0.76 : 0.85) : 1,
      ior: 1.46,
      envMapIntensity: 0.56,
    });
  }

  public dispose(): void {
    this.normalMap.dispose();
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
  }
}
