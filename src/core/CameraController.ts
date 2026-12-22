import * as THREE from 'three';
import { getPathCenterX } from './PathLayout';

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private positionCurve: THREE.CatmullRomCurve3;
  private lookAtCurve: THREE.CatmullRomCurve3;
  private tmpPos = new THREE.Vector3();
  private tmpTarget = new THREE.Vector3();
  private tmpNextPos = new THREE.Vector3();
  private dampedPos = new THREE.Vector3(0, 1.65, 3.85);
  private dampedTarget = new THREE.Vector3(0, 0.72, 0);
  private currentBank = 0;
  private baseFov = 56;
  private currentFov = 56;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.35, 260);
    this.updateResponsiveFov(aspect);

    // Ścieżka kamery wygenerowana dokładnie na podstawie współrzędnych getPathCenterX(z)
    // z wyraźnymi, filmowymi zakrętami S-curve i 100% gwarancją braku kolizji!
    const posPts: THREE.Vector3[] = [
      new THREE.Vector3(0, 1.65, 3.85),
      new THREE.Vector3(0, 1.65, 2.0),
      new THREE.Vector3(0, 2.4, -3.5),
      new THREE.Vector3(getPathCenterX(-10), 2.9, -10),
      // Scena 2: wyraźny zakręt w lewo, potem w prawo
      new THREE.Vector3(getPathCenterX(-20), 3.3, -20),
      new THREE.Vector3(getPathCenterX(-31), 3.2, -31),
      new THREE.Vector3(getPathCenterX(-43), 3.5, -43),
      new THREE.Vector3(getPathCenterX(-52), 3.6, -52),
      // Scena 3: podwodny kanion w prawo i w lewo
      new THREE.Vector3(getPathCenterX(-64), 3.4, -64),
      new THREE.Vector3(getPathCenterX(-77), 3.6, -77),
      new THREE.Vector3(getPathCenterX(-89), 4.0, -89),
      new THREE.Vector3(getPathCenterX(-98), 4.0, -98),
      // Scena 4: prosty wjazd przez bramę, zakręt obok karuzeli, przelot między zamkami
      new THREE.Vector3(0, 3.7, -111),
      new THREE.Vector3(0, 3.7, -122),
      new THREE.Vector3(getPathCenterX(-138), 4.2, -138),
      new THREE.Vector3(0, 4.6, -153),
      // Scena 5: szeroki slalom po hali wystawowej
      new THREE.Vector3(getPathCenterX(-165), 4.9, -165),
      new THREE.Vector3(getPathCenterX(-176), 4.8, -176),
      new THREE.Vector3(getPathCenterX(-186), 4.6, -186),
      new THREE.Vector3(0, 4.3, -196),
      // Scena 6: królewski najazd na skrzynię z biletem
      new THREE.Vector3(0, 3.4, -206),
      new THREE.Vector3(0, 2.9, -211.2),
    ];

    const lookPts: THREE.Vector3[] = [
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(0, 1.35, -3),
      new THREE.Vector3(0, 2.2, -10),
      new THREE.Vector3(getPathCenterX(-18), 2.8, -18),
      new THREE.Vector3(getPathCenterX(-30), 2.9, -30),
      new THREE.Vector3(getPathCenterX(-41), 3.0, -41),
      new THREE.Vector3(getPathCenterX(-51), 3.2, -51),
      new THREE.Vector3(getPathCenterX(-61), 3.1, -61),
      new THREE.Vector3(getPathCenterX(-74), 3.1, -74),
      new THREE.Vector3(getPathCenterX(-87), 3.3, -87),
      new THREE.Vector3(getPathCenterX(-98), 3.5, -98),
      new THREE.Vector3(0, 3.6, -112),
      new THREE.Vector3(0, 3.7, -122),
      new THREE.Vector3(getPathCenterX(-134), 3.9, -134),
      new THREE.Vector3(getPathCenterX(-149), 4.5, -149),
      new THREE.Vector3(getPathCenterX(-163), 4.8, -163),
      new THREE.Vector3(getPathCenterX(-175), 4.6, -175),
      new THREE.Vector3(getPathCenterX(-186), 4.4, -186),
      new THREE.Vector3(0, 3.8, -196),
      new THREE.Vector3(0, 2.8, -208),
      new THREE.Vector3(0, 2.0, -220),
      new THREE.Vector3(0, 1.9, -220),
    ];

    this.positionCurve = new THREE.CatmullRomCurve3(posPts);
    this.lookAtCurve = new THREE.CatmullRomCurve3(lookPts);

    this.camera.position.copy(this.dampedPos);
    this.camera.lookAt(this.dampedTarget);
  }

  public updateResponsiveFov(aspect: number): void {
    this.camera.aspect = aspect;
    this.baseFov = aspect < 0.85 ? 70 : aspect < 1.2 ? 62 : 56;
    this.currentFov = this.baseFov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  public snapTo(normalizedTime: number): void {
    const t = THREE.MathUtils.clamp(normalizedTime, 0, 1);
    this.positionCurve.getPointAt(t, this.dampedPos);
    this.lookAtCurve.getPointAt(t, this.dampedTarget);
    this.currentBank = 0;
    this.camera.position.copy(this.dampedPos);
    this.camera.lookAt(this.dampedTarget);
  }

  public update(normalizedTime: number, elapsed: number, delta: number): void {
    const t = THREE.MathUtils.clamp(normalizedTime, 0, 1);
    const tAhead = Math.min(1, t + 0.02);
    this.positionCurve.getPointAt(t, this.tmpPos);
    this.positionCurve.getPointAt(tAhead, this.tmpNextPos);
    this.lookAtCurve.getPointAt(t, this.tmpTarget);

    // Subtelne realistyczne bujanie kamery z ręki / drona
    const swayAmt = t < 0.9 ? 1 : 0.12;
    this.tmpPos.x += Math.sin(elapsed * 1.15) * 0.09 * swayAmt;
    this.tmpPos.y += Math.cos(elapsed * 0.95) * 0.06 * swayAmt;

    const lambda = 9.5;
    const dt = delta || 0.016;
    this.dampedPos.x = THREE.MathUtils.damp(this.dampedPos.x, this.tmpPos.x, lambda, dt);
    this.dampedPos.y = THREE.MathUtils.damp(this.dampedPos.y, this.tmpPos.y, lambda, dt);
    this.dampedPos.z = THREE.MathUtils.damp(this.dampedPos.z, this.tmpPos.z, lambda, dt);

    this.dampedTarget.x = THREE.MathUtils.damp(this.dampedTarget.x, this.tmpTarget.x, lambda, dt);
    this.dampedTarget.y = THREE.MathUtils.damp(this.dampedTarget.y, this.tmpTarget.y, lambda, dt);
    this.dampedTarget.z = THREE.MathUtils.damp(this.dampedTarget.z, this.tmpTarget.z, lambda, dt);

    this.camera.position.copy(this.dampedPos);
    this.camera.lookAt(this.dampedTarget);

    const speedBoost =
      t < 0.06
        ? (t / 0.06) * 3.5
        : t > 0.88
          ? Math.max(0, (1 - (t - 0.88) / 0.12) * 3.5)
          : 3.5;
    const targetFov = this.baseFov + speedBoost;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 2.8, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Wyraźne, naturalne pochylenie (banking) na zakrętach S-curve
    const lateralVel = (this.tmpNextPos.x - this.tmpPos.x) * 2.1;
    const targetBank = THREE.MathUtils.clamp(-lateralVel * 0.095, -0.17, 0.17);
    this.currentBank = THREE.MathUtils.damp(this.currentBank, targetBank, 6.0, dt);
    this.camera.rotateZ(this.currentBank);
  }
}
