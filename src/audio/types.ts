export type AudioChannel = 'master' | 'music' | 'ambient' | 'sfx';

export type AudioLocationId = 'blue_harbor' | 'silver_river' | 'emerald_island';

export type AudioWeatherType = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'fog';

export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type FootstepSurface = 'wood' | 'stone' | 'sand' | 'grass';

export type SplashIntensity = 'light' | 'heavy';

export type FishRarityAudio = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CoinSoundType = 'coin' | 'buy' | 'sell';

export type MenuSoundType = 'open' | 'close' | 'click' | 'hover' | 'error';

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = {
  masterVolume: 0.8,
  musicVolume: 0.45,
  ambientVolume: 0.6,
  sfxVolume: 0.75,
  muted: false,
};

export interface AmbientEnvironmentState {
  location: AudioLocationId | (string & {});
  weather: AudioWeatherType | (string & {});
  /** Normalized wind intensity (0..1) or wind speed in m/s (values > 1 are normalized against 15 m/s). */
  windSpeed: number;
  /** Either a named phase or an hour in 0..24. */
  timeOfDay: TimeOfDayPhase | number;
  /** Optional attenuation when inside a building or heavy modal overlay. */
  isIndoors?: boolean;
}

export const DEFAULT_AMBIENT_ENVIRONMENT: Readonly<AmbientEnvironmentState> = {
  location: 'blue_harbor',
  weather: 'sunny',
  windSpeed: 0.25,
  timeOfDay: 'day',
  isIndoors: false,
};

export interface AudioStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type AudioContextFactory = () => AudioContext;

export interface AudioManagerOptions {
  /** Custom AudioContext factory (defaults to global AudioContext / webkitAudioContext). */
  contextFactory?: AudioContextFactory;
  /** Optional storage adapter for persisting AudioSettings (defaults to global localStorage if available). */
  storage?: AudioStorageAdapter | null;
  /** Storage key used for persisted audio settings. */
  storageKey?: string;
  /** Initial settings override (merged over persisted/default settings). */
  initialSettings?: Partial<AudioSettings>;
  /** Automatically attach first-gesture browser unlock listeners when document/window is available. */
  autoUnlockOnGesture?: boolean;
  /** Start ambient & BGM automatically once unlocked (default: true). */
  autoStartMusicAndAmbient?: boolean;
}

export interface AudioDiagnosticInfo {
  contextState: AudioContextState | 'uninitialized';
  unlocked: boolean;
  disposed: boolean;
  bgmPlaying: boolean;
  ambientPlaying: boolean;
  activeSfxNodes: number;
  activeBgmNodes: number;
  activeAmbientNodes: number;
  settings: AudioSettings;
  environment: AmbientEnvironmentState;
}

export interface EventBusLike {
  on(event: string, listener: (payload?: unknown) => void): (() => void) | void;
  off?(event: string, listener: (payload?: unknown) => void): void;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value <= min) return min;
  if (value >= max) return max;
  return value;
}
