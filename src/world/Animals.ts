import * as THREE from 'three';
import { BalloonKit, PALETTE, Sculpture } from './Balloons';

export interface Animal {
  root: THREE.Group;
  sculpture: Sculpture;
  reactAge: number;
  gait: number;
  react(): void;
  update(time: number, dt: number): void;
}

export function makeAnimal(sculpture: Sculpture, animate: (s: Sculpture, time: number, dt: number, reactAge: number, gait: number) => void): Animal {
  const animal: Animal = {
    root: sculpture.root,
    sculpture,
    reactAge: 99,
    gait: 0,
    react() {
      animal.reactAge = 0;
    },
    update(time, dt) {
      animal.reactAge += dt;
      animate(sculpture, time, dt, animal.reactAge, animal.gait);
    },
  };
  return animal;
}

export function hop(reactAge: number, height: number, duration: number): number {
  if (reactAge >= duration) return 0;
  const t = reactAge / duration;
  return Math.sin(t * Math.PI) * height;
}

function squash(reactAge: number): number {
  if (reactAge > 0.9) return 1;
  return 1 + Math.sin(reactAge * 18) * 0.06 * (1 - reactAge / 0.9);
}

export function legs(s: Sculpture, names: string[], phase: number, amount: number): void {
  names.forEach((n, i) => {
    const part = s.parts.get(n);
    if (part) part.rotation.z = Math.sin(phase + (i % 2 === 0 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * amount;
  });
}

export function createDog(kit: BalloonKit, color: number = PALETTE.red): Animal {
  const s = new Sculpture(kit);
  const r = 0.17;
  s.part('body', undefined, [0, 0, 0]);
  s.segment([-0.42, 0.86, 0], [0.34, 0.88, 0], r * 1.15, color, 'body');
  const legDefs: Array<[string, number, number]> = [
    ['legFL', 0.32, 0.15],
    ['legFR', 0.32, -0.15],
    ['legBL', -0.4, 0.15],
    ['legBR', -0.4, -0.15],
  ];
  legDefs.forEach(([name, x, z]) => {
    s.part(name, 'body', [x, 0.84, z]);
    s.segment([x, 0.84, z], [x + 0.04, 0.08, z * 1.25], r * 0.85, color, name);
  });
  s.part('head', 'body', [0.36, 0.92, 0]);
  s.segment([0.36, 0.92, 0], [0.56, 1.36, 0], r * 0.9, color, 'head');
  s.segment([0.56, 1.42, 0], [0.98, 1.34, 0], r * 0.95, color, 'head');
  s.segment([0.55, 1.46, 0.07], [0.46, 1.82, 0.22], r * 0.8, color, 'head');
  s.segment([0.55, 1.46, -0.07], [0.46, 1.82, -0.22], r * 0.8, color, 'head');
  s.ball([1.0, 1.34, 0], 0.055, PALETTE.black, 'head');
  s.part('tail', 'body', [-0.44, 0.9, 0]);
  s.segment([-0.44, 0.9, 0], [-0.68, 1.32, 0], r * 0.7, color, 'tail');
  return makeAnimal(s, (sc, time, _dt, age, gait) => {
    const body = sc.parts.get('body')!;
    const excited = age < 2.4 ? 1 : 0;
    body.position.y = hop(age, 0.55, 0.55) + hop(age - 0.65, 0.4, 0.5) + Math.abs(Math.sin(time * 2.2)) * 0.015;
    body.rotation.z = Math.sin(time * 1.1) * 0.02 + (age < 0.55 ? -Math.sin((age / 0.55) * Math.PI) * 0.18 : 0);
    sc.parts.get('tail')!.rotation.x = Math.sin(time * (excited ? 26 : 9)) * (excited ? 0.55 : 0.3);
    sc.parts.get('head')!.rotation.z = Math.sin(time * 0.9) * 0.08 + excited * Math.sin(age * 12) * 0.12;
    sc.parts.get('head')!.rotation.x = Math.sin(time * 0.7) * 0.1;
    legs(sc, ['legFL', 'legFR', 'legBL', 'legBR'], time * (6 + gait * 9), Math.max(excited * 0.35, gait * 0.75));
    sc.root.scale.y = squash(age);
  });
}

export function createRabbit(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const white = PALETTE.white;
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 0.32, 0], 0.3, white, 'body', [1.25, 1, 1]);
  s.ball([-0.34, 0.36, 0], 0.11, white, 'body');
  s.part('head', 'body', [0.3, 0.52, 0]);
  s.ball([0.36, 0.62, 0], 0.18, white, 'head');
  s.segment([0.32, 0.74, 0.06], [0.24, 1.18, 0.12], 0.06, white, 'head');
  s.segment([0.32, 0.74, -0.06], [0.28, 1.18, -0.12], 0.06, white, 'head');
  s.ball([0.53, 0.63, 0], 0.03, PALETTE.pink, 'head');
  s.ball([0.46, 0.68, 0.09], 0.022, PALETTE.black, 'head');
  s.ball([0.46, 0.68, -0.09], 0.022, PALETTE.black, 'head');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const body = sc.parts.get('body')!;
    const idleHop = Math.max(0, Math.sin(time * 2.4)) * 0.0;
    body.position.y = idleHop + hop(age, 0.6, 0.5) + hop(age - 0.55, 0.45, 0.45) + hop(age - 1.05, 0.3, 0.4);
    sc.parts.get('head')!.rotation.z = Math.sin(time * 3.1) * 0.06;
    sc.parts.get('head')!.rotation.x = Math.sin(time * 5.3) * 0.04;
    sc.root.scale.y = squash(age);
  });
}

export function createBird(kit: BalloonKit, color: number): Animal {
  const s = new Sculpture(kit);
  s.ball([0, 0, 0], 0.16, color, undefined, [1.6, 1, 1]);
  s.ball([0.26, 0.08, 0], 0.1, color);
  s.segment([0.34, 0.08, 0], [0.44, 0.06, 0], 0.025, PALETTE.orange);
  s.segment([-0.22, 0.02, 0], [-0.4, 0.1, 0], 0.05, color);
  s.part('wingL', undefined, [0, 0.06, 0.08]);
  s.segment([0, 0.06, 0.08], [-0.05, 0.08, 0.5], 0.06, color, 'wingL');
  s.part('wingR', undefined, [0, 0.06, -0.08]);
  s.segment([0, 0.06, -0.08], [-0.05, 0.08, -0.5], 0.06, color, 'wingR');
  s.root.traverse((o) => (o.userData.noCollide = true));
  return makeAnimal(s, (sc, time, _dt, age) => {
    const speed = age < 1.5 ? 22 : 13;
    const flap = Math.sin(time * speed) * 0.7;
    sc.parts.get('wingL')!.rotation.x = -flap;
    sc.parts.get('wingR')!.rotation.x = flap;
  });
}

export function createElephant(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const gray = 0x8d939c;
  const dark = 0x6f757e;
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 1.95, 0], 1.0, gray, 'body', [1.4, 0.95, 0.95]);
  const legDefs: Array<[string, number, number]> = [
    ['legFL', 0.75, 0.48],
    ['legFR', 0.75, -0.48],
    ['legBL', -0.8, 0.48],
    ['legBR', -0.8, -0.48],
  ];
  legDefs.forEach(([name, x, z]) => {
    s.part(name, 'body', [x, 1.5, z]);
    s.segment([x, 1.5, z], [x, 0.18, z], 0.33, gray, name);
    s.ball([x + 0.05, 0.14, z], 0.3, dark, name, [1.1, 0.5, 1.1]);
  });
  s.part('head', 'body', [1.05, 2.25, 0]);
  s.ball([1.5, 2.45, 0], 0.66, gray, 'head');
  s.ball([1.25, 2.55, 0.66], 0.6, 0xb9a0a6, 'head', [0.22, 1.05, 0.9]);
  s.ball([1.25, 2.55, -0.66], 0.6, 0xb9a0a6, 'head', [0.22, 1.05, 0.9]);
  s.ball([1.98, 2.68, 0.3], 0.06, PALETTE.black, 'head');
  s.ball([1.98, 2.68, -0.3], 0.06, PALETTE.black, 'head');
  s.segment([1.9, 2.05, 0.25], [2.3, 1.82, 0.34], 0.07, PALETTE.white, 'head');
  s.segment([1.9, 2.05, -0.25], [2.3, 1.82, -0.34], 0.07, PALETTE.white, 'head');
  let parent = 'head';
  let p: THREE.Vector3Tuple = [2.08, 2.3, 0];
  const trunk = [
    [0.12, -0.38, 0.22],
    [0.1, -0.38, 0.19],
    [0.06, -0.36, 0.16],
    [0.02, -0.32, 0.13],
    [-0.02, -0.26, 0.11],
  ];
  trunk.forEach(([dx, dy, r], i) => {
    const name = `trunk${i}`;
    s.part(name, parent, p);
    const end: THREE.Vector3Tuple = [p[0] + dx, p[1] + dy, p[2]];
    s.segment(p, end, r, gray, name);
    parent = name;
    p = end;
  });
  s.part('tail', 'body', [-1.35, 2.0, 0]);
  s.segment([-1.35, 2.0, 0], [-1.55, 1.3, 0], 0.07, gray, 'tail');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const lift = age < 2.6 ? Math.sin(Math.min(1, age / 0.5) * Math.PI * 0.5) * (1 - Math.max(0, age - 2) / 0.6) : 0;
    for (let i = 0; i < 5; i++) {
      const part = sc.parts.get(`trunk${i}`)!;
      part.rotation.z = Math.sin(time * 1.3 - i * 0.6) * 0.12 + lift * (0.5 + i * 0.12);
      part.rotation.x = Math.sin(time * 0.9 - i * 0.5) * 0.06;
    }
    sc.parts.get('head')!.rotation.z = Math.sin(time * 0.6) * 0.04 + lift * 0.18;
    sc.parts.get('tail')!.rotation.x = Math.sin(time * 3) * 0.25;
    sc.parts.get('body')!.position.y = Math.sin(time * 1.2) * 0.02;
    legs(sc, ['legFL', 'legFR', 'legBL', 'legBR'], time * 1.5, 0.03);
  });
}

export function trunkTip(animal: Animal, out: THREE.Vector3): THREE.Vector3 {
  const tip = animal.sculpture.parts.get('trunk4');
  if (!tip) return out.set(0, 0, 0);
  tip.updateWorldMatrix(true, false);
  return out.set(-0.02, -0.26, 0).applyMatrix4(tip.matrixWorld);
}

export function createGiraffe(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const yellow = 0xe9b949;
  const spot = 0x8a4b22;
  s.part('body', undefined, [0, 0, 0]);
  s.segment([-0.75, 2.45, 0], [0.7, 2.6, 0], 0.46, yellow, 'body');
  const legDefs: Array<[string, number, number]> = [
    ['legFL', 0.6, 0.22],
    ['legFR', 0.6, -0.22],
    ['legBL', -0.65, 0.22],
    ['legBR', -0.65, -0.22],
  ];
  legDefs.forEach(([name, x, z]) => {
    s.part(name, 'body', [x, 2.35, z]);
    s.segment([x, 2.35, z], [x + 0.05, 0.1, z * 1.2], 0.15, yellow, name);
    s.ball([x + 0.05, 0.08, z * 1.2], 0.13, spot, name, [1, 0.6, 1]);
  });
  s.part('neck', 'body', [0.6, 2.75, 0]);
  s.segment([0.6, 2.75, 0], [1.35, 4.75, 0], 0.24, yellow, 'neck');
  s.part('head', 'neck', [1.35, 4.8, 0]);
  s.segment([1.3, 4.86, 0], [1.95, 4.6, 0], 0.21, yellow, 'head');
  s.segment([1.36, 5.0, 0.09], [1.3, 5.32, 0.12], 0.05, spot, 'head');
  s.segment([1.36, 5.0, -0.09], [1.3, 5.32, -0.12], 0.05, spot, 'head');
  s.ball([1.3, 5.36, 0.12], 0.075, spot, 'head');
  s.ball([1.3, 5.36, -0.12], 0.075, spot, 'head');
  s.ball([1.55, 4.92, 0.19], 0.045, PALETTE.black, 'head');
  s.ball([1.55, 4.92, -0.19], 0.045, PALETTE.black, 'head');
  s.segment([1.32, 4.95, 0.16], [1.22, 5.0, 0.34], 0.06, yellow, 'head');
  s.segment([1.32, 4.95, -0.16], [1.22, 5.0, -0.34], 0.06, yellow, 'head');
  const spotsBody = 16;
  for (let i = 0; i < spotsBody; i++) {
    const t = (i + 0.5) / spotsBody;
    const a = (i * 2.4) % (Math.PI * 2);
    const x = -0.6 + t * 1.2;
    s.ball([x, 2.5 + t * 0.12 + Math.cos(a) * 0.44, Math.sin(a) * 0.44], 0.09 + (i % 3) * 0.02, spot, 'body', [1, 1, 0.5]);
  }
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const side = i % 2 === 0 ? 1 : -1;
    s.ball([0.6 + t * 0.72 - 0.05, 2.8 + t * 1.9, side * 0.21], 0.075, spot, 'neck');
  }
  s.part('tail', 'body', [-0.78, 2.55, 0]);
  s.segment([-0.78, 2.55, 0], [-0.95, 1.6, 0], 0.05, yellow, 'tail');
  s.ball([-0.96, 1.52, 0], 0.08, spot, 'tail');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const nod = age < 2.2 ? Math.sin(age * 5) * 0.25 * (1 - age / 2.2) : 0;
    sc.parts.get('neck')!.rotation.z = Math.sin(time * 0.5) * 0.06 - nod * 0.5;
    sc.parts.get('head')!.rotation.z = Math.sin(time * 0.8) * 0.1 + nod;
    sc.parts.get('head')!.rotation.y = Math.sin(time * 0.35) * 0.25;
    sc.parts.get('tail')!.rotation.x = Math.sin(time * 2.5) * 0.3;
  });
}

export function createLion(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const fur = 0xe3a23b;
  const mane = 0x9c4a1a;
  const mane2 = 0xc8651e;
  s.part('body', undefined, [0, 0, 0]);
  s.segment([-0.62, 0.95, 0], [0.5, 1.0, 0], 0.34, fur, 'body');
  const legDefs: Array<[string, number, number]> = [
    ['legFL', 0.45, 0.2],
    ['legFR', 0.45, -0.2],
    ['legBL', -0.58, 0.2],
    ['legBR', -0.58, -0.2],
  ];
  legDefs.forEach(([name, x, z]) => {
    s.part(name, 'body', [x, 0.9, z]);
    s.segment([x, 0.9, z], [x + 0.06, 0.1, z], 0.13, fur, name);
    s.ball([x + 0.1, 0.08, z], 0.1, fur, name, [1.3, 0.7, 1]);
  });
  s.part('head', 'body', [0.6, 1.2, 0]);
  s.ball([0.92, 1.42, 0], 0.3, fur, 'head');
  const ring = 14;
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * Math.PI * 2;
    s.bulb([0.8, 1.42 + Math.cos(a) * 0.42, Math.sin(a) * 0.42], 0.17, i % 2 === 0 ? mane : mane2, 'head');
  }
  s.ball([1.17, 1.34, 0.08], 0.1, 0xf3e1c0, 'head');
  s.ball([1.17, 1.34, -0.08], 0.1, 0xf3e1c0, 'head');
  s.ball([1.24, 1.42, 0], 0.05, 0x3a2414, 'head');
  s.ball([1.12, 1.55, 0.12], 0.04, PALETTE.black, 'head');
  s.ball([1.12, 1.55, -0.12], 0.04, PALETTE.black, 'head');
  s.part('jaw', 'head', [1.1, 1.3, 0]);
  s.ball([1.14, 1.24, 0], 0.09, 0xf3e1c0, 'jaw', [1.2, 0.6, 1.3]);
  s.part('tail', 'body', [-0.64, 1.0, 0]);
  s.segment([-0.64, 1.0, 0], [-1.05, 0.7, 0], 0.06, fur, 'tail');
  s.segment([-1.05, 0.7, 0], [-1.25, 1.05, 0], 0.055, fur, 'tail');
  s.bulb([-1.27, 1.12, 0], 0.09, mane, 'tail');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const roaring = age < 1.8 ? Math.sin(Math.min(1, age / 0.3) * Math.PI * 0.5) * (1 - Math.max(0, age - 1.4) / 0.4) : 0;
    sc.parts.get('head')!.rotation.z = Math.sin(time * 0.5) * 0.05 + roaring * 0.25;
    sc.parts.get('head')!.rotation.y = Math.sin(time * 0.3) * 0.2;
    sc.parts.get('jaw')!.rotation.z = -roaring * 0.6;
    sc.parts.get('tail')!.rotation.x = Math.sin(time * 1.6) * 0.35;
    sc.parts.get('body')!.scale.y = 1 + Math.sin(time * 1.8) * 0.012;
    sc.root.position.y = sc.root.userData.baseY + hop(age, 0.12, 0.3);
  });
}

export function createWhale(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const blue = 0x2f6fae;
  const belly = 0xdfe8f0;
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 0, 0], 1.0, blue, 'body', [3.2, 1.15, 1.25]);
  s.ball([0.3, -0.45, 0], 0.9, belly, 'body', [2.6, 0.55, 1.0]);
  s.ball([2.3, 0.28, 0.82], 0.11, PALETTE.black, 'body');
  s.ball([2.3, 0.28, -0.82], 0.11, PALETTE.black, 'body');
  s.ball([0.9, -0.55, 1.1], 0.5, blue, 'body', [1.3, 0.25, 0.7]);
  s.ball([0.9, -0.55, -1.1], 0.5, blue, 'body', [1.3, 0.25, 0.7]);
  s.part('tail', 'body', [-2.7, 0.1, 0]);
  s.segment([-2.7, 0.1, 0], [-4.0, 0.45, 0], 0.42, blue, 'tail');
  s.ball([-4.3, 0.55, 0.55], 0.55, blue, 'tail', [0.9, 0.2, 1.3]);
  s.ball([-4.3, 0.55, -0.55], 0.55, blue, 'tail', [0.9, 0.2, 1.3]);
  return makeAnimal(s, (sc, time) => {
    sc.parts.get('tail')!.rotation.z = Math.sin(time * 2.2) * 0.22;
  });
}

export function createDuck(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const yellow = 0xf6cf3a;
  s.ball([0, 0.16, 0], 0.26, yellow, undefined, [1.35, 0.85, 1]);
  s.ball([-0.32, 0.26, 0], 0.1, yellow, undefined, [1, 0.7, 0.8]);
  s.part('head', undefined, [0.22, 0.32, 0]);
  s.ball([0.3, 0.5, 0], 0.16, yellow, 'head');
  s.ball([0.47, 0.47, 0], 0.08, PALETTE.orange, 'head', [1.4, 0.45, 1]);
  s.ball([0.38, 0.56, 0.11], 0.025, PALETTE.black, 'head');
  s.ball([0.38, 0.56, -0.11], 0.025, PALETTE.black, 'head');
  s.root.traverse((o) => (o.userData.noCollide = true));
  return makeAnimal(s, (sc, time, _dt, age) => {
    const head = sc.parts.get('head')!;
    head.rotation.z = Math.sin(time * 2.2) * 0.12 + (age < 0.8 ? Math.sin(age * 20) * 0.2 : 0);
  });
}

export function createFrog(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const green = 0x4caf50;
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 0.16, 0], 0.18, green, 'body', [1.2, 0.85, 1.1]);
  s.ball([0.12, 0.3, 0.09], 0.07, green, 'body');
  s.ball([0.12, 0.3, -0.09], 0.07, green, 'body');
  s.ball([0.16, 0.33, 0.1], 0.03, PALETTE.black, 'body');
  s.ball([0.16, 0.33, -0.1], 0.03, PALETTE.black, 'body');
  s.part('throat', 'body', [0.16, 0.1, 0]);
  s.ball([0.18, 0.1, 0], 0.07, 0xc5e1a5, 'throat');
  s.segment([-0.05, 0.06, 0.14], [0.14, 0.03, 0.2], 0.04, green, 'body');
  s.segment([-0.05, 0.06, -0.14], [0.14, 0.03, -0.2], 0.04, green, 'body');
  s.root.traverse((o) => (o.userData.noCollide = true));
  return makeAnimal(s, (sc, time, _dt, age) => {
    sc.parts.get('body')!.position.y = hop(age, 0.55, 0.6);
    sc.parts.get('throat')!.scale.setScalar(age < 0.5 ? 1 + Math.sin(age * 30) * 0.5 : 1 + Math.max(0, Math.sin(time * 1.7)) * 0.12);
  });
}

export function createButterfly(kit: BalloonKit, color: number): Animal {
  const s = new Sculpture(kit, 'pearl');
  s.segment([-0.05, 0, 0], [0.05, 0, 0], 0.012, PALETTE.black);
  s.part('wingL', undefined, [0, 0, 0]);
  s.ball([0.02, 0.0, 0.06], 0.06, color, 'wingL', [0.9, 0.15, 1]);
  s.ball([-0.03, -0.01, 0.05], 0.045, color, 'wingL', [0.8, 0.15, 1]);
  s.part('wingR', undefined, [0, 0, 0]);
  s.ball([0.02, 0.0, -0.06], 0.06, color, 'wingR', [0.9, 0.15, 1]);
  s.ball([-0.03, -0.01, -0.05], 0.045, color, 'wingR', [0.8, 0.15, 1]);
  s.root.traverse((o) => {
    o.userData.noCollide = true;
    o.castShadow = false;
  });
  return makeAnimal(s, (sc, time) => {
    const f = Math.sin(time * 24) * 0.9;
    sc.parts.get('wingL')!.rotation.x = -f;
    sc.parts.get('wingR')!.rotation.x = f;
  });
}

export function createMonkey(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const fur = 0x7a4a2a;
  const face = 0xe8c49a;
  s.part('swing', undefined, [0, 0, 0]);
  s.segment([0, 0, 0.06], [0.02, -0.58, 0.1], 0.06, fur, 'swing');
  s.ball([0.05, -0.62, 0], 0.22, fur, 'swing');
  s.ball([0.2, -0.65, 0], 0.15, face, 'swing', [0.6, 0.9, 1]);
  s.ball([0.02, -0.6, 0.23], 0.08, face, 'swing', [0.5, 1, 1]);
  s.ball([0.02, -0.6, -0.23], 0.08, face, 'swing', [0.5, 1, 1]);
  s.ball([0.27, -0.58, 0.07], 0.026, PALETTE.black, 'swing');
  s.ball([0.27, -0.58, -0.07], 0.026, PALETTE.black, 'swing');
  s.ball([0, -1.02, 0], 0.26, fur, 'swing', [0.9, 1.35, 0.9]);
  s.ball([0.12, -1.02, 0], 0.17, face, 'swing', [0.6, 1.1, 0.9]);
  s.part('arm', 'swing', [0, -0.82, -0.18]);
  s.segment([0, -0.82, -0.18], [0.18, -1.2, -0.32], 0.055, fur, 'arm');
  s.part('legs', 'swing', [0, -1.3, 0]);
  s.segment([0, -1.3, 0.1], [0.14, -1.66, 0.16], 0.06, fur, 'legs');
  s.segment([0, -1.3, -0.1], [0.14, -1.66, -0.16], 0.06, fur, 'legs');
  s.segment([-0.16, -1.25, 0], [-0.46, -1.06, 0], 0.04, fur, 'swing');
  s.segment([-0.46, -1.06, 0], [-0.56, -0.74, 0], 0.04, fur, 'swing');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const excited = age < 3 ? Math.sin(age * 5) * 0.75 * Math.exp(-age * 0.8) : 0;
    sc.parts.get('swing')!.rotation.z = Math.sin(time * 1.3) * 0.12 + excited;
    sc.parts.get('arm')!.rotation.x = Math.sin(time * 2.1) * 0.25 + (age < 2 ? Math.sin(age * 14) * 0.6 : 0);
    sc.parts.get('legs')!.rotation.z = Math.sin(time * 1.7 + 1) * 0.2;
  });
}

export function createParrot(kit: BalloonKit, body: number, wing: number, tail: number): Animal {
  const s = new Sculpture(kit);
  s.ball([0, 0, 0], 0.15, body, undefined, [1.5, 1, 1]);
  s.ball([0.25, 0.1, 0], 0.11, body);
  s.ball([0.36, 0.07, 0], 0.05, 0xf4e6c8, undefined, [1, 1.2, 0.8]);
  s.ball([0.3, 0.15, 0.08], 0.022, PALETTE.black);
  s.ball([0.3, 0.15, -0.08], 0.022, PALETTE.black);
  s.segment([-0.18, 0.0, 0], [-0.62, -0.1, 0.04], 0.045, tail);
  s.segment([-0.18, 0.0, 0], [-0.6, -0.08, -0.05], 0.04, wing);
  s.part('wingL', undefined, [0, 0.06, 0.08]);
  s.segment([0, 0.06, 0.08], [-0.08, 0.1, 0.55], 0.07, wing, 'wingL');
  s.part('wingR', undefined, [0, 0.06, -0.08]);
  s.segment([0, 0.06, -0.08], [-0.08, 0.1, -0.55], 0.07, wing, 'wingR');
  s.root.traverse((o) => (o.userData.noCollide = true));
  return makeAnimal(s, (sc, time, _dt, age) => {
    const speed = age < 1.5 ? 20 : 11;
    const flap = Math.sin(time * speed) * 0.75;
    sc.parts.get('wingL')!.rotation.x = -flap;
    sc.parts.get('wingR')!.rotation.x = flap;
  });
}

export function createJellyfish(kit: BalloonKit, color: number): Animal {
  const s = new Sculpture(kit, 'glow');
  s.part('bell', undefined, [0, 0, 0]);
  s.ball([0, 0, 0], 0.62, color, 'bell', [1, 0.62, 1]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    s.ball([Math.cos(a) * 0.56, -0.12, Math.sin(a) * 0.56], 0.1, 0xffffff, 'bell');
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.3;
    const z = Math.sin(a) * 0.3;
    const name = `tentacle${i}`;
    s.part(name, undefined, [x, -0.2, z]);
    s.segment([x, -0.2, z], [x * 1.1, -0.85, z * 1.1], 0.045, color, name);
    s.segment([x * 1.1, -0.85, z * 1.1], [x * 0.9, -1.55, z * 0.9], 0.04, color, name);
  }
  s.root.traverse((o) => {
    o.userData.noCollide = true;
    o.castShadow = false;
  });
  return makeAnimal(s, (sc, time, _dt, age) => {
    const pulse = Math.sin(time * 2.2) * 0.08 + (age < 1.2 ? Math.sin(age * 16) * 0.12 * (1 - age / 1.2) : 0);
    sc.parts.get('bell')!.scale.set(1 + pulse, 1 - pulse, 1 + pulse);
    for (let i = 0; i < 6; i++) {
      const part = sc.parts.get(`tentacle${i}`)!;
      part.rotation.x = Math.sin(time * 1.6 + i) * 0.22;
      part.rotation.z = Math.cos(time * 1.3 + i * 1.7) * 0.22;
    }
  });
}

export function createAstronaut(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const suit = 0xf4f1ea;
  s.part('body', undefined, [0, 0, 0]);
  s.segment([0.06, 0.0, 0.16], [0.02, 0.62, 0.14], 0.11, suit, 'body');
  s.segment([0.06, 0.0, -0.16], [0.02, 0.62, -0.14], 0.11, suit, 'body');
  s.ball([0, 0.95, 0], 0.32, suit, 'body', [0.85, 1.15, 1]);
  s.ball([-0.32, 1.0, 0], 0.22, 0xc9ccd3, 'body', [0.6, 1.1, 1]);
  s.ball([0.12, 0.98, 0], 0.08, 0x4fb3e8, 'body');
  s.ball([0, 1.52, 0], 0.27, suit, 'body');
  s.ball([0.14, 1.53, 0], 0.2, 0xf2b230, 'body', [0.7, 0.85, 1]);
  s.segment([0, 1.15, -0.3], [0.12, 0.7, -0.4], 0.08, suit, 'body');
  s.part('arm', 'body', [0, 1.15, 0.3]);
  s.segment([0, 1.15, 0.3], [0.1, 1.7, 0.55], 0.08, suit, 'arm');
  s.ball([0.12, 1.78, 0.58], 0.09, 0xc9ccd3, 'arm');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const wave = age < 2.5 ? Math.sin(age * 10) * 0.6 : Math.sin(time * 1.6) * 0.25;
    sc.parts.get('arm')!.rotation.x = wave;
    sc.parts.get('body')!.position.y = Math.sin(time * 0.9) * 0.08 + hop(age, 0.4, 0.7);
  });
}
