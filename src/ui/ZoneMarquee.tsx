import React from 'react';
import { EVENT_CONFIG } from '../config/eventConfig';

const ZoneNames: React.FC<{ hidden?: boolean }> = ({ hidden = false }) => (
  <span aria-hidden={hidden} className="flex shrink-0">
    {EVENT_CONFIG.zones.map((zone) => (
      <span key={zone} className="whitespace-nowrap pr-5">
        {zone} <span className="pl-4 text-white">✦</span>
      </span>
    ))}
  </span>
);

export const ZoneMarquee: React.FC = () => (
  <div className="w-full overflow-hidden bg-festival-yellow py-2.5 text-base font-extrabold uppercase text-black">
    <div className="zone-marquee flex w-max">
      <ZoneNames />
      <ZoneNames hidden />
    </div>
  </div>
);
