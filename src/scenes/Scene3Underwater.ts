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
  OctopusSurprise,
  UnderwaterRippleInteraction,
  WhaleAwakenInteraction,
} from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

export class Scene3Underwater extends BaseScene {
  private whale!: THREE.Group;
  private whaleBaseX = 0;
  private whaleCalf!: THREE.Group;
  private mantas: Array<{ group: THREE.Group; z: number; baseY: number }> = [];
  private sharks: Array<{ group: THREE.Group; baseX: number; z: number }> = [];
  private turtles: Array<{ group: THREE.Group; baseY: number }> = [];
  private crossingFishSchool: Array<{
    group: THREE.Group;
    z: number;
    y: number;
    amp: number;
    speed: number;
    phase: number;
  }> = [];
  private crossingTurtle!: THREE.Group;
  private crossingShark!: THREE.Group;
  private crossingCrab!: THREE.Group;
  private octopus!: { group: THREE.Group; tentacles: THREE.Group[] };
  private jellyfish: THREE.Group[] = [];
  private fishes: Array<{ mesh: THREE.Group; baseX: number; baseY: number; baseZ: number }> = [];
  private corals: THREE.Group[] = [];
  private kelps: THREE.Group[] = [];
  private bouncySea: Array<{ obj: THREE.Object3D; baseY: number; bounce: number }> = [];
  private bubbles!: THREE.InstancedMesh;
  private bubbleOrigins: THREE.Vector3[] = [];
  private dummy = new THREE.Object3D();
  private rippleBoost = 0;
  private octoBoost = 0;

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager
  ) {
    super('underwater', art, materials);
  }

  protected build(): MicroInteraction[] {
    const interactions: MicroInteraction[] = [];

    const addShadow = (parent: THREE.Object3D, radius = 0.9, opacity = 0.25) => {
      parent.add(createContactShadowDisc(radius, opacity));
    };

    const addSeaClickable = (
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
      this.bouncySea.push(entry);
      interactions.push(
        new ClickablePropInteraction(id, 'underwater', 13.6, 24.6, hit, this.audio, freq, () => {
          entry.bounce = 1.0;
          onExtra?.();
        })
      );
    };

    const groundTex = new GroundTextures();
    const seabed = new THREE.Mesh(
      new THREE.PlaneGeometry(116, 46),
      groundTex.createMaterial('underwater')
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.set(0, -0.02, -77);
    seabed.receiveShadow = true;
    this.root.add(seabed);

    // Piaszczysty podwodny kanion wijący się dokładnie pod zakrętami S-curve
    const sandChannel = new THREE.Mesh(
      createWindingRibbonGeometry(-54, -100, 6.2, 64, 0.025, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0e4466,
        roughness: 0.85,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    sandChannel.receiveShadow = true;
    this.root.add(sandChannel);

    // Gęste pagórki rafowe i ściany kanionu podwodnego dopasowane do S-curve
    const canyonSpecs: BalloonInstanceSpec[] = [];
    for (let z = -54; z >= -100; z -= 2.2) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        canyonSpecs.push({
          position: new THREE.Vector3(cx + side * (14.2 + Math.abs(Math.sin(z) * 2.5)), 2.8, z),
          scale: new THREE.Vector3(2.9, 3.8, 2.9),
          color: side < 0 ? 0x0b4f8a : 0x2e1f6b,
        });
        canyonSpecs.push({
          position: new THREE.Vector3(cx + side * (15.4 + Math.abs(Math.cos(z) * 2)), 6.6, z),
          scale: new THREE.Vector3(2.5, 2.8, 2.5),
          color: Math.abs(Math.round(z)) % 2 === 0 ? 0x00bbf9 : 0x7209b7,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(canyonSpecs, this.art.roundGeom, 'pearl'));

    // Niski dywan kamyków i ukwiałów wzdłuż boków krętej ścieżki (|x - cx| >= 3.8)
    const bedSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 220; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -54 - Math.floor(i / 2) * 0.42;
      const cx = getPathCenterX(z);
      bedSpecs.push({
        position: new THREE.Vector3(cx + side * (3.8 + (i % 9) * 1.3), 0.22 + (i % 3) * 0.16, z),
        scale: new THREE.Vector3(0.75, 0.45, 0.75),
        color:
          i % 4 === 0 ? 0x00f5d4 : i % 4 === 1 ? 0xf72585 : i % 4 === 2 ? 0x4cc9f0 : 0x4361ee,
      });
    }
    this.root.add(this.art.createInstancedMesh(bedSpecs, this.art.roundGeom, 'classic'));

    // Gęsty dywan rafy balonowej na dnie po obu stronach ścieżki
    const floorSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -54 - Math.floor(i / 2) * 0.58;
      const cx = getPathCenterX(z);
      floorSpecs.push({
        position: new THREE.Vector3(cx + side * (4.1 + (i % 10) * 1.25), 0.08, z),
        scale: new THREE.Vector3(0.7, 0.36, 0.7),
        color: i % 3 === 0 ? 0x0077b6 : i % 3 === 1 ? 0x48cae4 : 0x7209b7,
      });
    }
    this.root.add(this.art.createInstancedMesh(floorSpecs, this.art.roundGeom, 'pearl'));

    // 4 monumentalne łuki rafy koralowej zorientowane prostopadle do S-curve (r = 7.0)
    [-60, -72, -83, -94].forEach((z, idx) => {
      const arch = this.art.createBalloonArchway(
        7.0,
        [0x00bbf9, 0x00f5d4, 0xf72585, 0x7209b7],
        idx === 1 || idx === 2 ? 'glow' : 'pearl'
      );
      arch.position.set(getPathCenterX(z), 0, z);
      arch.rotation.y = getPathYaw(z);
      this.root.add(arch);
    });

    // Realistyczne podwodne słupy światła (god rays, delikatna przezroczystość bez oślepiania)
    [-62, -73, -84, -93].forEach((z, idx) => {
      const shaft = createSoftSunbeam(0x7bd3f5, 19, 4.6, 0.036);
      shaft.position.set(getPathCenterX(z) + (idx % 2 === 0 ? -1.5 : 1.5), 9.0, z);
      shaft.rotation.z = idx % 2 === 0 ? 0.14 : -0.14;
      this.root.add(shaft);
    });

    // Monumentalny wieloryb + cielak wzdłuż zakrętu (obowiązkowy przystanek Sceny 3!)
    this.whaleBaseX = getPathCenterX(-75) - 6.8;
    this.whale = this.art.createBalloonWhale(1.55);
    this.whale.position.set(this.whaleBaseX, 4.8, -75);
    this.whale.rotation.y = 0.52;
    const whaleGateHit = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    whaleGateHit.position.set(0, 0.5, 0);
    this.whale.add(whaleGateHit);
    this.root.add(this.whale);
    interactions.push(
      new WhaleAwakenInteraction(whaleGateHit, this.audio, () => {
        this.rippleBoost = 3.8;
      })
    );

    this.whaleCalf = this.art.createBalloonWhale(0.68);
    this.whaleCalf.position.set(getPathCenterX(-79) - 10.2, 6.8, -79);
    this.whaleCalf.rotation.y = 0.42;
    this.root.add(this.whaleCalf);

    // Dwie szybujące płaszczki wysoko nad krętym korytarzem
    [
      [-70, 8.8, 1.35],
      [-85, 9.4, 1.2],
    ].forEach(([z, y, s], idx) => {
      const m = this.art.createBalloonManta(s);
      m.position.set(getPathCenterX(z), y, z);
      this.mantas.push({ group: m, z, baseY: y });
      this.root.add(m);
      addSeaClickable(`sea-manta-${idx}`, m, 2.8, 0, 523.25 + idx * 80);
    });

    // Dwa klikalne rekiny po bokach trasy
    [
      [8.2, 5.4, -84, -0.55, 1.2],
      [-8.0, 6.0, -64, 0.55, 1.05],
    ].forEach(([ox, y, z, rot, s], idx) => {
      const baseX = getPathCenterX(z) + ox;
      const sh = this.art.createBalloonShark(s);
      sh.position.set(baseX, y, z);
      sh.rotation.y = rot;
      this.sharks.push({ group: sh, baseX, z });
      this.root.add(sh);
      addSeaClickable(`sea-shark-${idx}`, sh, 2.6, 0.2, 392 + idx * 50);
    });

    // Dwa klikalne żółwie morskie
    [
      [6.2, 3.2, -63, -0.6, 1.15],
      [-6.4, 2.8, -87, 0.5, 1.0],
    ].forEach(([ox, y, z, rot, s], idx) => {
      const t = this.art.createBalloonSeaTurtle(s);
      t.position.set(getPathCenterX(z) + ox, y, z);
      t.rotation.y = rot;
      this.turtles.push({ group: t, baseY: y });
      this.root.add(t);
      addSeaClickable(`sea-turtle-${idx}`, t, 1.9, 0.3, 440 + idx * 60);
    });

    // === ZWIERZĘTA PODWODNE PRZEPŁYWAJĄCE PRZEZ TRASĘ PRZED KAMERĄ ===
    // 1. Szybka ławica 8 kolorowych rybek przecinająca tunel przy z = -66
    const fishPalette = [0xff9f1c, 0x00bbf9, 0xf72585, 0xffca3a, 0x00f5d4];
    for (let i = 0; i < 8; i++) {
      const f = this.art.createBalloonFish(0.85, fishPalette[i % fishPalette.length]);
      this.root.add(f);
      this.crossingFishSchool.push({
        group: f,
        z: -66.0 - (i % 4) * 0.9,
        y: 1.85 + (i % 3) * 0.55,
        amp: 8.5,
        speed: 1.25,
        phase: i * 0.16,
      });
    }

    // 2. Żółw morski przepływający przez środek kanionu przy z = -74
    this.crossingTurtle = this.art.createBalloonSeaTurtle(1.05);
    this.root.add(this.crossingTurtle);
    addSeaClickable('sea-cross-turtle', this.crossingTurtle, 1.9, 0.3, 493.88);

    // 3. Rekin przelatujący majestatycznie nad trasą przy z = -88 (y = 6.7)
    this.crossingShark = this.art.createBalloonShark(1.15);
    this.root.add(this.crossingShark);
    addSeaClickable('sea-cross-shark', this.crossingShark, 2.6, 0.2, 349.23);

    // 4. Krab przebiegający po piaszczystym dnie w poprzek drogi przy z = -69
    this.crossingCrab = this.art.createBalloonCrab(1.05);
    addShadow(this.crossingCrab, 0.95, 0.3);
    this.root.add(this.crossingCrab);
    addSeaClickable('sea-cross-crab', this.crossingCrab, 1.5, 0.4, 739.99);

    // Kraby i rozgwiazdy po bokach dna rafy (wszystkie klikalne z cieniem kontaktowym!)
    [
      [-5.4, -59, 0.4],
      [5.6, -67, -0.5],
      [-5.8, -79, 0.3],
      [5.8, -89, -0.4],
    ].forEach(([ox, z, rot], idx) => {
      const crab = this.art.createBalloonCrab(1.1);
      crab.position.set(getPathCenterX(z) + ox, 0.05, z);
      crab.rotation.y = rot;
      addShadow(crab, 0.95, 0.28);
      this.root.add(crab);
      addSeaClickable(`sea-crab-${idx}`, crab, 1.4, 0.4, 659.25 + idx * 45);
    });
    [
      [-5.0, -64, 0xff924c],
      [5.1, -74, 0xf72585],
      [-5.2, -83, 0xffca3a],
      [5.0, -92, 0x00f5d4],
    ].forEach(([ox, z, col], idx) => {
      const star = this.art.createBalloonStarfish(1.1, col);
      star.position.set(getPathCenterX(z) + ox, 0.05, z);
      addShadow(star, 0.8, 0.24);
      this.root.add(star);
      addSeaClickable(`sea-star-${idx}`, star, 1.4, 0.25, 783.99 + idx * 40);
    });

    // 8 koników morskich po bokach zakrętów
    for (let s = 0; s < 8; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const z = -58 - s * 4.8;
      const sh = this.art.createBalloonSeahorse(1.0, s % 2 === 0 ? 0xff9f1c : 0xf72585);
      sh.position.set(getPathCenterX(z) + side * (5.4 + (s % 3) * 1.2), 1.6, z);
      this.root.add(sh);
      addSeaClickable(`sea-seahorse-${s}`, sh, 1.4, 0.9, 587.33 + s * 25);
    }

    // Balonowa ośmiornica po prawej od ścieżki
    this.octopus = this.art.createBalloonOctopus(1.3);
    this.octopus.group.position.set(getPathCenterX(-71) + 7.2, 1.2, -71);
    const octoHit = new THREE.Mesh(
      new THREE.SphereGeometry(2.9, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    octoHit.position.set(0, 1.2, 0);
    this.octopus.group.add(octoHit);
    this.root.add(this.octopus.group);

    // 10 bioluminescencyjnych meduz wzdłuż krętej trasy
    [
      [-5.8, 5.4, -60, 0x72efdd],
      [6.0, 6.2, -66, 0xc77dff],
      [-5.6, 6.6, -78, 0x4cc9f0],
      [5.8, 5.8, -82, 0xf72585],
      [0.0, 8.8, -92, 0x72efdd],
      [-7.0, 5.0, -95, 0x90e0ef],
      [6.8, 6.8, -72, 0x72efdd],
      [-6.6, 7.2, -88, 0xf72585],
      [5.6, 4.8, -57, 0x4cc9f0],
      [8.0, 7.5, -94, 0xc77dff],
    ].forEach(([ox, y, z, col], idx) => {
      const jf = this.art.createBalloonJellyfish(1.15, col);
      jf.position.set(getPathCenterX(z) + ox, y, z);
      this.jellyfish.push(jf);
      this.root.add(jf);
      addSeaClickable(`sea-jf-${idx}`, jf, 1.6, 0.2, 698.46 + (idx % 5) * 40, () => {
        this.rippleBoost = Math.max(this.rippleBoost, 1.6);
      });
    });

    // Ławice 48 kolorowych rybek wzdłuż boków S-curve
    for (let i = 0; i < 48; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const baseZ = -56 - i * 0.85;
      const fish = this.art.createBalloonFish(0.72, fishPalette[i % fishPalette.length]);
      const baseX = getPathCenterX(baseZ) + side * (4.6 + (i % 5) * 1.35);
      const baseY = 1.4 + (i % 5) * 1.15;
      fish.position.set(baseX, baseY, baseZ);
      this.fishes.push({ mesh: fish, baseX, baseY, baseZ });
      this.root.add(fish);
    }

    // 30 raf koralowych i 24 wysokie wodorosty (|x - cx| >= 6.0)
    for (let c = 0; c < 30; c++) {
      const side = c % 2 === 0 ? -1 : 1;
      const cz = -55 - c * 1.48;
      const coral = this.art.createBalloonCoral(
        1.38,
        c % 2 === 0 ? [0xff4d6d, 0xff8fa3, 0xc77dff] : [0x00f5d4, 0x00bbf9, 0x72efdd]
      );
      coral.position.set(getPathCenterX(cz) + side * (6.0 + (c % 3) * 1.7), 0, cz);
      addShadow(coral, 1.2, 0.26);
      this.corals.push(coral);
      this.root.add(coral);

      if (c < 24) {
        const kz = -56 - c * 1.8;
        const kelp = this.art.createBalloonKelp(
          6.8 + (c % 3) * 1.4,
          c % 2 === 0 ? 0x06d6a0 : 0x00bbf9
        );
        kelp.position.set(getPathCenterX(kz) - side * (6.4 + (c % 3) * 1.5), 0, kz);
        this.kelps.push(kelp);
        this.root.add(kelp);
      }
    }

    // 140 lśniących balonowych bąbelków wzdłuż zakrętów
    const bSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 140; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bz = -55 - Math.random() * 44;
      const p = new THREE.Vector3(
        getPathCenterX(bz) + side * (3.6 + Math.random() * 8.5),
        Math.random() * 8.5,
        bz
      );
      this.bubbleOrigins.push(p.clone());
      bSpecs.push({
        position: p,
        scale: new THREE.Vector3(0.24, 0.24, 0.24),
        color: 0x90e0ef,
      });
    }
    this.bubbles = this.art.createInstancedMesh(bSpecs, this.art.roundGeom, 'translucent', true);
    this.root.add(this.bubbles);

    const hitZone = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 26),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitZone.position.set(getPathCenterX(-76), 3, -76);
    this.root.add(hitZone);

    interactions.push(
      new UnderwaterRippleInteraction(hitZone, this.audio, () => {
        this.rippleBoost = 2.4;
      }),
      new OctopusSurprise(octoHit, this.audio, () => {
        this.octoBoost = 3.2;
      })
    );
    return interactions;
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;
    this.rippleBoost = Math.max(0, this.rippleBoost - delta * 1.0);
    this.octoBoost = Math.max(0, this.octoBoost - delta * 0.9);

    this.whale.position.y = 5.2 + Math.sin(elapsed * 1.5) * 0.65;
    this.whale.rotation.z = Math.sin(elapsed * 1.1) * 0.08;
    this.whaleCalf.position.y = 6.8 + Math.sin(elapsed * 1.7 + 0.6) * 0.5;

    this.mantas.forEach((m, i) => {
      const cx = getPathCenterX(m.z);
      m.group.position.x = cx + Math.sin(elapsed * 1.3 + i * 1.5) * 4.2;
      m.group.rotation.z = Math.cos(elapsed * 1.3 + i * 1.5) * 0.16;
    });
    this.sharks.forEach((sh, i) => {
      sh.group.position.x = sh.baseX + Math.sin(elapsed * 1.8 + i) * 1.4;
    });
    this.turtles.forEach((t, i) => {
      t.group.position.y = t.baseY + Math.sin(elapsed * 2.0 + i) * 0.5;
    });

    // Ławica przecinająca ścieżkę w poprzek
    this.crossingFishSchool.forEach((f) => {
      const cx = getPathCenterX(f.z);
      const wave = Math.sin(elapsed * (f.speed + this.rippleBoost * 0.6) + f.phase);
      const vel = Math.cos(elapsed * (f.speed + this.rippleBoost * 0.6) + f.phase);
      f.group.position.x = cx + wave * f.amp;
      f.group.position.z = f.z;
      f.group.position.y = f.y + Math.sin(elapsed * 4.0 + f.phase) * 0.28;
      f.group.rotation.y = vel >= 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    // Żółw przepływający w poprzek kanionu
    if (this.crossingTurtle) {
      const w = Math.sin(elapsed * 0.72 + 1.0);
      const v = Math.cos(elapsed * 0.72 + 1.0);
      this.crossingTurtle.position.x = getPathCenterX(-74) + w * 8.2;
      this.crossingTurtle.position.z = -74;
      this.crossingTurtle.position.y = 1.9 + Math.sin(elapsed * 2.1) * 0.25;
      this.crossingTurtle.rotation.y = v >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // Rekin przepływający wysoko nad zakrętem
    if (this.crossingShark) {
      const w = Math.sin(elapsed * 0.85 + 2.4);
      const v = Math.cos(elapsed * 0.85 + 2.4);
      this.crossingShark.position.x = getPathCenterX(-88) + w * 9.0;
      this.crossingShark.position.z = -88;
      this.crossingShark.position.y = 6.9 + Math.sin(elapsed * 1.9) * 0.35;
      this.crossingShark.rotation.y = v >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // Krab przebiegający po dnie w poprzek drogi
    if (this.crossingCrab) {
      const w = Math.sin(elapsed * 1.1 + 0.5);
      this.crossingCrab.position.x = getPathCenterX(-69) + w * 6.8;
      this.crossingCrab.position.z = -69;
      this.crossingCrab.position.y = 0.06 + Math.abs(Math.sin(elapsed * 11)) * 0.12;
    }

    this.bouncySea.forEach((c) => {
      if (c.bounce > 0) {
        c.bounce = Math.max(0, c.bounce - delta * 2.0);
        c.obj.rotation.y += delta * 4.5 * c.bounce;
        if (
          c.obj !== this.whale &&
          c.obj !== this.crossingTurtle &&
          c.obj !== this.crossingShark &&
          c.obj !== this.crossingCrab &&
          !this.turtles.some((t) => t.group === c.obj)
        ) {
          c.obj.position.y = c.baseY + Math.sin(c.bounce * Math.PI) * 0.95;
        }
      }
    });

    this.jellyfish.forEach((jf, idx) => {
      const pulse = 1 + Math.sin(elapsed * (3.2 + this.rippleBoost * 2.5) + idx) * 0.14;
      jf.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
      jf.position.y += Math.sin(elapsed * 2.2 + idx) * delta * 0.35;
    });

    this.fishes.forEach((f, idx) => {
      f.mesh.position.x = f.baseX + Math.sin(elapsed * (2.2 + this.rippleBoost * 2.0) + idx) * 1.2;
      f.mesh.position.y = f.baseY + Math.cos(elapsed * 2.6 + idx) * 0.42;
      f.mesh.rotation.y = Math.cos(elapsed * 2.2 + idx) * 0.5;
    });

    this.corals.forEach((coral, idx) => {
      coral.rotation.z =
        Math.sin(elapsed * (2.2 + this.rippleBoost * 2.8) + idx) * (0.06 + this.rippleBoost * 0.1);
    });
    this.kelps.forEach((kelp, idx) => {
      kelp.rotation.z =
        Math.sin(elapsed * (1.8 + this.rippleBoost * 2.4) + idx) * (0.08 + this.rippleBoost * 0.12);
    });

    this.octopus.tentacles.forEach((t, idx) => {
      t.rotation.z =
        Math.sin(elapsed * (3.2 + this.octoBoost * 3.0) + idx * 0.7) * (0.24 + this.octoBoost * 0.16);
    });

    for (let i = 0; i < this.bubbleOrigins.length; i++) {
      const orig = this.bubbleOrigins[i];
      const y = (orig.y + elapsed * (1.4 + this.rippleBoost * 1.8 + this.octoBoost * 1.0)) % 9.5;
      this.dummy.position.set(orig.x + Math.sin(elapsed * 3 + i) * 0.25, y, orig.z);
      this.dummy.scale.setScalar(0.24 + this.rippleBoost * 0.08);
      this.dummy.updateMatrix();
      this.bubbles.setMatrixAt(i, this.dummy.matrix);
    }
    this.bubbles.instanceMatrix.needsUpdate = true;
  }

  public reset(): void {
    this.rippleBoost = 0;
    this.octoBoost = 0;
    this.bouncySea.forEach((c) => {
      c.bounce = 0;
      if (
        c.obj !== this.crossingTurtle &&
        c.obj !== this.crossingShark &&
        c.obj !== this.crossingCrab
      ) {
        c.obj.position.y = c.baseY;
      }
    });
  }
}
