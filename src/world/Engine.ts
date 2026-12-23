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
import { SkyRoute } from './chapters/Sky';
import { Flora } from './Flora';
import { Formation } from './Formation';
import { Hero } from './Hero';
import { CullRegistry } from './Instancing';
import { InteractionPrompt, InteractionSystem, TouchMarker } from './Interactions';
import { CLOUD_DECK, SEA } from './Layout';
import { LightRig } from './Lights';
import { MotionLook } from './MotionLook';
import { Motes } from './Motes';
import { Particles } from './Particles';
import { PhysicsWorld } from './Physics';
import { Placement } from './Placement';
import { PostFX } from './PostFX';
import { Sea } from './Sea';
import { loadFestivalFont } from './festivalFont';
import lines from '../narration/lines.json';
import { ChapterId, STORY_DURATION, STORY_TIMES, captionAt, chapterAt } from './story';
import { Terrain } from './Terrain';
import { Textures } from './Textures';
import { smoothstep } from './util/math';

export interface EngineEvents {
  onProgress(percent: number): void;
  onReady(): void;
  onPrompt(prompt: InteractionPrompt | null): void;
  onMarkers(markers: TouchMarker[]): void;
  onFriends(count: number): void;
  onVeil(opacity: number, night: number): void;
  onCaption(caption: string | null): void;
  onChapter(id: ChapterId): void;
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

const WARM_UP_SIZE = 64;
const WARM_UP_TIMES = [0, 7, 12, 18, 24, 30, 35, 40, 44, 49, 55, 58, 63, 67, 72, 78, 87, 92, 97, 102];
const HERO_WALK_CARRY = 0.85;
const FLIGHT_SPEED_START = 4;
const FLIGHT_SPEED_FULL = 9;
const LAND_CHAPTERS = new Set<ChapterId>(['prologue', 'jungle', 'city', 'ocean', 'festival']);
const TELEPORT_DISTANCE = 6;
const ARRIVAL_COLORS = [0xffca30, 0xff7fb5, 0x4fc3ff, 0x9be15d, 0xffffff];
const ARRIVAL_DISTANCE = 7;
const MAX_PIXEL_RATIO: Record<Quality, number> = { high: 2, medium: 1.5, low: 1 };
const MIN_PIXEL_RATIO = 0.75;
const PIXEL_RATIO_STEP = 0.25;
const FPS_SAMPLE_SECONDS = 2.5;
const FPS_TOO_SLOW = 38;
const FPS_WITH_HEADROOM = 56;
const SHARPENING_ATTEMPTS = 2;
const SHADOW_REFRESH_FRAMES = 2;
const POINT_REFERENCE_HEIGHT = 900;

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
  private jungle!: Jungle;
  private formation!: Formation;
  private cosmos!: Cosmos;
  private terrain!: Terrain;
  private flora!: Flora;
  private ocean!: Ocean;
  private readonly sea = new Sea();
  private readonly lights = new LightRig();
  private readonly motionLook = new MotionLook();
  private motes!: Motes;
  private particles!: Particles;
  private atmosphere!: Atmosphere;
  private previousCamera = new THREE.Vector3();
  private cameraStep = new THREE.Vector3();
  private flight = 0;
  private lastPrompt = '';
  private lastVeil = -1;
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
  private lastCaption: string | undefined;
  private lastFlash = -1;
  private letterbox = 0;
  private pixelRatio = 1;
  private sharpestPixelRatio = 1;
  private sharpeningAttemptsLeft = SHARPENING_ATTEMPTS;
  private renderedFrames = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private previousAnchor = new THREE.Vector3();
  private anchorStep = new THREE.Vector3();
  private forward = new THREE.Vector3();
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
    this.sharpestPixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO[this.quality]);
    this.pixelRatio = this.sharpestPixelRatio;
    renderer.setPixelRatio(this.pixelRatio);
    renderer.setSize(this.mount.clientWidth, this.mount.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    this.mount.appendChild(renderer.domElement);
    this.events.onProgress(5);
    await loadFestivalFont();

    const textures = new Textures(renderer.capabilities.getMaxAnisotropy());
    this.events.onProgress(18);
    await nextFrame();

    const physics = new PhysicsWorld();
    const placement = new Placement();
    const kit = new BalloonKit(textures, this.quality === 'high');
    this.rig = new CameraRig(this.mount.clientWidth / this.mount.clientHeight, physics);
    const atmosphere = new Atmosphere(this.scene, renderer, this.quality === 'high' ? 2048 : this.quality === 'medium' ? 1024 : 0, textures.glow);
    const particles = new Particles(physics, textures.glow, this.quality);
    this.particles = particles;
    this.atmosphere = atmosphere;
    this.motes = new Motes(this.quality);
    this.scene.add(particles.group, this.motes.points);
    this.scalePointsToScreen(this.mount.clientHeight);
    const audio = new AudioEngine();
    this.formation = new Formation(physics);
    const hero = new Hero(kit, physics, this.formation);
    this.scene.add(hero.group);
    const interactions = new InteractionSystem(renderer.domElement, this.rig.camera, {
      onFirstGesture: () => audio.unlock(),
      onTouched: (point) => this.acknowledgeTouch(point),
      onFriendsChanged: (count) => this.events.onFriends(count),
    });
    this.scene.add(this.sea.group, this.lights.group);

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
      onChestOpened: () => {
        audio.narrator.tell(lines.finale.id);
        this.events.onChestOpened();
      },
    };
    this.events.onProgress(26);
    await nextFrame();

    this.prologue = new Prologue();
    this.jungle = new Jungle();
    this.cosmos = new Cosmos();
    this.ocean = new Ocean();
    this.chapters = [this.prologue, this.jungle, new City(), new SkyRoute(), this.cosmos, this.ocean, new Festival()];
    let progress = 26;
    for (const chapter of this.chapters) {
      chapter.build(this.ctx);
      this.scene.add(chapter.group);
      progress += 6;
      this.events.onProgress(progress);
      await nextFrame();
    }

    this.terrain = new Terrain(this.quality, this.culler);
    this.scene.add(this.terrain.group);
    this.events.onProgress(76);
    await nextFrame();

    this.flora = new Flora(kit, placement, physics, this.terrain.wind, this.quality, this.culler);
    this.scene.add(this.flora.group);
    this.lights.collect(this.scene);
    this.events.onProgress(86);
    await nextFrame();

    if (this.quality !== 'low') {
      this.post = new PostFX(renderer, this.scene, this.rig.camera, this.quality);
      this.post.setSize(this.mount.clientWidth, this.mount.clientHeight, this.pixelRatio);
    }
    await this.warmUp();
    this.events.onProgress(100);

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.clock.start();
    this.loop();
    this.events.onReady();
  }

  private showSurroundings(time: number): void {
    const camera = this.rig.camera.position;
    const landInSight = camera.y < CLOUD_DECK.height && !this.isFallingToSea(time, camera.y);
    this.chapters.forEach((chapter) => (chapter.group.visible = chapter.isNear(camera, time) && (landInSight || !LAND_CHAPTERS.has(chapter.id))));
    this.terrain.group.visible = landInSight;
    this.flora.group.visible = landInSight;
    this.culler.update(camera);
  }

  private isFallingToSea(time: number, height: number): boolean {
    return time >= STORY_TIMES.diveHold && time < STORY_TIMES.pearlHold && height > SEA.level;
  }

  private async warmUp(): Promise<void> {
    const { atmosphere } = this.ctx;
    const camera = this.rig.camera;
    const target = new THREE.WebGLRenderTarget(WARM_UP_SIZE, WARM_UP_SIZE, { type: THREE.HalfFloatType });
    atmosphere.update(0, 0, 0.016, camera, camera.position, this.renderer, 1);
    this.sea.update(0, camera.position, this.seaLighting());
    try {
      await this.renderer.compileAsync(this.scene, camera);
    } catch {
      this.renderer.compile(this.scene, camera);
    }
    for (let i = 0; i < WARM_UP_TIMES.length; i++) {
      const time = WARM_UP_TIMES[i];
      this.rig.snap(time);
      this.showSurroundings(time);
      atmosphere.update(time, 0, 0.016, camera, camera.position, this.renderer, 0);
      this.sea.update(0, camera.position, this.seaLighting());
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, camera);
      this.renderer.setRenderTarget(null);
      this.events.onProgress(86 + Math.round((i / WARM_UP_TIMES.length) * 13));
      await nextFrame();
    }
    target.dispose();
    this.rig.snap(0);
    this.previousCamera.copy(camera.position);
  }

  private seaLighting() {
    const { atmosphere } = this.ctx;
    return {
      fogColor: atmosphere.fog.color,
      fogDensity: atmosphere.fog.density,
      sunDirection: atmosphere.sunDirection,
      sunColor: atmosphere.sun.color,
      night: atmosphere.night,
    };
  }

  private acknowledgeTouch(point: THREE.Vector3 | null): void {
    navigator.vibrate?.(12);
    if (!point) return;
    this.ctx.particles.sparks.burst(point, 18, 2.2, new THREE.Color(0xffdf8a), 0.12, 0.7, 0.5, 1.6);
  }

  private celebrateArrival(chapter: ChapterId): void {
    this.ctx.audio.landArrival(chapter);
    const { position } = this.rig.camera;
    ARRIVAL_COLORS.forEach((color, i) => {
      const angle = (i / ARRIVAL_COLORS.length) * Math.PI * 2;
      const origin = this.forward.clone().multiplyScalar(ARRIVAL_DISTANCE).add(position);
      origin.x += Math.cos(angle) * 2;
      origin.y += Math.sin(angle) * 1.4;
      this.ctx.particles.sparks.burst(origin, 24, 2.6, new THREE.Color(color), 0.16, 1.4, 0.6, 1.1);
    });
  }

  private hushNarrator(): void {
    this.ctx.audio.narrator.silence();
    this.lastCaption = undefined;
  }

  public start(): void {
    this.playing = true;
    this.ctx.interactions.enabled = true;
  }

  public toggleMute(): boolean {
    this.ctx.audio.unlock();
    return this.ctx.audio.toggleMute();
  }

  public unlockAudio(): void {
    this.ctx?.audio.unlock();
  }

  public enableMotionLook(): Promise<void> {
    return this.motionLook.enable();
  }

  public restart(): void {
    this.time = 0;
    this.hushNarrator();
    this.ctx.hero.farewell();
    this.ctx.particles.clear();
    this.ctx.interactions.reset();
    this.chapters.forEach((c) => {
      c.reset(this.ctx);
      c.resetCrossings();
    });
    this.ctx.audio.resetTimers();
    this.lastChapter = null;
    this.rig.snap(0);
    this.playing = true;
  }

  public skipToFinale(): void {
    this.ctx.audio.unlock();
    this.hushNarrator();
    this.time = STORY_TIMES.finaleSkipTarget;
    this.ctx.particles.clear();
    this.jungle.skipPast();
    this.cosmos.skipPast();
    this.ocean.skipPast();
    this.ctx.hero.pinned = false;
    this.ctx.hero.lying = 0;
    this.ctx.hero.size = 0.3;
    this.rig.snap(this.time);
    this.settleHero();
    this.prologue.forceInflated();
    this.start();
  }

  private settleHero(): void {
    this.formation.settle(this.time, this.rig.camera, this.ctx.hero.friends);
    this.ctx.hero.placeAt(this.formation.anchor);
  }

  private resize(): void {
    const w = this.mount.clientWidth;
    const h = this.mount.clientHeight;
    this.renderer.setSize(w, h);
    this.post?.setSize(w, h, this.pixelRatio);
    this.rig.resize(w / h);
    this.scalePointsToScreen(h);
  }

  private scalePointsToScreen(height: number): void {
    const scale = this.pixelRatio * (height / POINT_REFERENCE_HEIGHT);
    this.particles.setPixelScale(scale);
    this.motes.setPixelScale(scale);
    this.atmosphere.setPixelScale(scale);
  }

  private handleVisibility(): void {
    const hidden = document.hidden;
    this.ctx.audio.setSuspendedByVisibility(hidden);
    if (!hidden) this.clock.getDelta();
  }

  private adaptQuality(dt: number): void {
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum < FPS_SAMPLE_SECONDS) return;
    const fps = this.fpsFrames / this.fpsAccum;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    if (fps < FPS_TOO_SLOW && this.pixelRatio > MIN_PIXEL_RATIO) {
      this.applyPixelRatio(Math.max(MIN_PIXEL_RATIO, this.pixelRatio - PIXEL_RATIO_STEP));
    } else if (fps > FPS_WITH_HEADROOM && this.pixelRatio < this.sharpestPixelRatio && this.sharpeningAttemptsLeft > 0) {
      this.sharpeningAttemptsLeft--;
      this.applyPixelRatio(Math.min(this.sharpestPixelRatio, this.pixelRatio + PIXEL_RATIO_STEP));
    }
  }

  private applyPixelRatio(pixelRatio: number): void {
    this.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.resize();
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

  private carryHeroInFlight(dt: number): void {
    const camera = this.rig.camera.position;
    this.cameraStep.subVectors(camera, this.previousCamera);
    this.previousCamera.copy(camera);
    const distance = this.cameraStep.length();
    if (dt <= 0 || distance > TELEPORT_DISTANCE) return;
    const speed = distance / dt;
    this.flight = THREE.MathUtils.lerp(this.flight, smoothstep(FLIGHT_SPEED_START, FLIGHT_SPEED_FULL, speed), Math.min(1, dt * 4));
    if (this.ctx.heroOverride) {
      this.ctx.hero.carryBy(this.cameraStep.multiplyScalar(this.flight));
      return;
    }
    this.anchorStep.subVectors(this.formation.anchor, this.previousAnchor);
    if (this.anchorStep.length() > TELEPORT_DISTANCE) return;
    this.ctx.hero.carryBy(this.anchorStep.multiplyScalar(Math.max(HERO_WALK_CARRY, this.flight)));
  }

  private handleWaterline(heightBefore: number): void {
    const camera = this.rig.camera.position;
    const wasAbove = heightBefore > SEA.level;
    const isAbove = camera.y > SEA.level;
    if (wasAbove === isAbove || Math.abs(camera.y - heightBefore) > TELEPORT_DISTANCE) return;
    const { audio, atmosphere, particles } = this.ctx;
    audio.splash(camera, 1.6);
    atmosphere.flash = Math.max(atmosphere.flash, 0.7);
    const foam = new THREE.Color(0xe8fbff);
    const velocity = new THREE.Vector3();
    for (let i = 0; i < 90; i++) {
      const angle = Math.random() * Math.PI * 2;
      const origin = new THREE.Vector3(camera.x + Math.cos(angle) * (1 + Math.random() * 2), SEA.level - (isAbove ? 0 : 0.8), camera.z - 2 + Math.sin(angle) * (1 + Math.random() * 2));
      velocity.set(Math.cos(angle) * 2, isAbove ? 3 + Math.random() * 3 : -4 + Math.random() * 3, Math.sin(angle) * 2);
      particles.water.emit(origin, velocity, foam, 0.1 + Math.random() * 0.2, 1.6 + Math.random(), isAbove ? 9.81 : -3.5, 1.1);
    }
  }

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

    const solarStorm = smoothstep(47, 48.5, time) * (1 - smoothstep(52.5, 54, time)) * 0.5;
    this.rig.shake = Math.max(solarStorm, this.flight * 0.35);
    this.rig.update(time, this.wallTime, dt);
    const camera = this.rig.camera;
    this.handleWaterline(this.previousCamera.y);
    this.previousAnchor.copy(this.formation.anchor);
    this.formation.update(time, dt, camera, ctx.interactions.markers, ctx.hero.friends);
    this.carryHeroInFlight(dt);
    this.motionLook.update(dt);
    this.motionLook.turn(camera);
    camera.getWorldDirection(this.forward);
    this.showSurroundings(time);

    ctx.physics.windStrength = 0.45;
    ctx.physics.gustiness = 0.3;
    ctx.physics.windDirection.set(0.3, 0, -1).normalize();
    ctx.particles.rain.intensity = 0;
    ctx.audio.setStorm(0);
    ctx.heroOverride = null;

    for (const c of this.chapters) {
      if (!c.group.visible) continue;
      c.update(time, dt, this.wallTime, ctx);
      c.updateCrossings(time, dt, this.wallTime);
    }

    const hero = ctx.hero;
    if (ctx.heroOverride) {
      if (!hero.pinned) hero.target.copy(ctx.heroOverride);
    } else if (!hero.pinned) {
      hero.target.copy(this.formation.anchor);
    }
    ctx.physics.step(dt);

    const indoor = this.prologue.indoorFactor(camera.position.z);
    ctx.atmosphere.flash = Math.max(0, ctx.atmosphere.flash - dt * 3.2);
    ctx.atmosphere.update(time, this.wallTime, dt, camera, camera.position.clone().addScaledVector(this.forward, 10), this.renderer, indoor);
    const glow = Math.max(ctx.atmosphere.night, indoor * 0.12, ctx.atmosphere.stormDarkness * 0.8);
    this.sea.update(this.wallTime, camera.position, this.seaLighting());
    hero.update(dt, this.wallTime, glow);
    this.lights.update(camera.position);
    this.terrain.update(this.wallTime, 0.7 + ctx.physics.windStrength * 0.5 + ctx.atmosphere.underwater * 0.6, ctx.atmosphere.underwater);
    ctx.physics.windAt(camera.position, this.windVec);
    ctx.particles.update(dt, camera.position, this.windVec);
    this.motes.update(dt, this.wallTime, chapter.id, ctx.atmosphere.underwater, ctx.atmosphere.cloudVeil);
    ctx.audio.setIndoor(indoor);
    ctx.audio.setSurroundings(ctx.atmosphere.underwater, this.flight);
    ctx.audio.update(dt, chapter.id, camera, this.playing);
    this.renderer.toneMappingExposure = ctx.atmosphere.exposure + ctx.atmosphere.flash * 0.6;

    const prompt = ctx.interactions.update(time, dt, this.holding);
    ctx.audio.narrator.waitForTouch(prompt?.required ? prompt.id : null);
    const promptKey = prompt ? `${prompt.required}|${prompt.text}|${prompt.progress}` : '';
    if (promptKey !== this.lastPrompt) {
      this.lastPrompt = promptKey;
      this.events.onPrompt(prompt);
    }
    this.events.onMarkers(ctx.interactions.markers);
    const veil = Math.round(ctx.atmosphere.cloudVeil * 100) / 100;
    if (veil !== this.lastVeil) {
      this.lastVeil = veil;
      this.events.onVeil(veil, ctx.atmosphere.night);
    }
    const caption = captionAt(time);
    if (this.playing && caption?.id !== this.lastCaption) {
      this.lastCaption = caption?.id;
      if (caption) ctx.audio.narrator.tell(caption.id);
      this.events.onCaption(caption?.text ?? null);
    }
    if (chapter.id !== this.lastChapter) {
      if (this.playing && chapter.id !== 'prologue') this.celebrateArrival(chapter.id);
      this.lastChapter = chapter.id;
      this.events.onChapter(chapter.id);
    }
    const flash = Math.round(ctx.atmosphere.flash * 100) / 100;
    if (flash !== this.lastFlash) {
      this.lastFlash = flash;
      this.events.onFlash(flash);
    }
    this.letterbox = THREE.MathUtils.lerp(this.letterbox, time < STORY_TIMES.chestHold && camera.aspect > 1 ? 0.055 : 0.0, Math.min(1, dt * 1.5));
    this.post?.update(this.wallTime, this.letterbox, ctx.atmosphere.night * 0.25 + ctx.atmosphere.flash * 0.5, chapter.id === 'festival' || chapter.id === 'jungle' ? 0.5 : chapter.id === 'ocean' ? 0.0 : 0.15, Math.max(0, 1 - ctx.atmosphere.night * 1.4) * (1 - ctx.atmosphere.underwater * 0.6));
  }

  private render(): void {
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = this.renderedFrames++ % SHADOW_REFRESH_FRAMES === 0;
    if (this.post) this.post.render();
    else this.renderer.render(this.scene, this.rig.camera);
  }

  public dispose(): void {
    this.disposed = true;
    this.motionLook.dispose();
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
    this.motes.dispose();
    this.ctx.kit.dispose();
    this.ctx.textures.dispose();
    this.terrain?.dispose();
    this.flora?.dispose();
    this.sea.dispose();
    this.post?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry?.dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mount) this.mount.removeChild(this.renderer.domElement);
  }
}
