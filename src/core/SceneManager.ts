import * as THREE from 'three';
import { BaseScene } from '../scenes/BaseScene';
import { Scene1Birth } from '../scenes/Scene1Birth';
import { Scene2Jungle } from '../scenes/Scene2Jungle';
import { Scene3Underwater } from '../scenes/Scene3Underwater';
import { Scene4Fantasy } from '../scenes/Scene4Fantasy';
import { Scene5Finale } from '../scenes/Scene5Finale';
import { Scene6Invitation } from '../scenes/Scene6Invitation';
import { SceneId } from '../types/experience';
import { AudioManager } from './AudioManager';
import { BalloonArtObjects } from './BalloonArtObjects';
import { BalloonMaterials } from './BalloonMaterials';
import { GroundTextures } from './GroundTextures';
import { InteractionManager } from './InteractionManager';

interface AtmospherePreset {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  ambientIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
}

export class SceneManager {
  public readonly world = new THREE.Scene();
  private scenes: BaseScene[];
  private scene1: Scene1Birth;
  private ambientLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private followLight: THREE.PointLight;
  private baseCorridorFloor!: THREE.Mesh;
  private leftBank!: THREE.Mesh;
  private rightBank!: THREE.Mesh;
  private groundTextures = new GroundTextures();
  private skyDome: THREE.Mesh;
  private skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uTime: { value: number };
    uShimmer: { value: number };
  };

  private camForward = new THREE.Vector3();
  private camRight = new THREE.Vector3();
  private worldUp = new THREE.Vector3(0, 1, 0);
  private wasBirthDark = true;

  public getFlashIntensity(): number {
    return this.scene1.getFlashIntensity();
  }

  public isAssemblyHolding(): boolean {
    return this.scene1.isAssemblyHolding();
  }

  private readonly presets: Record<SceneId, AtmospherePreset> = {
    birth: {
      zenith: new THREE.Color(0x03050c),
      horizon: new THREE.Color(0x0e1529),
      fog: new THREE.Color(0x060914),
      fogDensity: 0.014,
      ambientIntensity: 0.22,
      sunColor: new THREE.Color(0xffe09c),
      sunIntensity: 1.9,
    },
    jungle: {
      zenith: new THREE.Color(0x0f4775),
      horizon: new THREE.Color(0x2f755d),
      fog: new THREE.Color(0x205744),
      fogDensity: 0.008,
      ambientIntensity: 0.28,
      sunColor: new THREE.Color(0xffeab0),
      sunIntensity: 2.15,
    },
    underwater: {
      zenith: new THREE.Color(0x01091c),
      horizon: new THREE.Color(0x052547),
      fog: new THREE.Color(0x041a38),
      fogDensity: 0.012,
      ambientIntensity: 0.25,
      sunColor: new THREE.Color(0x5ec8ff),
      sunIntensity: 1.95,
    },
    fantasy: {
      zenith: new THREE.Color(0x1b1042),
      horizon: new THREE.Color(0x6b2f6b),
      fog: new THREE.Color(0x351a4a),
      fogDensity: 0.0078,
      ambientIntensity: 0.3,
      sunColor: new THREE.Color(0xffdfa3),
      sunIntensity: 2.15,
    },
    finale: {
      zenith: new THREE.Color(0x04020d),
      horizon: new THREE.Color(0x1c0b33),
      fog: new THREE.Color(0x0a051a),
      fogDensity: 0.0068,
      ambientIntensity: 0.26,
      sunColor: new THREE.Color(0xffd87d),
      sunIntensity: 2.25,
    },
    invitation: {
      zenith: new THREE.Color(0x03040c),
      horizon: new THREE.Color(0x111530),
      fog: new THREE.Color(0x060814),
      fogDensity: 0.0105,
      ambientIntensity: 0.24,
      sunColor: new THREE.Color(0xffda7a),
      sunIntensity: 1.95,
    },
  };

  private currentFogColor = new THREE.Color(0x101629);
  private fog = new THREE.FogExp2(0x101629, 0.018);

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    audio: AudioManager,
    private readonly interactions: InteractionManager,
    isSoftwareGl = false,
    onChestOpened: () => void = () => {}
  ) {
    this.world.fog = this.fog;

    // Proceduralna kopuła nieba z gradientem i subtelnym połyskiem
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x090d1b) },
      uHorizon: { value: new THREE.Color(0x1c2540) },
      uTime: { value: 0 },
      uShimmer: { value: 0.5 },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform float uTime;
        uniform float uShimmer;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.68));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), skyMat);
    this.world.add(this.skyDome);

    this.ambientLight = new THREE.HemisphereLight(0xd4e8ff, 0x0b1020, 0.36);
    this.sunLight = new THREE.DirectionalLight(0xffebd0, 1.65);
    this.sunLight.position.set(16, 28, 16);
    if (!isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 90;
      this.sunLight.shadow.camera.left = -24;
      this.sunLight.shadow.camera.right = 24;
      this.sunLight.shadow.camera.top = 24;
      this.sunLight.shadow.camera.bottom = -24;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.05;
    }

    this.rimLight = new THREE.DirectionalLight(0xaad4ff, 0.58);
    this.rimLight.position.set(-16, 14, -20);

    // Delikatne światło prowadzące dla czytelności bez przepaleń
    this.followLight = new THREE.PointLight(0xffeec2, 0.45, 20);
    this.world.add(
      this.ambientLight,
      this.sunLight,
      this.sunLight.target,
      this.rimLight,
      this.followLight
    );

    // Głęboka baza podłogi znacznie poniżej płaszczyzn scen (zero z-fightingu / migotania)
    this.baseCorridorFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 290),
      this.groundTextures.createMaterial('birth')
    );
    this.baseCorridorFloor.rotation.x = -Math.PI / 2;
    this.baseCorridorFloor.position.set(0, -0.25, -110);
    this.baseCorridorFloor.receiveShadow = true;
    this.world.add(this.baseCorridorFloor);

    // Płynne zielono-kolorowe skarpy / wzgórza po obu stronach korytarza, odsunięte poza łuki S-curve
    const bankGeo = new THREE.CylinderGeometry(18, 22, 260, 12, 1, false, 0, Math.PI);
    const bankMatL = this.groundTextures.createMaterial('jungle');
    const bankMatR = this.groundTextures.createMaterial('fantasy');
    this.leftBank = new THREE.Mesh(bankGeo, bankMatL);
    this.leftBank.rotation.x = Math.PI / 2;
    this.leftBank.position.set(-40, -4.5, -108);
    this.rightBank = new THREE.Mesh(bankGeo, bankMatR);
    this.rightBank.rotation.x = Math.PI / 2;
    this.rightBank.rotation.y = Math.PI;
    this.rightBank.position.set(40, -4.5, -108);
    this.world.add(this.leftBank, this.rightBank);

    this.scene1 = new Scene1Birth(art, materials, audio);
    this.scenes = [
      this.scene1,
      new Scene2Jungle(art, materials, audio),
      new Scene3Underwater(art, materials, audio),
      new Scene4Fantasy(art, materials, audio),
      new Scene5Finale(art, materials, audio),
      new Scene6Invitation(art, materials, audio, onChestOpened),
    ];

    this.scenes.forEach((s) => this.world.add(s.root));
  }

  public preloadUpTo(index: number, onProgress?: (pct: number) => void): void {
    const target = Math.min(index, this.scenes.length - 1);
    for (let i = 0; i <= target; i++) {
      const created = this.scenes[i].ensureBuilt();
      created.forEach((inter) => this.interactions.register(inter));
      onProgress?.(Math.round(((i + 1) / this.scenes.length) * 100));
    }
  }

  public update(activeId: SceneId, elapsed: number, delta: number, camera: THREE.Camera): void {
    const idx = this.scenes.findIndex((s) => s.id === activeId);
    if (idx >= 0) {
      this.preloadUpTo(idx + 1);
    }

    camera.getWorldDirection(this.camForward);
    this.camRight.crossVectors(this.camForward, this.worldUp).normalize();
    this.scene1.updateGuideFollow(camera.position, this.camForward, this.camRight, elapsed);

    // Kopuła nieba oraz światła podążają za kamerą wzdłuż 220-metrowej trasy
    this.skyDome.position.copy(camera.position);
    this.skyUniforms.uTime.value = elapsed;
    this.followLight.position
      .copy(camera.position)
      .addScaledVector(this.camForward, 7.5);
    this.followLight.position.y += 2.2;

    // Skokowe wyrównanie światła kierunkowego stabilizuje mapę cieni (brak drgania krawędzi!)
    const snapX = Math.round(camera.position.x / 2) * 2;
    const snapZ = Math.round(camera.position.z / 2) * 2;
    this.sunLight.position.set(snapX + 16, 28, snapZ + 12);
    this.sunLight.target.position.set(snapX, 0, snapZ - 12);
    this.sunLight.target.updateMatrixWorld();

    const birthDark = activeId === 'birth' && !this.scene1.isBurstStarted();
    const birthDarkAssembly = activeId === 'birth' && this.scene1.isDarkAssembly();

    if (birthDark) {
      this.wasBirthDark = true;
      this.baseCorridorFloor.visible = false;
      this.leftBank.visible = false;
      this.rightBank.visible = false;
      this.skyUniforms.uZenith.value.setHex(0x000000);
      this.skyUniforms.uHorizon.value.setHex(0x000000);
      this.currentFogColor.setHex(0x000000);
      this.fog.color.setHex(0x000000);
      this.fog.density = 0.095;
      this.ambientLight.intensity = 0;
      this.sunLight.intensity = 0;
      this.rimLight.intensity = 0;
      this.followLight.intensity = 0;

      this.scenes.forEach((s, i) => {
        s.root.visible = i === 0;
        if (i === 0) s.update(elapsed, delta);
      });
      return;
    }

    if (birthDarkAssembly) {
      // Balony przylatują i przyklejają się w całkowitej czerni bez podłogi — subtelne światło tylko na balony!
      this.wasBirthDark = true;
      this.baseCorridorFloor.visible = false;
      this.leftBank.visible = false;
      this.rightBank.visible = false;
      this.skyUniforms.uZenith.value.setHex(0x000000);
      this.skyUniforms.uHorizon.value.setHex(0x000000);
      this.currentFogColor.setHex(0x000000);
      this.fog.color.setHex(0x000000);
      this.fog.density = 0.036;
      const b = Math.min(1, delta * 3.0);
      this.ambientLight.intensity = THREE.MathUtils.lerp(this.ambientLight.intensity, 0.24, b);
      this.sunLight.color.setHex(0xf4f7ff);
      this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, 1.15, b);
      this.rimLight.intensity = THREE.MathUtils.lerp(this.rimLight.intensity, 0.62, b);
      this.followLight.intensity = THREE.MathUtils.lerp(this.followLight.intensity, 0.35, b);

      this.scenes.forEach((s, i) => {
        s.root.visible = i === 0;
        if (i === 0) s.update(elapsed, delta);
      });
      return;
    }

    // Po ułożeniu kształtów: podłoga, niebo i ciepłe światło stopniowo się budzą!
    this.baseCorridorFloor.visible = true;
    this.leftBank.visible = true;
    this.rightBank.visible = true;
    const preset = activeId === 'birth' ? this.presets.jungle : this.presets[activeId];
    const awakening = this.wasBirthDark || activeId === 'birth';
    this.wasBirthDark = false;
    const blend = Math.min(1, delta * (awakening ? 0.95 : 2.6));

    this.skyUniforms.uZenith.value.lerp(preset.zenith, blend);
    this.skyUniforms.uHorizon.value.lerp(preset.horizon, blend);
    this.currentFogColor.lerp(preset.fog, blend);
    this.fog.color.copy(this.currentFogColor);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, preset.fogDensity, blend);
    this.ambientLight.intensity = THREE.MathUtils.lerp(
      this.ambientLight.intensity,
      preset.ambientIntensity,
      blend
    );
    this.sunLight.color.lerp(preset.sunColor, blend);
    this.sunLight.intensity = THREE.MathUtils.lerp(
      this.sunLight.intensity,
      preset.sunIntensity,
      blend
    );
    this.rimLight.intensity = THREE.MathUtils.lerp(this.rimLight.intensity, 0.58, blend);
    this.followLight.intensity = THREE.MathUtils.lerp(this.followLight.intensity, 0.45, blend);

    this.scenes.forEach((s, i) => {
      const near = Math.abs(i - idx) <= 1 || i === 0;
      s.root.visible = near;
      if (near) s.update(elapsed, delta);
    });
  }

  public resetAll(): void {
    this.wasBirthDark = true;
    this.scenes.forEach((s) => s.reset());
  }
}
