import * as THREE from 'three';

export type GroundBiome = 'birth' | 'jungle' | 'underwater' | 'fantasy' | 'finale' | 'invitation';

/**
 * Generator proceduralnych tekstur podłogi / terenu dla każdego z 6 światów.
 * Eliminuje płaskie jednolite płaszczyzny i daje bogate detale ziemi bez utraty wydajności.
 */
export class GroundTextures {
  private cache: THREE.CanvasTexture[] = [];

  public createMaterial(biome: GroundBiome): THREE.MeshStandardMaterial {
    const tex = this.generateTexture(biome);
    this.cache.push(tex);
    const isGlossy = biome === 'finale' || biome === 'invitation';
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isGlossy ? 0.58 : 0.9,
      metalness: isGlossy ? 0.14 : 0.02,
    });
  }

  private generateTexture(biome: GroundBiome): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    if (biome === 'birth') {
      ctx.fillStyle = '#0f1726';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 480; i++) {
        const x = (i * 53) % size;
        const y = (i * 97) % size;
        const r = 4 + (i % 9);
        ctx.fillStyle = i % 4 === 0 ? 'rgba(46, 108, 76, 0.38)' : i % 4 === 1 ? 'rgba(246, 201, 91, 0.14)' : 'rgba(24, 42, 64, 0.5)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === 'jungle') {
      ctx.fillStyle = '#143d25';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 650; i++) {
        const x = (i * 67) % size;
        const y = (i * 113) % size;
        const r = 3 + (i % 10);
        ctx.fillStyle =
          i % 5 === 0
            ? 'rgba(84, 168, 72, 0.42)'
            : i % 5 === 1
              ? 'rgba(31, 82, 48, 0.5)'
              : i % 5 === 2
                ? 'rgba(130, 198, 86, 0.25)'
                : i % 5 === 3
                  ? 'rgba(104, 72, 44, 0.22)'
                  : 'rgba(255, 202, 58, 0.14)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Delikatne kępki trawy i liście
      ctx.strokeStyle = 'rgba(112, 224, 0, 0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 120; i++) {
        const x = (i * 41) % size;
        const y = (i * 79) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ((i % 3) - 1) * 5, y - 9);
        ctx.stroke();
      }
    } else if (biome === 'underwater') {
      ctx.fillStyle = '#072740';
      ctx.fillRect(0, 0, size, size);
      // Fale piasku i subtelna kaustyka
      for (let y = 0; y < size; y += 16) {
        ctx.strokeStyle = 'rgba(72, 202, 228, 0.24)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + Math.sin((x / size) * Math.PI * 4 + y * 0.1) * 6;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 260; i++) {
        const x = (i * 73) % size;
        const y = (i * 47) % size;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(144, 224, 239, 0.22)' : 'rgba(6, 214, 160, 0.16)';
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 6), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === 'fantasy') {
      ctx.fillStyle = '#3b664b';
      ctx.fillRect(0, 0, size, size);
      // Pastelowa łąka z płatkami kwiatów i kamykami
      for (let i = 0; i < 520; i++) {
        const x = (i * 59) % size;
        const y = (i * 89) % size;
        const r = 3 + (i % 8);
        ctx.fillStyle =
          i % 5 === 0
            ? 'rgba(255, 175, 204, 0.42)'
            : i % 5 === 1
              ? 'rgba(162, 210, 255, 0.34)'
              : i % 5 === 2
                ? 'rgba(205, 180, 219, 0.38)'
                : i % 5 === 3
                  ? 'rgba(128, 186, 128, 0.45)'
                  : 'rgba(246, 201, 91, 0.25)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === 'finale') {
      ctx.fillStyle = '#1d1836';
      ctx.fillRect(0, 0, size, size);
      // Elegancka podłoga hali targowej z subtelną złotą siatką i drobinkami lastriko
      ctx.strokeStyle = 'rgba(246, 201, 91, 0.18)';
      ctx.lineWidth = 2;
      for (let p = 0; p < size; p += 64) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
      for (let i = 0; i < 320; i++) {
        const x = (i * 83) % size;
        const y = (i * 37) % size;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(246, 201, 91, 0.16)' : i % 3 === 1 ? 'rgba(155, 93, 229, 0.18)' : 'rgba(0, 187, 249, 0.14)';
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // invitation
      ctx.fillStyle = '#151930';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(246, 201, 91, 0.22)';
      ctx.lineWidth = 2;
      for (let p = 0; p < size; p += 64) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
      for (let i = 0; i < 200; i++) {
        const x = (i * 61) % size;
        const y = (i * 101) % size;
        ctx.fillStyle = 'rgba(246, 201, 91, 0.18)';
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.repeat.set(14, 12);
    return tex;
  }

  public dispose(): void {
    this.cache.forEach((t) => t.dispose());
    this.cache = [];
  }
}
