import { fbm2, noise2, smoothstep } from './util/math';

export const WORLD = {
  minX: -140,
  maxX: 140,
  startZ: 34,
  endZ: -345,
  houseHalf: 4.3,
  waterLevel: -1,
  plazaStartZ: -246,
  plazaHalfWidth: 24,
  chestZ: -292,
} as const;

export const SEA = {
  level: WORLD.waterLevel,
  depth: 28,
  shoreStart: -132,
  shoreEnd: -170,
  riseStart: -232,
  riseEnd: -246,
} as const;

export const SPACE = {
  floor: 220,
} as const;

export const CLOUD_DECK = { height: 100, halfThickness: 15 } as const;

const ISLAND_COAST_START = 112;
const ISLAND_COAST_END = 138;
const ISLAND_COAST_DROP = 34;
const BOTTOMLESS = -9999;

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
  return h - seaDepthAt(z) - smoothstep(ISLAND_COAST_START, ISLAND_COAST_END, Math.abs(x)) * ISLAND_COAST_DROP;
}

export function seaDepthAt(z: number): number {
  return SEA.depth * smoothstep(SEA.shoreStart, SEA.shoreEnd, z) * (1 - smoothstep(SEA.riseStart, SEA.riseEnd, z));
}

export function groundAt(x: number, y: number, z: number): number {
  return y < CLOUD_DECK.height ? heightAt(x, z) : BOTTOMLESS;
}

export type Biome = 'jungle' | 'city' | 'coast' | 'ocean' | 'festival';

export const BIOMES: Biome[] = ['jungle', 'city', 'coast', 'ocean', 'festival'];

export const GATES = { city: -64, coast: -127, ocean: -152, festival: -244 } as const;

export function biomeWeights(z: number): Record<Biome, number> {
  const past = (gate: number, softness: number) => smoothstep(gate + softness, gate - softness, z);
  const city = past(GATES.city, 2);
  const coast = past(GATES.coast, 4);
  const ocean = past(GATES.ocean, 8);
  const festival = past(GATES.festival, 2);
  return {
    jungle: 1 - city,
    city: city * (1 - coast),
    coast: coast * (1 - ocean),
    ocean: ocean * (1 - festival),
    festival,
  };
}

export function biomeAt(z: number): Biome {
  if (z > GATES.city) return 'jungle';
  if (z > GATES.coast) return 'city';
  if (z > GATES.ocean) return 'coast';
  if (z > GATES.festival) return 'ocean';
  return 'festival';
}
