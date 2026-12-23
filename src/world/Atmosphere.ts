import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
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
  underwater: number;
}

const KEYS: AtmoKey[] = [
  { t: 0, elevation: -9, azimuth: 0.4, rayleigh: 0.6, mie: 0.004, clouds: 0.25, cloudDensity: 0.3, sunColor: 0x9db6ff, sunIntensity: 0.65, hemiSky: 0x2b3d6b, hemiGround: 0x0a0c12, hemiIntensity: 0.5, fogColor: 0x0a1224, fogDensity: 0.012, exposure: 1.05, night: 1, envIntensity: 0.35, underwater: 0 },
  { t: 8.6, elevation: -6, azimuth: 0.35, rayleigh: 1.2, mie: 0.006, clouds: 0.25, cloudDensity: 0.3, sunColor: 0xb7b0ff, sunIntensity: 0.7, hemiSky: 0x4a4a7a, hemiGround: 0x16121a, hemiIntensity: 0.5, fogColor: 0x2a2540, fogDensity: 0.011, exposure: 1.0, night: 0.75, envIntensity: 0.45, underwater: 0 },
  { t: 10.6, elevation: 3, azimuth: 0.32, rayleigh: 2.6, mie: 0.011, clouds: 0.3, cloudDensity: 0.35, sunColor: 0xffa66e, sunIntensity: 2.2, hemiSky: 0xffd0b0, hemiGround: 0x2f3a22, hemiIntensity: 0.65, fogColor: 0xe4b394, fogDensity: 0.0075, exposure: 0.95, night: 0, envIntensity: 0.85, underwater: 0 },
  { t: 17, elevation: 14, azimuth: 0.4, rayleigh: 1.8, mie: 0.007, clouds: 0.28, cloudDensity: 0.32, sunColor: 0xffe0b0, sunIntensity: 3.0, hemiSky: 0xe0f0cc, hemiGround: 0x2c4a22, hemiIntensity: 0.7, fogColor: 0xd2dfbe, fogDensity: 0.0058, exposure: 0.98, night: 0, envIntensity: 1, underwater: 0 },
  { t: 22.5, elevation: 42, azimuth: 0.6, rayleigh: 1.0, mie: 0.004, clouds: 0.22, cloudDensity: 0.28, sunColor: 0xfff3dc, sunIntensity: 3.4, hemiSky: 0xd2e4ff, hemiGround: 0x6a6458, hemiIntensity: 0.72, fogColor: 0xdbe3ec, fogDensity: 0.0045, exposure: 1.0, night: 0, envIntensity: 1, underwater: 0 },
  { t: 32.4, elevation: 34, azimuth: -0.3, rayleigh: 1.2, mie: 0.005, clouds: 0.3, cloudDensity: 0.3, sunColor: 0xffecd0, sunIntensity: 3.2, hemiSky: 0xc4dcff, hemiGround: 0x5a5a50, hemiIntensity: 0.7, fogColor: 0xcad8e6, fogDensity: 0.005, exposure: 1.0, night: 0, envIntensity: 1, underwater: 0 },
  { t: 34.2, elevation: 48, azimuth: -0.2, rayleigh: 1.2, mie: 0.005, clouds: 0.3, cloudDensity: 0.3, sunColor: 0x9fe6ff, sunIntensity: 2.4, hemiSky: 0x66d2ff, hemiGround: 0x06303e, hemiIntensity: 1.0, fogColor: 0x0d5d78, fogDensity: 0.026, exposure: 1.08, night: 0, envIntensity: 0.65, underwater: 1 },
  { t: 43.6, elevation: 48, azimuth: 0.1, rayleigh: 1.2, mie: 0.005, clouds: 0.3, cloudDensity: 0.3, sunColor: 0x8fdcff, sunIntensity: 2.2, hemiSky: 0x58c4f4, hemiGround: 0x062a38, hemiIntensity: 0.95, fogColor: 0x0a4f68, fogDensity: 0.028, exposure: 1.08, night: 0, envIntensity: 0.6, underwater: 1 },
  { t: 45.6, elevation: -11, azimuth: 0.2, rayleigh: 0.5, mie: 0.003, clouds: 0.0, cloudDensity: 0.1, sunColor: 0xc0b0ff, sunIntensity: 1.0, hemiSky: 0x4a3a9a, hemiGround: 0x0c0a1e, hemiIntensity: 0.6, fogColor: 0x110b2c, fogDensity: 0.0065, exposure: 1.12, night: 1, envIntensity: 0.4, underwater: 0 },
  { t: 55.4, elevation: -11, azimuth: 0.6, rayleigh: 0.5, mie: 0.003, clouds: 0.0, cloudDensity: 0.1, sunColor: 0xc0b0ff, sunIntensity: 1.0, hemiSky: 0x4a3a9a, hemiGround: 0x0c0a1e, hemiIntensity: 0.6, fogColor: 0x110b2c, fogDensity: 0.0065, exposure: 1.12, night: 1, envIntensity: 0.4, underwater: 0 },
  { t: 58, elevation: -2.5, azimuth: 0.9, rayleigh: 3.0, mie: 0.012, clouds: 0.3, cloudDensity: 0.35, sunColor: 0xff9a6a, sunIntensity: 0.6, hemiSky: 0x6a5aa8, hemiGround: 0x1a1426, hemiIntensity: 0.5, fogColor: 0x3a2c54, fogDensity: 0.008, exposure: 1.05, night: 0.45, envIntensity: 0.55, underwater: 0 },
  { t: 63, elevation: -4.5, azimuth: 0.9, rayleigh: 2.2, mie: 0.01, clouds: 0.28, cloudDensity: 0.33, sunColor: 0xffa070, sunIntensity: 0.45, hemiSky: 0x47457e, hemiGround: 0x15121c, hemiIntensity: 0.42, fogColor: 0x2b2442, fogDensity: 0.0085, exposure: 1.06, night: 0.7, envIntensity: 0.45, underwater: 0 },
  { t: 69, elevation: -6, azimuth: 0.9, rayleigh: 1.4, mie: 0.008, clouds: 0.25, cloudDensity: 0.3, sunColor: 0xa9b8ff, sunIntensity: 0.4, hemiSky: 0x343a6e, hemiGround: 0x101018, hemiIntensity: 0.38, fogColor: 0x1b1a33, fogDensity: 0.009, exposure: 1.08, night: 0.85, envIntensity: 0.4, underwater: 0 },
];

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();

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

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadowSize: number, glow: THREE.Texture) {
    [this.sky, this.envSky].forEach((sky) => {
      const mat = sky.material;
      mat.uniforms.skyExposure = { value: 0.3 };
      mat.fragmentShader = 'uniform float skyExposure;\n' + mat.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * skyExposure, 1.0 );');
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
      cam.left = -32;
      cam.right = 32;
      cam.top = 32;
      cam.bottom = -32;
      this.sun.shadow.bias = -0.00025;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 3;
    }
    scene.add(this.sun, this.sun.target, this.hemi);

    const random = createRandom(5);
    const starCount = 2200;
    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const u = random();
      const v = random() * 0.92 + 0.08;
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
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        attribute float size;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vTwinkle = 0.65 + 0.35 * sin(uTime * (1.5 + fract(position.x * 0.13) * 3.0) + position.z);
          gl_PointSize = size * 1.6;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), a * uOpacity * vTwinkle);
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
      underwater: mixNum(a.underwater, b.underwater),
    };
  }

  public update(time: number, wallTime: number, dt: number, camera: THREE.Camera, focus: THREE.Vector3, renderer: THREE.WebGLRenderer, indoor: number): void {
    const key = this.sample(time);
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
    starMat.uniforms.uOpacity.value = key.night * (1 - key.clouds * 0.6) * (1 - key.underwater);
    this.underwater = key.underwater;
    const submerged = key.underwater > 0.5;
    this.sky.visible = !submerged;
    this.scene.background = submerged ? this.fogColor : null;
    starMat.uniforms.uTime.value = wallTime;

    const moonDir = new THREE.Vector3(-0.35, 0.42, -0.84).normalize();
    this.moon.position.copy(camera.position).addScaledVector(moonDir, 380);
    (this.moon.material as THREE.SpriteMaterial).opacity = key.night * 0.95 * (1 - key.underwater);

    const lightDir = key.elevation > -1 ? this.sunDirection : moonDir;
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
    if (this.flash > 0) this.fogColor.lerp(tmpColorA.setHex(0xd8e2ff), Math.min(1, this.flash * 0.7));
    this.fog.color.copy(this.fogColor);
    this.fog.density = key.fogDensity * (1 - indoor * 0.8);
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
