import * as THREE from 'three';
import { AudioManager } from '../core/AudioManager';
import { BalloonArtObjects, BalloonInstanceSpec } from '../core/BalloonArtObjects';
import { BalloonMaterials } from '../core/BalloonMaterials';
import { GroundTextures } from '../core/GroundTextures';
import {
  createContactShadowDisc,
  createSoftSunbeam,
  createWindingRibbonGeometry,
  getPathCenterX,
  getPathYaw,
} from '../core/PathLayout';
import {
  ClickablePropInteraction,
  FountainInteraction,
  GateInteraction,
} from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

export class Scene4Fantasy extends BaseScene {
  private leftDoor!: THREE.Group;
  private rightDoor!: THREE.Group;
  private emblem!: THREE.Mesh;
  private gateLight!: THREE.PointLight;
  private clouds: THREE.Group[] = [];
  private dragon!: THREE.Group;
  private airships: THREE.Group[] = [];
  private carouselSpinner!: THREE.Group;
  private pinwheels: THREE.Group[] = [];
  private courtyardButterflies: Array<{
    group: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    angle: number;
    radius: number;
    baseY: number;
  }> = [];
  private fountainOrigin = new THREE.Vector3();
  private fountainParticles!: THREE.InstancedMesh;
  private fountainParticlePos: THREE.Vector3[] = [];
  private fountainParticleVel: THREE.Vector3[] = [];
  private fountainLight!: THREE.PointLight;
  private fountainActive = false;
  private fountainAnim = 0;
  private dummy = new THREE.Object3D();

  private crossingUnicorns: Array<{
    group: THREE.Group;
    shadow: THREE.Mesh;
    z: number;
    amp: number;
    speed: number;
    phase: number;
  }> = [];
  private carouselBoost = 0;
  private dragonBoost = 0;
  private airshipBoost = 0;
  private bouncyFantasy: Array<{ obj: THREE.Object3D; baseY: number; bounce: number }> = [];
  private gateOpen = false;
  private openProgress = 0;

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager
  ) {
    super('fantasy', art, materials);
  }

  protected build(): MicroInteraction[] {
    const interactions: MicroInteraction[] = [];
    const fantasyPalette = this.materials.palettes.fantasy;
    const vibrantPalette = [0xff595e, 0xffca3a, 0x00bbf9, 0x9b5de5, 0xffafcc, 0x00f5d4];

    const addShadow = (parent: THREE.Object3D, radius = 1.2, opacity = 0.34) => {
      parent.add(createContactShadowDisc(radius, opacity));
    };

    const addClickable = (
      id: string,
      obj: THREE.Object3D,
      hitRadius: number,
      hitY: number,
      freq: number,
      onExtra?: () => void
    ) => {
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(hitRadius, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = hitY;
      obj.add(hit);
      const entry = { obj, baseY: obj.position.y, bounce: 0 };
      this.bouncyFantasy.push(entry);
      interactions.push(
        new ClickablePropInteraction(id, 'fantasy', 24.0, 36.0, hit, this.audio, freq, () => {
          entry.bounce = 1.0;
          onExtra?.();
        })
      );
    };

    const groundTex = new GroundTextures();
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 54),
      groundTex.createMaterial('fantasy')
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(0, -0.02, -127);
    meadow.receiveShadow = true;
    this.root.add(meadow);

    // Królewska kręta ścieżka podążająca za S-curve ze złotymi krawężnikami
    const royalPath = new THREE.Mesh(
      createWindingRibbonGeometry(-100, -154, 5.6, 72, 0.02, 0),
      new THREE.MeshStandardMaterial({
        color: 0xd9bfd4,
        roughness: 0.78,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    royalPath.receiveShadow = true;
    this.root.add(royalPath);

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xf6c95b,
      roughness: 0.42,
      metalness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const leftCurb = new THREE.Mesh(
      createWindingRibbonGeometry(-100, -154, 0.34, 72, 0.045, -2.96),
      curbMat
    );
    const rightCurb = new THREE.Mesh(
      createWindingRibbonGeometry(-100, -154, 0.34, 72, 0.045, 2.96),
      curbMat
    );
    this.root.add(leftCurb, rightCurb);

    // Gęste kolorowe żywopłoty po obu stronach (|x - cx| >= 4.1)
    const hedgeSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 280; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -101 - Math.floor(i / 2) * 0.38;
      hedgeSpecs.push({
        position: new THREE.Vector3(
          getPathCenterX(z) + side * (4.1 + (i % 9) * 1.4),
          0.36 + (i % 3) * 0.28,
          z
        ),
        scale: new THREE.Vector3(0.95, 0.75, 0.95),
        color: (i % 4 === 0 ? vibrantPalette : fantasyPalette)[i % 6],
      });
    }
    this.root.add(this.art.createInstancedMesh(hedgeSpecs, this.art.roundGeom, 'classic'));

    // Bogate tło z bajkowych wzgórz o wysokim kontraście
    const hillSpecs: BalloonInstanceSpec[] = [];
    for (let z = -102; z >= -154; z -= 2.4) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        hillSpecs.push({
          position: new THREE.Vector3(cx + side * (16 + Math.abs(Math.sin(z) * 2.5)), 2.9, z),
          scale: new THREE.Vector3(2.9, 3.6, 2.9),
          color: side < 0 ? 0x9b5de5 : 0x3a0ca3,
        });
        hillSpecs.push({
          position: new THREE.Vector3(cx + side * (15 + Math.abs(Math.cos(z) * 2.2)), 6.6, z),
          scale: new THREE.Vector3(2.5, 2.8, 2.5),
          color: side < 0 ? 0xf72585 : 0x4cc9f0,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(hillSpecs, this.art.roundGeom, 'pearl'));

    // === BOGATY KRÓLEWSKI PODJAZD PRZED BRAMĄ (z = -100 .. -122) ===
    // Świetliste złote latarnie balonowe po obu stronach drogi
    const lanternSpecs: BalloonInstanceSpec[] = [];
    [-103, -108, -113, -118].forEach((lz) => {
      for (const side of [-1, 1]) {
        const lx = side * 4.8;
        const post = this.art.createBalloonHelixPillar(4.6, 0.42, [0xf6c95b, 0x9b5de5]);
        post.position.set(lx, 0, lz);
        addShadow(post, 0.72, 0.3);
        this.root.add(post);

        lanternSpecs.push({
          position: new THREE.Vector3(lx, 5.1, lz),
          scale: new THREE.Vector3(0.75, 0.85, 0.75),
          color: side < 0 ? 0xffe066 : 0xff70a6,
        });
      }
    });
    this.root.add(this.art.createInstancedMesh(lanternSpecs, this.art.roundGeom, 'glow'));

    // Dwa jednorożce witające na podjeździe przed bramą
    [
      [-5.6, -109, 0.75, 1.2],
      [5.6, -115, -0.75, 1.25],
    ].forEach(([ox, z, rot, s], idx) => {
      const u = this.art.createBalloonUnicorn(s);
      u.position.set(ox, 0, z);
      u.rotation.y = rot;
      addShadow(u, 1.4, 0.34);
      this.root.add(u);
      addClickable(`fantasy-greet-unicorn-${idx}`, u, 2.2, 1.4, 587.33 + idx * 70);
    });

    // Dwa powitalne balonowe łuki przed bramą (z = -105, -114)
    [-105, -114].forEach((z) => {
      const arch = this.art.createBalloonArchway(7.2, vibrantPalette, 'glow');
      arch.position.set(0, 0, z);
      this.root.add(arch);
    });

    // Dwie strażnicze wieże balonowe po bokach bramy z obracającymi się wiatrakami!
    [-9.4, 9.4].forEach((tx) => {
      const tower = this.art.createBalloonHelixPillar(9.2, 1.05, [0x9b5de5, 0xf6c95b, 0xff595e, 0x00bbf9]);
      tower.position.set(tx, 0, -122);
      addShadow(tower, 1.6, 0.34);
      this.root.add(tower);

      const pw = this.art.createBalloonFerrisWheel(2.8);
      pw.group.position.set(tx, 6.2, -120.5);
      this.pinwheels.push(pw.wheel);
      this.root.add(pw.group);
    });

    // Szeroka monumentalna balonowa brama (z = -122, x = 0 — film czeka na kliknięcie!)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, -122);

    const pillarSpecs: BalloonInstanceSpec[] = [];
    for (let y = 0; y < 13; y++) {
      for (const sx of [-5.2, 5.2]) {
        pillarSpecs.push({
          position: new THREE.Vector3(sx, y * 0.68 + 0.4, 0),
          scale: new THREE.Vector3(0.98, 0.98, 0.98),
          color: y % 2 === 0 ? 0xf72585 : 0x7209b7,
        });
      }
    }
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI;
      pillarSpecs.push({
        position: new THREE.Vector3(Math.cos(a) * 5.2, 8.2 + Math.sin(a) * 2.5, 0),
        scale: new THREE.Vector3(0.88, 0.88, 0.88),
        color: i % 2 === 0 ? 0xffd740 : 0x00bbf9,
      });
    }
    gateGroup.add(this.art.createInstancedMesh(pillarSpecs, this.art.roundGeom, 'glow'));

    const buildDoor = (side: number) => {
      const door = new THREE.Group();
      door.position.set(side * 4.8, 0, 0);
      const specs: BalloonInstanceSpec[] = [];
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 10; y++) {
          specs.push({
            position: new THREE.Vector3(-side * (x * 0.88 + 0.45), y * 0.78 + 0.4, 0),
            scale: new THREE.Vector3(0.88, 0.88, 0.46),
            color: (x + y) % 2 === 0 ? 0xffafcc : 0x7209b7,
          });
        }
      }
      door.add(this.art.createInstancedMesh(specs, this.art.roundGeom, 'pearl'));
      return door;
    };

    this.leftDoor = buildDoor(-1);
    this.rightDoor = buildDoor(1);
    gateGroup.add(this.leftDoor, this.rightDoor);

    this.emblem = new THREE.Mesh(
      this.art.roundGeom,
      new THREE.MeshStandardMaterial({
        color: 0xffd740,
        emissive: new THREE.Color(0xff9f00),
        emissiveIntensity: 0.75,
        metalness: 0.4,
        roughness: 0.22,
      })
    );
    this.emblem.position.set(0, 3.9, 0.68);
    this.emblem.scale.set(1.25, 1.25, 0.62);

    const emblemHit = new THREE.Mesh(
      new THREE.SphereGeometry(4.6, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.emblem.add(emblemHit);
    gateGroup.add(this.emblem);

    this.gateLight = new THREE.PointLight(0xffd97a, 0.9, 24);
    this.gateLight.position.set(0, 4.2, -3.0);
    gateGroup.add(this.gateLight);
    this.root.add(gateGroup);

    // Dwa monumentalne balonowe łuki wzdłuż królewskiej alei za bramą (r = 7.0)
    [-133, -146].forEach((z) => {
      const arch = this.art.createBalloonArchway(7.0, vibrantPalette, 'glow');
      arch.position.set(getPathCenterX(z), 0, z);
      arch.rotation.y = getPathYaw(z);
      this.root.add(arch);
    });

    // Delikatne ciepłe promienie światła padające na bajkową aleję
    [-129, -139, -149].forEach((z, idx) => {
      const beam = createSoftSunbeam(idx % 2 === 0 ? 0xffd6a5 : 0xd0b3ff, 18, 4.6, 0.036);
      beam.position.set(getPathCenterX(z) + (idx % 2 === 0 ? -1.8 : 1.8), 8.6, z);
      beam.rotation.z = idx % 2 === 0 ? 0.16 : -0.16;
      this.root.add(beam);
    });

    // === KRYSZTAŁOWA FONTANNA BALONOWA (NOWY PRZYSTANEK INTERAKTYWNY!) ===
    this.fountainOrigin.set(getPathCenterX(-139) - 4.6, 0, -139);
    const fountainGroup = new THREE.Group();
    fountainGroup.position.copy(this.fountainOrigin);

    const basinSpecs: BalloonInstanceSpec[] = [];
    for (let ring = 0; ring < 2; ring++) {
      const r = 1.9 + ring * 0.65;
      const cnt = 16 + ring * 8;
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        basinSpecs.push({
          position: new THREE.Vector3(Math.cos(a) * r, 0.45 + (1 - ring) * 0.25, Math.sin(a) * r),
          scale: new THREE.Vector3(0.55, 0.42, 0.55),
          color: (i + ring) % 2 === 0 ? 0xf6c95b : 0x00bbf9,
        });
      }
    }
    for (let y = 0; y < 5; y++) {
      basinSpecs.push({
        position: new THREE.Vector3(0, 0.8 + y * 0.65, 0),
        scale: new THREE.Vector3(0.85 - y * 0.08, 0.72, 0.85 - y * 0.08),
        color: y % 2 === 0 ? 0x00f5d4 : 0xff70a6,
      });
    }
    fountainGroup.add(this.art.createInstancedMesh(basinSpecs, this.art.roundGeom, 'glow'));
    addShadow(fountainGroup, 2.8, 0.36);

    const fountainHit = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 5.2, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    fountainHit.position.y = 2.6;
    fountainGroup.add(fountainHit);

    this.fountainLight = new THREE.PointLight(0x72efdd, 0.9, 18);
    this.fountainLight.position.set(0, 3.4, 0);
    fountainGroup.add(this.fountainLight);
    this.root.add(fountainGroup);

    // 80 unoszących się pastelowych balonów z fontanny!
    const fpSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 80; i++) {
      const p = new THREE.Vector3(this.fountainOrigin.x, 3.4, this.fountainOrigin.z);
      this.fountainParticlePos.push(p.clone());
      const a = (i / 80) * Math.PI * 2 * 5;
      const rSpd = 0.8 + Math.random() * 2.6;
      this.fountainParticleVel.push(
        new THREE.Vector3(Math.cos(a) * rSpd, 4.5 + Math.random() * 5.0, Math.sin(a) * rSpd)
      );
      fpSpecs.push({
        position: p,
        scale: new THREE.Vector3(0.32, 0.36, 0.32),
        color: vibrantPalette[i % vibrantPalette.length],
      });
    }
    this.fountainParticles = this.art.createInstancedMesh(fpSpecs, this.art.roundGeom, 'glow', true);
    this.fountainParticles.visible = false;
    this.root.add(this.fountainParticles);

    // Rój 14 bajkowych motyli krążących wokół dziedzińca
    for (let i = 0; i < 14; i++) {
      const bf = this.art.createBalloonButterfly(0.62, [
        vibrantPalette[i % vibrantPalette.length],
        0xffd740,
        0xffffff,
      ]);
      this.root.add(bf.group);
      this.courtyardButterflies.push({
        ...bf,
        angle: (i / 14) * Math.PI * 2,
        radius: 3.4 + (i % 4) * 1.4,
        baseY: 3.6 + (i % 3) * 1.35,
      });
    }

    // Dwa wielkie obracające się wiatraki/koła balonowe dla dynamiki w głębi
    [
      [10.8, -129, -0.45],
      [-10.8, -148, 0.45],
    ].forEach(([ox, z, rot]) => {
      const wheel = this.art.createBalloonFerrisWheel(4.8);
      wheel.group.position.set(getPathCenterX(z) + ox, 0, z);
      wheel.group.rotation.y = rot;
      addShadow(wheel.group, 3.6, 0.32);
      this.pinwheels.push(wheel.wheel);
      this.root.add(wheel.group);
    });

    // Bliźniacze monumentalne zamki na końcu łuku (x = ±11.5, z = -155, gdzie cx = 0!)
    const leftCastle = this.art.createBalloonCastle(1.55);
    leftCastle.position.set(-11.5, 0, -155);
    leftCastle.rotation.y = 0.25;
    addShadow(leftCastle, 6.2, 0.32);
    this.root.add(leftCastle);

    const rightCastle = this.art.createBalloonCastle(1.55);
    rightCastle.position.set(11.5, 0, -155);
    rightCastle.rotation.y = -0.25;
    addShadow(rightCastle, 6.2, 0.32);
    this.root.add(rightCastle);

    // Wysoki podniebny most balonowy łączący zamki (y >= 11.4, wysoko nad kamerą!)
    const bridgeSpecs: BalloonInstanceSpec[] = [];
    for (let x = -9; x <= 9; x += 0.72) {
      bridgeSpecs.push({
        position: new THREE.Vector3(x, 11.4 + Math.cos(x * 0.14) * 1.1, -155),
        scale: new THREE.Vector3(0.75, 0.55, 0.9),
        color: Math.abs(Math.round(x)) % 2 === 0 ? 0xffd740 : 0xff70a6,
      });
    }
    this.root.add(this.art.createInstancedMesh(bridgeSpecs, this.art.roundGeom, 'glow'));

    // Podwójna tęcza z balonów bezpiecznie ponad i obok toru lotu (zero przenikania!)
    const rainbow1 = this.art.createBalloonRainbow(15.2);
    rainbow1.position.set(0, 2.2, -156);
    this.root.add(rainbow1);

    const rainbow2 = this.art.createBalloonRainbow(10.0);
    rainbow2.position.set(getPathCenterX(-142) + 14.5, 0.5, -142);
    rainbow2.rotation.y = -Math.PI * 0.46;
    this.root.add(rainbow2);

    // Kręcąca się balonowa karuzela po lewej od zakrętu (klikalna!)
    const carousel = this.art.createBalloonCarousel(1.1);
    this.carouselSpinner = carousel.spinner;
    carousel.group.position.set(getPathCenterX(-138) - 9.8, 0, -138);
    addShadow(carousel.group, 4.4, 0.32);
    this.root.add(carousel.group);
    const carHit = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 3.8, 6.5, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    carHit.position.y = 3.2;
    carousel.group.add(carHit);
    interactions.push(
      new ClickablePropInteraction(
        'fantasy-carousel',
        'fantasy',
        24.0,
        36.0,
        carHit,
        this.audio,
        659.25,
        () => {
          this.carouselBoost = 4.0;
        }
      )
    );

    // Balonowy smok szybujący wysoko nad dziedzińcem (y = 10.6)
    this.dragon = this.art.createBalloonDragon(1.22);
    this.dragon.position.set(getPathCenterX(-137), 10.6, -137);
    this.dragon.rotation.y = 0.55;
    this.root.add(this.dragon);
    const dragHit = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.dragon.add(dragHit);
    interactions.push(
      new ClickablePropInteraction(
        'fantasy-dragon',
        'fantasy',
        24.0,
        36.0,
        dragHit,
        this.audio,
        440,
        () => {
          this.dragonBoost = 1.6;
        }
      )
    );

    // Dwa podniebne statki z balonów płynące wysoko po niebie
    [
      [6.5, 11.2, -147, -0.6],
      [-7.2, 11.6, -131, 0.6],
    ].forEach(([ox, y, z, rot], idx) => {
      const ship = this.art.createBalloonAirship(1.2);
      ship.position.set(getPathCenterX(z) + ox, y, z);
      ship.rotation.y = rot;
      this.airships.push(ship);
      this.root.add(ship);
      const shipHit = new THREE.Mesh(
        new THREE.SphereGeometry(3.5, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      shipHit.position.y = 1.2;
      ship.add(shipHit);
      interactions.push(
        new ClickablePropInteraction(
          `fantasy-airship-${idx}`,
          'fantasy',
          24.0,
          36.0,
          shipHit,
          this.audio,
          587.33 + idx * 80,
          () => {
            this.airshipBoost = 1.8;
          }
        )
      );
    });

    // === GALOPUJĄCE JEDNOROŻCE PRZEBIEGAJĄCE PRZEZ KRÓLEWSKĄ DROGĘ ===
    [
      { z: -129.0, amp: 8.2, speed: 1.0, phase: 0.2 },
      { z: -135.5, amp: 8.4, speed: 1.1, phase: 1.4 },
      { z: -145.5, amp: 8.0, speed: 0.94, phase: 3.0 },
    ].forEach((cfg, idx) => {
      const u = this.art.createBalloonUnicorn(1.05);
      const shadow = createContactShadowDisc(1.35, 0.38);
      u.add(shadow);
      this.root.add(u);
      this.crossingUnicorns.push({ group: u, shadow, ...cfg });
      addClickable(`fantasy-cross-unicorn-${idx}`, u, 2.2, 1.4, 659.25 + idx * 60);
    });

    // Rodzina 5 klikalnych jednorożców i 4 flamingów po bokach alei
    [
      [-6.0, -130, 0.7, 1.35],
      [6.4, -134, -0.8, 1.2],
      [-6.4, -145, 0.5, 1.15],
      [6.2, -149, -0.6, 1.4],
      [8.8, -141, -0.9, 1.05],
    ].forEach(([ox, z, rot, s], idx) => {
      const u = this.art.createBalloonUnicorn(s);
      u.position.set(getPathCenterX(z) + ox, 0, z);
      u.rotation.y = rot;
      addShadow(u, 1.4 * s, 0.32);
      this.root.add(u);
      addClickable(`fantasy-unicorn-${idx}`, u, 2.2, 1.4, 523.25 + idx * 55);
    });
    [
      [-5.6, -127, 0.6],
      [5.8, -131, -0.6],
      [5.4, -143, -0.5],
      [-5.8, -150, 0.7],
    ].forEach(([ox, z, rot], idx) => {
      const fl = this.art.createBalloonFlamingo(1.0);
      fl.position.set(getPathCenterX(z) + ox, 0, z);
      fl.rotation.y = rot;
      addShadow(fl, 0.76, 0.28);
      this.root.add(fl);
      addClickable(`fantasy-flamingo-${idx}`, fl, 1.5, 1.2, 783.99 + idx * 40);
    });

    // Klikalne kolorowe prezenty przy bramie i przed zamkami
    [
      [-5.5, -126, 0xf72585, 698.46],
      [5.5, -126, 0x00bbf9, 783.99],
      [-5.8, -151, 0xffd740, 880],
      [5.8, -151, 0x9b5de5, 659.25],
    ].forEach(([ox, z, col, freq], idx) => {
      const gift = this.art.createBalloonGiftBox(0.88, col, 0xffd740);
      gift.group.position.set(getPathCenterX(z) + ox, 0, z);
      addShadow(gift.group, 0.95, 0.34);
      this.root.add(gift.group);
      addClickable(`fantasy-gift-${idx}`, gift.group, 1.7, 0.8, freq);
    });

    // Chmury z balonów na niebie (y >= 10.5)
    [
      [-10, 11.2, -128],
      [10, 11.6, -134],
      [-8, 12.6, -148],
      [9, 12.0, -151],
      [-13, 10.5, -138],
      [13, 10.8, -145],
      [0, 13.4, -130],
      [0, 13.8, -154],
      [-8, 11.8, -110],
      [8, 11.4, -114],
    ].forEach(([ox, y, z]) => {
      const c = this.art.createBalloonCloud(1.35, 0xffffff);
      c.position.set(getPathCenterX(z) + ox, y, z);
      this.clouds.push(c);
      this.root.add(c);
    });

    // Królewska aleja 14 spiralnych kolumn, 28 kwiatów i 18 grzybów dopasowana do S-curve
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -125 - Math.floor(i / 2) * 4.6;
      const p = this.art.createBalloonHelixPillar(6.8, 0.72, vibrantPalette);
      p.position.set(getPathCenterX(z) + side * 8.6, 0, z);
      addShadow(p, 1.1, 0.28);
      this.root.add(p);
    }
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -124 - i * 1.18;
      const fl = this.art.createBalloonFlower(
        1.15 + (i % 3) * 0.2,
        vibrantPalette[i % vibrantPalette.length]
      ).group;
      fl.position.set(getPathCenterX(z) + side * (5.4 + (i % 4) * 1.5), 0, z);
      this.root.add(fl);
    }
    for (let m = 0; m < 18; m++) {
      const side = m % 2 === 0 ? -1 : 1;
      const z = -125 - m * 1.75;
      const shroom = this.art.createBalloonMushroom(
        1.05 + (m % 2) * 0.4,
        vibrantPalette[m % vibrantPalette.length]
      );
      shroom.position.set(getPathCenterX(z) + side * (5.2 + (m % 3) * 1.55), 0, z);
      addShadow(shroom, 0.9, 0.28);
      this.root.add(shroom);
    }

    interactions.push(
      new GateInteraction(emblemHit, this.audio, () => {
        this.gateOpen = true;
      }),
      new FountainInteraction(fountainHit, this.audio, () => {
        this.fountainActive = true;
        this.fountainAnim = 0;
        this.fountainParticles.visible = true;
      })
    );
    return interactions;
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;

    this.clouds.forEach((c, i) => {
      c.position.x += Math.sin(elapsed * 0.7 + i) * delta * 0.35;
    });

    this.carouselBoost = Math.max(0, this.carouselBoost - delta * 1.2);
    this.carouselSpinner.rotation.y += delta * (0.9 + this.carouselBoost * 1.8);
    this.pinwheels.forEach((pw, idx) => {
      pw.rotation.z += delta * (idx % 2 === 0 ? 0.85 : -0.85);
    });

    this.dragonBoost = Math.max(0, this.dragonBoost - delta * 1.2);
    this.dragon.position.x = getPathCenterX(-137) + Math.sin(elapsed * 0.9) * 6.0;
    this.dragon.position.y = 10.6 + Math.cos(elapsed * 1.6) * 0.65 + this.dragonBoost * 1.1;
    this.dragon.rotation.z = this.dragonBoost > 0 ? Math.sin(elapsed * 8) * 0.35 : 0;

    this.airshipBoost = Math.max(0, this.airshipBoost - delta * 1.1);
    this.airships.forEach((ship, i) => {
      const z = i === 0 ? -147 : -131;
      ship.position.x =
        getPathCenterX(z) + (i === 0 ? 6.5 : -6.5) + Math.sin(elapsed * 0.6 + i * 2) * (i === 0 ? -5.0 : 5.0);
      ship.position.y = (i === 0 ? 11.2 : 11.6) + Math.sin(elapsed * 1.4 + i) * 0.45 + this.airshipBoost * 0.8;
    });

    this.courtyardButterflies.forEach((bf, i) => {
      const a = bf.angle + elapsed * 1.2;
      bf.group.position.set(
        this.fountainOrigin.x + Math.cos(a) * bf.radius,
        bf.baseY + Math.sin(elapsed * 2.8 + i) * 0.75,
        this.fountainOrigin.z + Math.sin(a) * bf.radius
      );
      const w = Math.sin(elapsed * 16 + i) * 0.8;
      bf.leftWing.rotation.z = w;
      bf.rightWing.rotation.z = -w;
    });

    if (this.fountainActive) {
      this.fountainAnim += delta;
      this.fountainLight.intensity = 1.4 + Math.sin(elapsed * 8) * 0.4;
      for (let i = 0; i < this.fountainParticlePos.length; i++) {
        const age = (this.fountainAnim + i * 0.04) % 3.2;
        this.fountainParticlePos[i].set(
          this.fountainOrigin.x + this.fountainParticleVel[i].x * age * 0.85,
          3.4 + this.fountainParticleVel[i].y * age - age * age * 1.1,
          this.fountainOrigin.z + this.fountainParticleVel[i].z * age * 0.85
        );
        this.dummy.position.copy(this.fountainParticlePos[i]);
        this.dummy.scale.setScalar(0.32);
        this.dummy.updateMatrix();
        this.fountainParticles.setMatrixAt(i, this.dummy.matrix);
      }
      this.fountainParticles.instanceMatrix.needsUpdate = true;
    }

    // Galopujące jednorożce przebiegające przez królewską aleję
    this.crossingUnicorns.forEach((u) => {
      const w = Math.sin(elapsed * u.speed + u.phase);
      const v = Math.cos(elapsed * u.speed + u.phase);
      u.group.position.x = getPathCenterX(u.z) + w * u.amp;
      u.group.position.z = u.z;
      u.group.position.y = Math.abs(Math.sin(elapsed * 7.8 + u.phase)) * 0.52;
      u.shadow.position.y = 0.06 - u.group.position.y;
      u.group.rotation.y = v >= 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    this.bouncyFantasy.forEach((c) => {
      if (c.bounce > 0) {
        c.bounce = Math.max(0, c.bounce - delta * 2.2);
        c.obj.position.y = c.baseY + Math.sin(c.bounce * Math.PI) * 1.25;
        c.obj.rotation.y += delta * 4.8 * c.bounce;
      } else if (!this.crossingUnicorns.some((u) => u.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });

    if (!this.gateOpen) {
      const p = 1.05 + Math.sin(elapsed * 7) * 0.2;
      this.emblem.scale.set(p, p, 0.62);
    } else {
      this.openProgress = Math.min(1, this.openProgress + delta * 2.1);
      const eased = 1 - Math.pow(1 - this.openProgress, 3);
      this.leftDoor.rotation.y = -eased * 1.72;
      this.rightDoor.rotation.y = eased * 1.72;
      this.emblem.visible = false;
      this.gateLight.intensity = 0.7 + eased * 1.4;
    }
  }

  public reset(): void {
    this.gateOpen = false;
    this.openProgress = 0;
    this.fountainActive = false;
    this.fountainAnim = 0;
    this.carouselBoost = 0;
    this.dragonBoost = 0;
    this.airshipBoost = 0;
    if (this.fountainParticles) this.fountainParticles.visible = false;
    this.bouncyFantasy.forEach((c) => {
      c.bounce = 0;
      if (!this.crossingUnicorns.some((u) => u.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });
    if (this.leftDoor) this.leftDoor.rotation.y = 0;
    if (this.rightDoor) this.rightDoor.rotation.y = 0;
    if (this.emblem) this.emblem.visible = true;
    if (this.gateLight) this.gateLight.intensity = 0.9;
  }
}
