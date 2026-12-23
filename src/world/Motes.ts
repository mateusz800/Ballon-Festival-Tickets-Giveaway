import * as THREE from 'three';
import { Quality } from './Context';
import { ChapterId } from './story';

interface MoteMood {
  colorA: number;
  colorB: number;
  opacity: number;
  size: number;
  solidity: number;
  twinkle: number;
  drift: [number, number, number];
  wobble: number;
}

const MOODS: Record<ChapterId, MoteMood> = {
  prologue: { colorA: 0xfff4d6, colorB: 0xffffff, opacity: 0.4, size: 0.035, solidity: 0.5, twinkle: 0.2, drift: [0.05, 0.03, 0.02], wobble: 0.25 },
  jungle: { colorA: 0xfff6a0, colorB: 0xffffff, opacity: 0.9, size: 0.06, solidity: 0.75, twinkle: 0.75, drift: [0.15, 0.22, -0.1], wobble: 0.7 },
  city: { colorA: 0xffd9ec, colorB: 0xffffff, opacity: 0.6, size: 0.055, solidity: 0.7, twinkle: 0.15, drift: [0.5, -0.25, -0.3], wobble: 0.6 },
  sky: { colorA: 0xffffff, colorB: 0xe4f2ff, opacity: 0.6, size: 0.05, solidity: 0.8, twinkle: 0.6, drift: [0.6, 0.05, 1.6], wobble: 0.3 },
  cosmos: { colorA: 0x9fc4ff, colorB: 0xf0a8ff, opacity: 0.9, size: 0.07, solidity: 0, twinkle: 0.9, drift: [0.04, 0.02, 0.12], wobble: 0.2 },
  dive: { colorA: 0xffffff, colorB: 0xd8f4ff, opacity: 0.4, size: 0.05, solidity: 0.4, twinkle: 0.4, drift: [0.2, 2.4, 0.4], wobble: 0.2 },
  ocean: { colorA: 0x9ff6ff, colorB: 0xffffff, opacity: 0.7, size: 0.05, solidity: 0.2, twinkle: 0.5, drift: [0.12, 0.28, 0.05], wobble: 0.55 },
  festival: { colorA: 0xffe08a, colorB: 0xffffff, opacity: 0.9, size: 0.065, solidity: 0.6, twinkle: 0.85, drift: [0.1, 0.16, -0.05], wobble: 0.5 },
};

const COUNT: Record<Quality, number> = { high: 800, medium: 450, low: 220 };
const BOX_SIZE = 16;
const MOOD_BLEND_RATE = 1.1;
const SUBMERGED_THRESHOLD = 0.5;
const SIZE_BOOST = 1.8;
const GLOW_BOOST = 1.7;

const VERTEX = `
attribute vec4 aSeed;
uniform float uTime;
uniform float uScale;
uniform float uSize;
uniform float uTwinkle;
uniform float uWobble;
uniform vec3 uTravel;
varying float vFade;
varying float vTint;
void main() {
  vec3 cell = fract(position + (uTravel - cameraPosition) / ${BOX_SIZE.toFixed(1)});
  vec3 world = cameraPosition + (cell - 0.5) * ${BOX_SIZE.toFixed(1)};
  float phase = aSeed.x * 6.2831853;
  world += vec3(sin(uTime * 0.7 + phase), cos(uTime * 0.53 + phase * 1.7), sin(uTime * 0.61 + phase * 2.3)) * uWobble;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  float distanceToEye = length(mv.xyz);
  float edge = 1.0 - smoothstep(${(BOX_SIZE * 0.3).toFixed(1)}, ${(BOX_SIZE * 0.5).toFixed(1)}, distanceToEye);
  float near = smoothstep(0.8, 2.6, distanceToEye);
  float twinkle = 0.5 + 0.5 * sin(uTime * (1.2 + aSeed.y * 3.5) + phase * 3.0);
  vFade = edge * near * mix(1.0, twinkle * twinkle, uTwinkle);
  vTint = aSeed.z;
  gl_PointSize = uSize * ${SIZE_BOOST.toFixed(1)} * (0.5 + aSeed.w) * uScale * (300.0 / max(0.1, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uOpacity;
uniform float uSolidity;
varying float vFade;
varying float vTint;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float alpha = smoothstep(1.0, 0.3, d) * vFade * uOpacity;
  vec3 color = mix(uColorA, uColorB, vTint);
  gl_FragColor = vec4(color * alpha * mix(${GLOW_BOOST.toFixed(1)}, 1.0, uSolidity), alpha * uSolidity);
}`;

export class Motes {
  public readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly travel = new THREE.Vector3();
  private readonly drift = new THREE.Vector3();
  private readonly targetDrift = new THREE.Vector3();
  private readonly targetColor = new THREE.Color();

  constructor(quality: Quality) {
    const count = COUNT[quality];
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < positions.length; i++) positions[i] = Math.random();
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const start = MOODS.prologue;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uSize: { value: start.size },
        uTwinkle: { value: start.twinkle },
        uWobble: { value: start.wobble },
        uTravel: { value: this.travel },
        uColorA: { value: new THREE.Color(start.colorA) },
        uColorB: { value: new THREE.Color(start.colorB) },
        uOpacity: { value: 0 },
        uSolidity: { value: start.solidity },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  public setPixelScale(scale: number): void {
    this.points.material.uniforms.uScale.value = scale;
  }

  public update(dt: number, wallTime: number, chapter: ChapterId, underwater: number, veil: number): void {
    const mood = underwater > SUBMERGED_THRESHOLD ? MOODS.ocean : MOODS[chapter];
    const blend = Math.min(1, dt * MOOD_BLEND_RATE);
    const u = this.points.material.uniforms;
    const ease = (uniform: { value: number }, target: number) => (uniform.value += (target - uniform.value) * blend);
    ease(u.uOpacity, mood.opacity * (1 - veil));
    ease(u.uSize, mood.size);
    ease(u.uSolidity, mood.solidity);
    ease(u.uTwinkle, mood.twinkle);
    ease(u.uWobble, mood.wobble);
    (u.uColorA.value as THREE.Color).lerp(this.targetColor.setHex(mood.colorA), blend);
    (u.uColorB.value as THREE.Color).lerp(this.targetColor.setHex(mood.colorB), blend);
    this.drift.lerp(this.targetDrift.fromArray(mood.drift), blend);
    this.travel.addScaledVector(this.drift, dt);
    u.uTime.value = wallTime;
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
