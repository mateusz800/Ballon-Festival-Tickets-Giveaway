import { EVENT_CONFIG } from '../config/eventConfig';

export type TravelMode = 'transit' | 'driving';

export function routeUrl(mode: TravelMode): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${EVENT_CONFIG.venue}, ${EVENT_CONFIG.address}`,
    travelmode: mode,
  });
  return `https://www.google.com/maps/dir/?${params}`;
}
