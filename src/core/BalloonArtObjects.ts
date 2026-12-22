import * as THREE from 'three';
import { BalloonMaterials, LatexFinish } from './BalloonMaterials';

export interface BalloonInstanceSpec {
  position: THREE.Vector3;
  rotation?: THREE.Euler;
  scale: THREE.Vector3;
  color: number;
}

/**
 * Generator autentycznych geometrii i monumentalnych rzeźb Balloon Art.
 */
export class BalloonArtObjects {
  public readonly roundGeom: THREE.BufferGeometry;
  public readonly twist260Geom: THREE.BufferGeometry;
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();

  constructor(private readonly materials: BalloonMaterials) {
    this.roundGeom = this.createRoundBalloonGeometry();
    this.twist260Geom = this.createTwist260Geometry();
  }

  private createRoundBalloonGeometry(): THREE.BufferGeometry {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.58),
      new THREE.Vector2(0.06, -0.56), // kołnierz supełka
      new THREE.Vector2(0.02, -0.51), // przewężenie przy wiązaniu
      new THREE.Vector2(0.14, -0.42),
      new THREE.Vector2(0.32, -0.24),
      new THREE.Vector2(0.42, -0.02),
      new THREE.Vector2(0.43, 0.16),
      new THREE.Vector2(0.34, 0.36),
      new THREE.Vector2(0.17, 0.49),
      new THREE.Vector2(0.0, 0.53),
    ];
    const geom = new THREE.LatheGeometry(pts, 24);
    geom.computeVertexNormals();
    geom.computeTangents();
    return geom;
  }

  private createTwist260Geometry(): THREE.BufferGeometry {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.5),
      new THREE.Vector2(0.028, -0.47),
      new THREE.Vector2(0.14, -0.38),
      new THREE.Vector2(0.16, -0.15),
      new THREE.Vector2(0.16, 0.15),
      new THREE.Vector2(0.14, 0.38),
      new THREE.Vector2(0.028, 0.47),
      new THREE.Vector2(0.0, 0.5),
    ];
    const geom = new THREE.LatheGeometry(pts, 16);
    geom.computeVertexNormals();
    geom.computeTangents();
    return geom;
  }

  public createInstancedMesh(
    specs: BalloonInstanceSpec[],
    geometry: THREE.BufferGeometry,
    finish: LatexFinish = 'classic',
    dynamic = false
  ): THREE.InstancedMesh {
    const mat = this.materials.getInstancedMaterial(finish);
    const mesh = new THREE.InstancedMesh(geometry, mat, specs.length);

    for (let idx = 0; idx < specs.length; idx++) {
      const spec = specs[idx];
      this.dummy.position.copy(spec.position);
      if (spec.rotation) this.dummy.rotation.copy(spec.rotation);
      else this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.copy(spec.scale);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);
      mesh.setColorAt(idx, this.tmpColor.setHex(spec.color));
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (dynamic) {
      mesh.frustumCulled = false;
    } else {
      mesh.computeBoundingSphere();
    }
    return mesh;
  }

  public addTwistBetween(
    specs: BalloonInstanceSpec[],
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    color: number
  ): void {
    this.tmpDir.subVectors(b, a);
    const len = this.tmpDir.length();
    if (len < 0.001) return;
    this.tmpMid.addVectors(a, b).multiplyScalar(0.5);
    this.tmpQuat.setFromUnitVectors(this.upVec, this.tmpDir.normalize());
    this.tmpEuler.setFromQuaternion(this.tmpQuat);
    specs.push({
      position: this.tmpMid.clone(),
      rotation: this.tmpEuler.clone(),
      scale: new THREE.Vector3(radius / 0.16, len, radius / 0.16),
      color,
    });
  }

  public addSegmentedCurve(
    specs: BalloonInstanceSpec[],
    points: THREE.Vector3[],
    segments: number,
    radiusStart: number,
    radiusEnd: number,
    colors: number[]
  ): void {
    const curve = new THREE.CatmullRomCurve3(points);
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const p0 = curve.getPoint(t0);
      const p1 = curve.getPoint(t1);
      const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, (t0 + t1) * 0.5);
      this.addTwistBetween(specs, p0, p1, r, colors[i % colors.length]);
    }
  }

  /** Złoty balonik ze sznureczkiem (wyrazisty, kontrastowy bohater filmu!) */
  public createGoldenGuideBalloon(): {
    root: THREE.Group;
    balloon: THREE.Mesh;
    ribbon: THREE.Mesh;
  } {
    const root = new THREE.Group();
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc114,
      metalness: 0.56,
      roughness: 0.22,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(0x994c00),
      emissiveIntensity: 0.22,
      envMapIntensity: 1.0,
      transparent: false,
      opacity: 1,
    });
    const balloon = new THREE.Mesh(this.roundGeom, goldMat);
    root.add(balloon);

    // Wyraźna złota wstążka / sznureczek
    const stringCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.55, 0),
      new THREE.Vector3(0.06, -0.92, 0.04),
      new THREE.Vector3(-0.07, -1.35, -0.04),
      new THREE.Vector3(0.05, -1.82, 0.06),
      new THREE.Vector3(-0.03, -2.28, 0),
    ]);
    const ribbonGeom = new THREE.TubeGeometry(stringCurve, 24, 0.028, 8, false);
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xe6a817,
      emissive: new THREE.Color(0x7a3e00),
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.42,
    });
    const ribbon = new THREE.Mesh(ribbonGeom, ribbonMat);
    root.add(ribbon);

    return { root, balloon, ribbon };
  }

  /** Spirala / kolumna balonowa (element architektoniczny balloon art) */
  public createBalloonHelixPillar(height = 6, radius = 0.7, colors = [0xf6c95b, 0xff595e, 0x00bbf9, 0x8ac926]): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const layers = Math.round(height * 2.4);
    for (let y = 0; y < layers; y++) {
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + y * 0.45;
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * radius * 0.55, y * 0.42 + 0.25, Math.sin(a) * radius * 0.55),
          scale: new THREE.Vector3(radius * 0.68, radius * 0.7, radius * 0.68),
          color: colors[(y + c) % colors.length],
        });
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Gigantyczne balonowe drzewo ze skręcanym pniem, konarami, koroną i pnączami */
  public createBalloonTree(scale = 1, palette: number[]): THREE.Group {
    const group = new THREE.Group();
    const twistSpecs: BalloonInstanceSpec[] = [];
    const roundSpecs: BalloonInstanceSpec[] = [];

    const trunkColors = [0x8d5524, 0xa86b38, 0x7a461c];
    for (let b = 0; b < 4; b++) {
      const angle = (b / 4) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let h = 0; h <= 5; h++) {
        const y = h * 1.15 * scale;
        const twist = angle + h * 0.45;
        const r = (0.38 - h * 0.03) * scale;
        pts.push(new THREE.Vector3(Math.cos(twist) * r, y, Math.sin(twist) * r));
      }
      this.addSegmentedCurve(twistSpecs, pts, 7, 0.24 * scale, 0.16 * scale, trunkColors);
    }

    for (let br = 0; br < 4; br++) {
      const a = (br / 4) * Math.PI * 2 + 0.3;
      this.addSegmentedCurve(
        twistSpecs,
        [
          new THREE.Vector3(0, 4.3 * scale, 0),
          new THREE.Vector3(Math.cos(a) * 1.2 * scale, 5.1 * scale, Math.sin(a) * 1.2 * scale),
          new THREE.Vector3(Math.cos(a) * 2.1 * scale, 5.6 * scale, Math.sin(a) * 2.1 * scale),
        ],
        4,
        0.16 * scale,
        0.11 * scale,
        trunkColors
      );
    }

    const crownCenter = new THREE.Vector3(0, 6.2 * scale, 0);
    for (let i = 0; i < 72; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 72);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = (1.4 + (i % 4) * 0.36) * scale;
      const pos = new THREE.Vector3(
        crownCenter.x + Math.sin(phi) * Math.cos(theta) * rad * 1.25,
        crownCenter.y + Math.cos(phi) * rad * 0.85,
        crownCenter.z + Math.sin(phi) * Math.sin(theta) * rad * 1.25
      );
      const s = (0.64 + (i % 5) * 0.16) * scale;
      roundSpecs.push({
        position: pos,
        rotation: new THREE.Euler((i % 3) * 0.22, theta, (i % 2) * 0.22),
        scale: new THREE.Vector3(s, s * 1.12, s),
        color: palette[i % palette.length],
      });
    }

    for (let v = 0; v < 3; v++) {
      const a = v * 2.1;
      const vx = Math.cos(a) * 2.0 * scale;
      const vz = Math.sin(a) * 2.0 * scale;
      this.addSegmentedCurve(
        twistSpecs,
        [
          new THREE.Vector3(vx, 5.2 * scale, vz),
          new THREE.Vector3(vx * 1.05, 3.6 * scale, vz * 1.05),
          new THREE.Vector3(vx * 0.96, 2.2 * scale, vz * 0.96),
        ],
        5,
        0.08 * scale,
        0.05 * scale,
        [0x38b000, 0x70e000]
      );
    }

    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    return group;
  }

  /** Kwiat z balonowych płatków i skręcanej łodygi */
  public createBalloonFlower(
    scale = 1,
    petalColor = 0xff595e,
    centerColor = 0xffca3a,
    stemColor = 0x38b000
  ): { group: THREE.Group; petals: THREE.Group } {
    const group = new THREE.Group();
    const stemSpecs: BalloonInstanceSpec[] = [];
    this.addSegmentedCurve(
      stemSpecs,
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.15 * scale, 1.2 * scale, 0),
        new THREE.Vector3(-0.05 * scale, 2.4 * scale, 0.1 * scale),
        new THREE.Vector3(0, 3.3 * scale, 0),
      ],
      6,
      0.16 * scale,
      0.12 * scale,
      [stemColor]
    );
    stemSpecs.push({
      position: new THREE.Vector3(0.45 * scale, 1.3 * scale, 0),
      rotation: new THREE.Euler(0, 0, -0.9),
      scale: new THREE.Vector3(0.9 * scale, 1.1 * scale, 0.6 * scale),
      color: stemColor,
    });
    stemSpecs.push({
      position: new THREE.Vector3(-0.42 * scale, 1.8 * scale, 0.1 * scale),
      rotation: new THREE.Euler(0, 0, 0.9),
      scale: new THREE.Vector3(0.9 * scale, 1.1 * scale, 0.6 * scale),
      color: stemColor,
    });
    group.add(this.createInstancedMesh(stemSpecs, this.twist260Geom, 'classic'));

    const head = new THREE.Group();
    head.position.set(0, 3.35 * scale, 0);
    const petals = new THREE.Group();

    const petalMat = this.materials.getColorMaterial(petalColor, 'pearl');
    const centerMat = this.materials.getColorMaterial(centerColor, 'classic');

    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(this.roundGeom, centerMat);
      const a = (i / 6) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.24 * scale;
      b.position.set(Math.cos(a) * r, 0.1 * scale, Math.sin(a) * r);
      b.scale.setScalar(0.38 * scale);
      head.add(b);
    }

    for (let i = 0; i < 8; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 8) * Math.PI * 2;
      const petalBalloon = new THREE.Mesh(this.roundGeom, petalMat);
      petalBalloon.position.set(0, 0.1 * scale, 0.68 * scale);
      petalBalloon.rotation.x = Math.PI * 0.42;
      petalBalloon.scale.set(0.62 * scale, 0.95 * scale, 0.42 * scale);
      pivot.add(petalBalloon);
      petals.add(pivot);
    }

    head.add(petals);
    group.add(head);
    return { group, petals };
  }

  /** Balonowy słoń */
  public createBalloonElephant(scale = 1): { group: THREE.Group; trunk: THREE.Group } {
    const group = new THREE.Group();
    const gray = 0x8d99ae;
    const lightGray = 0xa8b4c7;
    const roundSpecs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const row = Math.floor(i / 8) - 1;
      roundSpecs.push({
        position: new THREE.Vector3(
          Math.cos(a) * 0.55 * scale,
          1.45 * scale + Math.sin(a) * 0.42 * scale,
          row * 0.58 * scale
        ),
        rotation: new THREE.Euler(0.2 * row, a, 0.15),
        scale: new THREE.Vector3(0.85 * scale, 0.95 * scale, 0.85 * scale),
        color: i % 2 === 0 ? gray : lightGray,
      });
    }

    for (const [lx, lz] of [
      [-0.45, -0.65],
      [0.45, -0.65],
      [-0.45, 0.65],
      [0.45, 0.65],
    ]) {
      for (let seg = 0; seg < 2; seg++) {
        twistSpecs.push({
          position: new THREE.Vector3(lx * scale, (0.35 + seg * 0.58) * scale, lz * scale),
          scale: new THREE.Vector3(1.5 * scale, 0.62 * scale, 1.5 * scale),
          color: gray,
        });
      }
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      roundSpecs.push({
        position: new THREE.Vector3(
          Math.cos(a) * 0.25 * scale,
          1.95 * scale + Math.sin(a) * 0.25 * scale,
          1.15 * scale
        ),
        scale: new THREE.Vector3(0.68 * scale, 0.72 * scale, 0.68 * scale),
        color: gray,
      });
    }
    for (const side of [-1, 1]) {
      for (let e = 0; e < 4; e++) {
        roundSpecs.push({
          position: new THREE.Vector3(
            side * (0.72 + (e % 2) * 0.25) * scale,
            (1.95 + Math.floor(e / 2) * 0.34) * scale,
            1.02 * scale
          ),
          rotation: new THREE.Euler(0.1, side * 0.35, 0),
          scale: new THREE.Vector3(0.62 * scale, 0.78 * scale, 0.32 * scale),
          color: lightGray,
        });
      }
      this.addTwistBetween(
        twistSpecs,
        new THREE.Vector3(side * 0.24 * scale, 1.65 * scale, 1.35 * scale),
        new THREE.Vector3(side * 0.32 * scale, 1.78 * scale, 1.85 * scale),
        0.07 * scale,
        0xf8f9fa
      );
    }

    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));

    const trunk = new THREE.Group();
    trunk.position.set(0, 1.82 * scale, 1.45 * scale);
    const trunkSpecs: BalloonInstanceSpec[] = [];
    this.addSegmentedCurve(
      trunkSpecs,
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.45 * scale, 0.32 * scale),
        new THREE.Vector3(0, -0.82 * scale, 0.18 * scale),
        new THREE.Vector3(0, -0.68 * scale, 0.45 * scale),
      ],
      6,
      0.16 * scale,
      0.08 * scale,
      [gray, lightGray]
    );
    trunk.add(this.createInstancedMesh(trunkSpecs, this.twist260Geom, 'classic'));
    group.add(trunk);

    return { group, trunk };
  }

  /** Balonowa żyrafa */
  public createBalloonGiraffe(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const yellow = 0xffca3a;
    const orange = 0xff924c;

    const legs = [
      [-0.3, -0.45],
      [0.3, -0.45],
      [-0.3, 0.45],
      [0.3, 0.45],
    ];
    legs.forEach(([x, z], idx) => {
      this.addTwistBetween(
        specs,
        new THREE.Vector3(x * scale, 0, z * scale),
        new THREE.Vector3(x * scale, 1.65 * scale, z * scale),
        0.14 * scale,
        idx % 2 === 0 ? yellow : orange
      );
    });

    this.addSegmentedCurve(
      specs,
      [
        new THREE.Vector3(0, 1.65 * scale, -0.55 * scale),
        new THREE.Vector3(0, 1.72 * scale, 0.55 * scale),
        new THREE.Vector3(0, 3.2 * scale, 0.72 * scale),
        new THREE.Vector3(0, 4.55 * scale, 0.85 * scale),
        new THREE.Vector3(0, 4.42 * scale, 1.28 * scale),
      ],
      9,
      0.23 * scale,
      0.15 * scale,
      [yellow, orange]
    );

    for (const sx of [-0.12, 0.12]) {
      this.addTwistBetween(
        specs,
        new THREE.Vector3(sx * scale, 4.6 * scale, 0.86 * scale),
        new THREE.Vector3(sx * 1.4 * scale, 5.0 * scale, 0.84 * scale),
        0.06 * scale,
        orange
      );
    }

    group.add(this.createInstancedMesh(specs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Balonowy lew */
  public createBalloonLion(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const roundSpecs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];
    const gold = 0xf4a261;
    const mane = 0xe76f51;

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      roundSpecs.push({
        position: new THREE.Vector3(
          Math.cos(a) * 0.52 * scale,
          1.28 * scale + Math.sin(a) * 0.52 * scale,
          0.72 * scale
        ),
        scale: new THREE.Vector3(0.45 * scale, 0.48 * scale, 0.45 * scale),
        color: i % 2 === 0 ? mane : 0xe9c46a,
      });
    }
    for (let z = -0.5; z <= 0.6; z += 0.35) {
      roundSpecs.push({
        position: new THREE.Vector3(0, 0.95 * scale, z * scale),
        scale: new THREE.Vector3(0.8 * scale, 0.78 * scale, 0.8 * scale),
        color: gold,
      });
    }
    for (const [lx, lz] of [
      [-0.32, -0.45],
      [0.32, -0.45],
      [-0.32, 0.45],
      [0.32, 0.45],
    ]) {
      this.addTwistBetween(
        twistSpecs,
        new THREE.Vector3(lx * scale, 0, lz * scale),
        new THREE.Vector3(lx * scale, 0.9 * scale, lz * scale),
        0.15 * scale,
        gold
      );
    }

    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Balonowa małpka */
  public createBalloonMonkey(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const twistSpecs: BalloonInstanceSpec[] = [];
    const roundSpecs: BalloonInstanceSpec[] = [];
    const brown = 0x9c6644;
    const tan = 0xe6ccb2;

    this.addSegmentedCurve(
      twistSpecs,
      [new THREE.Vector3(0, 0.4 * scale, 0), new THREE.Vector3(0, 1.15 * scale, 0.1 * scale)],
      3,
      0.18 * scale,
      0.16 * scale,
      [brown]
    );
    this.addSegmentedCurve(
      twistSpecs,
      [
        new THREE.Vector3(0, 0.45 * scale, -0.1 * scale),
        new THREE.Vector3(0.35 * scale, 0.7 * scale, -0.55 * scale),
        new THREE.Vector3(0.15 * scale, 1.25 * scale, -0.7 * scale),
        new THREE.Vector3(-0.2 * scale, 1.45 * scale, -0.5 * scale),
      ],
      6,
      0.08 * scale,
      0.06 * scale,
      [brown]
    );
    for (const side of [-1, 1]) {
      this.addTwistBetween(
        twistSpecs,
        new THREE.Vector3(side * 0.18 * scale, 1.05 * scale, 0),
        new THREE.Vector3(side * 0.55 * scale, 1.55 * scale, 0.22 * scale),
        0.09 * scale,
        brown
      );
      this.addTwistBetween(
        twistSpecs,
        new THREE.Vector3(side * 0.15 * scale, 0.45 * scale, 0),
        new THREE.Vector3(side * 0.35 * scale, 0.05 * scale, 0.25 * scale),
        0.09 * scale,
        brown
      );
      roundSpecs.push({
        position: new THREE.Vector3(side * 0.35 * scale, 1.38 * scale, 0.08 * scale),
        scale: new THREE.Vector3(0.28 * scale, 0.28 * scale, 0.18 * scale),
        color: tan,
      });
    }
    roundSpecs.push({
      position: new THREE.Vector3(0, 1.38 * scale, 0.14 * scale),
      scale: new THREE.Vector3(0.55 * scale, 0.55 * scale, 0.55 * scale),
      color: brown,
    });
    roundSpecs.push({
      position: new THREE.Vector3(0, 1.32 * scale, 0.36 * scale),
      scale: new THREE.Vector3(0.38 * scale, 0.32 * scale, 0.32 * scale),
      color: tan,
    });

    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    return group;
  }

  /** Balonowa papuga */
  public createBalloonParrot(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const roundSpecs: BalloonInstanceSpec[] = [
      { position: new THREE.Vector3(0, 0.45 * scale, 0), scale: new THREE.Vector3(0.45 * scale, 0.65 * scale, 0.45 * scale), color: 0xff595e },
      { position: new THREE.Vector3(0, 0.92 * scale, 0.08 * scale), scale: new THREE.Vector3(0.4 * scale, 0.42 * scale, 0.4 * scale), color: 0xff595e },
      { position: new THREE.Vector3(-0.24 * scale, 0.48 * scale, -0.05 * scale), rotation: new THREE.Euler(0.3, 0, 0.2), scale: new THREE.Vector3(0.22 * scale, 0.58 * scale, 0.32 * scale), color: 0x1982c4 },
      { position: new THREE.Vector3(0.24 * scale, 0.48 * scale, -0.05 * scale), rotation: new THREE.Euler(0.3, 0, -0.2), scale: new THREE.Vector3(0.22 * scale, 0.58 * scale, 0.32 * scale), color: 0xffca3a },
      { position: new THREE.Vector3(0, 0.92 * scale, 0.32 * scale), rotation: new THREE.Euler(1.1, 0, 0), scale: new THREE.Vector3(0.16 * scale, 0.24 * scale, 0.16 * scale), color: 0xffca3a },
    ];
    const twistSpecs: BalloonInstanceSpec[] = [];
    this.addTwistBetween(
      twistSpecs,
      new THREE.Vector3(0, 0.15 * scale, -0.1 * scale),
      new THREE.Vector3(0, -0.55 * scale, -0.45 * scale),
      0.09 * scale,
      0x1982c4
    );
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'pearl'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Balonowy motyl */
  public createBalloonButterfly(
    scale = 1,
    colors = [0xff595e, 0xffca3a, 0x9b5de5, 0x00bbf9]
  ): { group: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
    const group = new THREE.Group();
    const bodySpecs: BalloonInstanceSpec[] = [];
    this.addTwistBetween(
      bodySpecs,
      new THREE.Vector3(0, 0, -0.4 * scale),
      new THREE.Vector3(0, 0, 0.4 * scale),
      0.1 * scale,
      0x2b2d42
    );
    group.add(this.createInstancedMesh(bodySpecs, this.twist260Geom, 'metallic'));

    const buildWing = (side: number) => {
      const wing = new THREE.Group();
      const specs: BalloonInstanceSpec[] = [
        {
          position: new THREE.Vector3(side * 0.48 * scale, 0.05 * scale, 0.16 * scale),
          rotation: new THREE.Euler(Math.PI * 0.5, 0, side * -0.4),
          scale: new THREE.Vector3(0.75 * scale, 0.95 * scale, 0.25 * scale),
          color: colors[0],
        },
        {
          position: new THREE.Vector3(side * 0.36 * scale, 0, -0.22 * scale),
          rotation: new THREE.Euler(Math.PI * 0.5, 0, side * 0.45),
          scale: new THREE.Vector3(0.55 * scale, 0.68 * scale, 0.22 * scale),
          color: colors[1 % colors.length],
        },
        {
          position: new THREE.Vector3(side * 0.58 * scale, 0.08 * scale, 0.18 * scale),
          scale: new THREE.Vector3(0.28 * scale, 0.28 * scale, 0.28 * scale),
          color: colors[2 % colors.length],
        },
      ];
      wing.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
      return wing;
    };

    const leftWing = buildWing(-1);
    const rightWing = buildWing(1);
    group.add(leftWing, rightWing);
    return { group, leftWing, rightWing };
  }

  /** Monumentalny balonowy wieloryb */
  public createBalloonWhale(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const whalePalette = [0x0077b6, 0x0096c7, 0x00b4d8, 0x48cae4, 0x90e0ef];

    const slices = 14;
    for (let s = 0; s < slices; s++) {
      const t = s / (slices - 1);
      const z = THREE.MathUtils.lerp(4.2, -5.2, t) * scale;
      const rx = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.95 * scale;
      const ry = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.45 * scale;
      const count = Math.max(6, Math.round(16 * Math.sin(Math.pow(t, 0.65) * Math.PI)));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const isBelly = Math.sin(a) < -0.2;
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, z),
          rotation: new THREE.Euler(0.15, a, 0),
          scale: new THREE.Vector3(0.68 * scale, 0.72 * scale, 0.68 * scale),
          color: isBelly ? 0xcaf0f8 : whalePalette[(s + i) % 4],
        });
      }
    }

    for (const side of [-1, 1]) {
      for (let f = 0; f < 5; f++) {
        specs.push({
          position: new THREE.Vector3(
            side * (0.4 + f * 0.42) * scale,
            0.1 * scale,
            (-5.2 - f * 0.16) * scale
          ),
          rotation: new THREE.Euler(Math.PI * 0.5, 0, side * 0.35),
          scale: new THREE.Vector3(0.55 * scale, 0.75 * scale, 0.25 * scale),
          color: 0x0077b6,
        });
        specs.push({
          position: new THREE.Vector3(
            side * (1.7 + f * 0.35) * scale,
            -0.55 * scale,
            (1.1 - f * 0.25) * scale
          ),
          rotation: new THREE.Euler(0.3, side * 0.4, side * 1.1),
          scale: new THREE.Vector3(0.42 * scale, 0.65 * scale, 0.24 * scale),
          color: 0x0096c7,
        });
      }
    }

    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Balonowa płaszczka (manta) szybująca nad rafą */
  public createBalloonManta(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let x = -4; x <= 4; x++) {
      const span = 1 - Math.abs(x) * 0.18;
      for (let z = -1; z <= 1; z++) {
        specs.push({
          position: new THREE.Vector3(x * 0.55 * scale, Math.abs(x) * 0.08 * scale, z * 0.48 * scale),
          rotation: new THREE.Euler(Math.PI * 0.5, 0, 0),
          scale: new THREE.Vector3(0.52 * scale, 0.58 * span * scale, 0.24 * scale),
          color: z < 0 ? 0x48cae4 : 0x023e8a,
        });
      }
    }
    const twistSpecs: BalloonInstanceSpec[] = [];
    this.addTwistBetween(
      twistSpecs,
      new THREE.Vector3(0, 0, -0.6 * scale),
      new THREE.Vector3(0, 0.1 * scale, -2.6 * scale),
      0.06 * scale,
      0x023e8a
    );
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Balonowy rekin */
  public createBalloonShark(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let s = 0; s < 10; s++) {
      const t = s / 9;
      const z = THREE.MathUtils.lerp(2.6, -2.8, t) * scale;
      const r = Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.78 * scale;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.85, z),
          scale: new THREE.Vector3(0.42 * scale, 0.45 * scale, 0.48 * scale),
          color: Math.sin(a) < -0.15 ? 0xe9ecef : 0x5c6b73,
        });
      }
    }
    specs.push({
      position: new THREE.Vector3(0, 0.95 * scale, 0.1 * scale),
      rotation: new THREE.Euler(-0.35, 0, 0),
      scale: new THREE.Vector3(0.24 * scale, 0.85 * scale, 0.45 * scale),
      color: 0x4a5759,
    });
    specs.push({
      position: new THREE.Vector3(0, 0.45 * scale, -3.0 * scale),
      rotation: new THREE.Euler(-0.5, 0, 0),
      scale: new THREE.Vector3(0.2 * scale, 0.9 * scale, 0.4 * scale),
      color: 0x4a5759,
    });
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Balonowy konik morski */
  public createBalloonSeahorse(scale = 1, color = 0xff9f1c): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    this.addSegmentedCurve(
      specs,
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.22 * scale, 0.35 * scale, 0),
        new THREE.Vector3(-0.18 * scale, 0.95 * scale, 0),
        new THREE.Vector3(0.14 * scale, 1.55 * scale, 0),
        new THREE.Vector3(0.42 * scale, 1.52 * scale, 0),
      ],
      8,
      0.16 * scale,
      0.08 * scale,
      [color, 0xffca3a]
    );
    group.add(this.createInstancedMesh(specs, this.twist260Geom, 'pearl'));
    return group;
  }

  /** Balonowa ośmiornica */
  public createBalloonOctopus(scale = 1): { group: THREE.Group; tentacles: THREE.Group[] } {
    const group = new THREE.Group();
    const headSpecs: BalloonInstanceSpec[] = [];
    const octoColors = [0xf72585, 0xb5179e, 0x7209b7];

    for (let i = 0; i < 24; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 24);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      headSpecs.push({
        position: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * 0.72 * scale,
          1.15 * scale + Math.cos(phi) * 0.9 * scale,
          Math.sin(phi) * Math.sin(theta) * 0.72 * scale
        ),
        scale: new THREE.Vector3(0.58 * scale, 0.62 * scale, 0.58 * scale),
        color: octoColors[i % octoColors.length],
      });
    }
    group.add(this.createInstancedMesh(headSpecs, this.roundGeom, 'pearl'));

    const tentacles: THREE.Group[] = [];
    for (let t = 0; t < 8; t++) {
      const pivot = new THREE.Group();
      const angle = (t / 8) * Math.PI * 2;
      pivot.position.set(
        Math.cos(angle) * 0.55 * scale,
        0.45 * scale,
        Math.sin(angle) * 0.55 * scale
      );
      pivot.rotation.y = -angle;

      const tSpecs: BalloonInstanceSpec[] = [];
      this.addSegmentedCurve(
        tSpecs,
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.8 * scale, -0.25 * scale, 0),
          new THREE.Vector3(1.55 * scale, 0.1 * scale, 0.25 * scale),
          new THREE.Vector3(2.25 * scale, -0.18 * scale, -0.15 * scale),
        ],
        6,
        0.16 * scale,
        0.06 * scale,
        octoColors
      );
      pivot.add(this.createInstancedMesh(tSpecs, this.twist260Geom, 'classic'));
      tentacles.push(pivot);
      group.add(pivot);
    }

    return { group, tentacles };
  }

  /** Balonowa meduza */
  public createBalloonJellyfish(scale = 1, color = 0x72efdd): THREE.Group {
    const group = new THREE.Group();
    const bellSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const ring = i % 2 === 0 ? 0.62 : 0.34;
      bellSpecs.push({
        position: new THREE.Vector3(
          Math.cos(a) * ring * scale,
          (i % 2 === 0 ? 0 : 0.26) * scale,
          Math.sin(a) * ring * scale
        ),
        scale: new THREE.Vector3(0.48 * scale, 0.55 * scale, 0.48 * scale),
        color,
      });
    }
    group.add(this.createInstancedMesh(bellSpecs, this.roundGeom, 'translucent'));

    const strandSpecs: BalloonInstanceSpec[] = [];
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      this.addSegmentedCurve(
        strandSpecs,
        [
          new THREE.Vector3(Math.cos(a) * 0.35 * scale, -0.1 * scale, Math.sin(a) * 0.35 * scale),
          new THREE.Vector3(Math.cos(a + 0.3) * 0.42 * scale, -0.9 * scale, Math.sin(a + 0.3) * 0.42 * scale),
          new THREE.Vector3(Math.cos(a) * 0.28 * scale, -1.75 * scale, Math.sin(a) * 0.28 * scale),
        ],
        5,
        0.07 * scale,
        0.03 * scale,
        [color, 0xc77dff]
      );
    }
    group.add(this.createInstancedMesh(strandSpecs, this.twist260Geom, 'translucent'));
    return group;
  }

  /** Balonowa rybka */
  public createBalloonFish(scale = 1, colorA = 0xff9f1c, colorB = 0xffffff): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [
      { position: new THREE.Vector3(0, 0, 0.25 * scale), scale: new THREE.Vector3(0.45 * scale, 0.52 * scale, 0.6 * scale), color: colorA },
      { position: new THREE.Vector3(0, 0, -0.1 * scale), scale: new THREE.Vector3(0.42 * scale, 0.48 * scale, 0.52 * scale), color: colorB },
      {
        position: new THREE.Vector3(0, 0.14 * scale, -0.52 * scale),
        rotation: new THREE.Euler(0.6, 0, 0),
        scale: new THREE.Vector3(0.18 * scale, 0.45 * scale, 0.32 * scale),
        color: colorA,
      },
      {
        position: new THREE.Vector3(0, -0.14 * scale, -0.52 * scale),
        rotation: new THREE.Euler(-0.6, 0, 0),
        scale: new THREE.Vector3(0.18 * scale, 0.45 * scale, 0.32 * scale),
        color: colorA,
      },
    ];
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Balonowa rafa koralowa / wodorost */
  public createBalloonCoral(scale = 1, colors = [0xff4d6d, 0xff8fa3, 0xc77dff]): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      const h = (1.1 + (b % 3) * 0.55) * scale;
      this.addSegmentedCurve(
        specs,
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(Math.cos(a) * 0.35 * scale, h * 0.55, Math.sin(a) * 0.35 * scale),
          new THREE.Vector3(Math.cos(a + 0.2) * 0.6 * scale, h, Math.sin(a + 0.2) * 0.6 * scale),
        ],
        4,
        0.13 * scale,
        0.08 * scale,
        colors
      );
    }
    group.add(this.createInstancedMesh(specs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Wysokie falujące podwodne balonowe wodorosty */
  public createBalloonKelp(height = 6.5, color = 0x06d6a0): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let strand = 0; strand < 3; strand++) {
      const ox = (strand - 1) * 0.35;
      const oz = Math.sin(strand * 2) * 0.3;
      this.addSegmentedCurve(
        specs,
        [
          new THREE.Vector3(ox, 0, oz),
          new THREE.Vector3(ox + 0.45, height * 0.35, oz + 0.2),
          new THREE.Vector3(ox - 0.35, height * 0.7, oz - 0.2),
          new THREE.Vector3(ox + 0.2, height, oz),
        ],
        9,
        0.18,
        0.09,
        [color, 0x00bbf9]
      );
    }
    group.add(this.createInstancedMesh(specs, this.twist260Geom, 'pearl'));
    return group;
  }

  /** Balonowy grzybek */
  public createBalloonMushroom(scale = 1, capColor = 0xff758f): THREE.Group {
    const group = new THREE.Group();
    const roundSpecs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];
    this.addTwistBetween(
      twistSpecs,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1.35 * scale, 0),
      0.24 * scale,
      0xfff1e6
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      roundSpecs.push({
        position: new THREE.Vector3(Math.cos(a) * 0.58 * scale, 1.45 * scale, Math.sin(a) * 0.58 * scale),
        scale: new THREE.Vector3(0.52 * scale, 0.45 * scale, 0.52 * scale),
        color: capColor,
      });
    }
    roundSpecs.push({
      position: new THREE.Vector3(0, 1.72 * scale, 0),
      scale: new THREE.Vector3(0.72 * scale, 0.55 * scale, 0.72 * scale),
      color: capColor,
    });
    for (let d = 0; d < 5; d++) {
      const a = (d / 5) * Math.PI * 2;
      roundSpecs.push({
        position: new THREE.Vector3(Math.cos(a) * 0.52 * scale, 1.68 * scale, Math.sin(a) * 0.52 * scale),
        scale: new THREE.Vector3(0.2 * scale, 0.2 * scale, 0.2 * scale),
        color: 0xffffff,
      });
    }
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Puszysta chmura z białych i pastelowych balonów */
  public createBalloonCloud(scale = 1, color = 0xffffff): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i < 8 ? 1.1 * scale : 0.45 * scale;
      specs.push({
        position: new THREE.Vector3(Math.cos(a) * r * 1.4, (i < 8 ? 0 : 0.45) * scale, Math.sin(a) * r * 0.8),
        scale: new THREE.Vector3(0.78 * scale, 0.68 * scale, 0.78 * scale),
        color,
      });
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Monumentalny balonowy zamek */
  public createBalloonCastle(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const roundSpecs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];
    const wallColors = [0xffd6e0, 0xcdb4db, 0xbde0fe];
    const roofColor = 0xf6c95b;

    const towers = [
      [-2.2, -1.6, 4.4],
      [2.2, -1.6, 4.4],
      [-2.2, 1.6, 4.4],
      [2.2, 1.6, 4.4],
      [0, 0, 6.4],
    ];

    towers.forEach(([tx, tz, th], tIdx) => {
      const levels = Math.round(th * 2);
      for (let y = 0; y < levels; y++) {
        for (let c = 0; c < 6; c++) {
          const a = (c / 6) * Math.PI * 2 + y * 0.35;
          roundSpecs.push({
            position: new THREE.Vector3(
              (tx + Math.cos(a) * 0.48) * scale,
              (y * 0.52 + 0.3) * scale,
              (tz + Math.sin(a) * 0.48) * scale
            ),
            scale: new THREE.Vector3(0.54 * scale, 0.56 * scale, 0.54 * scale),
            color: wallColors[(y + tIdx) % wallColors.length],
          });
        }
      }
      this.addTwistBetween(
        twistSpecs,
        new THREE.Vector3(tx * scale, levels * 0.52 * scale, tz * scale),
        new THREE.Vector3(tx * scale, (levels * 0.52 + 1.55) * scale, tz * scale),
        0.34 * scale,
        roofColor
      );
      roundSpecs.push({
        position: new THREE.Vector3(tx * scale, (levels * 0.52 + 1.75) * scale, tz * scale),
        scale: new THREE.Vector3(0.32 * scale, 0.36 * scale, 0.32 * scale),
        color: 0xffafcc,
      });
    });

    for (let x = -1.6; x <= 1.6; x += 0.42) {
      for (let y = 0; y < 4; y++) {
        roundSpecs.push({
          position: new THREE.Vector3(x * scale, (y * 0.52 + 0.3) * scale, 1.6 * scale),
          scale: new THREE.Vector3(0.52 * scale, 0.54 * scale, 0.52 * scale),
          color: wallColors[y % wallColors.length],
        });
      }
    }

    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'pearl'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'metallic'));
    return group;
  }

  /** Balonowa tęcza */
  public createBalloonRainbow(radius = 8): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const rainbow = [0xff595e, 0xff924c, 0xffca3a, 0x8ac926, 0x1982c4, 0x9b5de5];

    rainbow.forEach((col, band) => {
      const r = radius + band * 0.42;
      const count = 28;
      for (let i = 0; i <= count; i++) {
        const a = (i / count) * Math.PI;
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0),
          rotation: new THREE.Euler(0, 0, a - Math.PI * 0.5),
          scale: new THREE.Vector3(0.62, 0.68, 0.62),
          color: col,
        });
      }
    });

    group.add(this.createInstancedMesh(specs, this.roundGeom, 'classic'));
    return group;
  }

  /** Balonowy jednorożec */
  public createBalloonUnicorn(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const white = 0xffffff;
    const pastel = [0xffafcc, 0xcdb4db, 0xa2d2ff];

    for (const [lx, lz] of [
      [-0.28, -0.45],
      [0.28, -0.45],
      [-0.28, 0.45],
      [0.28, 0.45],
    ]) {
      this.addTwistBetween(
        specs,
        new THREE.Vector3(lx * scale, 0, lz * scale),
        new THREE.Vector3(lx * scale, 1.15 * scale, lz * scale),
        0.13 * scale,
        white
      );
    }
    this.addSegmentedCurve(
      specs,
      [
        new THREE.Vector3(0, 1.18 * scale, -0.52 * scale),
        new THREE.Vector3(0, 1.25 * scale, 0.48 * scale),
        new THREE.Vector3(0, 2.05 * scale, 0.72 * scale),
        new THREE.Vector3(0, 1.95 * scale, 1.18 * scale),
      ],
      6,
      0.24 * scale,
      0.16 * scale,
      [white]
    );
    this.addTwistBetween(
      specs,
      new THREE.Vector3(0, 2.18 * scale, 0.85 * scale),
      new THREE.Vector3(0, 2.85 * scale, 1.12 * scale),
      0.07 * scale,
      0xf6c95b
    );

    const roundSpecs: BalloonInstanceSpec[] = [];
    for (let m = 0; m < 5; m++) {
      roundSpecs.push({
        position: new THREE.Vector3(0, (1.55 + m * 0.14) * scale, (0.55 + m * 0.04) * scale),
        scale: new THREE.Vector3(0.32 * scale, 0.34 * scale, 0.32 * scale),
        color: pastel[m % pastel.length],
      });
    }

    group.add(this.createInstancedMesh(specs, this.twist260Geom, 'pearl'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    return group;
  }

  /** Balonowa koperta zaproszenia (Scena 6) */
  public createBalloonEnvelope(): { group: THREE.Group; flap: THREE.Group } {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const palette = [0xf6c95b, 0xffafcc, 0xa2d2ff, 0xcdb4db];

    for (let x = -2.2; x <= 2.2; x += 0.38) {
      for (let y = -1.3; y <= 1.3; y += 0.38) {
        const isEdge = Math.abs(x) > 1.85 || Math.abs(y) > 0.95;
        specs.push({
          position: new THREE.Vector3(x, y, isEdge ? 0.12 : 0),
          scale: new THREE.Vector3(0.46, 0.48, 0.35),
          color: isEdge ? 0xf6c95b : palette[Math.abs(Math.round(x + y)) % palette.length],
        });
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));

    const flap = new THREE.Group();
    flap.position.set(0, 1.3, 0.16);
    const flapSpecs: BalloonInstanceSpec[] = [];
    for (let row = 0; row < 4; row++) {
      const span = 2.1 - row * 0.52;
      for (let x = -span; x <= span; x += 0.38) {
        flapSpecs.push({
          position: new THREE.Vector3(x, -row * 0.34, 0.08),
          scale: new THREE.Vector3(0.44, 0.44, 0.28),
          color: row === 3 ? 0xf6c95b : 0xffe5ec,
        });
      }
    }
    flap.add(this.createInstancedMesh(flapSpecs, this.roundGeom, 'pearl'));
    group.add(flap);

    return { group, flap };
  }

  /** Monumentalny spiralny łuk balonowy (bezpieczny przelot środkiem przy dużej prędkości) */
  public createBalloonArchway(
    radius = 6.2,
    colors = [0x2ec4b6, 0xff9f1c, 0xff595e, 0xffca3a],
    finish: LatexFinish = 'pearl'
  ): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      const cx = Math.cos(a) * radius;
      const cy = Math.sin(a) * radius + 0.8;
      // 4 skręcone balony tworzące grubą girlandę łuku
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2 + i * 0.55;
        const offsetR = 0.42;
        specs.push({
          position: new THREE.Vector3(
            cx + Math.cos(a) * Math.cos(ka) * offsetR,
            cy + Math.sin(a) * Math.cos(ka) * offsetR,
            Math.sin(ka) * offsetR
          ),
          scale: new THREE.Vector3(0.68, 0.72, 0.68),
          color: colors[(i + k) % colors.length],
        });
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, finish));
    return group;
  }

  /** Tropikalna palma balonowa z wygiętym pniem i rozłożystymi liśćmi */
  public createBalloonPalmTree(scale = 1, leafColors = [0x20a43a, 0x70e000, 0x2ec4b6]): THREE.Group {
    const group = new THREE.Group();
    const twistSpecs: BalloonInstanceSpec[] = [];
    const roundSpecs: BalloonInstanceSpec[] = [];

    this.addSegmentedCurve(
      twistSpecs,
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.45 * scale, 2.2 * scale, 0.2 * scale),
        new THREE.Vector3(0.85 * scale, 4.4 * scale, 0.35 * scale),
        new THREE.Vector3(0.55 * scale, 6.2 * scale, 0.1 * scale),
      ],
      10,
      0.34 * scale,
      0.2 * scale,
      [0x9c6644, 0xb07d4f]
    );

    const top = new THREE.Vector3(0.55 * scale, 6.2 * scale, 0.1 * scale);
    for (let f = 0; f < 6; f++) {
      const angle = (f / 6) * Math.PI * 2;
      const tip = new THREE.Vector3(
        top.x + Math.cos(angle) * 2.5 * scale,
        top.y - 0.55 * scale,
        top.z + Math.sin(angle) * 2.5 * scale
      );
      const mid = new THREE.Vector3(
        top.x + Math.cos(angle) * 1.35 * scale,
        top.y + 0.65 * scale,
        top.z + Math.sin(angle) * 1.35 * scale
      );
      this.addSegmentedCurve(
        twistSpecs,
        [top, mid, tip],
        5,
        0.18 * scale,
        0.09 * scale,
        [leafColors[f % leafColors.length]]
      );
    }

    // Kokosy z małych brązowych baloników
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      roundSpecs.push({
        position: new THREE.Vector3(top.x + Math.cos(a) * 0.35 * scale, top.y - 0.25 * scale, top.z + Math.sin(a) * 0.35 * scale),
        scale: new THREE.Vector3(0.32 * scale, 0.34 * scale, 0.32 * scale),
        color: 0x6f4518,
      });
    }

    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'classic'));
    return group;
  }

  /** Balonowy żółw morski */
  public createBalloonSeaTurtle(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const shellColors = [0x06d6a0, 0x1b9aaa, 0x8ac926];
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        if (Math.abs(x) + Math.abs(z) > 3) continue;
        specs.push({
          position: new THREE.Vector3(x * 0.42 * scale, (0.35 - (Math.abs(x) + Math.abs(z)) * 0.08) * scale, z * 0.48 * scale),
          scale: new THREE.Vector3(0.55 * scale, 0.42 * scale, 0.58 * scale),
          color: shellColors[Math.abs(x + z) % shellColors.length],
        });
      }
    }
    specs.push({
      position: new THREE.Vector3(0, 0.25 * scale, 1.45 * scale),
      scale: new THREE.Vector3(0.45 * scale, 0.42 * scale, 0.55 * scale),
      color: 0x70e000,
    });
    for (const side of [-1, 1]) {
      specs.push({
        position: new THREE.Vector3(side * 1.25 * scale, 0.1 * scale, 0.55 * scale),
        rotation: new THREE.Euler(0.2, side * 0.5, side * 1.3),
        scale: new THREE.Vector3(0.32 * scale, 0.85 * scale, 0.22 * scale),
        color: 0x38b000,
      });
      specs.push({
        position: new THREE.Vector3(side * 0.95 * scale, 0.06 * scale, -0.9 * scale),
        rotation: new THREE.Euler(0.2, -side * 0.4, side * 1.2),
        scale: new THREE.Vector3(0.25 * scale, 0.58 * scale, 0.2 * scale),
        color: 0x38b000,
      });
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Monumentalny balonowy smok fantazji z ogonem i skrzydłami */
  public createBalloonDragon(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const roundSpecs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];
    const colors = [0x9b5de5, 0xf15bb5, 0xfee440, 0x00bbf9];

    for (let s = 0; s < 18; s++) {
      const z = (8 - s) * 0.58 * scale;
      const waveY = Math.sin(s * 0.5) * 0.65 * scale;
      const radius = (0.72 - s * 0.028) * scale;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + s * 0.3;
        roundSpecs.push({
          position: new THREE.Vector3(Math.cos(a) * radius * 0.6, waveY + Math.sin(a) * radius * 0.6, z),
          scale: new THREE.Vector3(radius, radius * 1.05, radius),
          color: colors[(s + i) % 2 === 0 ? 0 : 1],
        });
      }
      if (s % 2 === 0) {
        roundSpecs.push({
          position: new THREE.Vector3(0, waveY + radius * 0.9, z),
          scale: new THREE.Vector3(0.24 * scale, 0.42 * scale, 0.24 * scale),
          color: 0xf6c95b,
        });
      }
    }

    // Skrzydła smoka z balonów 260
    for (const side of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        this.addSegmentedCurve(
          twistSpecs,
          [
            new THREE.Vector3(side * 0.4 * scale, 0.3 * scale, 2.2 * scale),
            new THREE.Vector3(side * (2.1 + r * 0.4) * scale, (1.5 - r * 0.4) * scale, (1.8 - r * 0.7) * scale),
            new THREE.Vector3(side * (3.6 - r * 0.3) * scale, (0.9 - r * 0.5) * scale, (1.0 - r * 0.9) * scale),
          ],
          5,
          0.14 * scale,
          0.08 * scale,
          [0x00bbf9, 0xf15bb5]
        );
      }
    }

    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'pearl'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'metallic'));
    return group;
  }

  /** Podniebny statek zbudowany całkowicie z małych balonów */
  public createBalloonAirship(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const hullColors = [0xffafcc, 0xa2d2ff, 0xf6c95b, 0xcdb4db];

    for (let s = 0; s < 10; s++) {
      const t = s / 9;
      const z = THREE.MathUtils.lerp(-2.8, 2.8, t) * scale;
      const r = Math.sin(t * Math.PI) * 1.45 * scale + 0.25 * scale;
      const count = Math.max(5, Math.round(r * 7));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.85 + 1.4 * scale, z),
          scale: new THREE.Vector3(0.55 * scale, 0.58 * scale, 0.55 * scale),
          color: hullColors[(s + i) % hullColors.length],
        });
      }
    }
    // Gondola poniżej
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        specs.push({
          position: new THREE.Vector3(gx * 0.4 * scale, -0.3 * scale, gz * 0.5 * scale),
          scale: new THREE.Vector3(0.45 * scale, 0.45 * scale, 0.45 * scale),
          color: 0xf6c95b,
        });
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Gigantyczny festiwalowy diabelski młyn zbudowany z balonów */
  public createBalloonFerrisWheel(radius = 6.2): { group: THREE.Group; wheel: THREE.Group } {
    const group = new THREE.Group();
    const standSpecs: BalloonInstanceSpec[] = [];
    const palette = [0xf6c95b, 0xff595e, 0x1982c4, 0x8ac926, 0x9b5de5, 0x00f5d4];

    for (const sz of [-1.2, 1.2]) {
      this.addTwistBetween(
        standSpecs,
        new THREE.Vector3(-radius * 0.65, 0, sz),
        new THREE.Vector3(0, radius + 1.2, sz * 0.7),
        0.24,
        0xf6c95b
      );
      this.addTwistBetween(
        standSpecs,
        new THREE.Vector3(radius * 0.65, 0, sz),
        new THREE.Vector3(0, radius + 1.2, sz * 0.7),
        0.24,
        0xf6c95b
      );
    }
    group.add(this.createInstancedMesh(standSpecs, this.twist260Geom, 'metallic'));

    const wheel = new THREE.Group();
    wheel.position.set(0, radius + 1.2, 0);
    const wheelRound: BalloonInstanceSpec[] = [];
    const wheelTwist: BalloonInstanceSpec[] = [];

    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      wheelRound.push({
        position: new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0),
        scale: new THREE.Vector3(0.65, 0.65, 0.65),
        color: palette[i % palette.length],
      });
    }
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      this.addTwistBetween(
        wheelTwist,
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0),
        0.12,
        0xffffff
      );
      // Gondola z grona balonów
      for (let g = 0; g < 3; g++) {
        wheelRound.push({
          position: new THREE.Vector3(
            Math.cos(a) * (radius + 0.75) + (g - 1) * 0.28,
            Math.sin(a) * (radius + 0.75) - 0.3,
            0
          ),
          scale: new THREE.Vector3(0.42, 0.48, 0.42),
          color: palette[(s + g) % palette.length],
        });
      }
    }
    wheel.add(this.createInstancedMesh(wheelRound, this.roundGeom, 'pearl'));
    wheel.add(this.createInstancedMesh(wheelTwist, this.twist260Geom, 'classic'));
    group.add(wheel);

    return { group, wheel };
  }

  /** Bogate grono unoszących się balonów ze wstążką */
  public createBalloonCluster(count = 7, colors = [0xf6c95b, 0xff595e, 0x00bbf9]): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.48;
      specs.push({
        position: new THREE.Vector3(Math.cos(a) * r, (i % 3) * 0.34, Math.sin(a) * r),
        scale: new THREE.Vector3(0.55, 0.62, 0.55),
        color: colors[i % colors.length],
      });
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Kolorowy balonowy prezent (klikalna niespodzianka) */
  public createBalloonGiftBox(
    scale = 1,
    boxColor = 0xff595e,
    ribbonColor = 0xf6c95b
  ): { group: THREE.Group; lid: THREE.Group } {
    const group = new THREE.Group();
    const bodySpecs: BalloonInstanceSpec[] = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = 0; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const isRib = x === 0 || z === 0;
          bodySpecs.push({
            position: new THREE.Vector3(x * 0.52 * scale, (y * 0.54 + 0.3) * scale, z * 0.52 * scale),
            scale: new THREE.Vector3(0.58 * scale, 0.58 * scale, 0.58 * scale),
            color: isRib ? ribbonColor : boxColor,
          });
        }
      }
    }
    group.add(this.createInstancedMesh(bodySpecs, this.roundGeom, 'pearl'));

    const lid = new THREE.Group();
    lid.position.set(0, 1.15 * scale, 0);
    const lidSpecs: BalloonInstanceSpec[] = [];
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        lidSpecs.push({
          position: new THREE.Vector3(x * 0.55 * scale, 0.12 * scale, z * 0.55 * scale),
          scale: new THREE.Vector3(0.6 * scale, 0.34 * scale, 0.6 * scale),
          color: x === 0 || z === 0 ? ribbonColor : boxColor,
        });
      }
    }
    // Kokarda z balonów na wieczku
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2;
      lidSpecs.push({
        position: new THREE.Vector3(Math.cos(a) * 0.38 * scale, 0.45 * scale, Math.sin(a) * 0.38 * scale),
        rotation: new THREE.Euler(0, a, 0.6),
        scale: new THREE.Vector3(0.45 * scale, 0.28 * scale, 0.28 * scale),
        color: ribbonColor,
      });
    }
    lid.add(this.createInstancedMesh(lidSpecs, this.roundGeom, 'metallic'));
    group.add(lid);

    return { group, lid };
  }

  /** Balonowy flaming */
  public createBalloonFlamingo(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const twistSpecs: BalloonInstanceSpec[] = [];
    const roundSpecs: BalloonInstanceSpec[] = [];
    const pink = 0xff758f;
    const lightPink = 0xffafcc;

    // Nogi
    this.addTwistBetween(twistSpecs, new THREE.Vector3(-0.14 * scale, 0, 0), new THREE.Vector3(-0.1 * scale, 1.1 * scale, 0), 0.06 * scale, 0xff99ac);
    this.addTwistBetween(twistSpecs, new THREE.Vector3(0.14 * scale, 0.25 * scale, 0.12 * scale), new THREE.Vector3(0.1 * scale, 1.1 * scale, 0), 0.06 * scale, 0xff99ac);
    // Wygięta szyja
    this.addSegmentedCurve(
      twistSpecs,
      [
        new THREE.Vector3(0, 1.25 * scale, 0.2 * scale),
        new THREE.Vector3(0, 1.95 * scale, 0.48 * scale),
        new THREE.Vector3(0, 2.38 * scale, 0.18 * scale),
        new THREE.Vector3(0, 2.3 * scale, 0.56 * scale),
      ],
      6,
      0.11 * scale,
      0.08 * scale,
      [pink, lightPink]
    );
    roundSpecs.push({ position: new THREE.Vector3(0, 1.2 * scale, -0.05 * scale), scale: new THREE.Vector3(0.58 * scale, 0.48 * scale, 0.85 * scale), color: pink });
    roundSpecs.push({ position: new THREE.Vector3(-0.28 * scale, 1.25 * scale, -0.1 * scale), scale: new THREE.Vector3(0.22 * scale, 0.36 * scale, 0.62 * scale), color: lightPink });
    roundSpecs.push({ position: new THREE.Vector3(0.28 * scale, 1.25 * scale, -0.1 * scale), scale: new THREE.Vector3(0.22 * scale, 0.36 * scale, 0.62 * scale), color: lightPink });
    roundSpecs.push({ position: new THREE.Vector3(0, 2.24 * scale, 0.7 * scale), scale: new THREE.Vector3(0.14 * scale, 0.14 * scale, 0.26 * scale), color: 0x2b2d42 });

    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    group.add(this.createInstancedMesh(roundSpecs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Balonowy krab rafowy */
  public createBalloonCrab(scale = 1): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    const twistSpecs: BalloonInstanceSpec[] = [];
    for (let x = -1; x <= 1; x++) {
      specs.push({
        position: new THREE.Vector3(x * 0.42 * scale, 0.36 * scale, 0),
        scale: new THREE.Vector3(0.62 * scale, 0.46 * scale, 0.56 * scale),
        color: x === 0 ? 0xff4d6d : 0xff595e,
      });
    }
    for (const side of [-1, 1]) {
      specs.push({ position: new THREE.Vector3(side * 0.95 * scale, 0.55 * scale, 0.45 * scale), scale: new THREE.Vector3(0.42 * scale, 0.35 * scale, 0.45 * scale), color: 0xff4d6d });
      specs.push({ position: new THREE.Vector3(side * 0.25 * scale, 0.72 * scale, 0.24 * scale), scale: new THREE.Vector3(0.18 * scale, 0.18 * scale, 0.18 * scale), color: 0xffffff });
      for (let l = 0; l < 3; l++) {
        this.addTwistBetween(
          twistSpecs,
          new THREE.Vector3(side * 0.45 * scale, 0.28 * scale, (-0.25 + l * 0.24) * scale),
          new THREE.Vector3(side * 0.95 * scale, 0.05 * scale, (-0.35 + l * 0.32) * scale),
          0.07 * scale,
          0xff758f
        );
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    group.add(this.createInstancedMesh(twistSpecs, this.twist260Geom, 'classic'));
    return group;
  }

  /** Balonowa rozgwiazda */
  public createBalloonStarfish(scale = 1, color = 0xff924c): THREE.Group {
    const group = new THREE.Group();
    const specs: BalloonInstanceSpec[] = [];
    specs.push({ position: new THREE.Vector3(0, 0.22 * scale, 0), scale: new THREE.Vector3(0.5 * scale, 0.3 * scale, 0.5 * scale), color });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (let r = 1; r <= 2; r++) {
        specs.push({
          position: new THREE.Vector3(Math.cos(a) * r * 0.42 * scale, 0.18 * scale, Math.sin(a) * r * 0.42 * scale),
          scale: new THREE.Vector3((0.46 - r * 0.08) * scale, 0.26 * scale, (0.46 - r * 0.08) * scale),
          color: r === 1 ? color : 0xffca3a,
        });
      }
    }
    group.add(this.createInstancedMesh(specs, this.roundGeom, 'pearl'));
    return group;
  }

  /** Festiwalowa balonowa karuzela (kręci się!) */
  public createBalloonCarousel(scale = 1): { group: THREE.Group; spinner: THREE.Group } {
    const group = new THREE.Group();
    const palette = [0xf6c95b, 0xffafcc, 0xa2d2ff, 0xcdb4db, 0xff595e, 0x8ac926];

    // Podstawa
    const baseSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      baseSpecs.push({
        position: new THREE.Vector3(Math.cos(a) * 3.2 * scale, 0.3 * scale, Math.sin(a) * 3.2 * scale),
        scale: new THREE.Vector3(0.75 * scale, 0.45 * scale, 0.75 * scale),
        color: i % 2 === 0 ? 0xf6c95b : 0xffafcc,
      });
    }
    group.add(this.createInstancedMesh(baseSpecs, this.roundGeom, 'pearl'));

    const spinner = new THREE.Group();
    const roofSpecs: BalloonInstanceSpec[] = [];
    const poleSpecs: BalloonInstanceSpec[] = [];

    // Centralny filar
    this.addTwistBetween(
      poleSpecs,
      new THREE.Vector3(0, 0.2 * scale, 0),
      new THREE.Vector3(0, 5.2 * scale, 0),
      0.32 * scale,
      0xf6c95b
    );

    // Pasiasta kopuła z balonów
    for (let ring = 0; ring < 5; ring++) {
      const r = (3.4 - ring * 0.72) * scale;
      const y = (4.2 + ring * 0.48) * scale;
      const cnt = Math.max(6, Math.round(24 - ring * 4));
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        roofSpecs.push({
          position: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
          scale: new THREE.Vector3(0.62 * scale, 0.56 * scale, 0.62 * scale),
          color: i % 2 === 0 ? 0xff595e : 0xffffff,
        });
      }
    }
    roofSpecs.push({
      position: new THREE.Vector3(0, 6.7 * scale, 0),
      scale: new THREE.Vector3(0.6 * scale, 0.75 * scale, 0.6 * scale),
      color: 0xf6c95b,
    });

    // Rurki i wiszące balonowe koniki/kapsuly
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      const px = Math.cos(a) * 2.4 * scale;
      const pz = Math.sin(a) * 2.4 * scale;
      this.addTwistBetween(
        poleSpecs,
        new THREE.Vector3(px, 0.4 * scale, pz),
        new THREE.Vector3(px, 4.2 * scale, pz),
        0.09 * scale,
        0xf6c95b
      );
      roofSpecs.push({
        position: new THREE.Vector3(px, (1.6 + (p % 2) * 0.65) * scale, pz),
        scale: new THREE.Vector3(0.75 * scale, 0.6 * scale, 0.92 * scale),
        color: palette[p % palette.length],
      });
    }

    spinner.add(this.createInstancedMesh(roofSpecs, this.roundGeom, 'pearl'));
    spinner.add(this.createInstancedMesh(poleSpecs, this.twist260Geom, 'metallic'));
    group.add(spinner);

    return { group, spinner };
  }

  /** Monumentalna balonowa skrzynia skarbów ze świecącym złotym biletem 3D w środku! */
  public createBalloonTreasureChest(): {
    group: THREE.Group;
    lid: THREE.Group;
    ticket: THREE.Group;
    innerGlow: THREE.PointLight;
  } {
    const group = new THREE.Group();
    const chestSpecs: BalloonInstanceSpec[] = [];
    const goldColor = 0xf6c95b;
    const woodColors = [0x8d4925, 0xa85d32, 0x7a3b1b];

    // Dolna część skrzyni (ściany zbudowane z gęstych małych balonów)
    for (let x = -2.2; x <= 2.2; x += 0.44) {
      for (let y = 0; y <= 2.1; y += 0.42) {
        for (let z = -1.35; z <= 1.35; z += 0.45) {
          const isShell =
            Math.abs(x) > 1.85 || Math.abs(z) > 1.05 || y < 0.25;
          if (!isShell) continue;
          const isTrim =
            Math.abs(x) > 1.95 || y < 0.3 || y > 1.85 || (Math.abs(x) < 0.35 && z > 1.05);
          chestSpecs.push({
            position: new THREE.Vector3(x, y + 0.25, z),
            scale: new THREE.Vector3(0.54, 0.54, 0.54),
            color: isTrim ? goldColor : woodColors[Math.abs(Math.round(x * 3 + y * 5)) % woodColors.length],
          });
        }
      }
    }
    group.add(this.createInstancedMesh(chestSpecs, this.roundGeom, 'pearl'));

    // Złote zapięcie / klamra na przodzie skrzyni
    const lock = new THREE.Mesh(
      this.roundGeom,
      this.materials.getColorMaterial(0xffe066, 'glow')
    );
    lock.position.set(0, 2.05, 1.65);
    lock.scale.set(0.68, 0.78, 0.38);
    group.add(lock);

    // Wewnętrzne ciepłe światło skrzyni
    const innerGlow = new THREE.PointLight(0xffe082, 0.5, 22);
    innerGlow.position.set(0, 1.6, 0);
    group.add(innerGlow);

    // Zawiasowane wypukłe wieko skrzyni (zawias z tyłu z = -1.35, y = 2.35)
    const lid = new THREE.Group();
    lid.position.set(0, 2.35, -1.35);
    const lidSpecs: BalloonInstanceSpec[] = [];
    for (let x = -2.2; x <= 2.2; x += 0.44) {
      for (let step = 0; step <= 8; step++) {
        const a = (step / 8) * Math.PI;
        const localZ = 1.35 + Math.cos(a) * 1.35;
        const localY = Math.sin(a) * 1.25;
        const isTrim = Math.abs(x) > 1.95 || step === 0 || step === 8 || step === 4;
        lidSpecs.push({
          position: new THREE.Vector3(x, localY, localZ),
          scale: new THREE.Vector3(0.55, 0.55, 0.55),
          color: isTrim ? goldColor : woodColors[Math.abs(Math.round(x * 2 + step)) % woodColors.length],
        });
      }
    }
    lid.add(this.createInstancedMesh(lidSpecs, this.roundGeom, 'pearl'));
    group.add(lid);

    // Złoty bilet 3D ukryty wewnątrz skrzyni
    const ticket = new THREE.Group();
    ticket.position.set(0, 1.4, 0);
    const cardMat = this.materials.getColorMaterial(0xffe066, 'metallic');
    const card = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 0.14), cardMat);
    ticket.add(card);

    // Rubinek / pieczęć z balonów na bilecie 3D
    const sealSpecs: BalloonInstanceSpec[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      sealSpecs.push({
        position: new THREE.Vector3(-0.78 + Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.12),
        scale: new THREE.Vector3(0.22, 0.22, 0.16),
        color: 0xff595e,
      });
    }
    sealSpecs.push({
      position: new THREE.Vector3(-0.78, 0, 0.15),
      scale: new THREE.Vector3(0.2, 0.2, 0.14),
      color: 0xffffff,
    });
    // Ozdobna złota ramka z kuleczek 260
    const stripeSpecs: BalloonInstanceSpec[] = [
      { position: new THREE.Vector3(0.35, 0.22, 0.1), scale: new THREE.Vector3(1.1, 0.14, 0.08), color: 0xffffff },
      { position: new THREE.Vector3(0.35, -0.05, 0.1), scale: new THREE.Vector3(0.85, 0.12, 0.08), color: 0xffafcc },
      { position: new THREE.Vector3(0.35, -0.28, 0.1), scale: new THREE.Vector3(0.95, 0.12, 0.08), color: 0x00bbf9 },
    ];
    ticket.add(this.createInstancedMesh(sealSpecs, this.roundGeom, 'glow'));
    ticket.add(this.createInstancedMesh(stripeSpecs, this.roundGeom, 'pearl'));
    ticket.visible = false;
    group.add(ticket);

    return { group, lid, ticket, innerGlow };
  }

  public dispose(): void {
    this.roundGeom.dispose();
    this.twist260Geom.dispose();
  }
}
