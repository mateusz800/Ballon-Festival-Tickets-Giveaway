import * as THREE from 'three';
import { BalloonKit } from './Balloons';

export interface FoilFlower {
  position: THREE.Vector3;
  size: number;
  color: number;
  turn: number;
}

export const FOIL_COLORS = [0xe0187c, 0x46b82e, 0xff7a1f, 0x12b5c4, 0xffca30, 0x7d3fd1];

const PETALS = 5;
const PIECES_PER_FLOWER = PETALS + 1;
const PETAL_SHAPE = new THREE.Vector3(0.36, 0.44, 0.26);
const CENTER_SIZE = 0.28;
const PETAL_REACH = 0.58;
const TOWARDS_VIEWER = 0.2;

export function foilGarland(from: THREE.Vector3, to: THREE.Vector3, count: number, size: number, drop: number): FoilFlower[] {
  return Array.from({ length: count }, (_, i) => ({
    position: from.clone().lerp(to, i / (count - 1)).add(new THREE.Vector3(0, i % 2 === 0 ? 0 : -drop, 0)),
    size: size * (i % 3 === 0 ? 1.12 : 1),
    color: FOIL_COLORS[i % FOIL_COLORS.length],
    turn: i * 0.7,
  }));
}

export function createFoilFlowers(kit: BalloonKit, flowers: FoilFlower[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(kit.balloonGeometry, kit.instanced('chrome'), flowers.length * PIECES_PER_FLOWER);
  const piece = new THREE.Object3D();
  const tint = new THREE.Color();
  flowers.forEach((flower, f) => {
    const first = f * PIECES_PER_FLOWER;
    for (let i = 0; i < PETALS; i++) {
      const angle = flower.turn + (i / PETALS) * Math.PI * 2;
      const outward = new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0);
      piece.position.copy(flower.position).addScaledVector(outward, flower.size * PETAL_REACH);
      piece.rotation.set(0, 0, angle);
      piece.scale.copy(PETAL_SHAPE).multiplyScalar(flower.size);
      piece.updateMatrix();
      mesh.setMatrixAt(first + i, piece.matrix);
      mesh.setColorAt(first + i, tint.setHex(flower.color));
    }
    piece.position.copy(flower.position).add(new THREE.Vector3(0, 0, flower.size * TOWARDS_VIEWER));
    piece.rotation.set(0, 0, 0);
    piece.scale.setScalar(flower.size * CENTER_SIZE);
    piece.updateMatrix();
    const contrasting = FOIL_COLORS[(FOIL_COLORS.indexOf(flower.color) + 3) % FOIL_COLORS.length];
    mesh.setMatrixAt(first + PETALS, piece.matrix);
    mesh.setColorAt(first + PETALS, tint.setHex(contrasting));
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
