import * as THREE from 'three';
import { WorldContext } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';

const CREST_BALLOON_RADIUS = 0.2;

export interface GateStyle {
  pillar: number[];
  arch: number[];
  finish?: 'latex' | 'pearl' | 'chrome' | 'glow';
}

export function buildGate(ctx: WorldContext, group: THREE.Group, z: number, style: GateStyle, halfWidth = 3.3): BalloonMosaic {
  const mosaic = new BalloonMosaic(ctx.kit, style.finish ?? 'latex', 55);
  const cx = pathX(z);
  const ground = heightAt(cx, z);
  const pillarTop = 4.4;
  const apex = 6.3;
  const r = 0.23;
  [-1, 1].forEach((side) => {
    const x = cx + side * halfWidth;
    mosaic.line([x, ground, z], [x, ground + pillarTop, z], r, style.pillar, { cluster: true });
    mosaic.sphere([x, ground + 0.35, z], 0.55, 0.2, style.pillar, { minY: -0.1 });
    ctx.physics.addCapsule(new THREE.Vector3(x, ground, z), new THREE.Vector3(x, ground + pillarTop, z), r * 2.1);
    ctx.placement.reserve(x, z, 1.2);
  });
  const arch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx - halfWidth, ground + pillarTop, z),
    new THREE.Vector3(cx - halfWidth * 0.7, ground + apex - 0.5, z),
    new THREE.Vector3(cx, ground + apex, z),
    new THREE.Vector3(cx + halfWidth * 0.7, ground + apex - 0.5, z),
    new THREE.Vector3(cx + halfWidth, ground + pillarTop, z),
  ]);
  mosaic.curve(arch, r, style.arch, { cluster: true });
  ctx.physics.addCapsule(new THREE.Vector3(cx - halfWidth * 0.7, ground + apex - 0.5, z), new THREE.Vector3(cx + halfWidth * 0.7, ground + apex - 0.5, z), r * 2.2);
  [-1, 0, 1].forEach((side) => {
    const size = side === 0 ? 0.75 : 0.5;
    mosaic.sphere([cx + side * 1.15, ground + apex + (side === 0 ? 0.85 : 0.5), z], size, CREST_BALLOON_RADIUS, style.arch);
  });
  group.add(mosaic.build());
  ctx.culler.add(mosaic);
  return mosaic;
}
