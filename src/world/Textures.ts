import * as THREE from 'three';
import { createRandom, noise3 } from './util/math';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  return [canvas, ctx];
}

function tileableNoise(u: number, v: number, scale: number, seed: number): number {
  const a = u * Math.PI * 2;
  const b = v * Math.PI * 2;
  const r = scale / (Math.PI * 2);
  return noise3(Math.cos(a) * r + seed, Math.sin(a) * r + seed * 0.7, Math.cos(b) * r + Math.sin(b) * r * 0.5 + seed * 1.3);
}

function heightField(size: number, layers: Array<[number, number]>, seed: number): Float32Array {
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0;
      for (const [scale, weight] of layers) {
        h += tileableNoise(x / size, y / size + (x / size) * 0.0001, scale, seed + scale) * weight;
      }
      field[y * size + x] = h;
    }
  }
  return field;
}

function toNormalMap(field: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = field[y * size + ((x - 1 + size) % size)];
      const r = field[y * size + ((x + 1) % size)];
      const u = field[((y - 1 + size) % size) * size + x];
      const d = field[((y + 1) % size) * size + x];
      const nx = (l - r) * strength;
      const ny = (u - d) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function toGrayMap(field: Float32Array, size: number, contrast: number, base: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, (base + field[i] * contrast) * 255));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Textures {
  public readonly groundDetail: THREE.CanvasTexture;
  public readonly groundNormal: THREE.CanvasTexture;
  public readonly waterNormal: THREE.CanvasTexture;
  public readonly wood: THREE.CanvasTexture;
  public readonly woodNormal: THREE.CanvasTexture;
  public readonly plaster: THREE.CanvasTexture;
  public readonly paving: THREE.CanvasTexture;
  public readonly pavingNormal: THREE.CanvasTexture;
  public readonly bark: THREE.CanvasTexture;
  public readonly glow: THREE.CanvasTexture;
  public readonly latexNormal: THREE.CanvasTexture;
  public readonly ticket: THREE.CanvasTexture;

  constructor(private readonly anisotropy: number) {
    const groundField = heightField(256, [[6, 0.55], [18, 0.3], [48, 0.15]], 3);
    this.groundDetail = this.withAniso(toGrayMap(groundField, 256, 0.55, 0.82));
    this.groundNormal = this.withAniso(toNormalMap(groundField, 256, 7));

    const waterField = heightField(256, [[4, 0.6], [9, 0.3], [21, 0.1]], 11);
    this.waterNormal = toNormalMap(waterField, 256, 9);

    this.wood = this.withAniso(this.createWood());
    this.woodNormal = this.withAniso(this.createWoodNormal());
    this.plaster = this.withAniso(toGrayMap(heightField(128, [[5, 0.6], [24, 0.4]], 21), 128, 0.18, 0.92));
    const pavingField = this.createPavingField(256);
    this.paving = this.withAniso(this.createPavingColor(pavingField, 256));
    this.pavingNormal = this.withAniso(toNormalMap(pavingField, 256, 5));
    this.bark = this.withAniso(this.createBark());
    this.glow = this.createGlow();
    this.latexNormal = toNormalMap(heightField(128, [[3, 0.7], [12, 0.3]], 41), 128, 0.9);
    this.ticket = this.createTicket();
  }

  private withAniso(tex: THREE.CanvasTexture): THREE.CanvasTexture {
    tex.anisotropy = this.anisotropy;
    return tex;
  }

  private createWood(): THREE.CanvasTexture {
    const size = 512;
    const [canvas, ctx] = makeCanvas(size);
    const random = createRandom(7);
    const plankCount = 6;
    const plankWidth = size / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const hue = 26 + random() * 8;
      const light = 30 + random() * 10;
      ctx.fillStyle = `hsl(${hue}, 42%, ${light}%)`;
      ctx.fillRect(p * plankWidth, 0, plankWidth, size);
      for (let g = 0; g < 70; g++) {
        const x = p * plankWidth + random() * plankWidth;
        ctx.strokeStyle = `hsla(${hue - 4}, 45%, ${light - 12 + random() * 8}%, ${0.15 + random() * 0.25})`;
        ctx.lineWidth = 0.6 + random() * 1.8;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= size; y += 32) {
          ctx.lineTo(x + Math.sin(y * 0.02 + g) * 2.5, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(15,8,3,0.65)';
      ctx.fillRect(p * plankWidth, 0, 2, size);
      const seam = random() * size;
      ctx.fillRect(p * plankWidth, seam, plankWidth, 2);
      if (random() > 0.4) {
        const kx = p * plankWidth + plankWidth * (0.3 + random() * 0.4);
        const ky = random() * size;
        const grad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 9);
        grad.addColorStop(0, 'rgba(40,20,8,0.9)');
        grad.addColorStop(1, 'rgba(40,20,8,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 6, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createWoodNormal(): THREE.CanvasTexture {
    const size = 256;
    const field = new Float32Array(size * size);
    const plankWidth = size / 6;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inPlank = x % plankWidth;
        const edge = inPlank < 1.5 ? -1 : 0;
        const grain = Math.sin(x * 1.7 + Math.sin(y * 0.05) * 2) * 0.08;
        field[y * size + x] = edge + grain;
      }
    }
    return toNormalMap(field, size, 2.5);
  }

  private createPavingField(size: number): Float32Array {
    const field = new Float32Array(size * size);
    const tile = size / 8;
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / tile);
      const offset = row % 2 === 0 ? 0 : tile / 2;
      for (let x = 0; x < size; x++) {
        const lx = (x + offset) % tile;
        const ly = y % tile;
        const edge = Math.min(lx, tile - lx, ly, tile - ly);
        const bevel = Math.min(1, edge / 3);
        field[y * size + x] = bevel + tileableNoise(x / size, y / size, 20, 5) * 0.08;
      }
    }
    return field;
  }

  private createPavingColor(field: Float32Array, size: number): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(size);
    const img = ctx.createImageData(size, size);
    const tile = size / 8;
    const random = createRandom(99);
    const tones: number[] = [];
    for (let i = 0; i < 128; i++) tones.push(0.78 + random() * 0.22);
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / tile);
      const offset = row % 2 === 0 ? 0 : tile / 2;
      for (let x = 0; x < size; x++) {
        const col = Math.floor((x + offset) / tile) % 8;
        const tone = tones[(row * 8 + col) % tones.length];
        const h = field[y * size + x];
        const grout = h < 0.4 ? 0.45 : 1;
        const v = tone * grout * (0.92 + tileableNoise(x / size, y / size, 40, 9) * 0.1);
        const i = (y * size + x) * 4;
        img.data[i] = 168 * v;
        img.data[i + 1] = 160 * v;
        img.data[i + 2] = 150 * v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createBark(): THREE.CanvasTexture {
    const size = 256;
    const [canvas, ctx] = makeCanvas(size);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = tileableNoise(x / size, y / size * 0.25, 18, 13) * 0.6 + tileableNoise(x / size, y / size, 40, 17) * 0.4;
        const ridge = 1 - Math.abs(n) * 1.6;
        const v = 0.35 + ridge * 0.45;
        const i = (y * size + x) * 4;
        img.data[i] = 92 * v;
        img.data[i + 1] = 72 * v;
        img.data[i + 2] = 56 * v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createGlow(): THREE.CanvasTexture {
    const [canvas, ctx] = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.75)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createTicket(): THREE.CanvasTexture {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fff1b8');
    grad.addColorStop(0.45, '#f6c95b');
    grad.addColorStop(1, '#d89425');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,50,0,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(760, 40);
    ctx.lineTo(760, h - 40);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#4a2a00';
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('BILET', 390, 140);
    ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText('WORLD BALLOON', 390, 245);
    ctx.fillText('FESTIVAL', 390, 320);
    ctx.font = '32px Georgia, serif';
    ctx.fillText('Gdańsk · 23–24.01.2027', 390, 400);
    ctx.save();
    ctx.translate(880, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('ADMIT ONE', 0, 14);
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.anisotropy;
    return tex;
  }

  public dispose(): void {
    [
      this.groundDetail,
      this.groundNormal,
      this.waterNormal,
      this.wood,
      this.woodNormal,
      this.plaster,
      this.paving,
      this.pavingNormal,
      this.bark,
      this.glow,
      this.latexNormal,
      this.ticket,
    ].forEach((t) => t.dispose());
  }
}
