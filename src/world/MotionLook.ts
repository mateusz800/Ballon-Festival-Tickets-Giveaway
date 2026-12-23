import * as THREE from 'three';

const { degToRad } = THREE.MathUtils;
const MAX_YAW = degToRad(16);
const MAX_PITCH = degToRad(10);
const SENSITIVITY = 0.7;
const FOLLOW_RATE = 6;
const RECENTER_RATE = 0.12;
const SCREEN_NORMAL = new THREE.Vector3(0, 0, 1);
const LOOK_THROUGH_SCREEN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

type OrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

function isMotionWelcome(): boolean {
  return (
    'DeviceOrientationEvent' in window &&
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

async function isMotionAllowed(): Promise<boolean> {
  const { requestPermission } = DeviceOrientationEvent as OrientationEventWithPermission;
  if (!requestPermission) return true;
  try {
    return (await requestPermission.call(DeviceOrientationEvent)) === 'granted';
  } catch {
    return false;
  }
}

function gentlyLimit(angle: number, limit: number): number {
  return limit * Math.tanh((angle * SENSITIVITY) / limit);
}

export class MotionLook {
  private readonly pose = new THREE.Quaternion();
  private readonly restingPose = new THREE.Quaternion();
  private readonly screenTurn = new THREE.Quaternion();
  private readonly offset = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly gaze = new THREE.Vector3();
  private screenAngle: number | null = null;
  private yaw = 0;
  private pitch = 0;
  private disposed = false;

  private readonly onOrientation = (event: DeviceOrientationEvent) => this.readPose(event);

  public async enable(): Promise<void> {
    if (!isMotionWelcome() || !(await isMotionAllowed()) || this.disposed) return;
    window.addEventListener('deviceorientation', this.onOrientation);
  }

  private readPose({ alpha, beta, gamma }: DeviceOrientationEvent): void {
    if (alpha === null || beta === null || gamma === null) return;
    const angle = window.screen.orientation?.angle ?? 0;
    this.euler.set(degToRad(beta), degToRad(alpha), -degToRad(gamma), 'YXZ');
    this.pose
      .setFromEuler(this.euler)
      .multiply(LOOK_THROUGH_SCREEN)
      .multiply(this.screenTurn.setFromAxisAngle(SCREEN_NORMAL, -degToRad(angle)));
    if (angle === this.screenAngle) return;
    this.screenAngle = angle;
    this.restingPose.copy(this.pose);
  }

  public update(dt: number): void {
    if (this.screenAngle === null) return;
    this.restingPose.slerp(this.pose, 1 - Math.exp(-dt * RECENTER_RATE));
    this.offset.copy(this.restingPose).invert().multiply(this.pose);
    this.gaze.set(0, 0, -1).applyQuaternion(this.offset);
    const yaw = Math.atan2(-this.gaze.x, -this.gaze.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(this.gaze.y, -1, 1));
    const follow = 1 - Math.exp(-dt * FOLLOW_RATE);
    this.yaw += (gentlyLimit(yaw, MAX_YAW) - this.yaw) * follow;
    this.pitch += (gentlyLimit(pitch, MAX_PITCH) - this.pitch) * follow;
  }

  public turn(camera: THREE.Camera): void {
    camera.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, this.yaw);
    camera.rotateX(this.pitch);
    camera.updateMatrixWorld();
  }

  public dispose(): void {
    this.disposed = true;
    window.removeEventListener('deviceorientation', this.onOrientation);
  }
}
