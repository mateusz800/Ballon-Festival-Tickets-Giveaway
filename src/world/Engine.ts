import * as THREE from 'three';
import { Atmosphere } from './Atmosphere';
import { AudioEngine } from './Audio';
import { BalloonKit } from './Balloons';
import { CameraRig } from './CameraRig';
import { Chapter, Quality, WorldContext } from './Context';
import { City } from './chapters/City';
import { Cosmos } from './chapters/Cosmos';
import { Festival } from './chapters/Festival';
import { Jungle } from './chapters/Jungle';
import { Ocean } from './chapters/Ocean';
import { Prologue } from './chapters/Prologue';
import { Flora } from './Flora';
import { Hero } from './Hero';
import { CullRegistry } from './Instancing';
import { InteractionSystem } from './Interactions';
import { Particles } from './Particles';
import { PhysicsWorld } from './Physics';
import { Placement } from './Placement';
import { PostFX } from './PostFX';
import { ChapterId, STORY_DURATION, STORY_TIMES, captionAt, chapterAt } from './story';
import { Terrain } from './Terrain';
import { Textures } from './Textures';
import { smoothstep } from './util/math';

export interface EngineEvents {
  onProgress(percent: number): void;
  onReady(): void;
  onHint(hint: string | null): void;
  onCaption(caption: string | null): void;
  onChapter(id: ChapterId, title: string | null): void;
  onFlash(intensity: number): void;
  onChestOpened(): void;
}

function detectGpu(): { supported: boolean; software: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return { supported: false, software: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, software: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name) };
  } catch {
    return { supported: false, software: true };
  }
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

export class Engine {
  public static isSupported(): boolean {
    return detectGpu().supported;
  }

  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private rig!: CameraRig;
  private post: PostFX | null = null;
  private ctx!: WorldContext;
  private chapters: Chapter[] = [];
  private prologue!: Prologue;
  private cosmos!: Cosmos;
  private terrain!: Terrain;
  private flora!: Flora;
  private quality: Quality = 'high';
  private culler = new CullRegistry();
  private time = 0;
  private wallTime = 0;
  private playing = false;
  private holding = false;
  private disposed = false;
  private frame = 0;
  private clock = new THREE.Clock();
  private lastChapter: ChapterId | null = null;
  private lastCaption: string | null = null;
  private lastHint: string | null = null;
  private lastFlash = -1;
  private letterbox = 0;
  private pixelRatio = 1;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private anchor = new THREE.Vector3();
  private forward = new THREE.Vector3();
  private right = new THREE.Vector3();
  private windVec = new THREE.Vector3();
  private readonly onResize = () => this.resize();
  private readonly onVisibility = () => this.handleVisibility();

  constructor(private readonly mount: HTMLElement, private readonly events: EngineEvents) {}

  public async init(): Promise<void> {
    const gpu = detectGpu();
    const coarse = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600;
    this.quality = gpu.software ? 'low' : coarse ? 'medium' : 'high';
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = this.quality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pixelRatio = this.quality === 'high' ? Math.min(window.devicePixelRatio, 1.75) : this.quality === 'medium' ? Math.min(window.devicePixelRatio, 1.5) : 1;
    renderer.setPixelRatio(this.pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    this.mount.appendChild(renderer.domElement);
    this.events.onProgress(5);
    await nextFrame();

    const textures = new Textures(renderer.capabilities.getMaxAnisotropy());
    this.events.onProgress(18);
    await nextFrame();

    const physics = new PhysicsWorld();
    const placement = new Placement();
    const kit = new BalloonKit(textures, this.quality === 'high');
    this.rig = new CameraRig(window.innerWidth / window.innerHeight, physics);
    const atmosphere = new Atmosphere(this.scene, renderer, this.quality === 'high' ? 2048 : this.quality === 'medium' ? 1024 : 0, textures.glow);
    const particles = new Particles(physics, textures.glow, this.quality);
    particles.setPixelScale(this.pixelRatio * (window.innerHeight / 900));
    this.scene.add(particles.group);
    const audio = new AudioEngine();
    const hero = new Hero(kit, physics);
    this.scene.add(hero.group);
    const interactions = new InteractionSystem(renderer.domElement, this.rig.camera, () => audio.unlock());

    this.ctx = {
      scene: this.scene,
      camera: this.rig.camera,
      kit,
      textures,
      physics,
      placement,
      particles,
      audio,
      interactions,
      hero,
      atmosphere,
      quality: this.quality,
      culler: this.culler,
      heroOverride: null,
      onChestOpened: () => this.events.onChestOpened(),
    };
    this.events.onProgress(26);
    await nextFrame();

    this.prologue = new Prologue();
    this.cosmos = new Cosmos();
    this.chapters = [this.prologue, new Jungle(), new City(), new Ocean(), this.cosmos, new Festival()];
    let progress = 26;
    for (const chapter of this.chapters) {
      chapter.build(this.ctx);
      this.scene.add(chapter.group);
      progress += 7;
      this.events.onProgress(progress);
      await nextFrame();
    }

    this.terrain = new Terrain(this.quality, this.culler);
    this.scene.add(this.terrain.group);
    this.events.onProgress(80);
    await nextFrame();

    this.flora = new Flora(kit, placement, physics, this.terrain.wind, this.quality, this.culler);
    this.scene.add(this.flora.group);
    this.events.onProgress(90);
    await nextFrame();

    if (this.quality !== 'low') {
      this.post = new PostFX(renderer, this.scene, this.rig.camera, this.quality);
      this.post.setSize(window.innerWidth, window.innerHeight, this.pixelRatio);
    }
    atmosphere.update(0, 0, 0.016, this.rig.camera, this.rig.camera.position, renderer, 1);
    this.rig.snap(0);
    try {
      await renderer.compileAsync(this.scene, this.rig.camera);
    } catch {
      renderer.compile(this.scene, this.rig.camera);
    }
    this.events.onProgress(100);

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.clock.start();
    this.loop();
    this.events.onReady();
  }

  public start(): void {
    this.playing = true;
  }

  public toggleMute(): boolean {
    this.ctx.audio.unlock();
    return this.ctx.audio.toggleMute();
  }

  public unlockAudio(): void {
    this.ctx?.audio.unlock();
  }

  public restart(): void {
    this.time = 0;
    this.ctx.particles.clear();
    this.ctx.interactions.reset();
    this.chapters.forEach((c) => c.reset(this.ctx));
    this.ctx.audio.resetTimers();
    this.lastChapter = null;
    this.rig.snap(0);
    this.playing = true;
  }

  public skipToFinale(): void {
    this.ctx.audio.unlock();
    this.time = STORY_TIMES.finaleSkipTarget;
    this.ctx.particles.clear();
    this.cosmos.skipPast();
    this.ctx.hero.pinned = false;
    this.ctx.hero.lying = 0;
    this.ctx.hero.size = 0.3;
    this.rig.snap(this.time);
    this.computeAnchor();
    this.ctx.hero.placeAt(this.anchor);
    this.prologue.forceInflated();
    this.playing = true;
  }

  private computeAnchor(): void {
    const cam = this.rig.camera;
    cam.getWorldDirection(this.forward);
    this.right.crossVectors(this.forward, cam.up).normalize();
    this.anchor.copy(cam.position).addScaledVector(this.forward, 3.0).addScaledVector(this.right, 0.85);
    this.anchor.y += -0.25;
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.post?.setSize(w, h, this.pixelRatio);
    this.rig.resize(w / h);
    this.ctx.particles.setPixelScale(this.pixelRatio * (h / 900));
  }

  private handleVisibility(): void {
    const hidden = document.hidden;
    this.ctx.audio.setSuspendedByVisibility(hidden);
    if (!hidden) this.clock.getDelta();
  }

  private adaptQuality(dt: number): void {
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum < 2.5) return;
    const fps = this.fpsFrames / this.fpsAccum;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    if (fps < 38 && this.pixelRatio > 0.75) {
      this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.resize();
    }
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    this.wallTime += dt;
    this.adaptQuality(dt);
    this.step(dt);
    this.render();
  };

  private step(dt: number): void {
    const ctx = this.ctx;
    if (this.playing) {
      const block = ctx.interactions.blockingTime(this.time);
      if (block !== null && this.time >= block) {
        this.time = block;
        this.holding = true;
      } else {
        this.holding = false;
        this.time = Math.min(STORY_DURATION, this.time + dt);
      }
    }
    const time = this.time;
    const chapter = chapterAt(time);

    this.rig.shake = smoothstep(46, 47.5, time) * (1 - smoothstep(51.5, 53, time)) * 0.5;
    this.rig.update(time, this.wallTime, dt);
    const camera = this.rig.camera;
    camera.getWorldDirection(this.forward);
    this.culler.update(camera.position);

    ctx.physics.windStrength = 0.45;
    ctx.physics.gustiness = 0.3;
    ctx.physics.windDirection.set(0.3, 0, -1).normalize();
    ctx.particles.rain.intensity = 0;
    ctx.audio.setStorm(0);
    ctx.heroOverride = null;

    for (const c of this.chapters) {
      const near = c.isNear(camera.position.z);
      c.group.visible = near;
      if (near) c.update(time, dt, this.wallTime, ctx);
    }

    const hero = ctx.hero;
    if (ctx.heroOverride) {
      if (!hero.pinned) hero.target.copy(ctx.heroOverride);
    } else if (!hero.pinned) {
      this.computeAnchor();
      hero.target.copy(this.anchor);
    }
    ctx.physics.step(dt);

    const indoor = this.prologue.indoorFactor(camera.position.z);
    ctx.atmosphere.flash = Math.max(0, ctx.atmosphere.flash - dt * 3.2);
    ctx.atmosphere.update(time, this.wallTime, dt, camera, camera.position.clone().addScaledVector(this.forward, 10), this.renderer, indoor);
    const glow = Math.max(ctx.atmosphere.night, indoor * 0.6, ctx.atmosphere.stormDarkness * 0.8);
    hero.update(dt, this.wallTime, glow);
    this.terrain.update(this.wallTime, 0.7 + ctx.physics.windStrength * 0.5 + ctx.atmosphere.underwater * 0.6, ctx.atmosphere.underwater);
    ctx.physics.windAt(camera.position, this.windVec);
    ctx.particles.update(dt, camera.position, this.windVec);
    ctx.audio.setIndoor(indoor);
    ctx.audio.update(dt, chapter.id, camera, this.playing);
    this.renderer.toneMappingExposure = ctx.atmosphere.exposure + ctx.atmosphere.flash * 0.6;

    const hint = ctx.interactions.update(time, dt, this.holding);
    if (hint !== this.lastHint) {
      this.lastHint = hint;
      this.events.onHint(hint);
    }
    const caption = captionAt(time);
    if (caption !== this.lastCaption) {
      this.lastCaption = caption;
      this.events.onCaption(caption);
    }
    if (chapter.id !== this.lastChapter) {
      this.lastChapter = chapter.id;
      this.events.onChapter(chapter.id, chapter.title);
    }
    const flash = Math.round(ctx.atmosphere.flash * 100) / 100;
    if (flash !== this.lastFlash) {
      this.lastFlash = flash;
      this.events.onFlash(flash);
    }
    this.letterbox = THREE.MathUtils.lerp(this.letterbox, time < STORY_TIMES.chestHold ? 0.055 : 0.0, Math.min(1, dt * 1.5));
    this.post?.update(this.wallTime, this.letterbox, ctx.atmosphere.night * 0.25 + ctx.atmosphere.flash * 0.5, chapter.id === 'festival' || chapter.id === 'jungle' ? 0.5 : chapter.id === 'ocean' ? 0.0 : 0.15, Math.max(0, 1 - ctx.atmosphere.night * 1.4 - indoor) * (1 - ctx.atmosphere.underwater * 0.6));
  }

  private render(): void {
    if (this.post) this.post.render();
    else this.renderer.render(this.scene, this.rig.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (!this.ctx) {
      this.renderer?.dispose();
      return;
    }
    this.ctx.interactions.dispose();
    this.ctx.audio.dispose();
    this.ctx.atmosphere.dispose();
    this.ctx.particles.dispose();
    this.ctx.kit.dispose();
    this.ctx.textures.dispose();
    this.terrain?.dispose();
    this.flora?.dispose();
    this.post?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry?.dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mount) this.mount.removeChild(this.renderer.domElement);
  }
}
