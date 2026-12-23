import { fbm2, smoothstep } from './util/math';

export const WORLD = {
  minX: -140,
  maxX: 140,
  startZ: 34,
  endZ: -345,
  houseHalf: 4.3,
  waterLevel: -0.55,
  plazaStartZ: -246,
  plazaHalfWidth: 24,
  chestZ: -292,
} as const;

export function pathX(z: number): number {
  const meander = Math.sin(z * 0.034) * 5.2 + Math.sin(z * 0.012 + 1.3) * 3.4;
  const leaveHouse = smoothstep(-7, -24, z);
  const enterPlaza = 1 - smoothstep(-226, -250, z);
  return meander * leaveHouse * enterPlaza;
}

export function pathPoint(z: number, dx = 0, y = 0): [number, number, number] {
  return [pathX(z) + dx, y, z];
}

export function plazaMask(x: number, z: number): number {
  const along = smoothstep(WORLD.plazaStartZ + 6, WORLD.plazaStartZ - 4, z);
  const across = 1 - smoothstep(WORLD.plazaHalfWidth - 4, WORLD.plazaHalfWidth + 2, Math.abs(x));
  const end = 1 - smoothstep(-318, -326, z);
  return along * across * end;
}

export function houseMask(x: number, z: number): number {
  const d = Math.max(Math.abs(x), Math.abs(z)) - WORLD.houseHalf;
  return 1 - smoothstep(0.5, 9, d);
}

export function pathDistance(x: number, z: number): number {
  return Math.abs(x - pathX(z));
}

export function pathMask(x: number, z: number): number {
  if (z > -3.5) return 0;
  const d = pathDistance(x, z);
  return (1 - smoothstep(1.1, 1.5, d)) * (1 - plazaMask(x, z));
}

export function heightAt(x: number, z: number): number {
  const d = pathDistance(x, z);
  const hills = fbm2(x * 0.02, z * 0.02, 3) * 3.2 + fbm2(x * 0.06, z * 0.06, 2) * 0.5;
  const valley = smoothstep(18, 80, d) * (4 + d * 0.1);
  const nearPathFlatten = smoothstep(4, 22, d);
  let h = Math.max(0, hills) * nearPathFlatten + valley;
  const plaza = plazaMask(x, z);
  h = h * (1 - plaza);
  const house = houseMask(x, z);
  h = h * (1 - house);
  return h;
}

export type Biome = 'jungle' | 'city' | 'ocean' | 'cosmos' | 'festival';

export const BIOMES: Biome[] = ['jungle', 'city', 'ocean', 'cosmos', 'festival'];

export const GATES = { city: -64, ocean: -126, cosmos: -188, festival: -244 } as const;

export function biomeWeights(z: number): Record<Biome, number> {
  const jungle = 1 - smoothstep(GATES.city + 2, GATES.city - 2, z);
  const city = smoothstep(GATES.city + 2, GATES.city - 2, z) * (1 - smoothstep(GATES.ocean + 2, GATES.ocean - 2, z));
  const ocean = smoothstep(GATES.ocean + 2, GATES.ocean - 2, z) * (1 - smoothstep(GATES.cosmos + 2, GATES.cosmos - 2, z));
  const cosmos = smoothstep(GATES.cosmos + 2, GATES.cosmos - 2, z) * (1 - smoothstep(GATES.festival + 2, GATES.festival - 2, z));
  const festival = smoothstep(GATES.festival + 2, GATES.festival - 2, z);
  return { jungle, city, ocean, cosmos, festival };
}

export function biomeAt(z: number): Biome {
  if (z > GATES.city) return 'jungle';
  if (z > GATES.ocean) return 'city';
  if (z > GATES.cosmos) return 'ocean';
  if (z > GATES.festival) return 'cosmos';
  return 'festival';
}
