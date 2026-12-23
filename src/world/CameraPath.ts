import * as THREE from 'three';
import { SEA, SPACE, pathX } from './Layout';

type V3 = [number, number, number];

const P = (z: number, dx: number, y: number): V3 => [pathX(z) + dx, y, z];
const SPACE_Y = SPACE.floor;
const SEABED_Y = SEA.level + 1 - SEA.depth;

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
  [17, P(-28, 0.5, 2.4), P(-41, 3, 2.4)],
  [18.4, P(-32.5, 0.2, 2.6), P(-37.5, -0.5, 2.9)],
  [19.7, P(-39, 0, 2.8), P(-51, -2, 2.8)],
  [21.2, P(-50, 0, 3.0), P(-64, 0, 3.0)],
  [23.5, P(-64, 0, 3.2), P(-76, -5, 5)],
  [25.5, P(-77, -0.6, 2.9), P(-94, 8, 8)],
  [28, P(-90, 0.4, 3.3), P(-107, -7, 7)],
  [30.8, P(-105, -0.2, 2.9), P(-121, 5, 3.4)],
  [33.2, P(-115, 0, 2.9), P(-132, -1, 4)],
  [34.6, P(-117, 0, 3.0), P(-132, 0, 4.6)],
  [36.4, P(-117, 0, 11), P(-138, 0, 9)],
  [38.6, P(-115, 0, 42), P(-140, 0, 34)],
  [40.6, P(-113, 0, 84), P(-134, 0, 92)],
  [42.4, P(-111, 0, 126), P(-131, 0, 140)],
  [44.4, P(-109, 0, 182), P(-132, 0, 200)],
  [46.2, P(-112, 0, SPACE_Y + 6), P(-130, 0, SPACE_Y + 3.5)],
  [48.5, P(-130, 0, SPACE_Y + 2.7), P(-146, -4, SPACE_Y + 4.8)],
  [50.2, P(-143, 0.2, SPACE_Y + 2.4), P(-154, 1.8, SPACE_Y + 2.6)],
  [51.2, P(-147.6, 0.5, SPACE_Y + 2.35), P(-154, 1.8, SPACE_Y + 1.6)],
  [53.5, P(-153, -0.4, SPACE_Y + 2.8), P(-168, -4, SPACE_Y + 5.5)],
  [56, P(-163, 0, SPACE_Y + 3.2), P(-176, 0, SPACE_Y + 5.6)],
  [57.6, P(-167, 0, SPACE_Y + 3.1), P(-178, 0, SPACE_Y + 4.6)],
  [59.6, P(-172, 0, SPACE_Y + 3.2), P(-184, 0, SPACE_Y - 3)],
  [61.2, P(-181, 0, SPACE_Y - 6), P(-189, 0, SPACE_Y - 26)],
  [63.2, P(-185, 0, 150), P(-194, 0, 126)],
  [65.2, P(-187, 0, 90), P(-196, 0, 68)],
  [67.2, P(-188, 0, 34), P(-199, 0, 14)],
  [68.6, P(-188, 0, 4), P(-198, 0, -8)],
  [69.6, P(-188.5, 0, -10), P(-198, 0, -18)],
  [71.2, P(-190, 0, SEABED_Y + 5), P(-204, 0, SEABED_Y + 3)],
  [73.5, P(-196, 0.3, SEABED_Y + 2.7), P(-210, -5, SEABED_Y + 3.6)],
  [76, P(-205, 0, SEABED_Y + 2.6), P(-221, 2, SEABED_Y + 5.5)],
  [78.6, P(-214, 0, SEABED_Y + 2.6), P(-228, 0.6, SEABED_Y + 2.2)],
  [81.4, P(-220.6, 0, SEABED_Y + 2.4), P(-226, 0.3, SEABED_Y + 1.3)],
  [83, P(-221, 0, SEABED_Y + 4), P(-230, 0, SEABED_Y + 7)],
  [85.2, P(-224, 0, -14), P(-235, 0, -7)],
  [87, P(-228, 0, -3.4), P(-242, 0, 1)],
  [88.2, P(-231, 0, 2.4), P(-248, 0, 3.6)],
  [91.5, P(-241, 0, 3.4), P(-260, 0, 3.8)],
  [94, P(-253, 0, 3.0), P(-275, 5, 5.5)],
  [96.5, P(-265, 0, 2.7), P(-284, 0, 2.2)],
  [98.8, P(-277.5, 0, 2.45), [0, 1.05, -292]],
  [100.8, [0, 2.2, -286.4], [0, 0.95, -292]],
  [103, [0, 2.1, -286.1], [0, 1.5, -292]],
];

const TIMES = KEYS.map((k) => k[0]);

class MonotoneTrack {
  private readonly tangents: number[];

  constructor(private readonly values: number[]) {
    const n = values.length;
    const slopes = Array.from({ length: n - 1 }, (_, i) => (values[i + 1] - values[i]) / (TIMES[i + 1] - TIMES[i]));
    this.tangents = values.map((_, i) => {
      if (i === 0 || i === n - 1) return 0;
      const before = slopes[i - 1];
      const after = slopes[i];
      if (before * after <= 0) return 0;
      const hBefore = TIMES[i] - TIMES[i - 1];
      const hAfter = TIMES[i + 1] - TIMES[i];
      const w1 = 2 * hAfter + hBefore;
      const w2 = hAfter + 2 * hBefore;
      return (w1 + w2) / (w1 / before + w2 / after);
    });
  }

  public at(i: number, t: number): number {
    const h = TIMES[i + 1] - TIMES[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * this.values[i] +
      (t3 - 2 * t2 + t) * h * this.tangents[i] +
      (3 * t2 - 2 * t3) * this.values[i + 1] +
      (t3 - t2) * h * this.tangents[i + 1]
    );
  }
}

const AXES = [0, 1, 2] as const;
const positionTracks = AXES.map((axis) => new MonotoneTrack(KEYS.map((k) => k[1][axis])));
const lookTracks = AXES.map((axis) => new MonotoneTrack(KEYS.map((k) => k[2][axis])));

function sampleTracks(tracks: MonotoneTrack[], time: number, out: THREE.Vector3): THREE.Vector3 {
  const last = TIMES.length - 1;
  const clamped = THREE.MathUtils.clamp(time, TIMES[0], TIMES[last]);
  let i = 0;
  while (i < last - 1 && clamped > TIMES[i + 1]) i++;
  const t = (clamped - TIMES[i]) / (TIMES[i + 1] - TIMES[i]);
  return out.set(tracks[0].at(i, t), tracks[1].at(i, t), tracks[2].at(i, t));
}

export function cameraPositionAt(time: number, out = new THREE.Vector3()): THREE.Vector3 {
  return sampleTracks(positionTracks, time, out);
}

export function cameraLookAt(time: number, out = new THREE.Vector3()): THREE.Vector3 {
  return sampleTracks(lookTracks, time, out);
}
