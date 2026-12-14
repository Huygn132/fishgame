import type { LocationId, TideState, WeatherType } from '../core/GameEvents';

export interface WorldEnvironmentState {
  locationId: LocationId;
  timeOfDayHours: number;
  dayCount: number;
  weather: WeatherType;
  tide: TideState;
  windSpeedMps: number;
  windDirectionDeg: number;
  waterTempC: number;
}

export function createInitialWorldState(): WorldEnvironmentState {
  return {
    locationId: 'blue_harbor',
    timeOfDayHours: 8.5,
    dayCount: 1,
    weather: 'sunny',
    tide: 'rising',
    windSpeedMps: 3.2,
    windDirectionDeg: 135,
    waterTempC: 21.5,
  };
}
