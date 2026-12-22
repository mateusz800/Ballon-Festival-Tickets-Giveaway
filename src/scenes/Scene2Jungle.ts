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
  ButterflyInteraction,
  ClickablePropInteraction,
  ElephantSurprise,
} from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

export class Scene2Jungle extends BaseScene {
  private heroButterfly!: { group: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group };
  private swarm: Array<{
    group: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    side: number;
    offset: THREE.Vector3;
  }> = [];
  private elephant!: { group: THREE.Group; trunk: THREE.Group };
  private elephantOrigin = new THREE.Vector3();
  private monkeys: THREE.Group[] = [];
  private parrots: THREE.Group[] = [];
  private flyingParrots: Array<{ group: THREE.Group; basePos: THREE.Vector3 }> = [];
  private crossingRunners: Array<{
    group: THREE.Group;
    shadow: THREE.Mesh;
    z: number;
    amp: number;
    speed: number;
    phase: number;
    baseY: number;
    hop: number;
  }> = [];
  private swingingMonkey!: THREE.Group;
  private bouncyCritters: Array<{ obj: THREE.Object3D; baseY: number; bounce: number }> = [];
  private trunkParticles!: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  private butterflyFlying = false;
  private butterflyTime = 0;
  private elephantAnim = 0;
  private elephantTriggered = false;

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager
  ) {
    super('jungle', art, materials);
  }

  protected build(): MicroInteraction[] {
    const palette = this.materials.palettes.jungle;
    const interactions: MicroInteraction[] = [];

    const addShadow = (parent: THREE.Object3D, radius = 1.2, opacity = 0.28) => {
      parent.add(createContactShadowDisc(radius, opacity));
    };

    const addClickable = (
      id: string,
      obj: THREE.Object3D,
      hitRadius: number,
      hitY: number,
      freq: number
    ) => {
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(hitRadius, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = hitY;
      obj.add(hit);
      const entry = { obj, baseY: obj.position.y, bounce: 0 };
      this.bouncyCritters.push(entry);
      interactions.push(
        new ClickablePropInteraction(id, 'jungle', 3.5, 14.2, hit, this.audio, freq, () => {
          entry.bounce = 1.0;
        })
      );
    };

    const groundTex = new GroundTextures();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(116, 42),
      groundTex.createMaterial('jungle')
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.02, -33);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Realistyczne piaszczyste/kamienne brzegi wijące się dokładnie wzdłuż zakrętów S-curve
    const bankMat = new THREE.MeshStandardMaterial({
      color: 0x8f714c,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const leftBankRibbon = new THREE.Mesh(
      createWindingRibbonGeometry(-12, -54, 2.3, 64, 0.035, -3.25),
      bankMat
    );
    leftBankRibbon.receiveShadow = true;
    const rightBankRibbon = new THREE.Mesh(
      createWindingRibbonGeometry(-12, -54, 2.3, 64, 0.035, 3.25),
      bankMat
    );
    rightBankRibbon.receiveShadow = true;
    this.root.add(leftBankRibbon, rightBankRibbon);

    // Koryto rzeki pod balonową wodą (wyraźna separacja Y eliminuje migotanie)
    const riverbed = new THREE.Mesh(
      createWindingRibbonGeometry(-12, -54, 4.4, 64, 0.015, 0),
      new THREE.MeshStandardMaterial({
        color: 0x073452,
        roughness: 0.48,
        metalness: 0.12,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.root.add(riverbed);

    // Kamienie i otoczaki brzegowe wzdłuż krętej rzeki
    const stoneSpecs: BalloonInstanceSpec[] = [];
    for (let z = -12; z >= -54; z -= 1.05) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        stoneSpecs.push({
          position: new THREE.Vector3(
            cx + side * (2.65 + (Math.abs(Math.sin(z * 1.9)) * 0.65)),
            0.14,
            z + Math.cos(z * 2.1) * 0.25
          ),
          scale: new THREE.Vector3(0.45 + Math.abs(Math.sin(z)) * 0.25, 0.26, 0.42),
          color: Math.round(z) % 2 === 0 ? 0x7f8c8d : 0x95a5a6,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(stoneSpecs, this.art.roundGeom, 'classic'));

    // Gęste zarośla balonowe dopasowane do zakrętów (|x - cx| >= 4.2)
    const bushSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 280; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -12 - Math.floor(i / 2) * 0.31;
      const cx = getPathCenterX(z);
      const x = cx + side * (4.2 + (i % 10) * 1.35);
      bushSpecs.push({
        position: new THREE.Vector3(x, 0.38 + (i % 4) * 0.24, z),
        scale: new THREE.Vector3(0.96, 0.72, 0.96),
        color: i % 3 === 0 ? 0x20a43a : i % 3 === 1 ? 0x38b000 : palette[i % palette.length],
      });
    }
    this.root.add(this.art.createInstancedMesh(bushSpecs, this.art.roundGeom, 'classic'));

    // Tylna gęsta ściana dżungli podążająca za S-curve (|x - cx| in [16, 20])
    const wallSpecs: BalloonInstanceSpec[] = [];
    for (let z = -13; z >= -54; z -= 2.3) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        wallSpecs.push({
          position: new THREE.Vector3(cx + side * (16 + Math.abs(Math.sin(z) * 3)), 3.2, z),
          scale: new THREE.Vector3(2.9, 3.8, 2.9),
          color: side < 0 ? 0x20a43a : 0x2ec4b6,
        });
        wallSpecs.push({
          position: new THREE.Vector3(cx + side * (15 + Math.abs(Math.cos(z) * 2.5)), 6.6, z),
          scale: new THREE.Vector3(2.5, 2.3, 2.5),
          color: palette[Math.abs(Math.round(z)) % palette.length],
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(wallSpecs, this.art.roundGeom, 'classic'));

    // Balonowa rzeka wijąca się dokładnie środkiem zakrętów S-curve
    const riverSpecs: BalloonInstanceSpec[] = [];
    for (let z = -12; z >= -54; z -= 0.72) {
      const centerX = getPathCenterX(z) + Math.sin(z * 0.25) * 0.45;
      for (let rx = -2; rx <= 2; rx++) {
        riverSpecs.push({
          position: new THREE.Vector3(centerX + rx * 0.68, 0.05, z),
          scale: new THREE.Vector3(0.76, 0.24, 0.76),
          color: (rx + Math.round(z)) % 2 === 0 ? 0x00bbf9 : 0x48cae4,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(riverSpecs, this.art.roundGeom, 'pearl'));

    // Cztery monumentalne łuki tropikalne ustawione prostopadle do zakrętu (r = 7.0)
    [-19, -29, -40, -50].forEach((z) => {
      const arch = this.art.createBalloonArchway(7.0, palette, 'classic');
      arch.position.set(getPathCenterX(z), 0, z);
      arch.rotation.y = getPathYaw(z);
      this.root.add(arch);
    });

    // Delikatne, realistyczne promienie słońca przebijające się przez korony (bez oślepiania!)
    [-18, -28, -38, -48].forEach((z, idx) => {
      const beam = createSoftSunbeam(0xfff1c9, 17, 4.4, 0.032);
      beam.position.set(getPathCenterX(z) + (idx % 2 === 0 ? -1.4 : 1.6), 8.2, z);
      beam.rotation.z = idx % 2 === 0 ? 0.18 : -0.16;
      this.root.add(beam);
    });

    // Rozbudowana dżungla: 24 drzewa i palmy balonowe (|x - cx| >= 6.8)
    const treeOffsets: Array<[number, number, number, boolean]> = [
      [-7.2, -15, 1.25, false],
      [7.2, -16, 1.3, true],
      [-9.2, -21, 1.42, true],
      [8.6, -22, 1.32, false],
      [-7.6, -27, 1.38, false],
      [7.8, -28, 1.45, true],
      [-9.4, -33, 1.35, true],
      [8.4, -34, 1.28, false],
      [-7.4, -39, 1.4, false],
      [7.8, -41, 1.35, true],
      [-9.0, -46, 1.32, true],
      [8.2, -48, 1.28, false],
      [-6.8, -52, 1.22, false],
      [7.0, -53, 1.3, true],
      [-13.5, -18, 1.65, true],
      [13.5, -24, 1.65, false],
      [-13.5, -30, 1.65, false],
      [13.5, -37, 1.6, true],
      [-13.5, -42, 1.6, true],
      [13.5, -46, 1.6, true],
      [-11.8, -51, 1.5, false],
      [11.8, -52, 1.5, false],
      [-10.8, -14, 1.5, false],
      [10.8, -14, 1.5, true],
    ];
    treeOffsets.forEach(([ox, z, s, isPalm], idx) => {
      const x = getPathCenterX(z) + ox;
      const tree = isPalm
        ? this.art.createBalloonPalmTree(s, [0x20a43a, 0x70e000, 0x2ec4b6])
        : this.art.createBalloonTree(s, palette);
      tree.position.set(x, 0, z);
      addShadow(tree, 1.6 * s, 0.24);
      this.root.add(tree);

      if (idx < 6) {
        const monkey = this.art.createBalloonMonkey(0.9);
        monkey.position.set(x + (ox < 0 ? 1.4 : -1.4), 3.7, z + 0.6);
        this.monkeys.push(monkey);
        this.root.add(monkey);
        addClickable(`jungle-monkey-${idx}`, monkey, 1.7, 0.9, 523.25 + idx * 45);
      } else if (idx < 12) {
        const parrot = this.art.createBalloonParrot(0.9);
        parrot.position.set(x + (ox < 0 ? 1.3 : -1.3), 5.4, z + 0.9);
        this.parrots.push(parrot);
        this.root.add(parrot);
        addClickable(`jungle-parrot-${idx}`, parrot, 1.5, 0.5, 659.25 + (idx - 6) * 40);
      }
    });

    // Stado lecących papug wysoko nad krętą aleją
    for (let p = 0; p < 10; p++) {
      const z = -16 - p * 3.8;
      const parrot = this.art.createBalloonParrot(0.75);
      const basePos = new THREE.Vector3(
        getPathCenterX(z) + (p % 2 === 0 ? -1 : 1) * (4.4 + (p % 3) * 1.1),
        7.2 + (p % 3) * 0.7,
        z
      );
      parrot.position.copy(basePos);
      parrot.rotation.x = 0.5;
      this.flyingParrots.push({ group: parrot, basePos });
      this.root.add(parrot);
    }

    // Dwa potężne balonowe wodospady ustawione przy zakrętach
    const wfSpecs: BalloonInstanceSpec[] = [];
    [-1, 1].forEach((side, sideIdx) => {
      const wz = sideIdx === 0 ? -27 : -41;
      const wx = getPathCenterX(wz) + side * 12.2;
      for (let y = 0; y < 18; y++) {
        for (let x = 0; x < 8; x++) {
          wfSpecs.push({
            position: new THREE.Vector3(
              wx + x * 0.62 * (side < 0 ? 1 : -1),
              y * 0.62 + 0.3,
              wz + Math.sin(y * 0.6) * 0.45
            ),
            scale: new THREE.Vector3(0.6, 0.78, 0.6),
            color: (x + y) % 2 === 0 ? 0x48cae4 : 0xade8f4,
          });
        }
      }
    });
    this.root.add(this.art.createInstancedMesh(wfSpecs, this.art.roundGeom, 'translucent'));

    // Mama słoń (wyrzuca baloniki z trąby!) + mały słonik + drugi słoń
    const elZ = -31;
    const elX = getPathCenterX(elZ) - 5.9;
    this.elephantOrigin.set(elX, 0, elZ);
    this.elephant = this.art.createBalloonElephant(1.42);
    this.elephant.group.position.copy(this.elephantOrigin);
    this.elephant.group.rotation.y = 0.78;
    addShadow(this.elephant.group, 2.0, 0.34);
    const elephantHit = new THREE.Mesh(
      new THREE.SphereGeometry(3.0, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    elephantHit.position.set(0, 1.8, 0.3);
    this.elephant.group.add(elephantHit);
    this.root.add(this.elephant.group);

    const babyElephant = this.art.createBalloonElephant(0.75).group;
    babyElephant.position.set(getPathCenterX(-34) - 7.8, 0, -34);
    babyElephant.rotation.y = 0.6;
    addShadow(babyElephant, 1.15, 0.3);
    this.root.add(babyElephant);
    addClickable('jungle-baby-elephant', babyElephant, 2.0, 1.0, 440);

    const elephant2 = this.art.createBalloonElephant(1.2).group;
    elephant2.position.set(getPathCenterX(-47) + 6.8, 0, -47);
    elephant2.rotation.y = -0.8;
    addShadow(elephant2, 1.75, 0.32);
    this.root.add(elephant2);
    addClickable('jungle-elephant-2', elephant2, 2.6, 1.6, 392);

    // Trzy klikalne żyrafy przy zakrętach
    [
      [5.9, -26, -0.65, 1.35],
      [8.0, -29, -0.45, 1.05],
      [-6.3, -45, 0.7, 1.3],
    ].forEach(([ox, z, rot, s], idx) => {
      const g = this.art.createBalloonGiraffe(s);
      g.position.set(getPathCenterX(z) + ox, 0, z);
      g.rotation.y = rot;
      addShadow(g, 1.35 * s, 0.3);
      this.root.add(g);
      addClickable(`jungle-giraffe-${idx}`, g, 2.2, 2.8, 587.33 + idx * 55);
    });

    // Trzy klikalne lwy
    [
      [5.8, -39, -0.85, 1.25],
      [-5.9, -42, 0.85, 1.05],
      [6.1, -19, -0.75, 1.1],
    ].forEach(([ox, z, rot, s], idx) => {
      const lion = this.art.createBalloonLion(s);
      lion.position.set(getPathCenterX(z) + ox, 0, z);
      lion.rotation.y = rot;
      addShadow(lion, 1.3 * s, 0.32);
      this.root.add(lion);
      addClickable(`jungle-lion-${idx}`, lion, 2.0, 1.2, 349.23 + idx * 60);
    });

    // Stado 5 klikalnych różowych flamingów przy brzegach rzeki
    [
      [-5.2, -18, 0.6],
      [-5.5, -22, 0.4],
      [5.4, -32, -0.5],
      [5.7, -34, -0.7],
      [-5.4, -49, 0.5],
    ].forEach(([ox, z, rot], idx) => {
      const fl = this.art.createBalloonFlamingo(1.0);
      fl.position.set(getPathCenterX(z) + ox, 0, z);
      fl.rotation.y = rot;
      addShadow(fl, 0.72, 0.25);
      this.root.add(fl);
      addClickable(`jungle-flamingo-${idx}`, fl, 1.4, 1.2, 783.99 + idx * 35);
    });

    const riverTurtle = this.art.createBalloonSeaTurtle(0.95);
    riverTurtle.position.set(getPathCenterX(-24) - 4.9, 0.1, -24);
    riverTurtle.rotation.y = 0.5;
    addShadow(riverTurtle, 0.95, 0.22);
    this.root.add(riverTurtle);
    addClickable('jungle-turtle', riverTurtle, 1.6, 0.4, 493.88);

    // === ZWIERZĘTA PRZEBIEGAJĄCE PRZEZ DROGĘ PRZED KAMERĄ ===
    // 1. Biegnący lew przecinający zakręt przy z = -23
    const runnerLion = this.art.createBalloonLion(0.92);
    const runnerLionShadow = createContactShadowDisc(1.15, 0.36);
    runnerLion.add(runnerLionShadow);
    this.root.add(runnerLion);
    this.crossingRunners.push({
      group: runnerLion,
      shadow: runnerLionShadow,
      z: -27.0,
      amp: 8.6,
      speed: 1.05,
      phase: 0.4,
      baseY: 0.08,
      hop: 0.28,
    });
    addClickable('jungle-cross-lion', runnerLion, 2.0, 1.1, 415.3);

    // 2. Truchtający słonik przebiegający przez rzekę przy z = -37
    const runnerElephant = this.art.createBalloonElephant(0.76).group;
    const runnerElShadow = createContactShadowDisc(1.25, 0.36);
    runnerElephant.add(runnerElShadow);
    this.root.add(runnerElephant);
    this.crossingRunners.push({
      group: runnerElephant,
      shadow: runnerElShadow,
      z: -37.0,
      amp: 8.2,
      speed: 0.85,
      phase: 2.1,
      baseY: 0.08,
      hop: 0.18,
    });
    addClickable('jungle-cross-elephant', runnerElephant, 2.0, 1.1, 466.16);

    // 3. Stado 3 flamingów przebiegających przez ścieżkę przy z = -45
    [0, 1, 2].forEach((i) => {
      const runnerFlamingo = this.art.createBalloonFlamingo(0.88);
      const flShadow = createContactShadowDisc(0.65, 0.28);
      runnerFlamingo.add(flShadow);
      this.root.add(runnerFlamingo);
      this.crossingRunners.push({
        group: runnerFlamingo,
        shadow: flShadow,
        z: -45.2 - i * 1.1,
        amp: 7.4,
        speed: 1.15,
        phase: 3.4 - i * 0.28,
        baseY: 0.1,
        hop: 0.24,
      });
      addClickable(`jungle-cross-fl-${i}`, runnerFlamingo, 1.4, 1.1, 698.46 + i * 50);
    });

    // 4. Małpka przeskakująca wysoko nad trasą (z = -29, y >= 6.4)
    this.swingingMonkey = this.art.createBalloonMonkey(1.0);
    this.swingingMonkey.position.set(getPathCenterX(-29), 6.8, -29);
    this.root.add(this.swingingMonkey);
    addClickable('jungle-swing-monkey', this.swingingMonkey, 1.8, 0.8, 783.99);

    // 36 gigantycznych kwiatów po obu brzegach (|x - cx| >= 5.2)
    for (let f = 0; f < 36; f++) {
      const side = f % 2 === 0 ? -1 : 1;
      const z = -13.5 - f * 1.15;
      const fl = this.art.createBalloonFlower(
        0.92 + (f % 3) * 0.25,
        palette[(f + 2) % palette.length]
      ).group;
      fl.position.set(getPathCenterX(z) + side * (5.2 + (f % 4) * 1.4), 0, z);
      this.root.add(fl);
    }

    // Hero motyl wyraźnie przed kamerą i balonikiem (przystanek interaktywny Sceny 2!)
    this.heroButterfly = this.art.createBalloonButterfly(1.52);
    this.heroButterfly.group.position.set(getPathCenterX(-23) + 1.5, 3.65, -23);
    this.heroButterfly.group.rotation.set(0.75, 0.15, 0);
    const butterflyHit = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.heroButterfly.group.add(butterflyHit);
    this.root.add(this.heroButterfly.group);

    // Szybki rój 34 kolorowych motyli
    for (let b = 0; b < 34; b++) {
      const bf = this.art.createBalloonButterfly(0.55, [
        palette[b % palette.length],
        palette[(b + 2) % palette.length],
        0xffffff,
      ]);
      bf.group.visible = false;
      this.root.add(bf.group);
      this.swarm.push({
        ...bf,
        side: b % 2 === 0 ? -1 : 1,
        offset: new THREE.Vector3(
          3.2 + (b % 5) * 1.0,
          1.4 + Math.random() * 4.8,
          (Math.random() - 0.5) * 14
        ),
      });
    }

    const pSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 42; i++) {
      pSpecs.push({
        position: new THREE.Vector3(this.elephantOrigin.x, 2.5, this.elephantOrigin.z),
        scale: new THREE.Vector3(0.32, 0.36, 0.32),
        color: palette[i % palette.length],
      });
    }
    this.trunkParticles = this.art.createInstancedMesh(pSpecs, this.art.roundGeom, 'pearl', true);
    this.trunkParticles.visible = false;
    this.root.add(this.trunkParticles);

    interactions.push(
      new ButterflyInteraction(butterflyHit, this.audio, () => {
        this.butterflyFlying = true;
        this.butterflyTime = 0;
      }),
      new ElephantSurprise(elephantHit, this.audio, () => {
        this.elephantTriggered = true;
        this.trunkParticles.visible = true;
      })
    );
    return interactions;
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;
    const flap =
      Math.sin(elapsed * (this.butterflyFlying ? 18 : 6.0)) * (this.butterflyFlying ? 0.9 : 0.35);
    this.heroButterfly.leftWing.rotation.z = flap;
    this.heroButterfly.rightWing.rotation.z = -flap;

    this.monkeys.forEach((m, i) => {
      m.rotation.z = Math.sin(elapsed * 3.6 + i) * 0.22;
    });
    this.parrots.forEach((p, i) => {
      p.rotation.y = Math.sin(elapsed * 2.2 + i) * 0.45;
    });
    this.flyingParrots.forEach((fp, i) => {
      fp.group.position.x = fp.basePos.x + Math.sin(elapsed * 2.4 + i) * 2.0;
      fp.group.position.y = fp.basePos.y + Math.cos(elapsed * 3.2 + i) * 0.6;
    });

    // Animacja zwierząt przebiegających płynnie przez drogę wzdłuż S-curve
    this.crossingRunners.forEach((r) => {
      const cx = getPathCenterX(r.z);
      const wave = Math.sin(elapsed * r.speed + r.phase);
      const vel = Math.cos(elapsed * r.speed + r.phase);
      r.group.position.x = cx + wave * r.amp;
      r.group.position.z = r.z;
      r.group.position.y = r.baseY + Math.abs(Math.sin(elapsed * 9.5 + r.phase)) * r.hop;
      r.shadow.position.y = 0.06 - r.group.position.y;
      r.group.rotation.y = vel >= 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    // Skacząca małpka przelatująca łukiem nad korytarzem
    if (this.swingingMonkey) {
      const sWave = Math.sin(elapsed * 1.4);
      this.swingingMonkey.position.x = getPathCenterX(-29) + sWave * 6.2;
      this.swingingMonkey.position.y = 7.8 - Math.cos(sWave * 1.2) * 1.4;
      this.swingingMonkey.rotation.z = -Math.cos(elapsed * 1.4) * 0.45;
    }

    this.bouncyCritters.forEach((c) => {
      if (c.bounce > 0) {
        c.bounce = Math.max(0, c.bounce - delta * 2.2);
        c.obj.position.y = c.baseY + Math.sin(c.bounce * Math.PI) * 1.25;
        c.obj.rotation.y += delta * 5.0 * c.bounce;
      } else if (!this.crossingRunners.some((r) => r.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });

    if (this.butterflyFlying) {
      this.butterflyTime += delta;
      this.heroButterfly.group.position.z -= delta * 9.5;
      const bfCx = getPathCenterX(this.heroButterfly.group.position.z);
      this.heroButterfly.group.position.x = THREE.MathUtils.lerp(
        this.heroButterfly.group.position.x,
        bfCx + 2.8 + Math.sin(elapsed * 3.0) * 0.9,
        delta * 3.5
      );
      this.heroButterfly.group.position.y = THREE.MathUtils.lerp(
        this.heroButterfly.group.position.y,
        4.9 + Math.sin(elapsed * 4.5) * 0.6,
        delta * 3.5
      );

      this.swarm.forEach((bf, i) => {
        bf.group.visible = true;
        const w = Math.sin(elapsed * 16 + i) * 0.85;
        bf.leftWing.rotation.z = w;
        bf.rightWing.rotation.z = -w;
        const bz = this.heroButterfly.group.position.z + bf.offset.z;
        bf.group.position.set(
          getPathCenterX(bz) + bf.side * (bf.offset.x + Math.sin(elapsed * 2.4 + i) * 0.9),
          2.0 + bf.offset.y + Math.cos(elapsed * 2.8 + i) * 0.7,
          bz
        );
      });
    }

    if (this.elephantTriggered) {
      this.elephantAnim += delta;
      this.elephant.trunk.rotation.x = -Math.min(1.2, this.elephantAnim * 2.4);
      for (let i = 0; i < 42; i++) {
        const age = Math.max(0, this.elephantAnim - i * 0.03);
        this.dummy.position.set(
          this.elephantOrigin.x + Math.sin(age * 3.0 + i) * 1.3 + age * 0.7,
          2.4 + age * 3.2,
          this.elephantOrigin.z + Math.cos(i) * 0.9
        );
        this.dummy.scale.setScalar(0.34);
        this.dummy.updateMatrix();
        this.trunkParticles.setMatrixAt(i, this.dummy.matrix);
      }
      this.trunkParticles.instanceMatrix.needsUpdate = true;
    }
  }

  public reset(): void {
    this.butterflyFlying = false;
    this.butterflyTime = 0;
    this.elephantTriggered = false;
    this.elephantAnim = 0;
    if (this.heroButterfly) {
      this.heroButterfly.group.position.set(getPathCenterX(-23) + 1.5, 3.65, -23);
      this.heroButterfly.group.rotation.set(0.75, 0.15, 0);
    }
    if (this.elephant) this.elephant.trunk.rotation.x = 0;
    if (this.trunkParticles) this.trunkParticles.visible = false;
    this.bouncyCritters.forEach((c) => {
      c.bounce = 0;
      if (!this.crossingRunners.some((r) => r.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });
    this.swarm.forEach((b) => (b.group.visible = false));
  }
}
