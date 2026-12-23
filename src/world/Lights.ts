import * as THREE from 'three';

const POOLED_POINT_LIGHTS = 3;
const MIN_INTENSITY = 0.01;

export class GlowSource extends THREE.Object3D {
  public readonly color: THREE.Color;

  constructor(color: number, public intensity = 1, public distance = 0, public decay = 2) {
    super();
    this.color = new THREE.Color(color);
  }
}

export class SpotSource extends GlowSource {
  public readonly target = new THREE.Object3D();

  constructor(color: number, intensity: number, distance: number, public angle: number, public penumbra: number, decay: number) {
    super(color, intensity, distance, decay);
  }
}

function isShown(object: THREE.Object3D): boolean {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (!node.visible) return false;
    node = node.parent;
  }
  return true;
}

export class LightRig {
  public readonly group = new THREE.Group();
  private readonly points: THREE.PointLight[] = [];
  private readonly spot = new THREE.SpotLight(0xffffff, 0);
  private glowSources: GlowSource[] = [];
  private spotSources: SpotSource[] = [];
  private world = new THREE.Vector3();

  constructor() {
    for (let i = 0; i < POOLED_POINT_LIGHTS; i++) {
      const light = new THREE.PointLight(0xffffff, 0);
      this.points.push(light);
      this.group.add(light);
    }
    this.group.add(this.spot, this.spot.target);
  }

  public collect(root: THREE.Object3D): void {
    this.glowSources = [];
    this.spotSources = [];
    root.traverse((o) => {
      if (o instanceof SpotSource) this.spotSources.push(o);
      else if (o instanceof GlowSource) this.glowSources.push(o);
    });
  }

  private rank<T extends GlowSource>(sources: T[], camera: THREE.Vector3): T[] {
    return sources
      .filter((s) => s.intensity > MIN_INTENSITY && isShown(s))
      .map((source) => {
        source.getWorldPosition(this.world);
        return { source, score: source.intensity / (1 + this.world.distanceToSquared(camera) * 0.02) };
      })
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.source);
  }

  public update(camera: THREE.Vector3): void {
    const glowing = this.rank(this.glowSources, camera);
    this.points.forEach((light, i) => {
      const source = glowing[i];
      light.intensity = source ? source.intensity : 0;
      if (!source) return;
      source.getWorldPosition(light.position);
      light.color.copy(source.color);
      light.distance = source.distance;
      light.decay = source.decay;
    });
    const beam = this.rank(this.spotSources, camera)[0];
    this.spot.intensity = beam ? beam.intensity : 0;
    if (!beam) return;
    beam.getWorldPosition(this.spot.position);
    beam.target.getWorldPosition(this.spot.target.position);
    this.spot.color.copy(beam.color);
    this.spot.distance = beam.distance;
    this.spot.decay = beam.decay;
    this.spot.angle = beam.angle;
    this.spot.penumbra = beam.penumbra;
  }
}
