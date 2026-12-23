import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Quality } from './Context';

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.035 },
    uAberration: { value: 0.0012 },
    uLetterbox: { value: 0 },
    uAspect: { value: 1 },
    uWarmth: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform float uLetterbox;
    uniform float uAspect;
    uniform float uWarmth;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center * vec2(uAspect, 1.0));
      vec2 offset = center * uAberration * (0.4 + dist * 2.0);
      vec3 color;
      color.r = texture2D(tDiffuse, vUv + offset).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - offset).b;
      color = mix(color, color * vec3(1.04, 1.0, 0.94), uWarmth);
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luma), color, 1.06);
      color = color * color * (3.0 - 2.0 * color) * 0.18 + color * 0.82;
      float vig = smoothstep(0.95, 0.25, dist);
      color *= mix(1.0 - uVignette, 1.0, vig);
      float grain = (hash(vUv * vec2(1920.0, 1080.0) + fract(uTime * 7.13)) - 0.5) * uGrain;
      color += grain * (1.0 - luma * 0.6);
      float bar = step(vUv.y, uLetterbox) + step(1.0 - uLetterbox, vUv.y);
      color = mix(color, vec3(0.0), bar);
      gl_FragColor = vec4(color, 1.0);
    }`,
};

export class PostFX {
  public readonly composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private finish: ShaderPass;
  private aa: SMAAPass | FXAAPass | null = null;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, quality: Quality) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'high' ? 4 : 0 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FinishShader);
    this.composer.addPass(this.finish);
    if (quality === 'medium') {
      this.aa = new FXAAPass();
      this.composer.addPass(this.aa);
    } else if (quality === 'high') {
      this.aa = new SMAAPass();
      this.composer.addPass(this.aa);
    }
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.finish.uniforms.uAspect.value = width / height;
  }

  public update(time: number, letterbox: number, bloomBoost: number, warmth: number, daylight: number): void {
    this.finish.uniforms.uTime.value = time;
    this.finish.uniforms.uLetterbox.value = letterbox;
    this.finish.uniforms.uWarmth.value = warmth;
    this.bloom.strength = 0.16 + (1 - daylight) * 0.16 + bloomBoost;
    this.bloom.threshold = 0.85 + daylight * 1.6;
    this.bloom.radius = 0.35 + (1 - daylight) * 0.2;
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.composer.dispose();
  }
}
