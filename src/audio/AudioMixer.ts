import type { SharedNoiseBuffers } from './NoiseBufferGenerator';
import {
  type AudioChannel,
  type AudioSettings,
  type AudioStorageAdapter,
  DEFAULT_AUDIO_SETTINGS,
  clamp01,
} from './types';

export const AUDIO_SETTINGS_STORAGE_KEY = 'fishing_world_audio_settings_v1';

export function resolveDefaultStorage(): AudioStorageAdapter | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage environments (e.g., private browsing / sandboxed iframes).
  }
  return null;
}

export function sanitizeAudioSettings(
  raw: Partial<AudioSettings> | null | undefined,
  fallback: AudioSettings = DEFAULT_AUDIO_SETTINGS,
): AudioSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  return {
    masterVolume:
      typeof raw.masterVolume === 'number' ? clamp01(raw.masterVolume) : fallback.masterVolume,
    musicVolume:
      typeof raw.musicVolume === 'number' ? clamp01(raw.musicVolume) : fallback.musicVolume,
    ambientVolume:
      typeof raw.ambientVolume === 'number' ? clamp01(raw.ambientVolume) : fallback.ambientVolume,
    sfxVolume:
      typeof raw.sfxVolume === 'number' ? clamp01(raw.sfxVolume) : fallback.sfxVolume,
    muted: typeof raw.muted === 'boolean' ? raw.muted : fallback.muted,
  };
}

export function loadAudioSettings(
  storage: AudioStorageAdapter | null = resolveDefaultStorage(),
  storageKey = AUDIO_SETTINGS_STORAGE_KEY,
): AudioSettings {
  if (!storage) {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return sanitizeAudioSettings(parsed, DEFAULT_AUDIO_SETTINGS);
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(
  settings: AudioSettings,
  storage: AudioStorageAdapter | null = resolveDefaultStorage(),
  storageKey = AUDIO_SETTINGS_STORAGE_KEY,
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(storageKey, JSON.stringify(sanitizeAudioSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

function setGainSmoothly(
  gainNode: GainNode,
  targetValue: number,
  context: BaseAudioContext,
  timeConstant = 0.03,
): void {
  const clamped = clamp01(targetValue);
  const param = gainNode.gain;
  if (typeof param.setTargetAtTime === 'function') {
    const now = context.currentTime || 0;
    try {
      param.cancelScheduledValues?.(now);
      param.setTargetAtTime(clamped, now, timeConstant);
      return;
    } catch {
      // Fallback to direct assignment below
    }
  }
  param.value = clamped;
}

export class AudioMixer {
  private readonly context: AudioContext;
  private readonly masterGain: GainNode;
  private readonly limiter: DynamicsCompressorNode | null;
  private readonly musicGain: GainNode;
  private readonly ambientGain: GainNode;
  private readonly sfxGain: GainNode;

  // Shared coastal reverb & gentle delay sends (connected into music/sfx/ambient appropriately)
  private readonly musicReverbInput: GainNode;
  private readonly musicReverbConvolver: ConvolverNode | null;
  private readonly musicDelayNode: DelayNode | null;
  private readonly musicDelayFeedback: GainNode | null;
  private readonly musicDelayFilter: BiquadFilterNode | null;

  private readonly sfxReverbInput: GainNode;
  private readonly sfxReverbConvolver: ConvolverNode | null;

  private settings: AudioSettings;
  private disposed = false;

  constructor(
    context: AudioContext,
    buffers: SharedNoiseBuffers,
    initialSettings: AudioSettings,
  ) {
    this.context = context;
    this.settings = sanitizeAudioSettings(initialSettings);

    this.masterGain = context.createGain();
    this.musicGain = context.createGain();
    this.ambientGain = context.createGain();
    this.sfxGain = context.createGain();

    // Soft master limiter protects ears during layered splashes + fanfare
    if (typeof context.createDynamicsCompressor === 'function') {
      this.limiter = context.createDynamicsCompressor();
      this.limiter.threshold.value = -6;
      this.limiter.knee.value = 12;
      this.limiter.ratio.value = 4;
      this.limiter.attack.value = 0.004;
      this.limiter.release.value = 0.18;
      this.masterGain.connect(this.limiter);
      this.limiter.connect(context.destination);
    } else {
      this.limiter = null;
      this.masterGain.connect(context.destination);
    }

    this.musicGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);

    // Music reverb send
    this.musicReverbInput = context.createGain();
    this.musicReverbInput.gain.value = 0.34;
    if (typeof context.createConvolver === 'function') {
      this.musicReverbConvolver = context.createConvolver();
      this.musicReverbConvolver.buffer = buffers.coastalReverbIR;
      this.musicReverbInput.connect(this.musicReverbConvolver);
      this.musicReverbConvolver.connect(this.musicGain);
    } else {
      this.musicReverbConvolver = null;
      this.musicReverbInput.connect(this.musicGain);
    }

    // Music gentle warm echo delay send
    if (typeof context.createDelay === 'function') {
      this.musicDelayNode = context.createDelay(1.0);
      this.musicDelayNode.delayTime.value = 0.36;
      this.musicDelayFeedback = context.createGain();
      this.musicDelayFeedback.gain.value = 0.24;
      this.musicDelayFilter = context.createBiquadFilter();
      this.musicDelayFilter.type = 'lowpass';
      this.musicDelayFilter.frequency.value = 2100;

      this.musicDelayNode.connect(this.musicDelayFilter);
      this.musicDelayFilter.connect(this.musicDelayFeedback);
      this.musicDelayFeedback.connect(this.musicDelayNode);
      this.musicDelayFilter.connect(this.musicGain);
    } else {
      this.musicDelayNode = null;
      this.musicDelayFeedback = null;
      this.musicDelayFilter = null;
    }

    // SFX coastal reverb send (used subtly by seagulls, chimes, catch fanfare)
    this.sfxReverbInput = context.createGain();
    this.sfxReverbInput.gain.value = 0.26;
    if (typeof context.createConvolver === 'function') {
      this.sfxReverbConvolver = context.createConvolver();
      this.sfxReverbConvolver.buffer = buffers.coastalReverbIR;
      this.sfxReverbInput.connect(this.sfxReverbConvolver);
      this.sfxReverbConvolver.connect(this.sfxGain);
    } else {
      this.sfxReverbConvolver = null;
      this.sfxReverbInput.connect(this.sfxGain);
    }

    this.applyVolumesImmediate();
  }

  public get musicBus(): GainNode {
    return this.musicGain;
  }

  public get musicReverbSend(): GainNode {
    return this.musicReverbInput;
  }

  public get musicDelaySend(): DelayNode | null {
    return this.musicDelayNode;
  }

  public get ambientBus(): GainNode {
    return this.ambientGain;
  }

  public get sfxBus(): GainNode {
    return this.sfxGain;
  }

  public get sfxReverbSend(): GainNode {
    return this.sfxReverbInput;
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public getEffectiveMasterGain(): number {
    return this.settings.muted ? 0 : this.settings.masterVolume;
  }

  public getEffectiveChannelGain(channel: AudioChannel): number {
    if (this.settings.muted) return 0;
    const master = this.settings.masterVolume;
    switch (channel) {
      case 'master':
        return master;
      case 'music':
        return master * this.settings.musicVolume;
      case 'ambient':
        return master * this.settings.ambientVolume;
      case 'sfx':
        return master * this.settings.sfxVolume;
    }
  }

  public applySettings(partial: Partial<AudioSettings>): AudioSettings {
    this.settings = sanitizeAudioSettings(partial, this.settings);
    if (!this.disposed) {
      setGainSmoothly(this.masterGain, this.getEffectiveMasterGain(), this.context);
      setGainSmoothly(this.musicGain, this.settings.musicVolume, this.context);
      setGainSmoothly(this.ambientGain, this.settings.ambientVolume, this.context);
      setGainSmoothly(this.sfxGain, this.settings.sfxVolume, this.context);
    }
    return this.getSettings();
  }

  public setChannelVolume(channel: AudioChannel, value: number): AudioSettings {
    const clamped = clamp01(value);
    switch (channel) {
      case 'master':
        return this.applySettings({ masterVolume: clamped });
      case 'music':
        return this.applySettings({ musicVolume: clamped });
      case 'ambient':
        return this.applySettings({ ambientVolume: clamped });
      case 'sfx':
        return this.applySettings({ sfxVolume: clamped });
    }
  }

  public setMuted(muted: boolean): AudioSettings {
    return this.applySettings({ muted: Boolean(muted) });
  }

  public toggleMute(): AudioSettings {
    return this.setMuted(!this.settings.muted);
  }

  private applyVolumesImmediate(): void {
    this.masterGain.gain.value = this.getEffectiveMasterGain();
    this.musicGain.gain.value = this.settings.musicVolume;
    this.ambientGain.gain.value = this.settings.ambientVolume;
    this.sfxGain.gain.value = this.settings.sfxVolume;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const nodes: Array<AudioNode | null> = [
      this.musicReverbInput,
      this.musicReverbConvolver,
      this.musicDelayNode,
      this.musicDelayFeedback,
      this.musicDelayFilter,
      this.sfxReverbInput,
      this.sfxReverbConvolver,
      this.musicGain,
      this.ambientGain,
      this.sfxGain,
      this.masterGain,
      this.limiter,
    ];

    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }
  }
}
