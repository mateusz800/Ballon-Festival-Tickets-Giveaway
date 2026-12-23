import * as THREE from 'three';
import { Animal } from '../Animals';
import { WorldContext } from '../Context';
import { heightAt, pathX } from '../Layout';

export function placeAnimal(
  ctx: WorldContext,
  group: THREE.Group,
  animal: Animal,
  x: number,
  z: number,
  footprint: number,
  options: { scale?: number; face?: THREE.Vector3; y?: number; collide?: boolean } = {}
): void {
  const y = options.y ?? heightAt(x, z);
  animal.root.position.set(x, y, z);
  animal.root.userData.baseY = y;
  animal.root.scale.setScalar(options.scale ?? 1);
  const face = options.face ?? new THREE.Vector3(pathX(z + 6), y, z + 6);
  const dir = new THREE.Vector3(face.x - x, 0, face.z - z);
  animal.root.rotation.y = Math.atan2(-dir.z, dir.x);
  group.add(animal.root);
  ctx.placement.reserve(x, z, footprint);
  animal.update(0, 0);
  if (options.collide !== false) ctx.physics.addObjectColliders(animal.root, 0.9);
  animal.sculpture.bake();
}

export function animalTap(ctx: WorldContext, id: string, animal: Animal, from: number, to: number, hint: string | undefined, sound: () => void, cooldown = 1.2) {
  let last = -99;
  ctx.interactions.add({
    id,
    from,
    to,
    hint,
    friend: true,
    targets: () => [animal.root],
    onTap: () => {
      const now = performance.now() / 1000;
      if (now - last < cooldown) return;
      last = now;
      animal.react();
      sound();
    },
    isDone: () => false,
  });
}

export function worldOf(object: THREE.Object3D, local: THREE.Vector3Tuple = [0, 0, 0]): THREE.Vector3 {
  object.updateWorldMatrix(true, false);
  return new THREE.Vector3(...local).applyMatrix4(object.matrixWorld);
}

const proxyMaterial = new THREE.MeshBasicMaterial();

export function hitProxy(parent: THREE.Object3D, geometry: THREE.BufferGeometry, position: THREE.Vector3): THREE.Mesh {
  const proxy = new THREE.Mesh(geometry, proxyMaterial);
  proxy.position.copy(position);
  proxy.visible = false;
  proxy.userData.noCollide = true;
  parent.add(proxy);
  return proxy;
}
