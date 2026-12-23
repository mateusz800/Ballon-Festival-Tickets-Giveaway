import * as THREE from 'three';
import { WorldContext } from '../Context';
import { heightAt, pathX } from '../Layout';
import { BalloonMosaic } from '../Mosaic';

const LETTER_BALLOON_RADIUS = 0.032;

export interface GateStyle {
  title: string;
  pillar: number[];
  arch: number[];
  letters: number;
  board: number[];
  finish?: 'latex' | 'pearl' | 'chrome' | 'glow';
  textHeight?: number;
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
  const right = new THREE.Vector3(1, 0, 0);
  const signY = ground + apex + 0.95;
  const width = mosaic.text(style.title, [cx, signY, z + 0.16], style.textHeight ?? 0.82, right, LETTER_BALLOON_RADIUS, style.letters, { finish: 'pearl' });
  mosaic.panel([cx - width / 2 - 0.35, signY - 0.62, z], new THREE.Vector3(width + 0.7, 0, 0), new THREE.Vector3(0, 1.24, 0), 0.11, style.board, { scatter: true });
  group.add(mosaic.build());
  ctx.culler.add(mosaic);
  return mosaic;
}
