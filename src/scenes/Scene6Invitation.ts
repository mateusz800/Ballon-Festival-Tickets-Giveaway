import * as THREE from 'three';
import { AudioManager } from '../core/AudioManager';
import { BalloonArtObjects, BalloonInstanceSpec } from '../core/BalloonArtObjects';
import { BalloonMaterials } from '../core/BalloonMaterials';
import { GroundTextures } from '../core/GroundTextures';
import { ChestOpenInteraction } from '../interactions/MicroInteractions';
import { MicroInteraction } from '../types/experience';
import { BaseScene } from './BaseScene';

export class Scene6Invitation extends BaseScene {
  private chest!: {
    group: THREE.Group;
    lid: THREE.Group;
    ticket: THREE.Group;
    innerGlow: THREE.PointLight;
  };
  private clusters: THREE.Group[] = [];
  private confettiBurst!: THREE.InstancedMesh;
  private burstPos: THREE.Vector3[] = [];
  private burstVel: THREE.Vector3[] = [];
  private dummy = new THREE.Object3D();

  private chestOpened = false;
  private openProgress = 0;
  private ticketRise = 0;

  constructor(
    art: BalloonArtObjects,
    materials: BalloonMaterials,
    private readonly audio: AudioManager,
    private readonly onChestOpened: () => void
  ) {
    super('invitation', art, materials);
  }

  protected build(): MicroInteraction[] {
    const palette = this.materials.palettes.finale;

    // Teksturowana scena królewska pod skrzynią + dywan prowadzący do skarbu
    const groundTex = new GroundTextures();
    const stageFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 50),
      groundTex.createMaterial('invitation')
    );
    stageFloor.rotation.x = -Math.PI / 2;
    stageFloor.position.set(0, -0.02, -221);
    stageFloor.receiveShadow = true;
    this.root.add(stageFloor);

    const royalRunner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 30),
      new THREE.MeshStandardMaterial({
        color: 0x4b123b,
        roughness: 0.76,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    royalRunner.rotation.x = -Math.PI / 2;
    royalRunner.position.set(0, 0.02, -211);
    royalRunner.receiveShadow = true;
    this.root.add(royalRunner);

    // Gęste kulisy i ściany z balonów zamykające kadr za i wokół skrzyni
    const backdropSpecs: BalloonInstanceSpec[] = [];
    for (let x = -16; x <= 16; x += 2.0) {
      for (let y = 0; y < 6; y++) {
        backdropSpecs.push({
          position: new THREE.Vector3(x, 1.0 + y * 2.1, -228),
          scale: new THREE.Vector3(1.9, 1.8, 1.6),
          color: (Math.abs(Math.round(x)) + y) % 3 === 0 ? 0x262047 : palette[(Math.abs(Math.round(x)) + y) % palette.length],
        });
      }
    }
    for (let z = -202; z >= -226; z -= 2.4) {
      for (const side of [-1, 1]) {
        backdropSpecs.push({
          position: new THREE.Vector3(side * 12.5, 1.2, z),
          scale: new THREE.Vector3(1.8, 2.2, 2.0),
          color: palette[Math.abs(Math.round(z)) % palette.length],
        });
        backdropSpecs.push({
          position: new THREE.Vector3(side * 13.5, 4.4, z),
          scale: new THREE.Vector3(1.8, 2.2, 2.0),
          color: 0x262047,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(backdropSpecs, this.art.roundGeom, 'classic'));

    // Okrągłe podium z balonów pod skrzynią
    const podiumSpecs: BalloonInstanceSpec[] = [];
    for (let ring = 0; ring < 2; ring++) {
      const r = 3.2 + ring * 0.9;
      const count = 20 + ring * 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        podiumSpecs.push({
          position: new THREE.Vector3(Math.cos(a) * r, 0.28 - ring * 0.14, -220 + Math.sin(a) * r),
          scale: new THREE.Vector3(0.65, 0.36, 0.65),
          color: i % 2 === 0 ? 0xf6c95b : 0xffafcc,
        });
      }
    }
    this.root.add(this.art.createInstancedMesh(podiumSpecs, this.art.roundGeom, 'pearl'));

    // Monumentalna balonowa skrzynia skarbów z biletem 3D w środku
    this.chest = this.art.createBalloonTreasureChest();
    this.chest.group.position.set(0, 0.35, -220);
    this.root.add(this.chest.group);

    // Duży niewidoczny hitbox na skrzyni
    const chestHit = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 4.8, 4.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    chestHit.position.set(0, 2.0, 0);
    this.chest.group.add(chestHit);

    // Złote kolumny i łuk za skrzynią
    [-5.8, 5.8].forEach((x) => {
      const pillar = this.art.createBalloonHelixPillar(7.2, 0.72, [0xf6c95b, 0xffafcc, 0xa2d2ff, 0xffffff]);
      pillar.position.set(x, 0, -222.5);
      this.root.add(pillar);
    });
    const backArch = this.art.createBalloonArchway(6.0, [0xf6c95b, 0xffafcc, 0xffffff, 0xa2d2ff], 'glow');
    backArch.position.set(0, 0, -223);
    this.root.add(backArch);

    // Dekoracyjne bukiety balonów wokół skrzyni
    [
      [-4.6, 1.4, -218.5],
      [4.6, 1.6, -218.5],
      [-5.6, 4.2, -221.5],
      [5.6, 4.0, -221.5],
    ].forEach(([x, y, z], idx) => {
      const cluster = this.art.createBalloonCluster(7, [
        palette[idx % palette.length],
        0xf6c95b,
        0xffafcc,
      ]);
      cluster.position.set(x, y, z);
      this.clusters.push(cluster);
      this.root.add(cluster);
    });

    // Złote mini-baloniki wybuchające ze skrzyni po jej otwarciu
    const burstSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 64; i++) {
      const p = new THREE.Vector3(0, 2.2, -220);
      this.burstPos.push(p.clone());
      const a = (i / 64) * Math.PI * 2 * 3;
      const spd = 2.0 + Math.random() * 5.0;
      this.burstVel.push(new THREE.Vector3(Math.cos(a) * spd, 4.5 + Math.random() * 5.5, Math.sin(a) * spd * 0.7));
      burstSpecs.push({
        position: p,
        scale: new THREE.Vector3(0.28, 0.32, 0.28),
        color: i % 2 === 0 ? 0xffe066 : palette[i % palette.length],
      });
    }
    this.confettiBurst = this.art.createInstancedMesh(burstSpecs, this.art.roundGeom, 'glow', true);
    this.confettiBurst.visible = false;
    this.root.add(this.confettiBurst);

    const light = new THREE.PointLight(0xffe09c, 1.05, 24);
    light.position.set(0, 5.2, -214);
    this.root.add(light);

    return [
      new ChestOpenInteraction(chestHit, this.audio, () => {
        this.chestOpened = true;
        this.chest.ticket.visible = true;
        this.confettiBurst.visible = true;
        this.onChestOpened();
      }),
    ];
  }

  public update(elapsed: number, delta: number): void {
    if (!this.built) return;

    this.clusters.forEach((c, i) => {
      c.position.y += Math.sin(elapsed * 1.9 + i) * delta * 0.18;
      c.rotation.y = Math.sin(elapsed * 0.8 + i) * 0.15;
    });

    if (!this.chestOpened) {
      // Zachęcające delikatne pulsowanie zamkniętej skrzyni
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.025;
      this.chest.group.scale.setScalar(pulse);
      this.chest.innerGlow.intensity = 0.45 + Math.sin(elapsed * 5.0) * 0.2;
    } else {
      this.chest.group.scale.setScalar(1);
      this.openProgress = Math.min(1, this.openProgress + delta * 1.9);
      const eased = 1 - Math.pow(1 - this.openProgress, 3);
      // Wieko otwiera się płynnie do tyłu
      this.chest.lid.rotation.x = -eased * 1.95;
      this.chest.innerGlow.intensity = 0.7 + eased * 0.9;

      // Bilet 3D unosi się ze skrzyni i delikatnie wiruje
      this.ticketRise = Math.min(1, this.ticketRise + delta * 0.95);
      const tEase = 1 - Math.pow(1 - this.ticketRise, 3);
      this.chest.ticket.position.y = 1.4 + tEase * 3.1 + Math.sin(elapsed * 2.8) * 0.12;
      this.chest.ticket.position.z = tEase * 1.4;
      this.chest.ticket.rotation.y = Math.sin(elapsed * 1.8) * 0.28 + (1 - tEase) * Math.PI;
      this.chest.ticket.scale.setScalar(0.7 + tEase * 0.45);

      for (let i = 0; i < this.burstPos.length; i++) {
        this.burstPos[i].addScaledVector(this.burstVel[i], delta);
        this.burstVel[i].multiplyScalar(0.97);
        this.burstVel[i].y -= delta * 2.2;
        this.dummy.position.copy(this.burstPos[i]);
        this.dummy.scale.setScalar(0.28);
        this.dummy.updateMatrix();
        this.confettiBurst.setMatrixAt(i, this.dummy.matrix);
      }
      this.confettiBurst.instanceMatrix.needsUpdate = true;
    }
  }

  public reset(): void {
    this.chestOpened = false;
    this.openProgress = 0;
    this.ticketRise = 0;
    if (this.chest) {
      this.chest.lid.rotation.x = 0;
      this.chest.ticket.visible = false;
      this.chest.ticket.position.set(0, 1.4, 0);
      this.chest.ticket.rotation.set(0, 0, 0);
      this.chest.group.scale.setScalar(1);
    }
    if (this.confettiBurst) this.confettiBurst.visible = false;
    this.burstPos.forEach((p) => p.set(0, 2.2, -220));
  }
}
