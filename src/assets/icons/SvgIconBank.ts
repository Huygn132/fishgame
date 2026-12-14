export type GameIconId =
  | 'rod'
  | 'reel'
  | 'lure'
  | 'line'
  | 'fish'
  | 'coin'
  | 'quest'
  | 'map'
  | 'bag'
  | 'sun'
  | 'cloud'
  | 'rain'
  | 'fog'
  | 'night'
  | 'tide'
  | 'wind'
  | 'trophy'
  | 'shop'
  | 'market'
  | 'repair';

const ICON_PATHS: Record<GameIconId, string> = {
  rod: '<path d="M4 20 L18 4 M18 4 Q20 7 19 11 M7 17 l2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  reel: '<circle cx="11" cy="12" r="5" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="11" cy="12" r="1.8" fill="currentColor"/><path d="M16 12 L20 9 L20 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  lure: '<path d="M4 12 Q10 7 16 12 Q10 17 4 12 Z" stroke="currentColor" stroke-width="2" fill="none"/><path d="M16 12 L20 9 M16 12 L20 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  line: '<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M18 15 Q21 18 19 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  fish: '<path d="M3 12 Q9 6 16 12 Q9 18 3 12 Z M16 12 L21 8 L20 12 L21 16 Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/><circle cx="7.5" cy="11" r="1" fill="currentColor"/>',
  coin: '<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="2" fill="none"/><path d="M9 8 L12 12 L15 8 M12 12 L12 17 M9.5 13.5 H14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  quest: '<rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8.5 9 H15.5 M8.5 13 H15.5 M8.5 17 H12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  map: '<path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z M9 4 V18 M15 6 V20" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/>',
  bag: '<path d="M6 8 H18 L19 20 H5 Z M9 8 V6 A3 3 0 0 1 15 6 V8" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  sun: '<circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 2 V4.5 M12 19.5 V22 M2 12 H4.5 M19.5 12 H22 M4.9 4.9 L6.7 6.7 M17.3 17.3 L19.1 19.1 M19.1 4.9 L17.3 6.7 M6.7 17.3 L4.9 19.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  cloud: '<path d="M6.5 18 H17.5 A3.5 3.5 0 0 0 18 11.1 A5 5 0 0 0 8.4 9.5 A3.5 3.5 0 0 0 6.5 18 Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  rain: '<path d="M6.5 15 H17.5 A3.5 3.5 0 0 0 18 8.2 A5 5 0 0 0 8.4 6.7 A3.5 3.5 0 0 0 6.5 15 Z" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 18 L7 21 M12 18 L11 21 M16 18 L15 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  fog: '<path d="M4 9 H20 M6 13 H18 M4 17 H20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  night: '<path d="M19 14.5 A7.5 7.5 0 0 1 9.5 5 A7.5 7.5 0 1 0 19 14.5 Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  tide: '<path d="M3 10 Q7 7 12 10 T21 10 M3 15 Q7 12 12 15 T21 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  wind: '<path d="M3 9 H15 A2.5 2.5 0 1 0 12.5 6.5 M3 13 H18.5 A2.5 2.5 0 1 1 16 15.5 M3 17 H11" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  trophy: '<path d="M7 4 H17 V10 A5 5 0 0 1 7 10 Z M7 6 H4 V9 A3 3 0 0 0 7 10 M17 6 H20 V9 A3 3 0 0 1 17 10 M12 15 V19 M8 20 H16" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  shop: '<path d="M4 9 L6 4 H18 L20 9 M5 9 V20 H19 V9 M9 20 V14 H15 V20" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  market: '<path d="M3 9 L5 4 H19 L21 9 Q18 11 15 9 Q12 11 9 9 Q6 11 3 9 Z M5 11 V20 H19 V11" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
  repair: '<path d="M14.7 6.3 A4.5 4.5 0 0 0 8.5 12.5 L4 17 L7 20 L11.5 15.5 A4.5 4.5 0 0 0 17.7 9.3 L15 12 L12 9 Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>',
};

/**
 * Returns an inline crisp SVG string for UI screens (uses `currentColor` for easy theming).
 */
export function getSvgIcon(id: GameIconId, sizePx = 20, className = 'game-icon'): string {
  const body = ICON_PATHS[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" class="${className}" aria-hidden="true">${body}</svg>`;
}
