import * as THREE from 'three';
import { TouchMarker } from './Interactions';
import { PhysicsWorld } from './Physics';
import { spotlightAt } from './story';

export interface Slot {
  side: number;
  up: number;
  ahead: number;
}

const HUDDLE: Slot[] = [
  { side: -1.02, up: -0.3, ahead: 0.4 },
  { side: -0.42, up: 0.68, ahead: 0.8 },
  { side: 0.34, up: 0.86, ahead: 1.1 },
];
const LANDSCAPE_TRAIN: Slot[] = [
  { side: -0.6, up: 0.4, ahead: 0.15 },
  { side: -1.25, up: 0.72, ahead: 0.3 },
  { side: -1.95, up: 0.92, ahead: 0.45 },
];
const PORTRAIT_TRAIN: Slot[] = [
  { side: 0.3, up: 0.8, ahead: 0.15 },
  { side: 0.32, up: 1.6, ahead: 0.3 },
  { side: 0.08, up: 2.35, ahead: 0.45 },
];
const HUDDLE_DISTANCE = { portrait: 3.8, landscape: 3 };
const SOLO_TRAVEL_DISTANCE = { portrait: 5.4, landscape: 4.4 };
const TRAIN_TRAVEL_DISTANCE = { portrait: 6.8, landscape: 5.6 };
const TRAVEL_LIFT = 0.45;
const HUDDLE_SIDE_SHARE = 0.36;
const HUDDLE_MAX_SIDE = 0.85;
const TRAIN_SIDE_SHARE = 0.56;
const ROOM_FOR_ANIMALS_SHARE = 0.12;
const DROP_BELOW_VIEW = 0.25;
const DISTANCE_STEPS = 5;
const SWITCH_GAIN_STEPS = 2;
const SIDE_DWELL_SECONDS = 4;
const SCOUT_INTERVAL_SECONDS = 0.12;
const SCOUT_AHEAD = 2.2;
const CLEARANCE = 0.36;
const SIGHT_LINE_SAMPLES = [0.45, 0.7];

export class Formation {
  public readonly anchor = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly probe = new THREE.Vector3();
  private readonly scouted = new THREE.Vector3();
  private train = PORTRAIT_TRAIN;
  private closeness = 1;
  private reach = 1;
  private desiredReach = 1;
  private side = 1;
  private desiredSide = 1;
  private sideAge = 0;
  private scoutTimer = 0;
  private room = 0;
  private crowded = false;
  private company = 0;

  constructor(private readonly physics: PhysicsWorld) {}

  public update(time: number, dt: number, camera: THREE.PerspectiveCamera, markers: TouchMarker[], friends: number): void {
    this.lookAlong(camera);
    this.closeness = spotlightAt(time);
    this.sideAge += dt;
    this.company = THREE.MathUtils.lerp(this.company, Math.min(1, friends), 1 - Math.exp(-dt * 1.5));
    this.scoutTimer -= dt;
    this.crowded = markers.some((marker) => !marker.required && this.coversTrain(marker));
    if (this.scoutTimer <= 0) {
      this.scoutTimer = SCOUT_INTERVAL_SECONDS;
      this.scout(camera, friends);
    }
    const ease = (speed: number) => 1 - Math.exp(-dt * speed);
    this.reach = THREE.MathUtils.lerp(this.reach, this.desiredReach, ease(this.desiredReach < this.reach ? 5 : 1.4));
    this.side = THREE.MathUtils.lerp(this.side, this.desiredSide, ease(2.2));
    this.room = THREE.MathUtils.lerp(this.room, markers.some((marker) => !marker.required) ? 1 : 0, ease(2));
    this.placeAnchor(camera);
  }

  public settle(time: number, camera: THREE.PerspectiveCamera, friends: number): void {
    this.lookAlong(camera);
    this.closeness = spotlightAt(time);
    this.crowded = false;
    this.company = Math.min(1, friends);
    this.scout(camera, friends);
    this.reach = this.desiredReach;
    this.side = this.desiredSide;
    this.placeAnchor(camera);
  }

  public friendPlace(index: number, hero: THREE.Vector3, bob: number, out: THREE.Vector3): THREE.Vector3 {
    const near = HUDDLE[index];
    const far = this.train[index];
    const mix = (from: number, to: number) => THREE.MathUtils.lerp(to, from, this.closeness);
    return out
      .copy(hero)
      .addScaledVector(this.right, mix(near.side, far.side * this.side))
      .addScaledVector(this.up, mix(near.up, far.up) + bob)
      .addScaledVector(this.forward, mix(near.ahead, far.ahead));
  }

  private lookAlong(camera: THREE.PerspectiveCamera): void {
    this.train = camera.aspect < 1 ? PORTRAIT_TRAIN : LANDSCAPE_TRAIN;
    camera.getWorldDirection(this.forward);
    this.right.crossVectors(this.forward, camera.up).normalize();
    this.up.crossVectors(this.right, this.forward).normalize();
  }

  private coversTrain(marker: TouchMarker): boolean {
    return this.desiredSide > 0 ? marker.x > 0.62 : marker.x < 0.38;
  }

  private scout(camera: THREE.PerspectiveCamera, friends: number): void {
    const here = this.clearReach(camera, this.desiredSide, friends);
    this.desiredReach = here;
    const mayAskOtherSide = this.sideAge > SIDE_DWELL_SECONDS && this.closeness < 0.5;
    if (!mayAskOtherSide || (here === 1 && !this.crowded)) return;
    const other = this.clearReach(camera, -this.desiredSide, friends);
    const gain = (other - here) * DISTANCE_STEPS;
    if (gain < SWITCH_GAIN_STEPS && !(this.crowded && gain >= 0)) return;
    this.desiredSide = -this.desiredSide;
    this.desiredReach = other;
    this.sideAge = 0;
  }

  private clearReach(camera: THREE.PerspectiveCamera, side: number, friends: number): number {
    for (let step = DISTANCE_STEPS; step > 0; step--) {
      if (this.isTrainClear(camera, side, step / DISTANCE_STEPS, friends)) return step / DISTANCE_STEPS;
    }
    return 0;
  }

  private isTrainClear(camera: THREE.PerspectiveCamera, side: number, reach: number, friends: number): boolean {
    this.trainAnchor(camera, side, reach, this.scouted);
    for (let i = -1; i < friends; i++) {
      this.probe.copy(this.scouted);
      if (i >= 0) this.probe.addScaledVector(this.right, this.train[i].side * side).addScaledVector(this.up, this.train[i].up).addScaledVector(this.forward, this.train[i].ahead);
      if (!this.physics.isClear(this.probe, CLEARANCE)) return false;
      const inSight = SIGHT_LINE_SAMPLES.every((share) => this.physics.isClear(this.probe.clone().lerp(camera.position, 1 - share), CLEARANCE * share));
      if (!inSight || !this.physics.isClear(this.probe.addScaledVector(this.forward, SCOUT_AHEAD), CLEARANCE)) return false;
    }
    return true;
  }

  private trainAnchor(camera: THREE.PerspectiveCamera, side: number, reach: number, out: THREE.Vector3): THREE.Vector3 {
    const orientation = camera.aspect < 1 ? 'portrait' : 'landscape';
    const travel = THREE.MathUtils.lerp(SOLO_TRAVEL_DISTANCE[orientation], TRAIN_TRAVEL_DISTANCE[orientation], this.company);
    const distance = THREE.MathUtils.lerp(HUDDLE_DISTANCE[orientation], travel, reach);
    const share = TRAIN_SIDE_SHARE + this.room * ROOM_FOR_ANIMALS_SHARE;
    out.copy(camera.position).addScaledVector(this.forward, distance).addScaledVector(this.right, this.halfWidthAt(camera, distance) * share * side);
    out.y += TRAVEL_LIFT * reach - DROP_BELOW_VIEW;
    return out;
  }

  private placeAnchor(camera: THREE.PerspectiveCamera): void {
    this.trainAnchor(camera, this.side, this.reach, this.scouted);
    const distance = camera.aspect < 1 ? HUDDLE_DISTANCE.portrait : HUDDLE_DISTANCE.landscape;
    const side = Math.min(HUDDLE_MAX_SIDE, this.halfWidthAt(camera, distance) * HUDDLE_SIDE_SHARE);
    this.anchor.copy(camera.position).addScaledVector(this.forward, distance).addScaledVector(this.right, side);
    this.anchor.y -= DROP_BELOW_VIEW;
    this.anchor.lerp(this.scouted, 1 - this.closeness);
  }

  private halfWidthAt(camera: THREE.PerspectiveCamera, distance: number): number {
    return distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  }
}
