import * as THREE from 'three';
import { Animal, hop, legs, makeAnimal } from './Animals';
import { BalloonKit, PALETTE, Sculpture } from './Balloons';

interface QuadrupedStyle {
  coat: number;
  accent: number;
  muzzle: number;
  legLength: number;
  bodyLength: number;
  girth: number;
  neck: number;
  ears: 'pointed' | 'round';
  tail: 'bushy' | 'thin' | 'curled';
  stripes?: boolean;
  mane?: number;
}

const LEG_NAMES = ['legFL', 'legFR', 'legBL', 'legBR'];

function createQuadruped(kit: BalloonKit, style: QuadrupedStyle): Animal {
  const s = new Sculpture(kit);
  const { coat, accent, legLength: h, bodyLength: l, girth: g } = style;
  const back = h + g * 0.6;
  s.part('body', undefined, [0, 0, 0]);
  s.segment([-l / 2, back, 0], [l / 2, back + 0.02, 0], g, coat, 'body');
  const corners: Array<[number, number]> = [
    [l * 0.38, g * 0.6],
    [l * 0.38, -g * 0.6],
    [-l * 0.38, g * 0.6],
    [-l * 0.38, -g * 0.6],
  ];
  corners.forEach(([x, z], i) => {
    s.part(LEG_NAMES[i], 'body', [x, h, z]);
    s.segment([x, h, z], [x + 0.03, 0.05, z], g * 0.36, coat, LEG_NAMES[i]);
    s.ball([x + 0.05, 0.06, z], g * 0.36, accent, LEG_NAMES[i], [1.2, 0.8, 1]);
  });
  const headX = l / 2 + style.neck * 0.45;
  const headY = back + style.neck * 0.85 + g * 0.3;
  s.part('head', 'body', [l * 0.42, back, 0]);
  s.segment([l * 0.42, back, 0], [headX, headY, 0], g * 0.62, coat, 'head');
  s.ball([headX + g * 0.35, headY + g * 0.1, 0], g * 0.78, coat, 'head', [1.15, 1, 1]);
  s.ball([headX + g * 1.15, headY - g * 0.12, 0], g * 0.45, style.muzzle, 'head', [1.4, 0.85, 0.9]);
  s.ball([headX + g * 1.75, headY - g * 0.02, 0], g * 0.16, PALETTE.black, 'head');
  [1, -1].forEach((side) => {
    s.ball([headX + g * 0.95, headY + g * 0.4, side * g * 0.45], g * 0.14, PALETTE.black, 'head');
    if (style.ears === 'pointed') s.segment([headX + g * 0.1, headY + g * 0.6, side * g * 0.42], [headX, headY + g * 1.65, side * g * 0.6], g * 0.24, accent, 'head');
    else s.ball([headX, headY + g * 0.75, side * g * 0.6], g * 0.32, accent, 'head');
  });
  if (style.mane !== undefined) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      s.ball([THREE.MathUtils.lerp(l * 0.3, headX - g * 0.2, t), THREE.MathUtils.lerp(back + g * 0.9, headY + g * 0.9, t), 0], g * 0.3, style.mane, 'head');
    }
  }
  if (style.stripes) {
    for (let i = 0; i < 5; i++) {
      const x = THREE.MathUtils.lerp(-l * 0.36, l * 0.36, i / 4);
      s.ball([x, back, 0], g * 1.04, PALETTE.black, 'body', [0.16, 1, 1]);
    }
  }
  s.part('tail', 'body', [-l / 2, back + g * 0.4, 0]);
  const tailStart: THREE.Vector3Tuple = [-l / 2, back + g * 0.4, 0];
  if (style.tail === 'bushy') {
    s.segment(tailStart, [-l / 2 - g * 2.6, back + g * 1.1, 0], g * 0.55, coat, 'tail');
    s.ball([-l / 2 - g * 2.9, back + g * 1.2, 0], g * 0.5, style.muzzle, 'tail');
  } else if (style.tail === 'curled') {
    s.segment(tailStart, [-l / 2 - g * 1.2, back + g * 2.2, 0], g * 0.24, coat, 'tail');
    s.segment([-l / 2 - g * 1.2, back + g * 2.2, 0], [-l / 2 - g * 0.6, back + g * 3.2, 0], g * 0.22, accent, 'tail');
  } else {
    s.segment(tailStart, [-l / 2 - g * 0.9, h * 0.7, 0], g * 0.18, coat, 'tail');
    s.ball([-l / 2 - g * 0.95, h * 0.62, 0], g * 0.3, PALETTE.black, 'tail');
  }
  return makeAnimal(s, (sc, time, _dt, age, gait) => {
    legs(sc, LEG_NAMES, time * 14, gait * 0.8);
    sc.parts.get('body')!.position.y = hop(age, 0.7, 0.6) + hop(age - 0.7, 0.4, 0.45);
    sc.parts.get('head')!.rotation.z = Math.sin(time * (gait ? 14 : 1.4)) * 0.07;
    sc.parts.get('tail')!.rotation.x = Math.sin(time * (age < 2 ? 18 : 6)) * 0.35;
  });
}

export const createZebra = (kit: BalloonKit) =>
  createQuadruped(kit, { coat: PALETTE.white, accent: PALETTE.black, muzzle: 0x3a3a3a, legLength: 0.95, bodyLength: 1.25, girth: 0.32, neck: 0.75, ears: 'pointed', tail: 'thin', stripes: true, mane: PALETTE.black });

export const createFox = (kit: BalloonKit) =>
  createQuadruped(kit, { coat: 0xf0702a, accent: 0x3a2018, muzzle: PALETTE.white, legLength: 0.42, bodyLength: 0.78, girth: 0.17, neck: 0.22, ears: 'pointed', tail: 'bushy' });

export const createCat = (kit: BalloonKit, coat: number = PALETTE.purple) =>
  createQuadruped(kit, { coat, accent: PALETTE.pink, muzzle: PALETTE.white, legLength: 0.4, bodyLength: 0.66, girth: 0.16, neck: 0.2, ears: 'pointed', tail: 'curled' });

export const createPony = (kit: BalloonKit, coat: number, mane: number) =>
  createQuadruped(kit, { coat, accent: mane, muzzle: PALETTE.white, legLength: 0.8, bodyLength: 1.05, girth: 0.28, neck: 0.65, ears: 'pointed', tail: 'bushy', mane });

export function createFlamingo(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const pink = 0xff7fa8;
  s.part('legs', undefined, [0, 1.1, 0]);
  s.segment([0, 1.1, 0.08], [0.02, 0.02, 0.08], 0.035, 0xff5a7a, 'legs');
  s.segment([0, 1.1, -0.08], [-0.2, 0.62, -0.08], 0.035, 0xff5a7a, 'legs');
  s.segment([-0.2, 0.62, -0.08], [0.1, 0.5, -0.08], 0.03, 0xff5a7a, 'legs');
  s.ball([0, 1.3, 0], 0.32, pink, undefined, [1.35, 0.85, 0.85]);
  s.segment([-0.3, 1.34, 0], [-0.62, 1.16, 0], 0.13, 0xffa9c4);
  s.part('neck', undefined, [0.34, 1.4, 0]);
  s.segment([0.34, 1.4, 0], [0.6, 1.72, 0], 0.075, pink, 'neck');
  s.segment([0.6, 1.72, 0], [0.42, 2.08, 0], 0.07, pink, 'neck');
  s.ball([0.5, 2.2, 0], 0.13, pink, 'neck');
  s.segment([0.6, 2.18, 0], [0.8, 2.02, 0], 0.05, PALETTE.black, 'neck');
  s.ball([0.56, 2.25, 0.1], 0.025, PALETTE.black, 'neck');
  s.ball([0.56, 2.25, -0.1], 0.025, PALETTE.black, 'neck');
  return makeAnimal(s, (sc, time, _dt, age) => {
    sc.parts.get('neck')!.rotation.z = Math.sin(time * 0.9) * 0.12 - hop(age, 0.6, 1.2);
    sc.root.rotation.x = Math.sin(time * 0.7) * 0.03;
  });
}

export function createCloudSheep(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const face = 0x4a4360;
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 0.75, 0], 0.5, PALETTE.white, 'body', [1.25, 0.95, 1]);
  for (let i = 0; i < 16; i++) {
    const y = 1 - (i / 15) * 1.7;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.4;
    s.ball([Math.cos(a) * r * 0.6, 0.78 + y * 0.42, Math.sin(a) * r * 0.48], 0.21, i % 3 === 0 ? 0xffe3ef : PALETTE.white, 'body');
  }
  LEG_NAMES.forEach((name, i) => {
    const x = i < 2 ? 0.32 : -0.32;
    const z = i % 2 === 0 ? 0.22 : -0.22;
    s.part(name, 'body', [x, 0.45, z]);
    s.segment([x, 0.45, z], [x, 0.04, z], 0.075, face, name);
  });
  s.part('head', 'body', [0.55, 0.95, 0]);
  s.ball([0.78, 1.0, 0], 0.22, face, 'head', [1.2, 1, 0.9]);
  s.ball([0.66, 1.22, 0], 0.17, PALETTE.white, 'head');
  [1, -1].forEach((side) => {
    s.segment([0.7, 1.08, side * 0.18], [0.62, 1.0, side * 0.42], 0.06, face, 'head');
    s.ball([0.95, 1.08, side * 0.11], 0.05, PALETTE.white, 'head');
    s.ball([0.99, 1.08, side * 0.11], 0.026, PALETTE.black, 'head');
  });
  return makeAnimal(s, (sc, time, _dt, age) => {
    sc.parts.get('body')!.position.y = hop(age, 1.3, 0.9) + hop(age - 0.95, 0.7, 0.6);
    sc.parts.get('head')!.rotation.z = Math.sin(time * 1.2) * 0.12;
    legs(sc, LEG_NAMES, time * 10, age < 1.6 ? 0.6 : 0.05);
  });
}

export function createTurtle(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const skin = 0x7ccf6a;
  s.ball([0, 0, 0], 0.62, 0x2f8a5a, undefined, [1.25, 0.5, 1]);
  s.ball([0, -0.1, 0], 0.56, 0xf1e2a8, undefined, [1.2, 0.35, 0.95]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i === 8 ? 0 : 0.4;
    s.ball([Math.cos(a) * r * 1.2, i === 8 ? 0.27 : 0.2, Math.sin(a) * r], 0.15, i % 2 ? 0x57b36b : 0x9bd66f, undefined, [1, 0.55, 1]);
  }
  s.ball([0.95, 0.06, 0], 0.22, skin, undefined, [1.2, 0.9, 0.9]);
  [1, -1].forEach((side) => {
    s.ball([1.08, 0.16, side * 0.13], 0.045, PALETTE.black);
    const front = side > 0 ? 'finL' : 'finR';
    s.part(front, undefined, [0.45, 0, side * 0.5]);
    s.ball([0.38, -0.02, side * 0.95], 0.42, skin, front, [0.5, 0.16, 1.15]);
    s.ball([-0.65, -0.05, side * 0.5], 0.24, skin, undefined, [1.1, 0.2, 0.8]);
  });
  return makeAnimal(s, (sc, time, _dt, age) => {
    const flap = Math.sin(time * (age < 1.6 ? 9 : 2.6)) * 0.55;
    sc.parts.get('finL')!.rotation.x = flap;
    sc.parts.get('finR')!.rotation.x = -flap;
  });
}

export function createDolphin(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  const blue = 0x5fa8dc;
  s.ball([0, 0, 0], 0.5, blue, undefined, [2.3, 0.85, 0.8]);
  s.ball([0.15, -0.17, 0], 0.42, 0xeaf4fb, undefined, [2.0, 0.6, 0.72]);
  s.ball([1.05, 0.05, 0], 0.32, blue, undefined, [1.1, 0.95, 0.9]);
  s.segment([1.25, -0.02, 0], [1.72, -0.08, 0], 0.1, blue);
  s.segment([-0.05, 0.36, 0], [-0.35, 0.82, 0], 0.14, blue);
  [1, -1].forEach((side) => {
    s.ball([1.22, 0.1, side * 0.24], 0.045, PALETTE.black);
    s.segment([0.45, -0.2, side * 0.32], [0.1, -0.45, side * 0.75], 0.11, blue);
  });
  s.part('tail', undefined, [-1.0, 0, 0]);
  s.segment([-1.0, 0, 0], [-1.6, 0.08, 0], 0.17, blue, 'tail');
  s.ball([-1.75, 0.1, 0.24], 0.26, blue, 'tail', [0.8, 0.22, 1.2]);
  s.ball([-1.75, 0.1, -0.24], 0.26, blue, 'tail', [0.8, 0.22, 1.2]);
  return makeAnimal(s, (sc, time) => {
    sc.parts.get('tail')!.rotation.z = Math.sin(time * 9) * 0.35;
  });
}

export function createCrab(kit: BalloonKit): Animal {
  const s = new Sculpture(kit);
  const red = 0xe8452e;
  s.ball([0, 0.34, 0], 0.32, red, undefined, [0.85, 0.65, 1.25]);
  [1, -1].forEach((side) => {
    s.segment([0.12, 0.5, side * 0.13], [0.16, 0.74, side * 0.15], 0.035, red);
    s.ball([0.18, 0.8, side * 0.15], 0.075, PALETTE.white);
    s.ball([0.24, 0.81, side * 0.15], 0.035, PALETTE.black);
    const claw = side > 0 ? 'clawL' : 'clawR';
    s.part(claw, undefined, [0.15, 0.38, side * 0.36]);
    s.segment([0.15, 0.38, side * 0.36], [0.4, 0.55, side * 0.55], 0.06, red, claw);
    s.ball([0.5, 0.64, side * 0.56], 0.16, 0xff6a4a, claw, [1.1, 0.8, 0.7]);
    const walkers = side > 0 ? 'legsL' : 'legsR';
    s.part(walkers, undefined, [0, 0.32, side * 0.34]);
    for (let i = 0; i < 3; i++) {
      const x = -0.18 + i * 0.15;
      s.segment([x, 0.32, side * 0.34], [x * 1.3, 0.03, side * 0.66], 0.04, red, walkers);
    }
  });
  return makeAnimal(s, (sc, time, _dt, age, gait) => {
    const pace = Math.sin(time * 20) * 0.35 * gait;
    sc.parts.get('legsL')!.rotation.y = pace;
    sc.parts.get('legsR')!.rotation.y = pace;
    const snap = age < 1.6 ? Math.sin(age * 22) * 0.5 : Math.sin(time * 2) * 0.12;
    sc.parts.get('clawL')!.rotation.z = snap;
    sc.parts.get('clawR')!.rotation.z = -snap;
  });
}

export function createSeahorse(kit: BalloonKit, color: number): Animal {
  const s = new Sculpture(kit, 'pearl');
  s.part('body', undefined, [0, 0, 0]);
  s.ball([0, 0.55, 0], 0.24, color, 'body', [0.95, 1.3, 0.8]);
  s.ball([0.12, 0.98, 0], 0.19, color, 'body');
  s.segment([0.25, 0.96, 0], [0.54, 0.88, 0], 0.06, color, 'body');
  s.ball([0.2, 1.05, 0.14], 0.04, PALETTE.black, 'body');
  s.ball([0.2, 1.05, -0.14], 0.04, PALETTE.black, 'body');
  for (let i = 0; i < 4; i++) s.ball([-0.16 - Math.sin(i) * 0.05, 1.1 - i * 0.22, 0], 0.08, PALETTE.yellow, 'body');
  s.part('tail', 'body', [0, 0.28, 0]);
  s.segment([0, 0.28, 0], [-0.06, -0.12, 0], 0.13, color, 'tail');
  s.segment([-0.06, -0.12, 0], [0.12, -0.36, 0], 0.09, color, 'tail');
  s.segment([0.12, -0.36, 0], [0.28, -0.22, 0], 0.06, color, 'tail');
  return makeAnimal(s, (sc, time, _dt, age) => {
    const spin = age < 1.4 ? (age / 1.4) * Math.PI * 2 : 0;
    sc.parts.get('body')!.rotation.y = spin;
    sc.parts.get('tail')!.rotation.z = Math.sin(time * 2.2) * 0.25;
  });
}

export function createUfo(kit: BalloonKit): Animal {
  const s = new Sculpture(kit, 'pearl');
  s.part('hull', undefined, [0, 0, 0]);
  s.ball([0, 0, 0], 1.25, 0x9a7bff, 'hull', [1, 0.26, 1]);
  s.ball([0, 0.2, 0], 0.72, 0xbfefff, 'hull', [1, 0.45, 1]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    s.ball([Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15], 0.15, [0xffd23f, 0xff5d8f, 0x5fd4ff][i % 3], 'hull');
  }
  s.part('alien', undefined, [0, 0.3, 0]);
  s.ball([0, 0.62, 0], 0.36, 0x7be36a, 'alien', [1, 1.05, 1]);
  [1, -1].forEach((side) => {
    s.ball([0.28, 0.7, side * 0.15], 0.12, PALETTE.white, 'alien');
    s.ball([0.37, 0.71, side * 0.15], 0.06, PALETTE.black, 'alien');
    s.segment([0, 0.95, side * 0.12], [0, 1.3, side * 0.26], 0.04, 0x7be36a, 'alien');
    s.ball([0, 1.36, side * 0.28], 0.08, 0xffd23f, 'alien');
  });
  return makeAnimal(s, (sc, time, _dt, age) => {
    sc.parts.get('hull')!.rotation.y = time * (age < 2 ? 8 : 2);
    sc.parts.get('alien')!.position.y = 0.3 + Math.sin(time * 3) * 0.05 + hop(age, 0.6, 0.6) + hop(age - 0.65, 0.4, 0.5);
  });
}
