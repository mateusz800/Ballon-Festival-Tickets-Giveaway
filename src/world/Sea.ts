import * as THREE from 'three';
import { CLOUD_DECK, SEA } from './Layout';
import { smoothstep } from './util/math';

const SEA_SIZE = 1500;
const DECK_SIZE = 1500;

const WATER_VERTEX = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const WATER_FRAGMENT = `
uniform float uTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform float uDaylight;
varying vec3 vWorld;
vec2 hexCell(vec2 uv) {
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 a = mod(uv, r) - r * 0.5;
  vec2 b = mod(uv - r * 0.5, r) - r * 0.5;
  return dot(a, a) < dot(b, b) ? a : b;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  vec3 toEye = cameraPosition - vWorld;
  float distanceToEye = length(toEye);
  vec3 eye = toEye / distanceToEye;
  vec2 p = vWorld.xz;
  float swell = sin(p.x * 0.22 + uTime * 0.9 + sin(p.y * 0.13)) + sin(p.y * 0.31 - uTime * 0.75);
  vec3 color;
  if (gl_FrontFacing) {
    vec2 uv = (p + vec2(uTime * 0.25, swell * 0.12)) / 0.85;
    vec2 cell = hexCell(uv);
    vec2 id = floor((uv - cell) * 2.0 + 0.5);
    float detail = 1.0 - smoothstep(0.2, 0.8, fwidth(uv.x) + fwidth(uv.y));
    float bulge = sqrt(max(0.0, 1.0 - 4.0 * dot(cell, cell)));
    vec3 normal = normalize(vec3(cell.x * 1.6 * detail + cos(p.x * 0.22 + uTime) * 0.08, 1.0, cell.y * 1.6 * detail + cos(p.y * 0.31) * 0.08));
    float tone = hash(id) * detail;
    vec3 base = mix(vec3(0.02, 0.2, 0.34), vec3(0.06, 0.48, 0.6), 0.45 + swell * 0.18 + tone * 0.35);
    base = mix(base, vec3(0.75, 0.95, 1.0), step(0.965, tone) * 0.6);
    base *= mix(1.0, 0.55 + 0.55 * bulge, detail);
    float fresnel = pow(1.0 - max(dot(normal, eye), 0.0), 4.0);
    float glint = pow(max(dot(reflect(-uSunDirection, normal), eye), 0.0), 60.0);
    color = base * mix(0.22, 1.0, uDaylight) + uFogColor * fresnel * 0.6 + uSunColor * glint * 0.8;
  } else {
    float a = sin(p.x * 0.54 + uTime * 0.9 + sin(p.y * 0.36 + uTime * 0.7));
    float b = sin(p.y * 0.61 - uTime * 0.8 + sin(p.x * 0.29 - uTime * 0.5));
    float ripple = pow(max(0.0, 1.0 - abs(a + b) * 0.5), 4.0);
    color = mix(vec3(0.1, 0.5, 0.66), vec3(0.85, 1.0, 1.0), ripple) * mix(0.45, 1.0, uDaylight);
  }
  float haze = gl_FrontFacing ? uFogDensity : uFogDensity * 0.55;
  float fog = 1.0 - exp(-haze * haze * distanceToEye * distanceToEye);
  gl_FragColor = vec4(mix(color, uFogColor, fog), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const DECK_FRAGMENT = `
uniform float uTime;
uniform float uDensity;
uniform vec3 uColor;
uniform vec3 uShade;
varying vec3 vWorld;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vWorld.xz * 0.022 + uTime * 0.01;
  float n = noise(p) * 0.55 + noise(p * 2.3) * 0.28 + noise(p * 5.1) * 0.17;
  float alpha = smoothstep(0.75 - uDensity, 1.05 - uDensity, n);
  float radius = length(vWorld.xz - cameraPosition.xz);
  alpha *= 1.0 - smoothstep(380.0, 700.0, radius);
  gl_FragColor = vec4(mix(uShade, uColor, smoothstep(0.25, 0.75, n)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface SeaLighting {
  fogColor: THREE.Color;
  fogDensity: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  night: number;
}

export class Sea {
  public readonly group = new THREE.Group();
  private readonly water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly deck: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly dayCloud = new THREE.Color(0xffffff);
  private readonly nightCloud = new THREE.Color(0x4a3f86);
  private readonly dayShade = new THREE.Color(0xb9cdea);
  private readonly nightShade = new THREE.Color(0x1d1645);

  constructor() {
    const water = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFogColor: { value: new THREE.Color() },
        uFogDensity: { value: 0 },
        uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color() },
        uDaylight: { value: 1 },
      },
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE), water);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = SEA.level;
    this.water.renderOrder = 1;
    this.water.frustumCulled = false;

    const deck = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDensity: { value: 0 },
        uColor: { value: new THREE.Color() },
        uShade: { value: new THREE.Color() },
      },
      vertexShader: WATER_VERTEX,
      fragmentShader: DECK_FRAGMENT,
    });
    this.deck = new THREE.Mesh(new THREE.PlaneGeometry(DECK_SIZE, DECK_SIZE), deck);
    this.deck.rotation.x = -Math.PI / 2;
    this.deck.position.y = CLOUD_DECK.height;
    this.deck.frustumCulled = false;
    this.group.add(this.water, this.deck);
  }

  public update(wallTime: number, camera: THREE.Vector3, lighting: SeaLighting): void {
    [this.water, this.deck].forEach((mesh) => {
      mesh.position.x = camera.x;
      mesh.position.z = camera.z;
    });
    const w = this.water.material.uniforms;
    w.uTime.value = wallTime;
    w.uFogColor.value.copy(lighting.fogColor);
    w.uFogDensity.value = lighting.fogDensity;
    w.uSunDirection.value.copy(lighting.sunDirection);
    w.uSunColor.value.copy(lighting.sunColor);
    w.uDaylight.value = 1 - lighting.night;
    this.water.visible = camera.y < CLOUD_DECK.height;
    const d = this.deck.material.uniforms;
    d.uTime.value = wallTime;
    d.uDensity.value = 0.25 + smoothstep(CLOUD_DECK.height - 45, CLOUD_DECK.height, camera.y) * 0.75;
    d.uColor.value.copy(this.dayCloud).lerp(this.nightCloud, lighting.night);
    d.uShade.value.copy(this.dayShade).lerp(this.nightShade, lighting.night);
    this.deck.visible = camera.y > 12;
  }

  public dispose(): void {
    [this.water, this.deck].forEach((mesh) => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  }
}
