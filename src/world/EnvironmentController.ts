import type { EventBus } from '../core/EventBus';
import type { LocationId, TideState, WeatherType } from '../core/GameEvents';
import { createInitialWorldState, type WorldEnvironmentState } from './WorldState';

export interface EnvironmentControllerOptions {
  events: EventBus;
  /** In-game hours advanced per real second (default: 0.008 -> ~2.5 min per game hour) */
  timeScaleHoursPerSec?: number;
}

const WEATHER_CYCLE: readonly WeatherType[] = ['sunny', 'sunny', 'cloudy', 'rain', 'fog'];

/**
 * Simulates day/night progression, weather transitions, tidal height, wind, and water temperature.
 */
export class EnvironmentController {
  private readonly events: EventBus;
  private readonly state: WorldEnvironmentState;
  private timeScaleHoursPerSec: number;
  private weatherTimerSec = 0;
  private weatherDurationSec = 180;
  private emitTimerSec = 0;

  constructor(options: EnvironmentControllerOptions) {
    this.events = options.events;
    this.state = createInitialWorldState();
    this.timeScaleHoursPerSec = options.timeScaleHoursPerSec ?? 0.008;
  }

  public getState(): Readonly<WorldEnvironmentState> {
    return this.state;
  }

  public setLocation(locationId: LocationId): void {
    if (this.state.locationId === locationId) return;
    this.state.locationId = locationId;
    this.updateWaterTemp();
    this.events.emit('world:locationChanged', { locationId });
    this.emitEnvironmentUpdate();
  }

  public setTimeOfDay(hours: number): void {
    const wrapped = ((hours % 24) + 24) % 24;
    this.state.timeOfDayHours = wrapped;
    this.updateTideFromTime();
    this.updateWaterTemp();
    this.emitEnvironmentUpdate();
  }

  public setWeather(weather: WeatherType): void {
    this.state.weather = weather;
    this.weatherTimerSec = 0;
    this.updateWindForWeather();
    this.updateWaterTemp();
    this.emitEnvironmentUpdate();
  }

  public setTimeScale(hoursPerSec: number): void {
    this.timeScaleHoursPerSec = Math.max(0, hoursPerSec);
  }

  public getTideHeightOffsetM(): number {
    // Semi-diurnal tidal oscillation (-0.35m low to +0.35m high)
    const phase = (this.state.timeOfDayHours / 12) * Math.PI * 2;
    return Math.sin(phase) * 0.35;
  }

  public update(dt: number): void {
    const prevHour = this.state.timeOfDayHours;
    this.state.timeOfDayHours += dt * this.timeScaleHoursPerSec;
    if (this.state.timeOfDayHours >= 24) {
      this.state.timeOfDayHours -= 24;
      this.state.dayCount += 1;
    }

    if (Math.floor(prevHour * 4) !== Math.floor(this.state.timeOfDayHours * 4)) {
      this.updateTideFromTime();
      this.updateWaterTemp();
    }

    this.weatherTimerSec += dt;
    if (this.weatherTimerSec >= this.weatherDurationSec) {
      this.weatherTimerSec = 0;
      const idx = (this.state.dayCount + Math.floor(this.state.timeOfDayHours)) % WEATHER_CYCLE.length;
      const nextWeather = WEATHER_CYCLE[idx] ?? 'sunny';
      if (nextWeather !== this.state.weather) {
        this.state.weather = nextWeather;
        this.updateWindForWeather();
      }
    }

    // Gentle wind drift
    this.state.windDirectionDeg =
      (this.state.windDirectionDeg + Math.sin(this.state.timeOfDayHours * 0.7) * dt * 0.5 + 360) %
      360;

    this.emitTimerSec += dt;
    if (this.emitTimerSec >= 0.5) {
      this.emitTimerSec = 0;
      this.emitEnvironmentUpdate();
    }
  }

  private updateTideFromTime(): void {
    const phase = ((this.state.timeOfDayHours % 12) / 12) * Math.PI * 2;
    const height = Math.sin(phase);
    const derivative = Math.cos(phase);

    let tide: TideState;
    if (height > 0.65) tide = 'high';
    else if (height < -0.65) tide = 'low';
    else if (derivative >= 0) tide = 'rising';
    else tide = 'falling';

    this.state.tide = tide;
  }

  private updateWindForWeather(): void {
    switch (this.state.weather) {
      case 'sunny':
        this.state.windSpeedMps = 3.0;
        break;
      case 'cloudy':
        this.state.windSpeedMps = 4.8;
        break;
      case 'rain':
        this.state.windSpeedMps = 7.4;
        break;
      case 'fog':
        this.state.windSpeedMps = 1.6;
        break;
    }
  }

  private updateWaterTemp(): void {
    const base =
      this.state.locationId === 'silver_river'
        ? 16.5
        : this.state.locationId === 'emerald_island'
          ? 23.0
          : 20.8;
    const diurnal = Math.sin(((this.state.timeOfDayHours - 9) / 24) * Math.PI * 2) * 1.4;
    const weatherMod = this.state.weather === 'rain' ? -1.2 : this.state.weather === 'sunny' ? 0.5 : 0;
    this.state.waterTempC = Number((base + diurnal + weatherMod).toFixed(1));
  }

  private emitEnvironmentUpdate(): void {
    this.events.emit('world:environmentUpdated', {
      timeOfDayHours: this.state.timeOfDayHours,
      weather: this.state.weather,
      tide: this.state.tide,
      windSpeed: this.state.windSpeedMps,
      windDirectionDeg: this.state.windDirectionDeg,
      waterTempC: this.state.waterTempC,
    });
  }
}
