import { AmbientEngine } from './AmbientEngine';
import { AudioMixer, AUDIO_SETTINGS_STORAGE_KEY, loadAudioSettings, saveAudioSettings } from './AudioMixer';
import { BgmEngine } from './BgmEngine';
import { NoiseBufferBank } from './NoiseBufferGenerator';
import { SfxEngine } from './SfxEngine';
import {
  type AmbientEnvironmentState,
  type AudioChannel,
  type AudioContextFactory,
  type AudioDiagnosticInfo,
  type AudioManagerOptions,
  type AudioSettings,
  type AudioStorageAdapter,
  type CoinSoundType,
  type EventBusLike,
  type FishRarityAudio,
  type FootstepSurface,
  type MenuSoundType,
  type SplashIntensity,
  DEFAULT_AMBIENT_ENVIRONMENT,
} from './types';

function defaultAudioContextFactory(): AudioContext {
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
    window?: {
      AudioContext?: new () => AudioContext;
      webkitAudioContext?: new () => AudioContext;
    };
  };

  const Ctor =
    g.AudioContext ??
    g.webkitAudioContext ??
    g.window?.AudioContext ??
    g.window?.webkitAudioContext;

  if (!Ctor) {
    throw new Error('Web Audio API AudioContext is not available in this environment.');
  }
  return new Ctor();
}

export class AudioManager {
  private readonly contextFactory: AudioContextFactory;
  private readonly storage: AudioStorageAdapter | null;
  private readonly storageKey: string;
  private readonly autoStartMusicAndAmbient: boolean;

  private context: AudioContext | null = null;
  private noiseBank: NoiseBufferBank | null = null;
  private mixer: AudioMixer | null = null;
  private ambient: AmbientEngine | null = null;
  private bgm: BgmEngine | null = null;
  private sfx: SfxEngine | null = null;

  private settings: AudioSettings;
  private environment: AmbientEnvironmentState = { ...DEFAULT_AMBIENT_ENVIRONMENT };
  private unlocked = false;
  private disposed = false;
  private bgmDesired = true;
  private ambientDesired = true;

  private gestureCleanup: (() => void) | null = null;
  private eventUnsubscribers: Array<() => void> = [];
  private settingsListeners = new Set<(settings: AudioSettings) => void>();

  constructor(options: AudioManagerOptions = {}) {
    this.contextFactory = options.contextFactory ?? defaultAudioContextFactory;
    this.storage = options.storage === undefined ? undefinedFallbackStorage() : options.storage;
    this.storageKey = options.storageKey ?? AUDIO_SETTINGS_STORAGE_KEY;
    this.autoStartMusicAndAmbient = options.autoStartMusicAndAmbient ?? true;

    const persisted = loadAudioSettings(this.storage, this.storageKey);
    this.settings = {
      ...persisted,
      ...options.initialSettings,
    };

    if (options.autoUnlockOnGesture !== false) {
      this.attachUnlockGestureListeners();
    }
  }

  /**
   * Ensures AudioContext and synth graph are created (lazy initialization).
   * Safe to call multiple times; never recreates after dispose().
   */
  public init(): boolean {
    if (this.disposed) return false;
    if (this.context) return true;

    try {
      this.context = this.contextFactory();
    } catch {
      return false;
    }

    this.noiseBank = new NoiseBufferBank();
    const buffers = this.noiseBank.getBuffers(this.context);
    this.mixer = new AudioMixer(this.context, buffers, this.settings);
    this.ambient = new AmbientEngine(this.context, this.mixer, buffers);
    this.bgm = new BgmEngine(this.context, this.mixer);
    this.sfx = new SfxEngine(this.context, this.mixer, buffers);

    this.ambient.updateEnvironment(this.environment);
    this.bgm.setMood(this.environment.location, this.environment.timeOfDay);

    if (this.context.state === 'running') {
      this.unlocked = true;
      this.startEnginesIfDesired();
    }

    return true;
  }

  /**
   * Browser autoplay-compliant unlock/resume method. Must be invoked from a user gesture
   * (pointerdown, keydown, click, touchstart) or called programmatically in tests.
   */
  public async unlock(): Promise<boolean> {
    if (this.disposed) return false;
    if (!this.init() || !this.context) return false;

    if (this.context.state === 'suspended' && typeof this.context.resume === 'function') {
      try {
        await this.context.resume();
      } catch {
        return false;
      }
    }

    if (this.context.state === 'running') {
      this.unlocked = true;
      this.detachUnlockGestureListeners();
      this.startEnginesIfDesired();
      return true;
    }

    return false;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public applySettings(partial: Partial<AudioSettings>): AudioSettings {
    if (this.mixer) {
      this.settings = this.mixer.applySettings(partial);
    } else {
      this.settings = {
        masterVolume:
          typeof partial.masterVolume === 'number'
            ? clampVolume(partial.masterVolume)
            : this.settings.masterVolume,
        musicVolume:
          typeof partial.musicVolume === 'number'
            ? clampVolume(partial.musicVolume)
            : this.settings.musicVolume,
        ambientVolume:
          typeof partial.ambientVolume === 'number'
            ? clampVolume(partial.ambientVolume)
            : this.settings.ambientVolume,
        sfxVolume:
          typeof partial.sfxVolume === 'number'
            ? clampVolume(partial.sfxVolume)
            : this.settings.sfxVolume,
        muted: typeof partial.muted === 'boolean' ? partial.muted : this.settings.muted,
      };
    }

    saveAudioSettings(this.settings, this.storage, this.storageKey);
    for (const listener of this.settingsListeners) {
      listener(this.getSettings());
    }
    return this.getSettings();
  }

  public setChannelVolume(channel: AudioChannel, value: number): AudioSettings {
    const v = clampVolume(value);
    switch (channel) {
      case 'master':
        return this.applySettings({ masterVolume: v });
      case 'music':
        return this.applySettings({ musicVolume: v });
      case 'ambient':
        return this.applySettings({ ambientVolume: v });
      case 'sfx':
        return this.applySettings({ sfxVolume: v });
    }
  }

  public setMuted(muted: boolean): AudioSettings {
    return this.applySettings({ muted: Boolean(muted) });
  }

  public toggleMute(): AudioSettings {
    return this.applySettings({ muted: !this.settings.muted });
  }

  public onSettingsChange(listener: (settings: AudioSettings) => void): () => void {
    this.settingsListeners.add(listener);
    return () => {
      this.settingsListeners.delete(listener);
    };
  }

  public getEffectiveChannelGain(channel: AudioChannel): number {
    if (this.mixer) {
      return this.mixer.getEffectiveChannelGain(channel);
    }
    if (this.settings.muted) return 0;
    switch (channel) {
      case 'master':
        return this.settings.masterVolume;
      case 'music':
        return this.settings.masterVolume * this.settings.musicVolume;
      case 'ambient':
        return this.settings.masterVolume * this.settings.ambientVolume;
      case 'sfx':
        return this.settings.masterVolume * this.settings.sfxVolume;
    }
  }

  public startBgm(): void {
    this.bgmDesired = true;
    if (!this.disposed && this.unlocked && this.bgm) {
      this.bgm.start();
    }
  }

  public stopBgm(): void {
    this.bgmDesired = false;
    this.bgm?.stop();
  }

  public startAmbient(): void {
    this.ambientDesired = true;
    if (!this.disposed && this.unlocked && this.ambient) {
      this.ambient.start();
    }
  }

  public stopAmbient(): void {
    this.ambientDesired = false;
    this.ambient?.stop();
  }

  public updateEnvironment(partial: Partial<AmbientEnvironmentState>): void {
    this.environment = {
      ...this.environment,
      ...partial,
    };
    this.ambient?.updateEnvironment(this.environment);
    this.bgm?.setMood(this.environment.location, this.environment.timeOfDay);
  }

  // --- Gameplay & UI SFX API ---

  public playFootstep(surface: FootstepSurface = 'wood'): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playFootstep(surface);
  }

  public playLureCastWhoosh(power = 0.7): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playLureCastWhoosh(power);
  }

  public playWaterSplash(intensity: SplashIntensity | number = 'light'): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playWaterSplash(intensity);
  }

  public playReelClick(speed = 0.5): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playReelClick(speed);
  }

  public updateReeling(isReeling: boolean, speed: number, dt: number): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.updateReeling(isReeling, speed, dt);
  }

  public playDragScreech(tension = 0.7): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playDragScreech(tension);
  }

  public updateDrag(tension: number, isLinePulling: boolean, dt: number): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.updateDrag(tension, isLinePulling, dt);
  }

  public playFishBiteAlert(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playFishBiteAlert();
  }

  public playHookSetThwack(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playHookSetThwack();
  }

  public playFishStruggleSplash(intensity = 0.7): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playFishStruggleSplash(intensity);
  }

  public playLineSnapWarning(severity = 0.85): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playLineSnapWarning(severity);
  }

  public updateLineTensionWarning(tension: number, dt: number): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.updateLineTensionWarning(tension, dt);
  }

  public playLineSnap(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playLineSnap();
  }

  public playCatchFanfare(rarity: FishRarityAudio = 'common'): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playCatchFanfare(rarity);
  }

  public playCoinSound(type: CoinSoundType = 'coin'): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playCoinSound(type);
  }

  public playMenuSound(type: MenuSoundType = 'click'): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playMenuSound(type);
  }

  public playQuestComplete(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playQuestComplete();
  }

  public playLevelUp(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playLevelUp();
  }

  public playNetScoop(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playNetScoop();
  }

  public playGearSwap(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playGearSwap();
  }

  public playMapTravel(): void {
    if (!this.canPlaySfx()) return;
    this.sfx?.playMapTravel();
  }

  public triggerSeagullCall(): void {
    if (!this.canPlaySfx()) return;
    this.ambient?.triggerSeagullCall();
  }

  public triggerRiverBirdCall(): void {
    if (!this.canPlaySfx()) return;
    this.ambient?.triggerRiverBirdCall();
  }

  public triggerCricketChirp(): void {
    if (!this.canPlaySfx()) return;
    this.ambient?.triggerCricketChirp();
  }

  public triggerBuoyBell(): void {
    if (!this.canPlaySfx()) return;
    this.ambient?.triggerBuoyBell();
  }

  /**
   * Optional per-frame helper that drives continuous fishing audio (reel clicks,
   * tension-dependent drag screech, line snap warning) from fishing telemetry.
   */
  public updateFishingAudio(
    dt: number,
    telemetry: { phase: string; lineTension: number; isReeling?: boolean; retrieveSpeed?: number } | null,
  ): void {
    if (!telemetry || !this.canPlaySfx()) return;
    const phase = telemetry.phase;
    const isReeling =
      telemetry.isReeling ?? (phase === 'Retrieving' || phase === 'FishFighting' || phase === 'LandingFish');
    const retrieveSpeed =
      telemetry.retrieveSpeed ?? (phase === 'FishFighting' ? 0.7 : phase === 'Retrieving' ? 0.55 : 0);

    this.updateReeling(isReeling && retrieveSpeed > 0.05, retrieveSpeed, dt);

    const isFighting = phase === 'FishFighting' || phase === 'LandingFish';
    this.updateDrag(telemetry.lineTension, isFighting, dt);
    this.updateLineTensionWarning(isFighting ? telemetry.lineTension : 0, dt);
  }

  /**
   * Optional helper to trigger SFX by string ID (aligned with `audio:playSfx` event).
   */
  public playSfxById(id: string, intensity = 0.7): void {
    const normalized = id.trim().toLowerCase().replace(/:/g, '_');
    switch (normalized) {
      case 'footstep':
      case 'footstep_wood':
        this.playFootstep('wood');
        break;
      case 'footstep_stone':
        this.playFootstep('stone');
        break;
      case 'footstep_sand':
        this.playFootstep('sand');
        break;
      case 'footstep_grass':
        this.playFootstep('grass');
        break;
      case 'cast':
      case 'lurecastwhoosh':
      case 'lure_cast_whoosh':
        this.playLureCastWhoosh(intensity);
        break;
      case 'splash':
      case 'watersplash':
      case 'water_splash':
        this.playWaterSplash(intensity);
        break;
      case 'splash_light':
        this.playWaterSplash('light');
        break;
      case 'splash_heavy':
        this.playWaterSplash('heavy');
        break;
      case 'reel':
      case 'reelclick':
      case 'reel_click':
        this.playReelClick(intensity);
        break;
      case 'drag':
      case 'dragscreech':
      case 'drag_screech':
        this.playDragScreech(intensity);
        break;
      case 'bite':
      case 'fishbitealert':
      case 'fish_bite_alert':
        this.playFishBiteAlert();
        break;
      case 'hookset':
      case 'hooksetthwack':
      case 'hook_set_thwack':
        this.playHookSetThwack();
        break;
      case 'struggle':
      case 'fishstrugglesplash':
      case 'fish_struggle_splash':
        this.playFishStruggleSplash(intensity);
        break;
      case 'linewarning':
      case 'linesnapwarning':
      case 'line_snap_warning':
        this.playLineSnapWarning(intensity);
        break;
      case 'linesnap':
      case 'line_snap':
        this.playLineSnap();
        break;
      case 'catch':
      case 'catchfanfare':
      case 'catch_fanfare':
        this.playCatchFanfare(intensity >= 0.9 ? 'legendary' : intensity >= 0.7 ? 'rare' : 'common');
        break;
      case 'catch_legendary':
        this.playCatchFanfare('legendary');
        break;
      case 'quest_complete':
        this.playQuestComplete();
        break;
      case 'level_up':
        this.playLevelUp();
        break;
      case 'net_scoop':
        this.playNetScoop();
        break;
      case 'gear_swap':
        this.playGearSwap();
        break;
      case 'map_travel':
        this.playMapTravel();
        break;
      case 'coin':
        this.playCoinSound('coin');
        break;
      case 'buy':
        this.playCoinSound('buy');
        break;
      case 'sell':
        this.playCoinSound('sell');
        break;
      case 'menu_open':
        this.playMenuSound('open');
        break;
      case 'menu_close':
        this.playMenuSound('close');
        break;
      case 'menu_hover':
        this.playMenuSound('hover');
        break;
      case 'menu_error':
        this.playMenuSound('error');
        break;
      case 'menu_click':
      default:
        this.playMenuSound('click');
        break;
    }
  }

  /**
   * Binds AudioManager to a shared EventBus (e.g. `src/core/EventBus.ts`).
   */
  public bindEventBus(bus: EventBusLike): () => void {
    this.unbindEventBus();

    const addSub = (event: string, fn: (payload?: unknown) => void) => {
      const maybeUnsub = bus.on(event, fn);
      if (typeof maybeUnsub === 'function') {
        this.eventUnsubscribers.push(maybeUnsub);
      } else if (typeof bus.off === 'function') {
        this.eventUnsubscribers.push(() => bus.off?.(event, fn));
      }
    };

    addSub('world:locationChanged', (payload) => {
      const p = payload as { locationId?: string } | undefined;
      if (p?.locationId) {
        const changed = p.locationId !== this.environment.location;
        this.updateEnvironment({ location: p.locationId });
        if (changed) {
          this.playMapTravel();
        }
      }
    });

    addSub('world:environmentUpdated', (payload) => {
      const p = payload as
        | { timeOfDayHours?: number; weather?: string; windSpeed?: number }
        | undefined;
      if (!p) return;
      this.updateEnvironment({
        ...(typeof p.timeOfDayHours === 'number' ? { timeOfDay: p.timeOfDayHours } : {}),
        ...(typeof p.weather === 'string' ? { weather: p.weather } : {}),
        ...(typeof p.windSpeed === 'number' ? { windSpeed: p.windSpeed } : {}),
      });
    });

    addSub('fishing:cast', (payload) => {
      const p = payload as { distanceM?: number } | undefined;
      const power = typeof p?.distanceM === 'number' ? Math.min(1, Math.max(0.25, p.distanceM / 60)) : 0.7;
      this.playLureCastWhoosh(power);
    });

    addSub('fishing:stateChanged', (payload) => {
      const p = payload as { from?: string; to?: string; reason?: string } | undefined;
      if (!p?.to) return;
      if (p.to === 'LureInWater' && p.from === 'Casting') {
        this.playWaterSplash('light');
      } else if (p.to === 'HookSet') {
        this.playHookSetThwack();
      } else if (p.to === 'LandingFish') {
        this.playNetScoop();
      }
    });

    addSub('fishing:bite', () => {
      this.playFishBiteAlert();
    });

    addSub('fishing:caught', (payload) => {
      const p = payload as { speciesId?: string; isNewRecord?: boolean; weightKg?: number } | undefined;
      const species = (p?.speciesId ?? '').toLowerCase();
      const rarity: FishRarityAudio =
        species.includes('ryujin') || species.includes('leviathan')
          ? 'legendary'
          : species.includes('tuna') || (typeof p?.weightKg === 'number' && p.weightKg >= 20)
            ? 'epic'
            : p?.isNewRecord
              ? 'rare'
              : typeof p?.weightKg === 'number' && p.weightKg >= 5
                ? 'uncommon'
                : 'common';
      this.playCatchFanfare(rarity);
    });

    addSub('fishing:failed', (payload) => {
      const p = payload as { reason?: string } | undefined;
      const r = (p?.reason ?? '').toLowerCase();
      if (r.includes('snap') || r.includes('break') || r.includes('đứt')) {
        this.playLineSnap();
      } else {
        this.playMenuSound('error');
      }
    });

    addSub('rpg:currencyChanged', (payload) => {
      const p = payload as { deltaJpy?: number } | undefined;
      if (!p || typeof p.deltaJpy !== 'number' || p.deltaJpy === 0) return;
      this.playCoinSound(p.deltaJpy > 0 ? 'sell' : 'buy');
    });

    addSub('rpg:questUpdated', (payload) => {
      const p = payload as { status?: string } | undefined;
      if (p?.status === 'completed' || p?.status === 'claimed') {
        this.playQuestComplete();
      }
    });

    addSub('audio:playSfx', (payload) => {
      const p = payload as { id?: string; intensity?: number } | undefined;
      if (p?.id) {
        this.playSfxById(p.id, p.intensity);
      }
    });

    addSub('audio:settingsChanged', (payload) => {
      const p = payload as
        | { master?: number; music?: number; ambient?: number; sfx?: number; muted?: boolean }
        | undefined;
      if (!p) return;
      this.applySettings({
        ...(typeof p.master === 'number' ? { masterVolume: p.master } : {}),
        ...(typeof p.music === 'number' ? { musicVolume: p.music } : {}),
        ...(typeof p.ambient === 'number' ? { ambientVolume: p.ambient } : {}),
        ...(typeof p.sfx === 'number' ? { sfxVolume: p.sfx } : {}),
        ...(typeof p.muted === 'boolean' ? { muted: p.muted } : {}),
      });
    });

    return () => this.unbindEventBus();
  }

  public unbindEventBus(): void {
    for (const unsub of this.eventUnsubscribers) {
      unsub();
    }
    this.eventUnsubscribers = [];
  }

  public getDiagnostics(): AudioDiagnosticInfo {
    return {
      contextState: this.context ? this.context.state : 'uninitialized',
      unlocked: this.unlocked,
      disposed: this.disposed,
      bgmPlaying: this.bgm?.isPlaying() ?? false,
      ambientPlaying: this.ambient?.isPlaying() ?? false,
      activeSfxNodes: this.sfx?.getActiveNodeCount() ?? 0,
      activeBgmNodes: this.bgm?.getActiveNodeCount() ?? 0,
      activeAmbientNodes: this.ambient?.getActiveNodeCount() ?? 0,
      settings: this.getSettings(),
      environment: { ...this.environment },
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.detachUnlockGestureListeners();
    this.unbindEventBus();
    this.settingsListeners.clear();

    this.sfx?.dispose();
    this.bgm?.dispose();
    this.ambient?.dispose();
    this.mixer?.dispose();
    this.noiseBank?.dispose();

    if (this.context && typeof this.context.close === 'function' && this.context.state !== 'closed') {
      void this.context.close().catch(() => {
        // Ignore close errors in teardown
      });
    }

    this.sfx = null;
    this.bgm = null;
    this.ambient = null;
    this.mixer = null;
    this.noiseBank = null;
    this.context = null;
    this.unlocked = false;
  }

  private canPlaySfx(): boolean {
    if (this.disposed) return false;
    if (!this.context) return false;
    if (!this.unlocked && this.context.state !== 'running') return false;
    if (this.settings.muted || this.settings.masterVolume <= 0 || this.settings.sfxVolume <= 0) {
      return false;
    }
    return true;
  }

  private startEnginesIfDesired(): void {
    if (!this.autoStartMusicAndAmbient) return;
    if (this.ambientDesired) {
      this.ambient?.start();
    }
    if (this.bgmDesired) {
      this.bgm?.start();
    }
  }

  private attachUnlockGestureListeners(): void {
    const doc = (globalThis as unknown as { document?: Document }).document;
    if (!doc || typeof doc.addEventListener !== 'function') {
      return;
    }

    const onGesture = () => {
      void this.unlock();
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'mousedown'] as const;
    for (const evt of events) {
      doc.addEventListener(evt, onGesture, { passive: true });
    }

    this.gestureCleanup = () => {
      for (const evt of events) {
        doc.removeEventListener(evt, onGesture);
      }
    };
  }

  private detachUnlockGestureListeners(): void {
    if (this.gestureCleanup) {
      this.gestureCleanup();
      this.gestureCleanup = null;
    }
  }
}

function undefinedFallbackStorage(): AudioStorageAdapter | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore
  }
  return null;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}
