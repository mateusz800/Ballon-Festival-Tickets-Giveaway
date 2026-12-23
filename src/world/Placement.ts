import { pathDistance } from './Layout';

interface Footprint {
  x: number;
  z: number;
  r: number;
}

export class Placement {
  private cells = new Map<number, Footprint[]>();
  private readonly cell = 6;

  private key(ix: number, iz: number): number {
    return (ix + 2000) * 8192 + (iz + 2000);
  }

  public reserve(x: number, z: number, r: number): void {
    const f = { x, z, r };
    const minX = Math.floor((x - r) / this.cell);
    const maxX = Math.floor((x + r) / this.cell);
    const minZ = Math.floor((z - r) / this.cell);
    const maxZ = Math.floor((z + r) / this.cell);
    for (let ix = minX; ix <= maxX; ix++) {
      for (let iz = minZ; iz <= maxZ; iz++) {
        const k = this.key(ix, iz);
        let list = this.cells.get(k);
        if (!list) {
          list = [];
          this.cells.set(k, list);
        }
        list.push(f);
      }
    }
  }

  public isFree(x: number, z: number, r: number, pathClearance = 0): boolean {
    if (pathClearance > 0 && pathDistance(x, z) < pathClearance + r) return false;
    const minX = Math.floor((x - r) / this.cell);
    const maxX = Math.floor((x + r) / this.cell);
    const minZ = Math.floor((z - r) / this.cell);
    const maxZ = Math.floor((z + r) / this.cell);
    for (let ix = minX; ix <= maxX; ix++) {
      for (let iz = minZ; iz <= maxZ; iz++) {
        const list = this.cells.get(this.key(ix, iz));
        if (!list) continue;
        for (const f of list) {
          const dx = f.x - x;
          const dz = f.z - z;
          const min = f.r + r;
          if (dx * dx + dz * dz < min * min) return false;
        }
      }
    }
    return true;
  }

  public tryReserve(x: number, z: number, r: number, pathClearance = 0): boolean {
    if (!this.isFree(x, z, r, pathClearance)) return false;
    this.reserve(x, z, r);
    return true;
  }
}
