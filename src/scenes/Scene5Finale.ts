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
  BalloonBurstInteraction,
  ClickablePropInteraction,
  MagicFlowerInteraction,
} from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

export class Scene5Finale extends BaseScene {
  private magicFlower!: { group: THREE.Group; petals: THREE.Group };
  private flowerOrigin = new THREE.Vector3();
  private flowerLight!: THREE.PointLight;
  private flowerButterflies: Array<{
    group: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    angle: number;
  }> = [];
  private centerpiece!: THREE.Group;
  private centerpieceOrigin = new THREE.Vector3();
  private ferrisWheel!: THREE.Group;
  private carouselSpinner!: THREE.Group;
  private ferrisBoost = 0;
  private carouselBoost = 0;
  private burstCloud!: THREE.InstancedMesh;
  private burstVelocities: THREE.Vector3[] = [];
  private burstPositions: THREE.Vector3[] = [];
  private hallLight!: THREE.PointLight;
  private chandeliers: THREE.Group[] = [];
  private dragon!: THREE.Group;
  private crossingParade: Array<{
    group: THREE.Group;
    shadow: THREE.Mesh;
    z: number;
    amp: number;
    speed: number;
    phase: number;
    hop: number;
  }> = [];
  private bouncyParade: Array<{ obj: THREE.Object3D; baseY: number; bounce: number }> = [];
  private dummy = new THREE.Object3D();

  private flowerOpen = false;
  private flowerAnim = 0;
  private burstTriggered = false;
  private burstAnim = 0;

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager
  ) {
    super('finale', art, materials);
  }

  protected build(): MicroInteraction[] {
    const palette = this.materials.palettes.finale;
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
      this.bouncyParade.push(entry);
      interactions.push(
        new ClickablePropInteraction(id, 'finale', 35.3, 45.2, hit, this.audio, freq, () => {
          entry.bounce = 1.0;
        })
      );
    };

    const groundTex = new GroundTextures();
    const hallFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 42),
      groundTex.createMaterial('finale')
    );
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(0, -0.02, -175);
    hallFloor.receiveShadow = true;
    this.root.add(hallFloor);

    // Złoto-burgundowy kręty dywan festiwalowy podążający dokładnie za S-curve
    const carpet = new THREE.Mesh(
      createWindingRibbonGeometry(-154, -196, 5.8, 72, 0.02, 0),
      new THREE.MeshStandardMaterial({
        color: 0x4b123b,
        roughness: 0.76,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    carpet.receiveShadow = true;
    this.root.add(carpet);

    // Złote listwy na brzegach krętego dywanu
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf6c95b,
      roughness: 0.42,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    [-2.95, 2.95].forEach((tx) => {
      const trim = new THREE.Mesh(
        createWindingRibbonGeometry(-154, -196, 0.22, 72, 0.045, tx),
        trimMat
      );
      this.root.add(trim);
    });

    // Pełne ściany hali wystawowej z balonowych mozaik podążające za S-curve
    const wallSpecs: BalloonInstanceSpec[] = [];
    for (let z = -156; z >= -196; z -= 2.2) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        for (let h = 0; h < 5; h++) {
          wallSpecs.push({
            position: new THREE.Vector3(cx + side * 19.5, 1.4 + h * 2.5, z),
            scale: new THREE.Vector3(1.8, 2.6, 2.4),
            color:
              (h + Math.abs(Math.round(z))) % 3 === 0
                ? 0x3b215c
                : palette[(h + Math.abs(Math.round(z))) % palette.length],
          });
        }
      }
    }
    this.root.add(this.art.createInstancedMesh(wallSpecs, this.art.roundGeom, 'classic'));

    // Niskie balonowe klomby wzdłuż krawędzi krętego dywanu (|x - cx| >= 4.0)
    const borderSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 168; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -156 - Math.floor(i / 2) * 0.48;
      borderSpecs.push({
        position: new THREE.Vector3(
          getPathCenterX(z) + side * (4.0 + (i % 5) * 1.15),
          0.32 + (i % 2) * 0.2,
          z
        ),
        scale: new THREE.Vector3(0.75, 0.55, 0.75),
        color: palette[i % palette.length],
      });
    }
    this.root.add(this.art.createInstancedMesh(borderSpecs, this.art.roundGeom, 'pearl'));

    // Trzy monumentalne łuki festiwalowe ustawione prostopadle do S-curve (r = 7.8)
    [-161, -176, -192].forEach((z) => {
      const arch = this.art.createBalloonArchway(7.8, palette, 'glow');
      arch.position.set(getPathCenterX(z), 0, z);
      arch.rotation.y = getPathYaw(z);
      this.root.add(arch);
    });

    // Delikatne sceniczne snopy światła z sufitu hali (bez oślepiania!)
    [-164, -174, -184, -192].forEach((z, idx) => {
      const spot = createSoftSunbeam(idx % 2 === 0 ? 0xffdfa8 : 0xe0b3ff, 18, 4.4, 0.032);
      spot.position.set(getPathCenterX(z) + (idx % 2 === 0 ? -1.4 : 1.4), 9.0, z);
      spot.rotation.z = idx % 2 === 0 ? 0.14 : -0.14;
      this.root.add(spot);
    });

    // Kolumnada 18 monumentalnych spiralnych słupów balonowych dopasowana do S-curve
    for (let i = 0; i < 9; i++) {
      const z = -158 - i * 4.4;
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        const pillar = this.art.createBalloonHelixPillar(11.0, 0.9, palette);
        pillar.position.set(cx + side * 14.2, 0, z);
        addShadow(pillar, 1.3, 0.28);
        this.root.add(pillar);
      }
    }

    // Obracający się gigantyczny diabelski młyn po lewej poza łukiem (klikalny -> przyspiesza!)
    const ferris = this.art.createBalloonFerrisWheel(6.5);
    this.ferrisWheel = ferris.wheel;
    ferris.group.position.set(getPathCenterX(-177) - 14.8, 0, -177);
    ferris.group.rotation.y = 0.55;
    addShadow(ferris.group, 4.8, 0.28);
    this.root.add(ferris.group);
    const ferrisHit = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 6.8, 3.0, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    ferrisHit.rotation.x = Math.PI / 2;
    ferrisHit.position.y = 7.5;
    ferris.group.add(ferrisHit);
    interactions.push(
      new ClickablePropInteraction(
        'finale-ferris',
        'finale',
        35.3,
        45.2,
        ferrisHit,
        this.audio,
        523.25,
        () => {
          this.ferrisBoost = 3.8;
        }
      )
    );

    // Gigantyczna balonowa karuzela po prawej dla równowagi (klikalna -> przyspiesza!)
    const carousel = this.art.createBalloonCarousel(1.25);
    this.carouselSpinner = carousel.spinner;
    carousel.group.position.set(getPathCenterX(-176) + 14.8, 0, -176);
    addShadow(carousel.group, 4.8, 0.28);
    this.root.add(carousel.group);
    const carHit = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 7.2, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    carHit.position.y = 3.5;
    carousel.group.add(carHit);
    interactions.push(
      new ClickablePropInteraction(
        'finale-carousel',
        'finale',
        35.3,
        45.2,
        carHit,
        this.audio,
        659.25,
        () => {
          this.carouselBoost = 4.2;
        }
      )
    );

    // 6 wielkich żyrandoli balonowych wysoko pod sufitem (y >= 13.0)
    [-163, -169, -175, -181, -187, -192].forEach((z, idx) => {
      const ch = this.art.createBalloonCloud(1.8, palette[idx % palette.length]);
      ch.position.set(getPathCenterX(z) + (idx % 2 === 0 ? -1 : 1) * 2.5, 13.2, z);
      this.chandeliers.push(ch);
      this.root.add(ch);
    });

    // Wszystkie światy zebrane razem w monumentalnej paradzie po bokach zakrętów
    const castle = this.art.createBalloonCastle(1.35);
    castle.position.set(getPathCenterX(-187) + 11.8, 0, -187);
    castle.rotation.y = -0.5;
    addShadow(castle, 5.2, 0.28);
    this.root.add(castle);

    const whale = this.art.createBalloonWhale(1.15);
    whale.position.set(getPathCenterX(-184) + 10.5, 9.8, -184);
    whale.rotation.y = -0.65;
    this.root.add(whale);

    this.dragon = this.art.createBalloonDragon(1.0);
    this.dragon.position.set(getPathCenterX(-171) - 8.8, 10.6, -171);
    this.dragon.rotation.y = 0.7;
    this.root.add(this.dragon);

    const airship = this.art.createBalloonAirship(1.05);
    airship.position.set(getPathCenterX(-166) + 9.2, 11.2, -166);
    this.root.add(airship);

    const elephant = this.art.createBalloonElephant(1.3).group;
    elephant.position.set(getPathCenterX(-166) - 9.6, 0, -166);
    elephant.rotation.y = 0.85;
    addShadow(elephant, 1.9, 0.32);
    this.root.add(elephant);
    addClickable('finale-elephant', elephant, 2.8, 1.8, 392);

    const giraffe = this.art.createBalloonGiraffe(1.3);
    giraffe.position.set(getPathCenterX(-166) + 9.6, 0, -166);
    giraffe.rotation.y = -0.85;
    addShadow(giraffe, 1.4, 0.3);
    this.root.add(giraffe);
    addClickable('finale-giraffe', giraffe, 2.4, 2.8, 587.33);

    const lion = this.art.createBalloonLion(1.2);
    lion.position.set(getPathCenterX(-185) + 9.6, 0, -185);
    lion.rotation.y = -0.9;
    addShadow(lion, 1.5, 0.32);
    this.root.add(lion);
    addClickable('finale-lion', lion, 2.2, 1.2, 349.23);

    const unicorn = this.art.createBalloonUnicorn(1.3);
    unicorn.position.set(getPathCenterX(-187) - 9.6, 0, -187);
    unicorn.rotation.y = 0.8;
    addShadow(unicorn, 1.5, 0.32);
    this.root.add(unicorn);
    addClickable('finale-unicorn', unicorn, 2.2, 1.4, 783.99);

    const flamingoL = this.art.createBalloonFlamingo(1.1);
    flamingoL.position.set(getPathCenterX(-179) - 7.8, 0, -179);
    flamingoL.rotation.y = 0.9;
    addShadow(flamingoL, 0.78, 0.25);
    this.root.add(flamingoL);
    addClickable('finale-flamingo-l', flamingoL, 1.6, 1.2, 880);

    const flamingoR = this.art.createBalloonFlamingo(1.1);
    flamingoR.position.set(getPathCenterX(-171) + 7.8, 0, -171);
    flamingoR.rotation.y = -0.9;
    addShadow(flamingoR, 0.78, 0.25);
    this.root.add(flamingoR);
    addClickable('finale-flamingo-r', flamingoR, 1.6, 1.2, 987.77);

    // === PARADA ZWIERZĄT PRZEBIEGAJĄCA PRZEZ CZERWONY DYWAN ===
    const paradeElephant = this.art.createBalloonElephant(0.84).group;
    const pElShadow = createContactShadowDisc(1.35, 0.36);
    paradeElephant.add(pElShadow);
    this.root.add(paradeElephant);
    this.crossingParade.push({
      group: paradeElephant,
      shadow: pElShadow,
      z: -167.5,
      amp: 8.0,
      speed: 0.78,
      phase: 0.5,
      hop: 0.16,
    });
    addClickable('finale-cross-elephant', paradeElephant, 2.2, 1.2, 440);

    const paradeUnicorn = this.art.createBalloonUnicorn(1.0);
    const pUniShadow = createContactShadowDisc(1.25, 0.36);
    paradeUnicorn.add(pUniShadow);
    this.root.add(paradeUnicorn);
    this.crossingParade.push({
      group: paradeUnicorn,
      shadow: pUniShadow,
      z: -175.0,
      amp: 8.6,
      speed: 1.0,
      phase: 2.2,
      hop: 0.44,
    });
    addClickable('finale-cross-unicorn', paradeUnicorn, 2.2, 1.3, 698.46);

    const paradeLion = this.art.createBalloonLion(0.95);
    const pLionShadow = createContactShadowDisc(1.2, 0.36);
    paradeLion.add(pLionShadow);
    this.root.add(paradeLion);
    this.crossingParade.push({
      group: paradeLion,
      shadow: pLionShadow,
      z: -185.0,
      amp: 7.8,
      speed: 0.92,
      phase: 3.9,
      hop: 0.28,
    });
    addClickable('finale-cross-lion', paradeLion, 2.0, 1.1, 523.25);

    const rainbow = this.art.createBalloonRainbow(16.0);
    rainbow.position.set(getPathCenterX(-191), 1.2, -191);
    this.root.add(rainbow);

    // 1. Magiczny balonowy kwiat BEZPIECZNIE po lewej od krzywej ścieżki
    this.flowerOrigin.set(getPathCenterX(-172) - 5.9, 0, -172);
    this.magicFlower = this.art.createBalloonFlower(1.85, 0xff595e, 0xf6c95b, 0x2ec4b6);
    this.magicFlower.group.position.copy(this.flowerOrigin);
    addShadow(this.magicFlower.group, 1.6, 0.3);
    const flowerHit = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    flowerHit.position.set(0, 5.6, 0);
    this.magicFlower.group.add(flowerHit);
    this.root.add(this.magicFlower.group);

    this.flowerLight = new THREE.PointLight(0xffe69a, 0.65, 18);
    this.flowerLight.position.set(this.flowerOrigin.x, 6.2, this.flowerOrigin.z);
    this.root.add(this.flowerLight);

    for (let i = 0; i < 14; i++) {
      const bf = this.art.createBalloonButterfly(0.55, [
        palette[i % palette.length],
        palette[(i + 2) % palette.length],
        0xffffff,
      ]);
      bf.group.visible = false;
      this.root.add(bf.group);
      this.flowerButterflies.push({ ...bf, angle: (i / 14) * Math.PI * 2 });
    }

    // 2. Świetlista kula z 64 balonów BEZPIECZNIE po prawej od krzywej ścieżki
    this.centerpieceOrigin.set(getPathCenterX(-180) + 5.9, 4.9, -180);
    this.centerpiece = new THREE.Group();
    this.centerpiece.position.copy(this.centerpieceOrigin);
    const coreSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 64; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 64);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      coreSpecs.push({
        position: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * 1.55,
          Math.cos(phi) * 1.55,
          Math.sin(phi) * Math.sin(theta) * 1.55
        ),
        scale: new THREE.Vector3(0.66, 0.74, 0.66),
        color: palette[i % palette.length],
      });
    }
    this.centerpiece.add(this.art.createInstancedMesh(coreSpecs, this.art.roundGeom, 'glow'));
    const sphereHit = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.centerpiece.add(sphereHit);
    this.root.add(this.centerpiece);

    // 450 balonów na finałowe rozproszenie po całej hali
    const cloudSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 450; i++) {
      const pos = this.centerpieceOrigin.clone();
      this.burstPositions.push(pos);
      const angle = (i / 450) * Math.PI * 2 * 11;
      const speed = 4.5 + Math.random() * 11.5;
      this.burstVelocities.push(
        new THREE.Vector3(
          Math.cos(angle) * speed,
          2.6 + Math.random() * 8.2,
          Math.sin(angle) * speed
        )
      );
      cloudSpecs.push({
        position: pos.clone(),
        scale: new THREE.Vector3(0.46, 0.52, 0.46),
        color: palette[i % palette.length],
      });
    }
    this.burstCloud = this.art.createInstancedMesh(cloudSpecs, this.art.roundGeom, 'pearl', true);
    this.burstCloud.visible = false;
    this.root.add(this.burstCloud);

    this.hallLight = new THREE.PointLight(0xfff4d6, 0.85, 48);
    this.hallLight.position.set(getPathCenterX(-176), 12.5, -176);
    this.root.add(this.hallLight);

    interactions.push(
      new MagicFlowerInteraction(flowerHit, this.audio, () => {
        this.flowerOpen = true;
      }),
      new BalloonBurstInteraction(sphereHit, this.audio, () => {
        this.burstTriggered = true;
        this.centerpiece.visible = false;
        this.burstCloud.visible = true;
      })
    );
    return interactions;
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;

    this.ferrisBoost = Math.max(0, this.ferrisBoost - delta * 1.1);
    this.carouselBoost = Math.max(0, this.carouselBoost - delta * 1.1);
    this.ferrisWheel.rotation.z += delta * (0.45 + this.ferrisBoost * 0.9);
    this.carouselSpinner.rotation.y += delta * (0.85 + this.carouselBoost * 1.7);

    this.dragon.position.y = 10.6 + Math.sin(elapsed * 1.8) * 0.5;
    this.chandeliers.forEach((ch, idx) => {
      ch.rotation.y = elapsed * (0.45 + idx * 0.12);
    });

    // Parada finałowa przebiegająca przez środek krętego dywanu
    this.crossingParade.forEach((p) => {
      const w = Math.sin(elapsed * p.speed + p.phase);
      const v = Math.cos(elapsed * p.speed + p.phase);
      p.group.position.x = getPathCenterX(p.z) + w * p.amp;
      p.group.position.z = p.z;
      p.group.position.y = Math.abs(Math.sin(elapsed * 8.0 + p.phase)) * p.hop;
      p.shadow.position.y = 0.06 - p.group.position.y;
      p.group.rotation.y = v >= 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    this.bouncyParade.forEach((c) => {
      if (c.bounce > 0) {
        c.bounce = Math.max(0, c.bounce - delta * 2.1);
        c.obj.position.y = c.baseY + Math.sin(c.bounce * Math.PI) * 1.25;
        c.obj.rotation.y += delta * 4.5 * c.bounce;
      } else if (!this.crossingParade.some((p) => p.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });

    if (this.flowerOpen) {
      this.flowerAnim = Math.min(1, this.flowerAnim + delta * 1.8);
      this.magicFlower.petals.children.forEach((p) => {
        p.rotation.x = this.flowerAnim * 0.62;
      });
      this.flowerLight.intensity = 0.65 + this.flowerAnim * 1.0;

      this.flowerButterflies.forEach((bf, i) => {
        bf.group.visible = true;
        const a = bf.angle + elapsed * 2.5;
        const r = 1.9 + Math.sin(elapsed * 2.8 + i) * 0.5;
        bf.group.position.set(
          this.flowerOrigin.x + Math.cos(a) * r,
          5.8 + Math.sin(elapsed * 3.6 + i) * 0.85,
          this.flowerOrigin.z + Math.sin(a) * r
        );
        const w = Math.sin(elapsed * 16 + i) * 0.8;
        bf.leftWing.rotation.z = w;
        bf.rightWing.rotation.z = -w;
      });
    }

    if (!this.burstTriggered) {
      this.centerpiece.rotation.y = elapsed * 1.5;
      const pulse = 1 + Math.sin(elapsed * 5.0) * 0.08;
      this.centerpiece.scale.setScalar(pulse);
    } else {
      this.burstAnim += delta;
      this.hallLight.intensity = 0.85 + Math.sin(Math.min(1, this.burstAnim) * Math.PI) * 0.9;
      for (let i = 0; i < this.burstPositions.length; i++) {
        this.burstPositions[i].addScaledVector(this.burstVelocities[i], delta);
        this.burstVelocities[i].multiplyScalar(0.982);
        this.burstVelocities[i].y += delta * 0.6;
        this.dummy.position.copy(this.burstPositions[i]);
        this.dummy.scale.setScalar(0.46);
        this.dummy.updateMatrix();
        this.burstCloud.setMatrixAt(i, this.dummy.matrix);
      }
      this.burstCloud.instanceMatrix.needsUpdate = true;
    }
  }

  public reset(): void {
    this.flowerOpen = false;
    this.flowerAnim = 0;
    this.burstTriggered = false;
    this.burstAnim = 0;
    this.ferrisBoost = 0;
    this.carouselBoost = 0;
    this.bouncyParade.forEach((c) => {
      c.bounce = 0;
      if (!this.crossingParade.some((p) => p.group === c.obj)) {
        c.obj.position.y = c.baseY;
      }
    });
    if (this.magicFlower) {
      this.magicFlower.petals.children.forEach((p) => {
        p.rotation.x = 0;
      });
    }
    this.flowerButterflies.forEach((bf) => (bf.group.visible = false));
    if (this.centerpiece) this.centerpiece.visible = true;
    if (this.burstCloud) this.burstCloud.visible = false;
    this.burstPositions.forEach((p) => p.copy(this.centerpieceOrigin));
  }
}
