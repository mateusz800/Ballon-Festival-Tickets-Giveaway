import * as THREE from 'three';
import { cameraLookAt, cameraPositionAt } from './CameraPath';
import { PhysicsWorld } from './Physics';
import { noise2 } from './util/math';

const PORTRAIT_FOV = 78;
const SQUARE_FOV = 64;
const LANDSCAPE_FOV = 55;
const FOLLOW_RATE = 3.2;

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dampedPos = new THREE.Vector3();
  private dampedLook = new THREE.Vector3();
  public shake = 0;

  constructor(aspect: number, private readonly physics: PhysicsWorld) {
    this.camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, aspect, 0.08, 1100);
    this.resize(aspect);
    this.snap(0);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? PORTRAIT_FOV : aspect < 1.2 ? SQUARE_FOV : LANDSCAPE_FOV;
    this.camera.updateProjectionMatrix();
  }

  private sample(time: number): void {
    cameraPositionAt(time, this.pos);
    cameraLookAt(time, this.look);
  }

  public snap(time: number): void {
    this.sample(time);
    this.dampedPos.copy(this.pos);
    this.dampedLook.copy(this.look);
    this.apply(0);
  }

  public update(time: number, wallTime: number, dt: number): void {
    this.sample(time);
    const k = 1 - Math.exp(-dt * FOLLOW_RATE);
    this.dampedPos.lerp(this.pos, k);
    this.dampedLook.lerp(this.look, k);
    this.apply(wallTime);
  }

  private apply(wallTime: number): void {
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
    this.camera.updateMatrixWorld();
  }
}
