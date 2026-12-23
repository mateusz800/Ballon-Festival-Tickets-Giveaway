import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { CLOUD_DECK, SEA } from './Layout';
import { createRandom, smoothstep } from './util/math';

interface AtmoKey {
  t: number;
  elevation: number;
  azimuth: number;
  rayleigh: number;
  mie: number;
  clouds: number;
  cloudDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  night: number;
  envIntensity: number;
}

interface WaterLook {
  sun: number;
  hemiSky: number;
  hemiGround: number;
  fog: number;
  fogDensity: number;
}

const SHALLOW_WATER: WaterLook = { sun: 0xbff2ff, hemiSky: 0x7fdcff, hemiGround: 0x0a4a5c, fog: 0x1f8fae, fogDensity: 0.02 };
const DEEP_WATER: WaterLook = { sun: 0x8fdcff, hemiSky: 0x58c4f4, hemiGround: 0x062a38, fog: 0x0b5470, fogDensity: 0.027 };
const CLOUD_FOG_DENSITY = 0.09;
const BRIGHTEST_SKY = 3;
const SHADOW_HALF_EXTENT = 32;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const KEYS: AtmoKey[] = [
  { t: 0, elevation: 26, azimuth: 0.5, rayleigh: 1.1, mie: 0.004, clouds: 0.22, cloudDensity: 0.28, sunColor: 0xfff3dc, sunIntensity: 3.0, hemiSky: 0xffffff, hemiGround: 0xd8d4cc, hemiIntensity: 1.5, fogColor: 0xdcebf4, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 8.6, elevation: 26, azimuth: 0.45, rayleigh: 1.1, mie: 0.004, clouds: 0.24, cloudDensity: 0.3, sunColor: 0xfff3dc, sunIntensity: 3.1, hemiSky: 0xf4faff, hemiGround: 0xb8c0a8, hemiIntensity: 1.2, fogColor: 0xdcebe8, fogDensity: 0.0055, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 10.6, elevation: 28, azimuth: 0.42, rayleigh: 1.1, mie: 0.004, clouds: 0.26, cloudDensity: 0.32, sunColor: 0xfff0d0, sunIntensity: 3.3, hemiSky: 0xeaf6ff, hemiGround: 0x5c7a46, hemiIntensity: 0.9, fogColor: 0xd8ecdc, fogDensity: 0.0055, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 17, elevation: 32, azimuth: 0.45, rayleigh: 1.1, mie: 0.004, clouds: 0.26, cloudDensity: 0.3, sunColor: 0xfff0d4, sunIntensity: 3.4, hemiSky: 0xe6f6ea, hemiGround: 0x4c7038, hemiIntensity: 0.85, fogColor: 0xd8ead6, fogDensity: 0.0052, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 22.5, elevation: 42, azimuth: 0.6, rayleigh: 1.0, mie: 0.004, clouds: 0.22, cloudDensity: 0.28, sunColor: 0xfff3dc, sunIntensity: 3.4, hemiSky: 0xd2e4ff, hemiGround: 0x6a6458, hemiIntensity: 0.72, fogColor: 0xdbe3ec, fogDensity: 0.0045, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 32.4, elevation: 34, azimuth: -0.3, rayleigh: 1.2, mie: 0.005, clouds: 0.3, cloudDensity: 0.3, sunColor: 0xffecd0, sunIntensity: 3.2, hemiSky: 0xc4dcff, hemiGround: 0x5a5a50, hemiIntensity: 0.7, fogColor: 0xcad8e6, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 38, elevation: 28, azimuth: -0.3, rayleigh: 1.2, mie: 0.005, clouds: 0.3, cloudDensity: 0.3, sunColor: 0xffecd0, sunIntensity: 3.2, hemiSky: 0xc4dcff, hemiGround: 0x5a5a50, hemiIntensity: 0.75, fogColor: 0xc3dcf0, fogDensity: 0.0048, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 42.4, elevation: 9, azimuth: -0.1, rayleigh: 1.8, mie: 0.007, clouds: 0.15, cloudDensity: 0.2, sunColor: 0xffc890, sunIntensity: 2.6, hemiSky: 0xc0b8f0, hemiGround: 0x6a5a80, hemiIntensity: 0.75, fogColor: 0xcdbfe6, fogDensity: 0.0042, exposure: 1.0, night: 0.08, envIntensity: 0.9 },
  { t: 45.4, elevation: -9, azimuth: 0.15, rayleigh: 0.7, mie: 0.003, clouds: 0, cloudDensity: 0.1, sunColor: 0xc0b0ff, sunIntensity: 1.2, hemiSky: 0x5a4aaa, hemiGround: 0x1c1838, hemiIntensity: 0.75, fogColor: 0x1a1240, fogDensity: 0.0045, exposure: 1.12, night: 1, envIntensity: 0.5 },
  { t: 58.6, elevation: -11, azimuth: 0.4, rayleigh: 0.5, mie: 0.003, clouds: 0, cloudDensity: 0.1, sunColor: 0xc0b0ff, sunIntensity: 1.1, hemiSky: 0x5a4aaa, hemiGround: 0x18142e, hemiIntensity: 0.7, fogColor: 0x140d34, fogDensity: 0.0055, exposure: 1.12, night: 1, envIntensity: 0.45 },
  { t: 63.6, elevation: 5, azimuth: 0.2, rayleigh: 2.2, mie: 0.009, clouds: 0.15, cloudDensity: 0.2, sunColor: 0xffc090, sunIntensity: 2.4, hemiSky: 0xd0b8e8, hemiGround: 0x7a6a80, hemiIntensity: 0.75, fogColor: 0xe0b8c4, fogDensity: 0.0045, exposure: 1.0, night: 0.1, envIntensity: 0.85 },
  { t: 67.4, elevation: 34, azimuth: 0.1, rayleigh: 1.2, mie: 0.005, clouds: 0.25, cloudDensity: 0.3, sunColor: 0xfff0d8, sunIntensity: 3.1, hemiSky: 0xc8e2ff, hemiGround: 0x4a6a70, hemiIntensity: 0.75, fogColor: 0xbfe0f0, fogDensity: 0.0046, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 81, elevation: 24, azimuth: 0.4, rayleigh: 1.4, mie: 0.006, clouds: 0.25, cloudDensity: 0.3, sunColor: 0xffe6c0, sunIntensity: 2.8, hemiSky: 0xc8dcf8, hemiGround: 0x4a5a60, hemiIntensity: 0.7, fogColor: 0xc4d8e8, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 86.4, elevation: 12, azimuth: 0.8, rayleigh: 1.6, mie: 0.003, clouds: 0.28, cloudDensity: 0.32, sunColor: 0xffe0a8, sunIntensity: 2.8, hemiSky: 0xffeedd, hemiGround: 0x8a7a68, hemiIntensity: 0.85, fogColor: 0xf0dcc4, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 1 },
  { t: 90.5, elevation: 9, azimuth: 0.85, rayleigh: 1.8, mie: 0.003, clouds: 0.28, cloudDensity: 0.32, sunColor: 0xffd898, sunIntensity: 2.6, hemiSky: 0xffeadc, hemiGround: 0x9a8468, hemiIntensity: 0.95, fogColor: 0xf0d2b8, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 0.95 },
  { t: 97, elevation: 5, azimuth: 0.9, rayleigh: 2.2, mie: 0.003, clouds: 0.26, cloudDensity: 0.3, sunColor: 0xffc888, sunIntensity: 2.2, hemiSky: 0xffe2d8, hemiGround: 0x9a8070, hemiIntensity: 1.05, fogColor: 0xe6bcae, fogDensity: 0.0052, exposure: 1.0, night: 0.05, envIntensity: 0.9 },
  { t: 103, elevation: 2.5, azimuth: 0.9, rayleigh: 2.6, mie: 0.003, clouds: 0.25, cloudDensity: 0.3, sunColor: 0xffb880, sunIntensity: 1.9, hemiSky: 0xffdce0, hemiGround: 0x947c80, hemiIntensity: 1.1, fogColor: 0xd8a8ae, fogDensity: 0.0055, exposure: 1.0, night: 0.12, envIntensity: 0.85 },
];

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();
const waterColor = new THREE.Color();

function mixHex(a: number, b: number, t: number, out: THREE.Color): THREE.Color {
  return out.copy(tmpColorA.setHex(a)).lerp(tmpColorB.setHex(b), t);
}

export class Atmosphere {
  public readonly sky = new Sky();
  public readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  public readonly hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5);
  public readonly fog = new THREE.FogExp2(0x000000, 0.01);
  public readonly sunDirection = new THREE.Vector3();
  public exposure = 1;
  public night = 0;
  public flash = 0;
  public cloudCover = 0;
  public stormDarkness = 0;
  public underwater = 0;
  public cloudVeil = 0;
  private stars: THREE.Points;
  private moon: THREE.Sprite;
  private envSky = new Sky();
  private envScene = new THREE.Scene();
  private pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private lastEnvKey = '';
  private envTimer = 0;
  private envIntensity = 1;
  private fogColor = new THREE.Color();
  private shadowRight = new THREE.Vector3();
  private shadowUp = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadowSize: number, glow: THREE.Texture) {
    [this.sky, this.envSky].forEach((sky) => {
      const mat = sky.material;
      mat.uniforms.skyExposure = { value: 0.3 };
      mat.fragmentShader = 'uniform float skyExposure;\n' + mat.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', `gl_FragColor = vec4( min( texColor * skyExposure, vec3( ${BRIGHTEST_SKY.toFixed(1)} ) ), 1.0 );`);
      mat.needsUpdate = true;
    });
    this.sky.scale.setScalar(900);
    this.sky.material.uniforms.cloudScale.value = 0.00035;
    this.sky.material.uniforms.cloudSpeed.value = 0.00003;
    this.sky.material.uniforms.cloudElevation.value = 0.55;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    this.envSky.scale.setScalar(100);
    this.envSky.material.uniforms.showSunDisc.value = 0;
    this.envScene.add(this.envSky);
    this.pmrem = new THREE.PMREMGenerator(renderer);

    scene.fog = this.fog;
    if (shadowSize > 0) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      const cam = this.sun.shadow.camera;
      cam.near = 1;
      cam.far = 140;
      cam.left = -SHADOW_HALF_EXTENT;
      cam.right = SHADOW_HALF_EXTENT;
      cam.top = SHADOW_HALF_EXTENT;
      cam.bottom = -SHADOW_HALF_EXTENT;
      this.sun.shadow.bias = -0.00025;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 3;
    }
    scene.add(this.sun, this.sun.target, this.hemi);

    const random = createRandom(5);
    const starCount = 3000;
    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const u = random();
      const v = random() * 1.27 + 0.08;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(1 - v);
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * 420;
      positions[i * 3 + 1] = Math.cos(phi) * 420;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * 420;
      sizes[i] = Math.pow(random(), 6) * 3.5 + 0.7;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    const starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 } },
      vertexShader: `
        attribute float size;
        uniform float uTime;
        uniform float uScale;
        varying float vTwinkle;
        varying vec3 vStarColor;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float temperature = fract(position.y * 0.37 + position.z * 0.11);
          vStarColor = mix(vec3(1.0, 0.86, 0.72), vec3(0.74, 0.86, 1.0), smoothstep(0.15, 0.85, temperature));
          vStarColor = mix(vStarColor, vec3(1.0), 0.35);
          vTwinkle = 0.6 + 0.4 * sin(uTime * (1.5 + fract(position.x * 0.13) * 3.0) + position.z);
          gl_PointSize = max(1.5, size * 1.9 * uScale);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying float vTwinkle;
        varying vec3 vStarColor;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float core = smoothstep(0.5, 0.0, d);
          float spikes = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 2.2) + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
          float a = core * core + spikes * 0.35;
          gl_FragColor = vec4(vStarColor * 1.4, a * uOpacity * vTwinkle);
        }`,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -1;
    scene.add(this.stars);

    this.moon = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })
    );
    this.moon.scale.setScalar(46);
    scene.add(this.moon);
  }

  private sample(time: number): AtmoKey {
    let i = 0;
    while (i < KEYS.length - 2 && time > KEYS[i + 1].t) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smoothstep(a.t, b.t, time);
    const mixNum = (x: number, y: number) => x + (y - x) * t;
    return {
      t: time,
      elevation: mixNum(a.elevation, b.elevation),
      azimuth: mixNum(a.azimuth, b.azimuth),
      rayleigh: mixNum(a.rayleigh, b.rayleigh),
      mie: mixNum(a.mie, b.mie),
      clouds: mixNum(a.clouds, b.clouds),
      cloudDensity: mixNum(a.cloudDensity, b.cloudDensity),
      sunColor: mixHex(a.sunColor, b.sunColor, t, new THREE.Color()).getHex(),
      sunIntensity: mixNum(a.sunIntensity, b.sunIntensity),
      hemiSky: mixHex(a.hemiSky, b.hemiSky, t, new THREE.Color()).getHex(),
      hemiGround: mixHex(a.hemiGround, b.hemiGround, t, new THREE.Color()).getHex(),
      hemiIntensity: mixNum(a.hemiIntensity, b.hemiIntensity),
      fogColor: mixHex(a.fogColor, b.fogColor, t, new THREE.Color()).getHex(),
      fogDensity: mixNum(a.fogDensity, b.fogDensity),
      exposure: mixNum(a.exposure, b.exposure),
      night: mixNum(a.night, b.night),
      envIntensity: mixNum(a.envIntensity, b.envIntensity),
    };
  }

  public update(time: number, wallTime: number, dt: number, camera: THREE.Camera, focus: THREE.Vector3, renderer: THREE.WebGLRenderer, indoor: number): void {
    const key = this.sample(time);
    this.underwater = smoothstep(SEA.level + 0.15, SEA.level - 0.35, camera.position.y);
    const depth = smoothstep(SEA.level, SEA.level - SEA.depth * 0.8, camera.position.y);
    this.cloudVeil = 1 - smoothstep(0.1, 1, Math.abs(camera.position.y - CLOUD_DECK.height) / CLOUD_DECK.halfThickness);
    const el = THREE.MathUtils.degToRad(key.elevation);
    this.sunDirection.set(Math.sin(key.azimuth) * Math.cos(el), Math.sin(el), -Math.cos(key.azimuth) * Math.cos(el));
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDirection);
    u.rayleigh.value = key.rayleigh;
    u.mieCoefficient.value = key.mie;
    u.mieDirectionalG.value = 0.8;
    u.cloudCoverage.value = key.clouds;
    u.cloudDensity.value = key.cloudDensity;
    const skyExposure = 0.85 / (1 + Math.max(0, key.elevation) * 0.09);
    u.skyExposure.value = skyExposure;
    this.envSky.material.uniforms.skyExposure.value = skyExposure;
    this.cloudCover = key.clouds;
    this.night = key.night;
    this.sky.position.copy(camera.position);
    this.stars.position.copy(camera.position);
    const starMat = this.stars.material as THREE.ShaderMaterial;
    starMat.uniforms.uOpacity.value = key.night * (1 - key.clouds * 0.6) * (1 - this.underwater);
    const submerged = this.underwater > 0.5;
    this.sky.visible = !submerged;
    this.scene.background = submerged ? this.fogColor : null;
    starMat.uniforms.uTime.value = wallTime;

    const moonDir = new THREE.Vector3(-0.35, 0.42, -0.84).normalize();
    this.moon.position.copy(camera.position).addScaledVector(moonDir, 380);
    (this.moon.material as THREE.SpriteMaterial).opacity = key.night * 0.95 * (1 - this.underwater);

    const lightDir = key.elevation > -1 ? this.sunDirection : moonDir;
    this.snapToShadowTexels(focus, lightDir);
    this.sun.position.copy(focus).addScaledVector(lightDir, 70);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    this.sun.color.setHex(key.sunColor);
    const flashBoost = this.flash * 6;
    this.sun.intensity = key.sunIntensity * (1 - indoor * 0.55) + flashBoost;
    this.hemi.color.setHex(key.hemiSky);
    this.hemi.groundColor.setHex(key.hemiGround);
    this.hemi.intensity = key.hemiIntensity * (1 - indoor * 0.35) + this.flash * 2.5;
    this.fogColor.setHex(key.fogColor);
    this.fog.density = key.fogDensity * (1 - indoor * 0.8);
    this.applyWater(depth);
    this.applyCloudVeil(key.night);
    if (this.flash > 0) this.fogColor.lerp(tmpColorA.setHex(0xd8e2ff), Math.min(1, this.flash * 0.7));
    this.fog.color.copy(this.fogColor);
    this.exposure = key.exposure;
    this.envIntensity = key.envIntensity * (1 - indoor * 0.5);
    this.scene.environmentIntensity = this.envIntensity;
    this.stormDarkness = smoothstep(0.6, 1.0, key.clouds);

    this.envTimer -= dt;
    const envKey = `${key.elevation.toFixed(1)}|${key.azimuth.toFixed(2)}|${key.clouds.toFixed(2)}|${key.rayleigh.toFixed(1)}`;
    if (this.envTarget === null || (this.envTimer <= 0 && envKey !== this.lastEnvKey)) {
      this.envTimer = 0.45;
      this.lastEnvKey = envKey;
      this.regenerateEnvironment(renderer);
    }
  }

  public setPixelScale(scale: number): void {
    (this.stars.material as THREE.ShaderMaterial).uniforms.uScale.value = scale;
  }

  private snapToShadowTexels(focus: THREE.Vector3, lightDir: THREE.Vector3): void {
    const texel = (SHADOW_HALF_EXTENT * 2) / this.sun.shadow.mapSize.x;
    this.shadowRight.crossVectors(WORLD_UP, lightDir).normalize();
    this.shadowUp.crossVectors(lightDir, this.shadowRight);
    const along = focus.dot(this.shadowRight);
    const across = focus.dot(this.shadowUp);
    focus.addScaledVector(this.shadowRight, Math.round(along / texel) * texel - along);
    focus.addScaledVector(this.shadowUp, Math.round(across / texel) * texel - across);
  }

  private applyWater(depth: number): void {
    if (this.underwater <= 0) return;
    const blend = (current: THREE.Color, shallow: number, deep: number) => current.lerp(mixHex(shallow, deep, depth, waterColor), this.underwater);
    blend(this.fogColor, SHALLOW_WATER.fog, DEEP_WATER.fog);
    blend(this.sun.color, SHALLOW_WATER.sun, DEEP_WATER.sun);
    blend(this.hemi.color, SHALLOW_WATER.hemiSky, DEEP_WATER.hemiSky);
    blend(this.hemi.groundColor, SHALLOW_WATER.hemiGround, DEEP_WATER.hemiGround);
    this.sun.intensity = THREE.MathUtils.lerp(this.sun.intensity, 1.5, this.underwater);
    this.hemi.intensity = THREE.MathUtils.lerp(this.hemi.intensity, 0.85, this.underwater);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, THREE.MathUtils.lerp(SHALLOW_WATER.fogDensity, DEEP_WATER.fogDensity, depth), this.underwater);
  }

  private applyCloudVeil(night: number): void {
    if (this.cloudVeil <= 0) return;
    this.fogColor.lerp(mixHex(0xf4f6ff, 0x7a70b0, night, waterColor), this.cloudVeil);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, CLOUD_FOG_DENSITY, this.cloudVeil * this.cloudVeil);
  }

  private regenerateEnvironment(renderer: THREE.WebGLRenderer): void {
    const src = this.sky.material.uniforms;
    const dst = this.envSky.material.uniforms;
    dst.sunPosition.value.copy(src.sunPosition.value);
    dst.rayleigh.value = src.rayleigh.value;
    dst.mieCoefficient.value = src.mieCoefficient.value;
    dst.mieDirectionalG.value = src.mieDirectionalG.value;
    dst.cloudCoverage.value = src.cloudCoverage.value;
    dst.cloudDensity.value = src.cloudDensity.value;
    dst.cloudElevation.value = src.cloudElevation.value;
    const previous = this.envTarget;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    renderer.shadowMap.autoUpdate = shadowAuto;
    this.scene.environment = this.envTarget.texture;
    previous?.dispose();
  }

  public dispose(): void {
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.sky.dispose();
    this.envSky.dispose();
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    (this.moon.material as THREE.Material).dispose();
  }
}
