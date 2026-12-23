import React, { useId } from 'react';

const FOILS = [
  { light: '#ff9ed2', base: '#d81b7a', dark: '#5a0a5e' },
  { light: '#c8f26b', base: '#3fae2a', dark: '#0d4a1c' },
  { light: '#ffd9a0', base: '#ff7a1f', dark: '#9a2b06' },
  { light: '#a9f3f5', base: '#12b5c4', dark: '#08475f' },
  { light: '#fff0a8', base: '#ffca30', dark: '#a86a00' },
  { light: '#cbb4ff', base: '#6b35d8', dark: '#230c66' },
];

const FLOWERS = [
  { x: 18, y: 14, size: 25, turn: 10 },
  { x: 62, y: 26, size: 27, turn: 40 },
  { x: 108, y: 13, size: 24, turn: 0 },
  { x: 150, y: 27, size: 29, turn: 22 },
  { x: 197, y: 14, size: 25, turn: 48 },
  { x: 240, y: 26, size: 27, turn: 5 },
  { x: 284, y: 13, size: 25, turn: 33 },
];

const PETAL_ANGLES = [0, 72, 144, 216, 288];

export const BalloonGarland: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefix = useId();
  const foilId = (index: number) => `${prefix}-foil-${index % FOILS.length}`;

  return (
    <svg viewBox="-12 0 326 62" className={className} aria-hidden="true">
      <defs>
        {FOILS.map((foil, i) => (
          <radialGradient key={foil.base} id={foilId(i)} cx="36%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="16%" stopColor={foil.light} />
            <stop offset="55%" stopColor={foil.base} />
            <stop offset="100%" stopColor={foil.dark} />
          </radialGradient>
        ))}
      </defs>
      {FLOWERS.map((flower, i) => (
        <g key={flower.x} transform={`translate(${flower.x} ${flower.y}) rotate(${flower.turn})`}>
          {PETAL_ANGLES.map((angle) => (
            <ellipse
              key={angle}
              cx="0"
              cy={-flower.size * 0.58}
              rx={flower.size * 0.32}
              ry={flower.size * 0.52}
              fill={`url(#${foilId(i)})`}
              transform={`rotate(${angle})`}
            />
          ))}
          <circle r={flower.size * 0.27} fill={`url(#${foilId(i + 4)})`} />
        </g>
      ))}
    </svg>
  );
};
