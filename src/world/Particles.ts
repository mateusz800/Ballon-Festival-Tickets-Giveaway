import * as THREE from 'three';
import { WORLD, groundAt } from './Layout';
import { PhysicsWorld } from './Physics';

interface Debris {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  flutter: number;
  resting: boolean;
}

const tmpWind = new THREE.Vector3();

export class DebrisSystem {
  public readonly mesh: THREE.InstancedMesh;
  private items: Debris[] = [];
  private cursor = 0;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly capacity: number, private readonly physics: PhysicsWorld) {
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    for (let i = 0; i < capacity; i++) {
      this.items.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        rotation: new THREE.Euler(),
        spin: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0,
        flutter: 0,
        resting: false,
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
  }

  public emit(origin: THREE.Vector3, count: number, colors: number[], speed: number, options: { size?: number; life?: number; flutter?: number; up?: number; spread?: number } = {}): void {
    const size = options.size ?? 0.08;
    const life = options.life ?? 4;
    const flutter = options.flutter ?? 0.2;
    const up = options.up ?? 1.5;
    const spread = options.spread ?? 1;
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const d = this.items[i];
      d.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.2 * spread, (Math.random() - 0.5) * 0.2 * spread, (Math.random() - 0.5) * 0.2 * spread));
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      d.velocity.copy(dir).multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      d.velocity.y += up * Math.random();
      d.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      d.maxLife = life * (0.7 + Math.random() * 0.6);
      d.life = d.maxLife;
      d.size = size * (0.6 + Math.random() * 0.8);
      d.flutter = flutter;
      d.resting = false;
      this.mesh.setColorAt(i, this.color.setHex(colors[Math.floor(Math.random() * colors.length)]));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let any = false;
    for (let i = 0; i < this.capacity; i++) {
      const d = this.items[i];
      if (d.life <= 0) continue;
      any = true;
      d.life -= dt;
      if (!d.resting) {
        this.physics.windAt(d.position, tmpWind);
        const drag = 1.2 + d.flutter * 6;
        d.velocity.y -= 9.81 * dt * (1 - d.flutter * 0.7);
        d.velocity.x += (tmpWind.x - d.velocity.x) * drag * dt;
        d.velocity.z += (tmpWind.z - d.velocity.z) * drag * dt;
        d.velocity.y *= 1 - d.flutter * 2.2 * dt;
        d.velocity.x += Math.sin(d.life * 7 + i) * d.flutter * 2 * dt;
        d.position.addScaledVector(d.velocity, dt);
        d.rotation.x += d.spin.x * dt;
        d.rotation.y += d.spin.y * dt;
        d.rotation.z += d.spin.z * dt;
        const solid = groundAt(d.position.x, d.position.y, d.position.z);
        const ground = (d.position.y > WORLD.waterLevel ? Math.max(solid, WORLD.waterLevel) : solid) + 0.01;
        if (d.position.y < ground) {
          d.position.y = ground;
          if (Math.abs(d.velocity.y) < 1.2) {
            d.resting = true;
            d.rotation.x = -Math.PI / 2 + (Math.random() - 0.5) * 0.3;
            d.rotation.y = 0;
          } else {
            d.velocity.y *= -0.25;
            d.velocity.x *= 0.5;
            d.velocity.z *= 0.5;
          }
        }
      }
      const fade = Math.min(1, d.life / 0.6);
      this.dummy.position.copy(d.position);
      this.dummy.rotation.copy(d.rotation);
      this.dummy.scale.setScalar(d.size * fade);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  public clear(): void {
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.capacity; i++) {
      this.items[i].life = 0;
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

interface Spark {
  alive: boolean;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

export class SparkSystem {
  public readonly points: THREE.Points;
  private positions: Float32Array;
  private velocities: Float32Array;
  private colors: Float32Array;
  private baseColors: Float32Array;
  private sizes: Float32Array;
  private sparks: Spark[] = [];
  private cursor = 0;

  constructor(private readonly capacity: number, glow: THREE.Texture, additive = true) {
    this.positions = new Float32Array(capacity * 3).fill(-9999);
    this.velocities = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.baseColors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    for (let i = 0; i < capacity; i++) this.sparks.push({ alive: false, life: 0, maxLife: 1, gravity: 0, drag: 0 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexColors: true,
      uniforms: { uMap: { value: glow }, uScale: { value: 1 } },
      vertexShader: `
        attribute float size;
        uniform float uScale;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor * tex.rgb, tex.a * max(max(vColor.r, vColor.g), vColor.b));
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }

  public setPixelScale(scale: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = scale;
  }

  public emit(origin: THREE.Vector3, velocity: THREE.Vector3, color: THREE.Color, size: number, life: number, gravity = 9.81, drag = 0.6): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    const s = this.sparks[i];
    s.alive = true;
    s.life = life;
    s.maxLife = life;
    s.gravity = gravity;
    s.drag = drag;
    this.positions.set([origin.x, origin.y, origin.z], i * 3);
    this.velocities.set([velocity.x, velocity.y, velocity.z], i * 3);
    this.baseColors.set([color.r, color.g, color.b], i * 3);
    this.sizes[i] = size;
  }

  public burst(origin: THREE.Vector3, count: number, speed: number, color: THREE.Color, size: number, life: number, gravity = 9.81, drag = 0.6): void {
    const v = new THREE.Vector3();
    for (let n = 0; n < count; n++) {
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.75 + Math.random() * 0.25));
      this.emit(origin, v, color, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.5), gravity, drag);
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      const s = this.sparks[i];
      if (!s.alive) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.alive = false;
        this.positions[i * 3 + 1] = -9999;
        this.colors.set([0, 0, 0], i * 3);
        continue;
      }
      const k = 1 - s.drag * dt;
      this.velocities[i * 3] *= k;
      this.velocities[i * 3 + 1] = this.velocities[i * 3 + 1] * k - s.gravity * dt;
      this.velocities[i * 3 + 2] *= k;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      const t = s.life / s.maxLife;
      const fade = t * t * (1.2 + Math.sin(s.life * 40 + i) * 0.15 * (1 - t));
      this.colors[i * 3] = this.baseColors[i * 3] * fade;
      this.colors[i * 3 + 1] = this.baseColors[i * 3 + 1] * fade;
      this.colors[i * 3 + 2] = this.baseColors[i * 3 + 2] * fade;
    }
    const geo = this.points.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.size.needsUpdate = true;
  }

  public clear(): void {
    for (let i = 0; i < this.capacity; i++) {
      this.sparks[i].alive = false;
      this.positions[i * 3 + 1] = -9999;
      this.colors.set([0, 0, 0], i * 3);
    }
  }
}

export class RainSystem {
  public readonly lines: THREE.LineSegments;
  private positions: Float32Array;
  private offsets: Float32Array;
  public intensity = 0;
  private readonly count: number;
  private readonly box = 26;

  constructor(count: number) {
    this.count = count;
    this.positions = new Float32Array(count * 6);
    this.offsets = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.offsets[i * 3] = (Math.random() - 0.5) * this.box;
      this.offsets[i * 3 + 1] = Math.random() * 18;
      this.offsets[i * 3 + 2] = (Math.random() - 0.5) * this.box;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.LineBasicMaterial({ color: 0xb8c8dc, transparent: true, opacity: 0, depthWrite: false });
    this.lines = new THREE.LineSegments(geo, mat);
    this.lines.frustumCulled = false;
  }

  public update(dt: number, center: THREE.Vector3, wind: THREE.Vector3): void {
    const mat = this.lines.material as THREE.LineBasicMaterial;
    mat.opacity = this.intensity * 0.42;
    this.lines.visible = this.intensity > 0.01;
    if (!this.lines.visible) return;
    const fall = 16 * dt;
    const active = Math.floor(this.count * Math.min(1, this.intensity));
    for (let i = 0; i < this.count; i++) {
      let y = this.offsets[i * 3 + 1] - fall;
      if (y < 0) y += 18;
      this.offsets[i * 3 + 1] = y;
      this.offsets[i * 3] += wind.x * dt * 0.6;
      this.offsets[i * 3 + 2] += wind.z * dt * 0.6;
      const half = this.box / 2;
      if (this.offsets[i * 3] > half) this.offsets[i * 3] -= this.box;
      if (this.offsets[i * 3] < -half) this.offsets[i * 3] += this.box;
      if (this.offsets[i * 3 + 2] > half) this.offsets[i * 3 + 2] -= this.box;
      if (this.offsets[i * 3 + 2] < -half) this.offsets[i * 3 + 2] += this.box;
      const x = center.x + this.offsets[i * 3];
      const z = center.z + this.offsets[i * 3 + 2];
      const yy = center.y - 6 + y;
      const show = i < active ? 1 : 0;
      this.positions[i * 6] = x;
      this.positions[i * 6 + 1] = yy * show - 9999 * (1 - show);
      this.positions[i * 6 + 2] = z;
      this.positions[i * 6 + 3] = x - wind.x * 0.03;
      this.positions[i * 6 + 4] = (yy + 0.55) * show - 9999 * (1 - show);
      this.positions[i * 6 + 5] = z - wind.z * 0.03;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}

export class Particles {
  public readonly group = new THREE.Group();
  public readonly shreds: DebrisSystem;
  public readonly confetti: DebrisSystem;
  public readonly sparks: SparkSystem;
  public readonly water: SparkSystem;
  public readonly rain: RainSystem;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(physics: PhysicsWorld, glow: THREE.Texture, quality: 'high' | 'medium' | 'low') {
    const shredGeo = new THREE.PlaneGeometry(1, 0.6, 3, 1);
    const sp = shredGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(sp.getX(i) * 3) * 0.15);
    shredGeo.computeVertexNormals();
    const shredMat = new THREE.MeshStandardMaterial({ roughness: 0.4, side: THREE.DoubleSide });
    const confettiGeo = new THREE.PlaneGeometry(1, 0.55);
    const confettiMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide });
    this.disposables.push(shredGeo, shredMat, confettiGeo, confettiMat);
    const scale = quality === 'low' ? 0.5 : 1;
    this.shreds = new DebrisSystem(shredGeo, shredMat, Math.floor(500 * scale), physics);
    this.confetti = new DebrisSystem(confettiGeo, confettiMat, Math.floor(1400 * scale), physics);
    this.sparks = new SparkSystem(Math.floor(5000 * scale), glow, true);
    this.water = new SparkSystem(Math.floor(1500 * scale), glow, false);
    this.rain = new RainSystem(Math.floor(2600 * scale));
    this.group.add(this.shreds.mesh, this.confetti.mesh, this.sparks.points, this.water.points, this.rain.lines);
  }

  public setPixelScale(scale: number): void {
    this.sparks.setPixelScale(scale);
    this.water.setPixelScale(scale);
  }

  public update(dt: number, center: THREE.Vector3, wind: THREE.Vector3): void {
    this.shreds.update(dt);
    this.confetti.update(dt);
    this.sparks.update(dt);
    this.water.update(dt);
    this.rain.update(dt, center, wind);
  }

  public clear(): void {
    this.shreds.clear();
    this.confetti.clear();
    this.sparks.clear();
    this.water.clear();
    this.rain.intensity = 0;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.sparks.points.geometry.dispose();
    (this.sparks.points.material as THREE.Material).dispose();
    this.water.points.geometry.dispose();
    (this.water.points.material as THREE.Material).dispose();
    this.rain.lines.geometry.dispose();
    (this.rain.lines.material as THREE.Material).dispose();
  }
}
