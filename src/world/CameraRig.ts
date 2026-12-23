import * as THREE from 'three';
import { pathX } from './Layout';
import { PhysicsWorld } from './Physics';
import { noise2 } from './util/math';

type V3 = [number, number, number];

const P = (z: number, dx: number, y: number): V3 => [pathX(z) + dx, y, z];

const KEYS: Array<[number, V3, V3]> = [
  [0, [1.75, 1.6, 2.75], [0.3, 0.95, -1.4]],
  [3.0, [1.15, 1.4, 1.0], [0.32, 1.0, -1.5]],
  [3.9, [0.95, 1.32, 0.55], [0.3, 1.0, -1.5]],
  [5.4, [0.9, 1.5, 0.6], [0.22, 1.9, -1.6]],
  [6.8, [0.5, 1.75, 0.1], [0.08, 2.05, -3.0]],
  [7.9, [0.15, 1.82, -1.9], [0, 1.95, -6]],
  [8.8, [0.0, 1.85, -4.15], [0, 2.0, -10]],
  [9.8, [0, 2.15, -6.9], P(-16, 0, 2.4)],
  [12, P(-12, 0.6, 2.3), P(-24, -1.5, 1.6)],
  [14.5, P(-19, 0.8, 2.0), P(-27, -3.6, 1.0)],
  [17, P(-28, 0.5, 2.4), P(-41, 4, 2.6)],
  [19.5, P(-38, 0, 2.8), P(-51, -2.5, 2.8)],
  [21.2, P(-50, 0, 3.0), P(-64, 0, 3.0)],
  [23.5, P(-64, 0, 3.2), P(-76, -7, 6.5)],
  [25.5, P(-77, -0.6, 2.9), P(-94, 11, 10)],
  [28, P(-90, 0.4, 3.3), P(-107, -10, 9.5)],
  [30.8, P(-105, -0.2, 2.9), P(-121, 11, 3.2)],
  [33.2, P(-117, 0, 2.8), P(-132, 0, 2.0)],
  [35.5, P(-130, 0, 2.6), P(-146, 0, 1.0)],
  [37.5, P(-141, 0.3, 2.5), P(-158, -7, 4)],
  [40, P(-152, 0, 2.6), P(-170, 2, 6)],
  [42.5, P(-164, 0, 2.6), P(-180, 1, 3)],
  [45.2, P(-178, 0, 2.8), P(-194, 0, 2.6)],
  [47.5, P(-192, 0, 2.6), P(-206, -6, 5.5)],
  [49.2, P(-201, 0.2, 2.4), P(-214, 1.8, 2.6)],
  [50.2, P(-205.5, 0.5, 2.35), P(-214, 1.8, 2.6)],
  [52.5, P(-213, -0.4, 2.8), P(-229, -4, 5.5)],
  [55, P(-227, 0, 3.4), P(-248, 0, 4.8)],
  [57.5, P(-241, 0, 3.2), P(-260, 0, 3.8)],
  [60, P(-253, 0, 3.0), P(-275, 8, 6.5)],
  [62.5, P(-265, 0, 2.7), P(-284, 0, 2.2)],
  [64.8, P(-277.5, 0, 2.45), [0, 1.05, -292]],
  [66.8, [0, 2.2, -286.4], [0, 0.95, -292]],
  [69, [0, 2.1, -286.1], [0, 1.5, -292]],
];

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  private posCurve: THREE.CatmullRomCurve3;
  private lookCurve: THREE.CatmullRomCurve3;
  private times: number[];
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dampedPos = new THREE.Vector3();
  private dampedLook = new THREE.Vector3();
  private baseFov = 55;
  public shake = 0;

  constructor(aspect: number, private readonly physics: PhysicsWorld) {
    this.camera = new THREE.PerspectiveCamera(55, aspect, 0.08, 1100);
    this.times = KEYS.map((k) => k[0]);
    this.posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal');
    this.lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal');
    this.resize(aspect);
    this.snap(0);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.baseFov = aspect < 0.8 ? 72 : aspect < 1.2 ? 63 : 55;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  private param(time: number): number {
    const n = this.times.length;
    if (time <= this.times[0]) return 0;
    if (time >= this.times[n - 1]) return 1;
    let i = 0;
    while (i < n - 2 && time > this.times[i + 1]) i++;
    const local = (time - this.times[i]) / (this.times[i + 1] - this.times[i]);
    const eased = local * local * (3 - 2 * local) * 0.35 + local * 0.65;
    return (i + eased) / (n - 1);
  }

  private sample(time: number): void {
    const u = this.param(time);
    this.posCurve.getPoint(u, this.pos);
    this.lookCurve.getPoint(u, this.look);
  }

  public snap(time: number): void {
    this.sample(time);
    this.dampedPos.copy(this.pos);
    this.dampedLook.copy(this.look);
    this.apply(0, 0);
  }

  public update(time: number, wallTime: number, dt: number): void {
    this.sample(time);
    const k = 1 - Math.exp(-dt * 3.2);
    this.dampedPos.lerp(this.pos, k);
    this.dampedLook.lerp(this.look, 1 - Math.exp(-dt * 2.6));
    this.apply(wallTime, dt);
  }

  private apply(wallTime: number, dt: number): void {
    const p = this.camera.position.copy(this.dampedPos);
    const handheld = 0.035;
    p.x += noise2(wallTime * 0.35, 1.3) * handheld;
    p.y += noise2(wallTime * 0.3, 7.1) * handheld;
    if (this.shake > 0) {
      p.x += noise2(wallTime * 9, 3.3) * this.shake * 0.12;
      p.y += noise2(wallTime * 9, 9.9) * this.shake * 0.1;
    }
    this.physics.pushPointOut(p, 0.28);
    this.camera.lookAt(this.dampedLook);
    this.camera.rotateZ(noise2(wallTime * 0.2, 4.4) * 0.012 + this.shake * noise2(wallTime * 6, 2.2) * 0.01);
    void dt;
  }
}
