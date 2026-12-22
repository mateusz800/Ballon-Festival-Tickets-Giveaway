import * as THREE from 'three';
import { AudioManager } from '../core/AudioManager';
import { BalloonArtObjects, BalloonInstanceSpec } from '../core/BalloonArtObjects';
import { BalloonMaterials } from '../core/BalloonMaterials';
import { GroundTextures } from '../core/GroundTextures';
import { ClickablePropInteraction, InflateBalloonInteraction } from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

interface FlyingBalloonRecord {
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  targetScale: THREE.Vector3;
  targetMatrix: THREE.Matrix4;
  arcOffset: THREE.Vector3;
  spinAxis: THREE.Vector3;
  spinAngle: number;
  delay: number;
  duration: number;
  settled: boolean;
}

interface AssemblyMeshEntry {
  mesh: THREE.InstancedMesh;
  records: FlyingBalloonRecord[];
}

export class Scene1Birth extends BaseScene {
  public goldenRoot!: THREE.Group;
  private goldenBalloon!: THREE.Mesh;
  private goldenRibbon!: THREE.Mesh;
  private goldenGlow!: THREE.PointLight;
  private heroSpot!: THREE.SpotLight;
  private spotBeam!: THREE.Mesh;
  private valleyFloor!: THREE.Mesh;
  private valleyFloorMat!: THREE.MeshStandardMaterial;
  private pathStrip!: THREE.Mesh;
  private worldSeedGroup = new THREE.Group();
  private assemblyMeshes: AssemblyMeshEntry[] = [];
  private gifts: Array<{ group: THREE.Group; lid: THREE.Group; bounce: number }> = [];
  private confettiBalloons!: THREE.InstancedMesh;
  private confettiBase: THREE.Vector3[] = [];
  private trailSparks!: THREE.InstancedMesh;
  private trailHistory: THREE.Vector3[] = [];
  private dummy = new THREE.Object3D();
  private tmpPos = new THREE.Vector3();
  private tmpScale = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpSpinQuat = new THREE.Quaternion();
  private tmpMatrix = new THREE.Matrix4();

  private interaction!: InflateBalloonInteraction;
  private burstStarted = false;
  private burstTime = 0;
  private displayProgress = 0;
  private flashIntensity = 0;
  private prevTapCount = 0;
  private tapPulse = 0;
  private popCooldown = 0;
  private allSettled = false;

  public isBurstStarted(): boolean {
    return this.burstStarted;
  }

  public isDarkAssembly(): boolean {
    return this.burstStarted && this.burstTime < 2.7;
  }

  public isAssemblyHolding(): boolean {
    return this.burstStarted && this.burstTime < 3.8;
  }

  public getFlashIntensity(): number {
    return this.flashIntensity;
  }

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager
  ) {
    super('birth', art, materials);
  }

  protected build(): MicroInteraction[] {
    const guide = this.art.createGoldenGuideBalloon();
    this.goldenRoot = guide.root;
    this.goldenBalloon = guide.balloon;
    this.goldenRibbon = guide.ribbon;

    // Start: nienadmuchany złoty balonik leży płasko na ziemi w ciemności
    this.goldenRoot.position.set(0, 0.14, 0);
    this.goldenRoot.rotation.set(Math.PI * 0.48, 0.35, Math.PI * 0.44);
    this.goldenBalloon.scale.set(0.54, 0.24, 0.42);
    this.goldenRibbon.scale.set(1, 0.26, 1);
    this.goldenRibbon.position.y = -0.18;
    this.root.add(this.goldenRoot);

    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.goldenRoot.add(hitSphere);

    // Ciasny, chłodnobiały reflektor punktowy — widać praktycznie wyłącznie złoty balonik
    this.heroSpot = new THREE.SpotLight(0xf4f7ff, 22, 11, Math.PI / 18, 0.85, 1.8);
    this.heroSpot.position.set(0.18, 5.4, 0.9);
    this.heroSpot.target = this.goldenRoot;
    this.root.add(this.heroSpot);

    // Bardzo delikatna, neutralna poświata stożka światła z góry (bez pomarańczowej łuny)
    const beamGeom = new THREE.ConeGeometry(0.95, 5.6, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xeef3ff,
      transparent: true,
      opacity: 0.024,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.spotBeam = new THREE.Mesh(beamGeom, beamMat);
    this.spotBeam.position.set(0.09, 2.8, 0.38);
    this.spotBeam.rotation.x = -0.14;
    this.root.add(this.spotBeam);

    // Minimalne światło wypełniające tylko na sam balonik, bez rozświetlania otoczenia
    this.goldenGlow = new THREE.PointLight(0xffffff, 0.0, 4.5);
    this.goldenGlow.position.set(0, 0.45, 0.3);
    this.root.add(this.goldenGlow);

    // Podłoga niemal czarna przy baloniku -> znika podczas składania w ciemności -> wyłania się na końcu!
    const groundTex = new GroundTextures();
    this.valleyFloorMat = groundTex.createMaterial('jungle');
    this.valleyFloorMat.color.setHex(0x0c0c10);
    this.valleyFloorMat.transparent = true;
    this.valleyFloorMat.opacity = 1;
    this.valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 34),
      this.valleyFloorMat
    );
    this.valleyFloor.rotation.x = -Math.PI / 2;
    this.valleyFloor.position.set(0, -0.02, 5);
    this.valleyFloor.receiveShadow = true;
    this.root.add(this.valleyFloor);

    this.pathStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 26),
      new THREE.MeshStandardMaterial({
        color: 0x3b6e3f,
        roughness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.pathStrip.rotation.x = -Math.PI / 2;
    this.pathStrip.position.set(0, 0.025, 1);
    this.pathStrip.receiveShadow = true;
    this.pathStrip.visible = false;
    this.root.add(this.pathStrip);

    // Złoty ślad iskier za lecącym balonikiem
    const trailSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 32; i++) {
      const p = new THREE.Vector3(0, -999, 0);
      this.trailHistory.push(p.clone());
      trailSpecs.push({
        position: p,
        scale: new THREE.Vector3(0.14, 0.16, 0.14),
        color: i % 2 === 0 ? 0xffe49e : 0xffafcc,
      });
    }
    this.trailSparks = this.art.createInstancedMesh(trailSpecs, this.art.roundGeom, 'glow', true);
    this.trailSparks.visible = false;
    this.root.add(this.trailSparks);

    const palette = this.materials.palettes.jungle;

    // Gęsty amfiteatr narodzin: 38 głównych rzeźb + 20 dodatkowych krzaków/drzew w dalszym planie
    for (let i = 0; i < 38; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5.2 + (i % 5) * 1.9);
      const z = 3.0 - Math.floor(i / 2) * 1.1;
      const obj =
        i % 5 === 0
          ? this.art.createBalloonTree(0.95, palette)
          : i % 5 === 1
            ? this.art.createBalloonPalmTree(0.9, palette)
            : i % 5 === 2
              ? this.art.createBalloonHelixPillar(5.4, 0.65, palette)
              : i % 5 === 3
                ? this.art.createBalloonMushroom(1.0, palette[i % palette.length])
                : this.art.createBalloonFlower(1.05, palette[i % palette.length]).group;
      obj.position.set(x, 0, z);
      this.worldSeedGroup.add(obj);
    }
    // Dodatkowa gęsta ściana zieleni i gron balonowych wzdłuż brzegów (brak wolnych luk)
    const hedgeSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (3.6 + (i % 8) * 1.45);
      const z = 6 - Math.floor(i / 2) * 0.32;
      hedgeSpecs.push({
        position: new THREE.Vector3(x, 0.45 + (i % 3) * 0.32, z),
        scale: new THREE.Vector3(0.88, 0.72, 0.88),
        color: palette[i % palette.length],
      });
    }
    const hedges = this.art.createInstancedMesh(hedgeSpecs, this.art.roundGeom, 'classic');
    this.worldSeedGroup.add(hedges);

    // Klikalne kolorowe prezenty balonowe po bokach doliny narodzin
    const extraInteractions: MicroInteraction[] = [];
    const giftSpots: Array<[number, number, number, number]> = [
      [-4.6, -2.2, 0xff595e, 523.25],
      [4.6, -2.5, 0x00bbf9, 587.33],
      [-5.1, -8.5, 0x9b5de5, 659.25],
      [5.1, -8.8, 0x8ac926, 783.99],
    ];
    giftSpots.forEach(([x, z, col, freq], idx) => {
      const gift = this.art.createBalloonGiftBox(0.85, col, 0xf6c95b);
      gift.group.position.set(x, 0, z);
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 2.2, 2.1),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.9;
      gift.group.add(hit);
      this.worldSeedGroup.add(gift.group);
      const entry = { ...gift, bounce: 0 };
      this.gifts.push(entry);
      extraInteractions.push(
        new ClickablePropInteraction(
          `birth-gift-${idx}`,
          'birth',
          0.5,
          4.5,
          hit,
          this.audio,
          freq,
          () => {
            entry.bounce = 1.0;
          }
        )
      );
    });

    // Rozległy dywan małych balonów w dolinie (po bokach ścieżki)
    const meadowSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 220; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (3.0 + (i % 12) * 1.15);
      const z = 5 - Math.floor(i / 2) * 0.25;
      meadowSpecs.push({
        position: new THREE.Vector3(x, -0.08, z),
        scale: new THREE.Vector3(0.65, 0.38, 0.65),
        color: palette[i % palette.length],
      });
    }
    const meadow = this.art.createInstancedMesh(meadowSpecs, this.art.roundGeom, 'classic');
    this.worldSeedGroup.add(meadow);

    // Dwa monumentalne łuki powitalne do bezkolizyjnego przelotu środkiem (r = 6.4, 7.0)
    [-6.5, -11.5].forEach((z, idx) => {
      const arch = this.art.createBalloonArchway(6.4 + idx * 0.6, palette, 'pearl');
      arch.position.set(0, 0, z);
      this.worldSeedGroup.add(arch);
    });

    this.prepareFlyingAssembly();
    this.worldSeedGroup.visible = false;

    // 110 unoszących się mini-baloników po narodzinach (po bokach korytarza)
    const confSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 110; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const p = new THREE.Vector3(
        side * (3.6 + Math.random() * 9.0),
        0.6 + Math.random() * 7.8,
        3 - Math.random() * 17
      );
      this.confettiBase.push(p.clone());
      confSpecs.push({
        position: p,
        scale: new THREE.Vector3(0.34, 0.38, 0.34),
        color: palette[i % palette.length],
      });
    }
    this.confettiBalloons = this.art.createInstancedMesh(confSpecs, this.art.roundGeom, 'pearl', true);
    this.confettiBalloons.visible = false;
    this.root.add(this.confettiBalloons);

    this.root.add(this.worldSeedGroup);

    this.interaction = new InflateBalloonInteraction(hitSphere, this.audio, () => {
      this.burstStarted = true;
      this.burstTime = 0;
      this.popCooldown = 0.08;
      this.allSettled = false;
      this.flashIntensity = 0;
      this.valleyFloor.visible = false;
      this.valleyFloorMat.opacity = 0;
      this.pathStrip.visible = false;
      this.worldSeedGroup.visible = true;
      this.confettiBalloons.visible = false;
      this.trailSparks.visible = true;
      this.trailHistory.forEach((p) => p.copy(this.goldenRoot.position));
    });

    return [this.interaction, ...extraInteractions];
  }

  /** Rejestruje każdy pojedynczy balonik do animacji przylotu i przyklejania się */
  private prepareFlyingAssembly(): void {
    this.worldSeedGroup.updateMatrixWorld(true);
    const invWorld = new THREE.Matrix4();
    const worldPos = new THREE.Vector3();
    const startWorld = new THREE.Vector3();
    const arcWorld = new THREE.Vector3();
    const zeroMat = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    this.worldSeedGroup.traverse((node) => {
      if (!(node instanceof THREE.InstancedMesh)) return;
      node.frustumCulled = false;
      invWorld.copy(node.matrixWorld).invert();

      // Każda rzeźba ma własny punkt napływu zza kamery dla realistycznego grupowego ruchu
      const clusterAngle = rand() * Math.PI * 2;
      const clusterSpreadX = (rand() > 0.5 ? 1 : -1) * (4.5 + rand() * 8.5);
      const clusterHeight = 1.2 + rand() * 9.5;
      const clusterBehindZ = 6.2 + rand() * 7.8;

      const records: FlyingBalloonRecord[] = [];
      for (let i = 0; i < node.count; i++) {
        const targetMatrix = new THREE.Matrix4();
        node.getMatrixAt(i, targetMatrix);

        const targetPos = new THREE.Vector3();
        const targetQuat = new THREE.Quaternion();
        const targetScale = new THREE.Vector3();
        targetMatrix.decompose(targetPos, targetQuat, targetScale);

        worldPos.copy(targetPos).applyMatrix4(node.matrixWorld);

        // Budowanie falami od przodu i od dołu — balonik po baloniku układa się w kształty!
        const distFromFront = THREE.MathUtils.clamp((4.0 - worldPos.z) / 16.0, 0, 1);
        const sideFactor = Math.min(1, Math.abs(worldPos.x) / 14.0);
        const heightFactor = THREE.MathUtils.clamp(worldPos.y / 8.0, 0, 1);
        const delay =
          distFromFront * 1.1 +
          heightFactor * 0.9 +
          sideFactor * 0.35 +
          rand() * 0.25;

        // Wszystkie balony przylatują zza kamery (z > 5.8) z różnych stron i wysokości — omijając środek obiektywu
        const localSide = Math.sin(clusterAngle + rand() * 1.4) >= 0 ? 1 : -1;
        let sx = clusterSpreadX * 0.55 + localSide * (2.6 + rand() * 8.5);
        const sy = THREE.MathUtils.clamp(
          clusterHeight + (rand() - 0.5) * 6.5,
          -0.6,
          13.5
        );
        const sz = clusterBehindZ + rand() * 6.0;
        if (Math.abs(sx) < 2.6 && sy > 0.2 && sy < 3.4) {
          sx = (sx >= 0 ? 1 : -1) * (2.8 + rand() * 3.0);
        }
        startWorld.set(sx, sy, sz);
        const startPos = startWorld.clone().applyMatrix4(invWorld);

        // Naturalny łuk boczny + lekkie uniesienie (jak realny balonik w prądzie powietrza)
        arcWorld.set(
          (worldPos.x >= 0 ? 1 : -1) * (1.2 + rand() * 2.8),
          0.9 + rand() * 2.4,
          (rand() - 0.5) * 1.8
        );
        const arcOffset = arcWorld.clone().transformDirection(invWorld).multiplyScalar(arcWorld.length());

        const spinAxis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();

        records.push({
          startPos,
          targetPos,
          targetQuat,
          targetScale,
          targetMatrix,
          arcOffset,
          spinAxis,
          spinAngle: (rand() > 0.5 ? 1 : -1) * (1.8 + rand() * 2.6),
          delay,
          duration: 0.68 + rand() * 0.34,
          settled: false,
        });

        node.setMatrixAt(i, zeroMat);
      }

      node.instanceMatrix.needsUpdate = true;
      this.assemblyMeshes.push({ mesh: node, records });
    });
  }

  public updateGuideFollow(
    cameraPos: THREE.Vector3,
    cameraForward: THREE.Vector3,
    cameraRight: THREE.Vector3,
    elapsed: number
  ): void {
    if (!this.built || !this.burstStarted) return;

    this.goldenRibbon.rotation.z = Math.sin(elapsed * 6.5) * 0.22;
    this.goldenRibbon.rotation.x = 0.28 + Math.cos(elapsed * 5.2) * 0.14;

    // Podczas przylotu balonów zza kamery złoty balonik unosi się spokojnie przed widzem
    if (this.burstTime < 3.3) {
      this.goldenRoot.position.lerp(
        new THREE.Vector3(0, 1.95 + Math.sin(elapsed * 3.0) * 0.14, -0.4),
        0.1
      );
      this.goldenRoot.rotation.set(0, 0, Math.sin(elapsed * 2.4) * 0.08);
      this.goldenGlow.intensity = 0.45;
      this.goldenGlow.position.copy(this.goldenRoot.position);
      return;
    }

    if (cameraPos.z > -196) {
      // Szybki, płynny lot niemal idealnie na środku kadru przed kamerą
      this.goldenRoot.position
        .copy(cameraPos)
        .addScaledVector(cameraForward, 5.5)
        .addScaledVector(cameraRight, 0.14 + Math.sin(elapsed * 2.2) * 0.14);
      this.goldenRoot.position.y += 0.12 + Math.sin(elapsed * 3.4) * 0.14;
      this.goldenRoot.rotation.z = -Math.cos(elapsed * 2.2) * 0.1;
      this.goldenRoot.rotation.x = -0.14;
      this.goldenGlow.intensity = 1.1;

      for (let i = this.trailHistory.length - 1; i > 0; i--) {
        this.trailHistory[i].lerp(this.trailHistory[i - 1], 0.65);
      }
      this.trailHistory[0].copy(this.goldenRoot.position);
      this.trailHistory[0].y -= 0.25;

      for (let i = 0; i < this.trailHistory.length; i++) {
        const s = (1 - i / this.trailHistory.length) * 0.18;
        this.dummy.position.set(
          this.trailHistory[i].x + Math.sin(elapsed * 9 + i) * 0.08,
          this.trailHistory[i].y + Math.cos(elapsed * 8 + i) * 0.08,
          this.trailHistory[i].z
        );
        this.dummy.scale.setScalar(Math.max(0.01, s));
        this.dummy.updateMatrix();
        this.trailSparks.setMatrixAt(i, this.dummy.matrix);
      }
      this.trailSparks.instanceMatrix.needsUpdate = true;
    } else {
      this.trailSparks.visible = false;
      this.goldenRoot.rotation.set(0, 0, 0);
      this.goldenGlow.intensity = 1.0;
      this.goldenRoot.position.lerp(
        new THREE.Vector3(-4.0, 3.2 + Math.sin(elapsed * 2.2) * 0.16, -218.5),
        0.12
      );
    }
    this.goldenGlow.position.copy(this.goldenRoot.position);
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;
    const p = this.interaction.progress;

    if (!this.burstStarted) {
      if (this.interaction.tapCount > this.prevTapCount) {
        this.prevTapCount = this.interaction.tapCount;
        this.tapPulse = 1.0;
      }
      this.tapPulse = Math.max(0, this.tapPulse - delta * 3.8);
      this.displayProgress = THREE.MathUtils.damp(this.displayProgress, p, 6.2, delta || 0.016);
      const dp = this.displayProgress;
      const bounce = Math.sin(this.tapPulse * Math.PI) * 0.14;

      // Balonik stopniowo rośnie z płaskiego na ziemi do pełnego kształtu
      const sx = THREE.MathUtils.lerp(0.54, 1.12, dp) + bounce;
      const sy = THREE.MathUtils.lerp(0.24, 1.2, dp) + bounce * 0.85;
      const sz = THREE.MathUtils.lerp(0.42, 1.12, dp) + bounce;
      this.goldenBalloon.scale.set(sx, sy, sz);

      // Z każdym kliknięciem prostuje się i unosi coraz wyżej nad ziemię
      this.goldenRoot.rotation.set(
        THREE.MathUtils.lerp(Math.PI * 0.48, 0, dp),
        THREE.MathUtils.lerp(0.35, 0, dp),
        THREE.MathUtils.lerp(Math.PI * 0.44, 0, dp) + Math.sin(elapsed * 2.2) * 0.08 * dp
      );
      this.goldenRoot.position.set(
        0,
        THREE.MathUtils.lerp(0.14, 1.85, dp) + Math.sin(elapsed * 3.5) * 0.07 * dp + bounce * 0.35,
        0
      );

      this.goldenRibbon.scale.set(1, THREE.MathUtils.lerp(0.26, 1.0, dp), 1);
      this.goldenRibbon.position.y = THREE.MathUtils.lerp(-0.18, -0.45, dp);

      // Ciasny biały reflektor podąża za balonikiem, reszta sceny pozostaje w czerni
      this.heroSpot.angle = THREE.MathUtils.lerp(Math.PI / 18, Math.PI / 15, dp);
      this.heroSpot.intensity = THREE.MathUtils.lerp(22, 26, dp);
      this.spotBeam.position.set(0.09, THREE.MathUtils.lerp(2.8, 3.55, dp), 0.38);
      this.goldenGlow.intensity = THREE.MathUtils.lerp(0.0, 0.22, dp);
      this.goldenGlow.position.copy(this.goldenRoot.position);
    } else {
      this.burstTime += delta;
      this.flashIntensity = 0;

      // Wygaszanie białego reflektora gdy balony zaczynają budować świat w ciemności
      this.heroSpot.intensity = THREE.MathUtils.lerp(26, 0, THREE.MathUtils.clamp(this.burstTime / 0.7, 0, 1));
      if (this.spotBeam.visible) {
        const bm = this.spotBeam.material as THREE.MeshBasicMaterial;
        bm.opacity = 0.024 * (1 - THREE.MathUtils.clamp(this.burstTime / 0.6, 0, 1));
        if (bm.opacity <= 0.001) this.spotBeam.visible = false;
      }

      // Podłoga pozostaje ukryta przez całe składanie balonów w ciemności, a potem płynnie się wyłania!
      if (this.burstTime < 2.7) {
        this.valleyFloor.visible = false;
        this.pathStrip.visible = false;
        this.confettiBalloons.visible = false;
      } else {
        const floorFade = THREE.MathUtils.clamp((this.burstTime - 2.7) / 1.4, 0, 1);
        const floorEase = floorFade * floorFade * (3 - 2 * floorFade);
        this.valleyFloor.visible = true;
        this.valleyFloorMat.opacity = floorEase;
        this.valleyFloorMat.color.setRGB(
          THREE.MathUtils.lerp(0.08, 1.0, floorEase),
          THREE.MathUtils.lerp(0.08, 1.0, floorEase),
          THREE.MathUtils.lerp(0.1, 1.0, floorEase)
        );
        this.pathStrip.visible = floorEase > 0.35;
        this.confettiBalloons.visible = floorEase > 0.25;
      }

      this.goldenBalloon.scale.set(1.12, 1.2, 1.12);
      this.goldenRibbon.scale.set(1, 1, 1);
      this.goldenRibbon.position.y = -0.45;

      // Balony przylatują zza kamery w pełnej skali i sprężyście przyklejają się do sąsiednich!
      if (!this.allSettled) {
        let pending = false;
        let justLanded = false;
        for (let m = 0; m < this.assemblyMeshes.length; m++) {
          const entry = this.assemblyMeshes[m];
          let dirty = false;
          for (let i = 0; i < entry.records.length; i++) {
            const rec = entry.records[i];
            if (rec.settled) continue;
            pending = true;

            const u = (this.burstTime - rec.delay) / rec.duration;
            if (u <= 0) continue;

            dirty = true;
            if (u < 1) {
              // Szybki przelot zza kamery z realistycznym oporem powietrza i miękkim hamowaniem przed celem
              const e = 1 - Math.pow(1 - u, 3.2);
              const arc = Math.sin(u * Math.PI) * (1 - u * 0.35);
              this.tmpPos.lerpVectors(rec.startPos, rec.targetPos, e);
              this.tmpPos.addScaledVector(rec.arcOffset, arc * 0.48);

              // Subtelne kołysanie i obrót wyrównujący się tuż przed stykiem
              const wobble = Math.sin(u * Math.PI * 2.5) * 0.14 * (1 - e);
              this.tmpSpinQuat.setFromAxisAngle(rec.spinAxis, rec.spinAngle * (1 - e) + wobble);
              this.tmpQuat.copy(rec.targetQuat).multiply(this.tmpSpinQuat);

              // Pełny rozmiar fizyczny w locie (naturalna perspektywa zamiast „rośnięcia z niczego”)
              const grow = 0.94 + 0.06 * e;
              this.tmpScale.copy(rec.targetScale).multiplyScalar(grow);
              this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
              entry.mesh.setMatrixAt(i, this.tmpMatrix);
            } else if (u < 1.38) {
              // Realistyczne gumowe sprężynowanie (damped spring) w chwili przyklejenia!
              const s = (u - 1) / 0.38;
              const spring = Math.exp(-5.0 * s) * Math.sin(s * Math.PI * 3.0) * 0.18;
              const scaleXZ = 1 + spring;
              const scaleY = 1 / Math.sqrt(Math.max(0.7, scaleXZ));
              this.tmpScale.set(
                rec.targetScale.x * scaleXZ,
                rec.targetScale.y * scaleY,
                rec.targetScale.z * scaleXZ
              );
              this.tmpMatrix.compose(rec.targetPos, rec.targetQuat, this.tmpScale);
              entry.mesh.setMatrixAt(i, this.tmpMatrix);
              if (s < 0.2) justLanded = true;
            } else {
              rec.settled = true;
              entry.mesh.setMatrixAt(i, rec.targetMatrix);
            }
          }
          if (dirty) entry.mesh.instanceMatrix.needsUpdate = true;
        }
        if (justLanded && this.popCooldown <= 0 && this.burstTime < 3.2) {
          this.audio.playBubblePop();
          this.popCooldown = 0.15;
        }
        this.popCooldown = Math.max(0, this.popCooldown - delta);
        if (!pending) this.allSettled = true;
      }

      this.gifts.forEach((g) => {
        if (g.bounce > 0) {
          g.bounce = Math.max(0, g.bounce - delta * 2.2);
          g.lid.position.y = 1.15 * 0.85 + Math.sin(g.bounce * Math.PI) * 0.85;
          g.lid.rotation.z = Math.sin(g.bounce * Math.PI) * 0.35;
        }
      });

      for (let i = 0; i < this.confettiBase.length; i++) {
        const b = this.confettiBase[i];
        this.dummy.position.set(
          b.x + Math.sin(elapsed * 2.4 + i) * 0.55,
          b.y + Math.sin(elapsed * 3.0 + i) * 0.5 + Math.min(3.5, this.burstTime * 0.65),
          b.z
        );
        this.dummy.scale.setScalar(0.34);
        this.dummy.updateMatrix();
        this.confettiBalloons.setMatrixAt(i, this.dummy.matrix);
      }
      this.confettiBalloons.instanceMatrix.needsUpdate = true;
    }
  }

  public reset(): void {
    this.burstStarted = false;
    this.burstTime = 0;
    this.displayProgress = 0;
    this.flashIntensity = 0;
    this.prevTapCount = 0;
    this.tapPulse = 0;
    this.popCooldown = 0;
    this.allSettled = false;
    if (this.goldenRoot) {
      this.goldenRoot.position.set(0, 0.14, 0);
      this.goldenRoot.rotation.set(Math.PI * 0.48, 0.35, Math.PI * 0.44);
      this.goldenBalloon.scale.set(0.54, 0.24, 0.42);
      this.goldenRibbon.scale.set(1, 0.26, 1);
      this.goldenRibbon.position.y = -0.18;
    }
    if (this.heroSpot) {
      this.heroSpot.intensity = 22;
      this.heroSpot.angle = Math.PI / 18;
    }
    if (this.spotBeam) {
      this.spotBeam.visible = true;
      (this.spotBeam.material as THREE.MeshBasicMaterial).opacity = 0.024;
      this.spotBeam.position.set(0.09, 2.8, 0.38);
    }
    if (this.valleyFloor) this.valleyFloor.visible = true;
    if (this.valleyFloorMat) {
      this.valleyFloorMat.color.setHex(0x0c0c10);
      this.valleyFloorMat.transparent = true;
      this.valleyFloorMat.opacity = 1;
    }
    if (this.pathStrip) this.pathStrip.visible = false;
    this.gifts.forEach((g) => {
      g.bounce = 0;
      g.lid.position.y = 1.15 * 0.85;
      g.lid.rotation.z = 0;
    });
    if (this.confettiBalloons) this.confettiBalloons.visible = false;
    if (this.trailSparks) this.trailSparks.visible = false;

    const zeroMat = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    this.assemblyMeshes.forEach((entry) => {
      for (let i = 0; i < entry.records.length; i++) {
        entry.records[i].settled = false;
        entry.mesh.setMatrixAt(i, zeroMat);
      }
      entry.mesh.instanceMatrix.needsUpdate = true;
    });
    this.worldSeedGroup.visible = false;
  }
}
