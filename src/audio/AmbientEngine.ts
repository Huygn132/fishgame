import type { AudioMixer } from './AudioMixer';
import type { SharedNoiseBuffers } from './NoiseBufferGenerator';
import {
  type AmbientEnvironmentState,
  DEFAULT_AMBIENT_ENVIRONMENT,
  clamp01,
  clampRange,
} from './types';

export interface AmbientMixTargets {
  oceanLevel: number;
  foamLevel: number;
  riverLevel: number;
  windLevel: number;
  windFilterFreq: number;
  rainLevel: number;
  seagullChance: number;
  riverBirdChance: number;
  cricketChance: number;
  buoyBellChance: number;
}

export function normalizeWindStrength(windSpeed: number): number {
  if (!Number.isFinite(windSpeed) || windSpeed <= 0) return 0;
  // Support either normalized 0..1 or m/s (> 1 up to 15 m/s)
  if (windSpeed <= 1) return clamp01(windSpeed);
  return clamp01(windSpeed / 15);
}

export function isNightPhase(timeOfDay: AmbientEnvironmentState['timeOfDay']): boolean {
  if (typeof timeOfDay === 'number') {
    const h = ((timeOfDay % 24) + 24) % 24;
    return h < 5 || h >= 20;
  }
  return timeOfDay === 'night';
}

/**
 * Pure calculation of target ambient layer gains from world location, weather, wind, and time.
 */
export function computeAmbientTargets(env: AmbientEnvironmentState): AmbientMixTargets {
  const loc = String(env.location).toLowerCase();
  const weather = String(env.weather).toLowerCase();
  const windNorm = normalizeWindStrength(env.windSpeed);
  const indoorScale = env.isIndoors ? 0.35 : 1.0;

  const isRiver = loc.includes('river');
  const isIsland = loc.includes('island') || loc.includes('emerald');

  const isRain = weather === 'rain';
  const isStorm = weather === 'storm';
  const isFog = weather === 'fog';
  const isCloudy = weather === 'cloudy';

  const weatherWaveBoost = isStorm ? 1.45 : isRain ? 1.18 : isFog ? 0.85 : 1.0;

  let oceanLevel = 0;
  let foamLevel = 0;
  let riverLevel = 0;

  if (isRiver) {
    riverLevel = (0.24 + (isRain || isStorm ? 0.09 : 0)) * indoorScale;
    oceanLevel = 0.02 * indoorScale;
    foamLevel = 0;
  } else if (isIsland) {
    oceanLevel = Math.min(0.65, 0.36 * weatherWaveBoost + windNorm * 0.14) * indoorScale;
    foamLevel = Math.min(0.35, (0.14 + windNorm * 0.12) * weatherWaveBoost) * indoorScale;
  } else {
    // Blue Harbor default coastal port
    oceanLevel = Math.min(0.55, 0.28 * weatherWaveBoost + windNorm * 0.1) * indoorScale;
    foamLevel = Math.min(0.28, (0.1 + windNorm * 0.09) * weatherWaveBoost) * indoorScale;
  }

  const weatherWindFloor = isStorm ? 0.55 : isRain ? 0.28 : isCloudy ? 0.16 : 0.08;
  const effectiveWind = Math.max(windNorm, weatherWindFloor);
  const windLevel = Math.min(0.45, (0.04 + effectiveWind * 0.34) * indoorScale);
  const windFilterFreq = 260 + effectiveWind * 620;

  let rainLevel = 0;
  if (isStorm) {
    rainLevel = 0.42 * indoorScale;
  } else if (isRain) {
    rainLevel = 0.3 * indoorScale;
  }

  let seagullChance = 0;
  let riverBirdChance = 0;
  let cricketChance = 0;
  let buoyBellChance = 0;

  const night = isNightPhase(env.timeOfDay);

  if (!isRiver && !isStorm && !isRain && !night && !env.isIndoors) {
    seagullChance = isIsland ? 0.55 : isFog ? 0.22 : 0.4;
  }

  if (isRiver && !isStorm && !isRain && !night && !env.isIndoors) {
    riverBirdChance = 0.45;
  }

  if ((isRiver || isIsland) && !isStorm && !isRain && night && !env.isIndoors) {
    cricketChance = isRiver ? 0.48 : 0.35;
  }

  if (!isRiver && !isIsland && (isFog || night) && !env.isIndoors) {
    buoyBellChance = isFog ? 0.45 : 0.2;
  }

  return {
    oceanLevel,
    foamLevel,
    riverLevel,
    windLevel,
    windFilterFreq,
    rainLevel,
    seagullChance,
    riverBirdChance,
    cricketChance,
    buoyBellChance,
  };
}

interface ContinuousLayerNodes {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  oceanGain: GainNode;
  foamGain: GainNode;
  riverGain: GainNode;
  windGain: GainNode;
  windFilter: BiquadFilterNode;
  rainGain: GainNode;
}

export class AmbientEngine {
  private readonly context: AudioContext;
  private readonly mixer: AudioMixer;
  private readonly buffers: SharedNoiseBuffers;

  private environment: AmbientEnvironmentState = { ...DEFAULT_AMBIENT_ENVIRONMENT };
  private layers: ContinuousLayerNodes | null = null;
  private gullTimer: ReturnType<typeof setInterval> | null = null;
  private wildlifeTimer: ReturnType<typeof setInterval> | null = null;
  private rainDropTimer: ReturnType<typeof setInterval> | null = null;
  private readonly activeOneShotNodes = new Set<AudioNode>();
  private readonly activeOneShotSources = new Set<AudioScheduledSourceNode>();

  private playing = false;
  private disposed = false;

  constructor(context: AudioContext, mixer: AudioMixer, buffers: SharedNoiseBuffers) {
    this.context = context;
    this.mixer = mixer;
    this.buffers = buffers;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getEnvironment(): AmbientEnvironmentState {
    return { ...this.environment };
  }

  public getActiveNodeCount(): number {
    const continuousCount = this.layers ? this.layers.nodes.length : 0;
    return continuousCount + this.activeOneShotNodes.size;
  }

  public start(): void {
    if (this.disposed || this.playing) return;
    this.playing = true;

    const now = this.context.currentTime || 0;
    const targets = computeAmbientTargets(this.environment);

    // 1. Ocean swell layer (brown noise -> lowpass -> LFO modulated gain)
    const oceanSource = this.context.createBufferSource();
    oceanSource.buffer = this.buffers.brown;
    oceanSource.loop = true;

    const oceanFilter = this.context.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    oceanFilter.Q.value = 0.7;

    const oceanWaveGain = this.context.createGain();
    oceanWaveGain.gain.value = 0.68;

    const oceanLfo = this.context.createOscillator();
    oceanLfo.type = 'sine';
    oceanLfo.frequency.value = 0.11; // ~9s gentle coastal swell cycle
    const oceanLfoDepth = this.context.createGain();
    oceanLfoDepth.gain.value = 0.28;
    oceanLfo.connect(oceanLfoDepth);
    oceanLfoDepth.connect(oceanWaveGain.gain);

    const oceanGain = this.context.createGain();
    oceanGain.gain.value = targets.oceanLevel;

    oceanSource.connect(oceanFilter);
    oceanFilter.connect(oceanWaveGain);
    oceanWaveGain.connect(oceanGain);
    oceanGain.connect(this.mixer.ambientBus);

    // 2. Shore foam hiss layer (pink noise -> bandpass -> slightly offset wave LFO)
    const foamSource = this.context.createBufferSource();
    foamSource.buffer = this.buffers.pink;
    foamSource.loop = true;

    const foamFilter = this.context.createBiquadFilter();
    foamFilter.type = 'bandpass';
    foamFilter.frequency.value = 1350;
    foamFilter.Q.value = 0.65;

    const foamWaveGain = this.context.createGain();
    foamWaveGain.gain.value = 0.45;

    const foamLfo = this.context.createOscillator();
    foamLfo.type = 'sine';
    foamLfo.frequency.value = 0.11;
    const foamLfoDepth = this.context.createGain();
    foamLfoDepth.gain.value = 0.35;
    foamLfo.connect(foamLfoDepth);
    foamLfoDepth.connect(foamWaveGain.gain);

    const foamGain = this.context.createGain();
    foamGain.gain.value = targets.foamLevel;

    foamSource.connect(foamFilter);
    foamFilter.connect(foamWaveGain);
    foamWaveGain.connect(foamGain);
    foamGain.connect(this.mixer.ambientBus);

    // 3. Silver River gentle stream murmur
    const riverSource = this.context.createBufferSource();
    riverSource.buffer = this.buffers.pink;
    riverSource.loop = true;

    const riverFilter = this.context.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 680;
    riverFilter.Q.value = 0.55;

    const riverGain = this.context.createGain();
    riverGain.gain.value = targets.riverLevel;

    riverSource.connect(riverFilter);
    riverFilter.connect(riverGain);
    riverGain.connect(this.mixer.ambientBus);

    // 4. Wind gusts layer (pink noise -> LFO-swept bandpass -> gain)
    const windSource = this.context.createBufferSource();
    windSource.buffer = this.buffers.pink;
    windSource.loop = true;

    const windFilter = this.context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = targets.windFilterFreq;
    windFilter.Q.value = 1.4;

    const windLfo = this.context.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.17;
    const windLfoDepth = this.context.createGain();
    windLfoDepth.gain.value = 130;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(windFilter.frequency);

    const windGain = this.context.createGain();
    windGain.gain.value = targets.windLevel;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.mixer.ambientBus);

    // 5. Rain layer (white/pink noise -> highpass + lowpass -> gain)
    const rainSource = this.context.createBufferSource();
    rainSource.buffer = this.buffers.white;
    rainSource.loop = true;

    const rainHighpass = this.context.createBiquadFilter();
    rainHighpass.type = 'highpass';
    rainHighpass.frequency.value = 850;

    const rainLowpass = this.context.createBiquadFilter();
    rainLowpass.type = 'lowpass';
    rainLowpass.frequency.value = 6200;

    const rainGain = this.context.createGain();
    rainGain.gain.value = targets.rainLevel;

    rainSource.connect(rainHighpass);
    rainHighpass.connect(rainLowpass);
    rainLowpass.connect(rainGain);
    rainGain.connect(this.mixer.ambientBus);

    const sources: AudioScheduledSourceNode[] = [
      oceanSource,
      oceanLfo,
      foamSource,
      foamLfo,
      riverSource,
      windSource,
      windLfo,
      rainSource,
    ];
    for (const src of sources) {
      src.start(now);
    }

    this.layers = {
      sources,
      nodes: [
        ...sources,
        oceanFilter,
        oceanWaveGain,
        oceanLfoDepth,
        oceanGain,
        foamFilter,
        foamWaveGain,
        foamLfoDepth,
        foamGain,
        riverFilter,
        riverGain,
        windFilter,
        windLfoDepth,
        windGain,
        rainHighpass,
        rainLowpass,
        rainGain,
      ],
      oceanGain,
      foamGain,
      riverGain,
      windGain,
      windFilter,
      rainGain,
    };

    // Periodic coastal seagulls, river birds, night crickets, harbor buoy bells & rain droplets
    this.gullTimer = setInterval(() => {
      this.maybeTriggerSeagull();
    }, 5500);

    this.wildlifeTimer = setInterval(() => {
      this.maybeTriggerLocationWildlife();
    }, 6200);

    this.rainDropTimer = setInterval(() => {
      this.maybeTriggerRainDrop();
    }, 420);
  }

  public updateEnvironment(partial: Partial<AmbientEnvironmentState>): AmbientMixTargets {
    this.environment = {
      ...this.environment,
      ...partial,
      windSpeed:
        typeof partial.windSpeed === 'number'
          ? Math.max(0, partial.windSpeed)
          : this.environment.windSpeed,
    };

    const targets = computeAmbientTargets(this.environment);

    if (this.layers && !this.disposed) {
      this.smoothParam(this.layers.oceanGain.gain, targets.oceanLevel, 0.6);
      this.smoothParam(this.layers.foamGain.gain, targets.foamLevel, 0.6);
      this.smoothParam(this.layers.riverGain.gain, targets.riverLevel, 0.6);
      this.smoothParam(this.layers.windGain.gain, targets.windLevel, 0.5);
      this.smoothParam(this.layers.windFilter.frequency, targets.windFilterFreq, 0.5);
      this.smoothParam(this.layers.rainGain.gain, targets.rainLevel, 0.45);
    }

    return targets;
  }

  /**
   * Triggers a single procedural coastal seagull cry (two-part glissando harmonic call).
   */
  public triggerSeagullCall(panHint = 0): void {
    if (this.disposed || this.context.state === 'closed') return;
    const now = this.context.currentTime || 0;
    const pitchBase = 1650 + Math.random() * 450;

    // Two short cries spaced ~0.32s apart
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.34;
      const dur = i === 0 ? 0.24 : 0.3;

      const osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitchBase * 0.85, t0);
      osc.frequency.linearRampToValueAtTime(pitchBase * 1.18, t0 + dur * 0.3);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 0.62, t0 + dur);

      const mod = this.context.createOscillator();
      mod.type = 'sine';
      mod.frequency.value = 32;
      const modGain = this.context.createGain();
      modGain.gain.value = 45;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      const filter = this.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2100;
      filter.Q.value = 2.4;

      const env = this.context.createGain();
      const peak = (0.045 + Math.random() * 0.025) * clampRange(1 - Math.abs(panHint) * 0.2, 0.5, 1);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.mixer.ambientBus);
      env.connect(this.mixer.sfxReverbSend);

      const trackedNodes: AudioNode[] = [osc, mod, modGain, filter, env];
      this.trackOneShot(osc, trackedNodes);
      this.activeOneShotSources.add(osc);
      this.activeOneShotSources.add(mod);

      osc.onended = () => {
        this.cleanupOneShot(osc, mod, trackedNodes);
      };

      osc.start(t0);
      mod.start(t0);
      osc.stop(t0 + dur + 0.02);
      mod.stop(t0 + dur + 0.02);
    }
  }

  private maybeTriggerSeagull(): void {
    if (!this.playing || this.disposed || this.context.state !== 'running') return;
    const targets = computeAmbientTargets(this.environment);
    if (targets.seagullChance <= 0) return;
    if (Math.random() <= targets.seagullChance) {
      this.triggerSeagullCall(Math.random() * 2 - 1);
    }
  }

  /**
   * Triggers a melodic riverside songbird warble (Silver River daytime).
   */
  public triggerRiverBirdCall(): void {
    if (this.disposed || this.context.state === 'closed') return;
    const now = this.context.currentTime || 0;
    const baseFreq = 2250 + Math.random() * 750;
    const notes = [1, 1.25, 1.5];

    notes.forEach((ratio, idx) => {
      const t0 = now + idx * 0.11;
      const dur = 0.085;

      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio * 1.18, t0 + dur);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.032, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      env.connect(this.mixer.ambientBus);
      env.connect(this.mixer.sfxReverbSend);

      const trackedNodes: AudioNode[] = [osc, env];
      this.trackOneShot(osc, trackedNodes);
      this.activeOneShotSources.add(osc);
      osc.onended = () => {
        this.cleanupOneShot(osc, null, trackedNodes);
      };

      osc.start(t0);
      osc.stop(t0 + dur + 0.015);
    });
  }

  /**
   * Triggers soft evening/night riverside or island cricket chirps.
   */
  public triggerCricketChirp(): void {
    if (this.disposed || this.context.state === 'closed') return;
    const now = this.context.currentTime || 0;
    const carrierFreq = 4150 + Math.random() * 280;

    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.13;
      const dur = 0.065;

      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(carrierFreq, t0);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.018, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      env.connect(this.mixer.ambientBus);

      const trackedNodes: AudioNode[] = [osc, env];
      this.trackOneShot(osc, trackedNodes);
      this.activeOneShotSources.add(osc);
      osc.onended = () => {
        this.cleanupOneShot(osc, null, trackedNodes);
      };

      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    }
  }

  /**
   * Triggers a distant maritime harbor buoy bell toll (Blue Harbor fog / night).
   */
  public triggerBuoyBell(): void {
    if (this.disposed || this.context.state === 'closed') return;
    const now = this.context.currentTime || 0;
    const dur = 1.65;

    const fundamental = this.context.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(523.25, now); // C5 distant bell

    const overtone = this.context.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(523.25 * 2.4, now);

    const overGain = this.context.createGain();
    overGain.gain.value = 0.25;

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.026, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    fundamental.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);
    env.connect(this.mixer.ambientBus);
    env.connect(this.mixer.sfxReverbSend);

    const trackedNodes: AudioNode[] = [fundamental, overtone, overGain, env];
    this.trackOneShot(fundamental, trackedNodes);
    this.activeOneShotSources.add(fundamental);
    this.activeOneShotSources.add(overtone);
    fundamental.onended = () => {
      this.cleanupOneShot(fundamental, overtone, trackedNodes);
    };

    fundamental.start(now);
    overtone.start(now);
    fundamental.stop(now + dur + 0.02);
    overtone.stop(now + dur + 0.02);
  }

  private maybeTriggerLocationWildlife(): void {
    if (!this.playing || this.disposed || this.context.state !== 'running') return;
    const targets = computeAmbientTargets(this.environment);

    if (targets.riverBirdChance > 0 && Math.random() <= targets.riverBirdChance) {
      this.triggerRiverBirdCall();
      return;
    }
    if (targets.cricketChance > 0 && Math.random() <= targets.cricketChance) {
      this.triggerCricketChirp();
      return;
    }
    if (targets.buoyBellChance > 0 && Math.random() <= targets.buoyBellChance) {
      this.triggerBuoyBell();
    }
  }

  private maybeTriggerRainDrop(): void {
    if (!this.playing || this.disposed || this.context.state !== 'running') return;
    const targets = computeAmbientTargets(this.environment);
    if (targets.rainLevel <= 0.05) return;
    if (Math.random() > 0.65) return;

    const now = this.context.currentTime || 0;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    const startFreq = 1200 + Math.random() * 1400;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.45, now + 0.045);

    const env = this.context.createGain();
    const peak = Math.min(0.035, targets.rainLevel * 0.08);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(env);
    env.connect(this.mixer.ambientBus);

    const trackedNodes: AudioNode[] = [osc, env];
    this.trackOneShot(osc, trackedNodes);
    this.activeOneShotSources.add(osc);
    osc.onended = () => {
      this.cleanupOneShot(osc, null, trackedNodes);
    };

    osc.start(now);
    osc.stop(now + 0.065);
  }

  private trackOneShot(_primary: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    for (const node of nodes) {
      this.activeOneShotNodes.add(node);
    }
  }

  private cleanupOneShot(
    primary: AudioScheduledSourceNode,
    secondary: AudioScheduledSourceNode | null,
    nodes: AudioNode[],
  ): void {
    this.activeOneShotSources.delete(primary);
    if (secondary) this.activeOneShotSources.delete(secondary);
    for (const node of nodes) {
      this.activeOneShotNodes.delete(node);
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
  }

  private smoothParam(param: AudioParam, value: number, timeConstant: number): void {
    const now = this.context.currentTime || 0;
    if (typeof param.setTargetAtTime === 'function') {
      try {
        param.setTargetAtTime(value, now, timeConstant);
        return;
      } catch {
        // Fallback below
      }
    }
    param.value = value;
  }

  public stop(): void {
    if (!this.playing && !this.layers) return;
    this.playing = false;

    if (this.gullTimer !== null) {
      clearInterval(this.gullTimer);
      this.gullTimer = null;
    }
    if (this.wildlifeTimer !== null) {
      clearInterval(this.wildlifeTimer);
      this.wildlifeTimer = null;
    }
    if (this.rainDropTimer !== null) {
      clearInterval(this.rainDropTimer);
      this.rainDropTimer = null;
    }

    if (this.layers) {
      for (const src of this.layers.sources) {
        try {
          src.stop();
        } catch {
          // Ignore if already stopped
        }
      }
      for (const node of this.layers.nodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore already disconnected
        }
      }
      this.layers = null;
    }

    for (const src of this.activeOneShotSources) {
      try {
        src.stop();
      } catch {
        // Ignore if already stopped
      }
    }
    this.activeOneShotSources.clear();

    for (const node of this.activeOneShotNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
    this.activeOneShotNodes.clear();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
  }
}
