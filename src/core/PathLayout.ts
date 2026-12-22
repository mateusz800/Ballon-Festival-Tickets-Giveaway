import * as THREE from 'three';

/**
 * Wspólna krzywa środka ścieżki dla wszystkich scen, podłoża, łuków i kamery.
 * Gwarantuje efektowne zakręty (slalom S-curve) przy 100% braku kolizji!
 */
export function getPathCenterX(z: number): number {
  if (z >= -12) {
    return 0;
  }
  if (z > -54) {
    // Scena 2 (Dżungla): wyraźny zakręt w lewo (-7.5), potem w prawo (+7.5)
    const u = (-12 - z) / 42; // 0..1
    return -Math.sin(u * Math.PI * 2) * 7.5;
  }
  if (z > -100) {
    // Scena 3 (Podwodny świat): szeroki łuk w prawo (+6.8), potem w lewo (-6.8)
    const u = (-54 - z) / 46;
    return Math.sin(u * Math.PI * 2) * 6.8;
  }
  if (z > -126) {
    // Prosty, majestatyczny najazd przez bramę zamkową (z = -122)
    return 0;
  }
  if (z > -154) {
    // Scena 4 (Kraina Fantazji): zakręt w lewo (-5.5) przy karuzeli i powrót między bliźniacze zamki
    const u = (-126 - z) / 28;
    return -Math.sin(u * Math.PI) * 5.5;
  }
  if (z > -196) {
    // Scena 5 (Wielki Finał): dynamiczny łuk po hali w prawo (+5.2) i w lewo (-5.2)
    const u = (-154 - z) / 42;
    return Math.sin(u * Math.PI * 2) * 5.2;
  }
  // Scena 6 (Skrzynia z biletem): prosty królewski najazd
  return 0;
}

/** Styczna (kąt odchylenia Yaw w radianach) kierunku jazdy dla z malejącego */
export function getPathYaw(z: number): number {
  const dx = getPathCenterX(z - 1.0) - getPathCenterX(z + 1.0);
  return Math.atan2(dx, -2.0);
}

/** Tworzy realistyczną, krętą wstęgę drogi / rzeki / dywanu podążającą za trasą */
export function createWindingRibbonGeometry(
  zStart: number,
  zEnd: number,
  width: number,
  segments = 64,
  y = 0.005,
  xOffset = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const half = width * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const cx = getPathCenterX(z) + xOffset;
    positions.push(cx - half, y, z);
    positions.push(cx + half, y, z);
    uvs.push(0, t * 8);
    uvs.push(1, t * 8);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (zStart >= zEnd) {
      indices.push(a, b, c);
      indices.push(b, d, c);
    } else {
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(5, 8, 16, 0.95)');
    grad.addColorStop(0.55, 'rgba(5, 8, 16, 0.48)');
    grad.addColorStop(1, 'rgba(5, 8, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  cachedShadowTex = new THREE.CanvasTexture(canvas);
  return cachedShadowTex;
}

/** Tworzy miękki, realistyczny cień kontaktowy dla lepszego osadzenia obiektów w ziemi */
export function createContactShadowDisc(radius = 1.1, opacity = 0.42): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.2, radius * 2.2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  return mesh;
}

/** Delikatny realistyczny promień światła słonecznego (bez efektu oślepiania) */
export function createSoftSunbeam(color = 0xfff3cc, height = 16, radiusBottom = 4.2, opacity = 0.045): THREE.Mesh {
  const geom = new THREE.ConeGeometry(radiusBottom, height, 14, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.rotation.z = 0.16;
  return mesh;
}
