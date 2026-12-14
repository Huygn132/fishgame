export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'fog';
export type TideState = 'rising' | 'high' | 'falling' | 'low';
export type LocationId = 'blue_harbor' | 'silver_river' | 'emerald_island';

export type FishingPhase =
  | 'Idle'
  | 'Preparing'
  | 'Casting'
  | 'LureInWater'
  | 'Retrieving'
  | 'FishInterested'
  | 'FishBite'
  | 'HookSet'
  | 'FishFighting'
  | 'LandingFish'
  | 'Success'
  | 'Failed';

export interface GameEventMap {
  'engine:ready': { timestamp: number };
  'engine:tick': { dt: number; elapsed: number };
  'engine:resize': { width: number; height: number };

  'world:locationChanged': { locationId: LocationId };
  'world:environmentUpdated': {
    timeOfDayHours: number;
    weather: WeatherType;
    tide: TideState;
    windSpeed: number;
    windDirectionDeg: number;
    waterTempC: number;
  };

  'player:moved': { x: number; y: number; z: number; yaw: number };
  'player:interact': { targetId: string; targetType: string };

  'fishing:stateChanged': { from: FishingPhase; to: FishingPhase; reason?: string };
  'fishing:cast': { distanceM: number; angleDeg: number };
  'fishing:bite': { speciesId: string; weightKg: number };
  'fishing:caught': {
    speciesId: string;
    lengthCm: number;
    weightKg: number;
    isNewRecord: boolean;
  };
  'fishing:failed': { reason: string };

  'rpg:currencyChanged': { balanceJpy: number; deltaJpy: number; reason: string };
  'rpg:expGained': { amount: number; totalExp: number; level: number };
  'rpg:questUpdated': { questId: string; status: string };

  'audio:playSfx': { id: string; intensity?: number };
  'audio:settingsChanged': {
    master: number;
    music: number;
    ambient: number;
    sfx: number;
    muted: boolean;
  };

  'ui:notification': { message: string; level: 'info' | 'success' | 'warning' | 'error' };
  'save:completed': { slot: string; timestamp: number };
}

export type GameEventName = keyof GameEventMap;
