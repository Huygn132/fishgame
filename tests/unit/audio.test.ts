import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  AudioManager,
  computeAmbientTargets,
  createBrownNoiseBuffer,
  createCoastalReverbIR,
  createPinkNoiseBuffer,
  createWhiteNoiseBuffer,
  getBgmMoodProfile,
  loadAudioSettings,
  saveAudioSettings,
} from '@/audio';
import { EventBus } from '@/core/EventBus';

class MockAudioParam {
  public value = 0;
  public readonly scheduledCalls: Array<{ method: string; args: number[] }> = [];

  setValueAtTime(value: number, startTime: number): this {
    this.value = value;
    this.scheduledCalls.push({ method: 'setValueAtTime', args: [value, startTime] });
    return this;
  }

  linearRampToValueAtTime(value: number, endTime: number): this {
    this.value = value;
    this.scheduledCalls.push({ method: 'linearRampToValueAtTime', args: [value, endTime] });
    return this;
  }

  exponentialRampToValueAtTime(value: number, endTime: number): this {
    this.value = value;
    this.scheduledCalls.push({ method: 'exponentialRampToValueAtTime', args: [value, endTime] });
    return this;
  }

  setTargetAtTime(target: number, startTime: number, timeConstant: number): this {
    this.value = target;
    this.scheduledCalls.push({ method: 'setTargetAtTime', args: [target, startTime, timeConstant] });
    return this;
  }

  cancelScheduledValues(cancelTime: number): this {
    this.scheduledCalls.push({ method: 'cancelScheduledValues', args: [cancelTime] });
    return this;
  }
}

class MockAudioNode {
  public connections = new Set<MockAudioNode>();
  public disconnected = false;

  connect(destination: MockAudioNode | MockAudioParam): MockAudioNode | void {
    if (destination instanceof MockAudioNode) {
      this.connections.add(destination);
      return destination;
    }
    return undefined;
  }

  disconnect(): void {
    this.connections.clear();
    this.disconnected = true;
  }
}

class MockScheduledSourceNode extends MockAudioNode {
  public started = false;
  public stopped = false;
  public onended: (() => void) | null = null;

  start(_when?: number, _offset?: number, _duration?: number): void {
    this.started = true;
  }

  stop(_when?: number): void {
    this.stopped = true;
  }

  triggerEnded(): void {
    this.stopped = true;
    this.onended?.();
  }
}

class MockGainNode extends MockAudioNode {
  public readonly gain = new MockAudioParam();
}

class MockOscillatorNode extends MockScheduledSourceNode {
  public type: OscillatorType = 'sine';
  public readonly frequency = new MockAudioParam();
  public readonly detune = new MockAudioParam();
}

class MockBufferSourceNode extends MockScheduledSourceNode {
  public buffer: AudioBuffer | null = null;
  public loop = false;
}

class MockBiquadFilterNode extends MockAudioNode {
  public type: BiquadFilterType = 'lowpass';
  public readonly frequency = new MockAudioParam();
  public readonly Q = new MockAudioParam();
}

class MockConvolverNode extends MockAudioNode {
  public buffer: AudioBuffer | null = null;
}

class MockDelayNode extends MockAudioNode {
  public readonly delayTime = new MockAudioParam();
}

class MockCompressorNode extends MockAudioNode {
  public readonly threshold = new MockAudioParam();
  public readonly knee = new MockAudioParam();
  public readonly ratio = new MockAudioParam();
  public readonly attack = new MockAudioParam();
  public readonly release = new MockAudioParam();
}

class MockAudioBuffer {
  public readonly numberOfChannels: number;
  public readonly length: number;
  public readonly sampleRate: number;
  private readonly channels: Float32Array[];

  constructor(numberOfChannels: number, length: number, sampleRate: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }

  getChannelData(channel: number): Float32Array {
    const ch = this.channels[channel];
    if (!ch) throw new Error(`Invalid channel ${channel}`);
    return ch;
  }
}

class MockAudioContext {
  public state: AudioContextState = 'suspended';
  public currentTime = 1.0;
  public sampleRate = 44100;
  public readonly destination = new MockAudioNode();

  public readonly createdNodes: MockAudioNode[] = [];
  public readonly createdSources: MockScheduledSourceNode[] = [];
  public readonly oscillators: MockOscillatorNode[] = [];
  public readonly filters: MockBiquadFilterNode[] = [];

  public resumeCalls = 0;
  public closeCalls = 0;

  async resume(): Promise<void> {
    this.resumeCalls++;
    this.state = 'running';
  }

  async close(): Promise<void> {
    this.closeCalls++;
    this.state = 'closed';
  }

  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
    return new MockAudioBuffer(channels, length, sampleRate) as unknown as AudioBuffer;
  }

  createGain(): GainNode {
    const node = new MockGainNode();
    this.createdNodes.push(node);
    return node as unknown as GainNode;
  }

  createOscillator(): OscillatorNode {
    const node = new MockOscillatorNode();
    this.createdNodes.push(node);
    this.createdSources.push(node);
    this.oscillators.push(node);
    return node as unknown as OscillatorNode;
  }

  createBufferSource(): AudioBufferSourceNode {
    const node = new MockBufferSourceNode();
    this.createdNodes.push(node);
    this.createdSources.push(node);
    return node as unknown as AudioBufferSourceNode;
  }

  createBiquadFilter(): BiquadFilterNode {
    const node = new MockBiquadFilterNode();
    this.createdNodes.push(node);
    this.filters.push(node);
    return node as unknown as BiquadFilterNode;
  }

  createConvolver(): ConvolverNode {
    const node = new MockConvolverNode();
    this.createdNodes.push(node);
    return node as unknown as ConvolverNode;
  }

  createDelay(): DelayNode {
    const node = new MockDelayNode();
    this.createdNodes.push(node);
    return node as unknown as DelayNode;
  }

  createDynamicsCompressor(): DynamicsCompressorNode {
    const node = new MockCompressorNode();
    this.createdNodes.push(node);
    return node as unknown as DynamicsCompressorNode;
  }

  flushEndedSources(): void {
    for (const src of [...this.createdSources]) {
      if (src.onended) {
        src.triggerEnded();
      }
    }
  }
}

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: map,
  };
}

const managersToCleanup: AudioManager[] = [];

afterEach(() => {
  while (managersToCleanup.length > 0) {
    const mgr = managersToCleanup.pop();
    mgr?.dispose();
  }
  vi.useRealTimers();
});

describe('Procedural Audio Engine', () => {
  it('generates bounded procedural noise and coastal reverb impulse buffers', () => {
    const mockCtx = new MockAudioContext() as unknown as BaseAudioContext;

    const white = createWhiteNoiseBuffer(mockCtx, 0.25);
    const pink = createPinkNoiseBuffer(mockCtx, 0.25);
    const brown = createBrownNoiseBuffer(mockCtx, 0.25);
    const ir = createCoastalReverbIR(mockCtx, 0.4);

    for (const buf of [white, pink, brown]) {
      const data = buf.getChannelData(0);
      expect(data.length).toBeGreaterThan(1000);
      let nonZero = 0;
      for (let i = 0; i < data.length; i++) {
        const s = data[i] ?? 0;
        expect(Number.isFinite(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(-1);
        expect(s).toBeLessThanOrEqual(1);
        if (Math.abs(s) > 0.001) nonZero++;
      }
      expect(nonZero).toBeGreaterThan(100);
    }

    expect(ir.numberOfChannels).toBe(2);
    expect(ir.getChannelData(0).length).toBeGreaterThan(1000);
    expect(ir.getChannelData(1).length).toBe(ir.getChannelData(0).length);
  });

  it('respects browser autoplay compliance until unlock() is called', async () => {
    const mockCtx = new MockAudioContext();
    const storage = createMemoryStorage();

    const manager = new AudioManager({
      contextFactory: () => mockCtx as unknown as AudioContext,
      storage,
      autoUnlockOnGesture: false,
    });
    managersToCleanup.push(manager);

    expect(manager.getDiagnostics().contextState).toBe('uninitialized');
    expect(manager.isUnlocked()).toBe(false);

    // Calling SFX before unlock does not spawn audio nodes
    manager.playMenuSound('click');
    expect(manager.getDiagnostics().activeSfxNodes).toBe(0);

    // First user interaction unlocks suspended context and starts ambient + BGM
    const unlocked = await manager.unlock();
    expect(unlocked).toBe(true);
    expect(mockCtx.resumeCalls).toBe(1);
    expect(manager.isUnlocked()).toBe(true);
    expect(manager.getDiagnostics().contextState).toBe('running');
    expect(manager.getDiagnostics().ambientPlaying).toBe(true);
    expect(manager.getDiagnostics().bgmPlaying).toBe(true);
  });

  it('persists volume mixing settings and clamps invalid values', async () => {
    const mockCtx = new MockAudioContext();
    const storage = createMemoryStorage();

    const manager = new AudioManager({
      contextFactory: () => mockCtx as unknown as AudioContext,
      storage,
      autoUnlockOnGesture: false,
    });
    managersToCleanup.push(manager);

    await manager.unlock();

    manager.setChannelVolume('master', 0.5);
    manager.setChannelVolume('music', 1.7); // clamped to 1
    manager.setChannelVolume('ambient', -0.4); // clamped to 0
    manager.setChannelVolume('sfx', 0.6);

    expect(manager.getSettings()).toEqual({
      masterVolume: 0.5,
      musicVolume: 1,
      ambientVolume: 0,
      sfxVolume: 0.6,
      muted: false,
    });
    expect(manager.getEffectiveChannelGain('sfx')).toBeCloseTo(0.3);
    expect(manager.getEffectiveChannelGain('music')).toBeCloseTo(0.5);
    expect(manager.getEffectiveChannelGain('ambient')).toBe(0);

    manager.toggleMute();
    expect(manager.getSettings().muted).toBe(true);
    expect(manager.getEffectiveChannelGain('sfx')).toBe(0);

    // Persisted in storage and restored cleanly
    expect(storage.dump.has(AUDIO_SETTINGS_STORAGE_KEY)).toBe(true);
    const reloaded = loadAudioSettings(storage);
    expect(reloaded.masterVolume).toBe(0.5);
    expect(reloaded.muted).toBe(true);

    // Direct save/load helper handles corrupt JSON safely
    storage.setItem(AUDIO_SETTINGS_STORAGE_KEY, '{corrupt json');
    expect(loadAudioSettings(storage).masterVolume).toBeGreaterThan(0);

    expect(saveAudioSettings({ ...reloaded, muted: false }, storage)).toBe(true);
    expect(loadAudioSettings(storage).muted).toBe(false);
  });

  it('varies ambient soundscape targets smoothly by location, weather, and time', () => {
    const harborSunny = computeAmbientTargets({
      location: 'blue_harbor',
      weather: 'sunny',
      windSpeed: 0.2,
      timeOfDay: 'day',
    });
    const harborStorm = computeAmbientTargets({
      location: 'blue_harbor',
      weather: 'storm',
      windSpeed: 0.85,
      timeOfDay: 'day',
    });
    const riverSunny = computeAmbientTargets({
      location: 'silver_river',
      weather: 'sunny',
      windSpeed: 0.2,
      timeOfDay: 'day',
    });
    const islandNight = computeAmbientTargets({
      location: 'emerald_island',
      weather: 'sunny',
      windSpeed: 0.3,
      timeOfDay: 22,
    });

    expect(harborSunny.oceanLevel).toBeGreaterThan(riverSunny.oceanLevel);
    expect(harborSunny.seagullChance).toBeGreaterThan(0);

    expect(harborStorm.rainLevel).toBeGreaterThan(0.3);
    expect(harborStorm.windLevel).toBeGreaterThan(harborSunny.windLevel);
    expect(harborStorm.oceanLevel).toBeGreaterThan(harborSunny.oceanLevel);
    expect(harborStorm.seagullChance).toBe(0);

    expect(riverSunny.riverLevel).toBeGreaterThan(harborSunny.riverLevel);
    expect(riverSunny.seagullChance).toBe(0);
    expect(riverSunny.riverBirdChance).toBeGreaterThan(0);

    expect(islandNight.seagullChance).toBe(0);
    expect(islandNight.cricketChance).toBeGreaterThan(0);
    expect(islandNight.oceanLevel).toBeGreaterThan(0.25);

    const harborFog = computeAmbientTargets({
      location: 'blue_harbor',
      weather: 'fog',
      windSpeed: 0.15,
      timeOfDay: 'dawn',
    });
    expect(harborFog.buoyBellChance).toBeGreaterThan(0);
  });

  it('provides distinct pentatonic BGM mood profiles for Blue Harbor, Silver River, and Emerald Island', () => {
    const harbor = getBgmMoodProfile('blue_harbor', 'day');
    const river = getBgmMoodProfile('silver_river', 'day');
    const island = getBgmMoodProfile('emerald_island', 'day');
    const islandNight = getBgmMoodProfile('emerald_island', 'night');

    expect(harbor.id).toBe('blue_harbor');
    expect(river.id).toBe('silver_river');
    expect(island.id).toBe('emerald_island');
    expect(harbor.scaleHz[0]).not.toBe(river.scaleHz[0]);
    expect(island.scaleHz[0]).not.toBe(river.scaleHz[0]);
    expect(islandNight.stepDurationSec).toBeGreaterThan(island.stepDurationSec);
  });

  it('triggers all required gameplay & UI SFX including tension-dependent drag and speed-dependent reel', async () => {
    const mockCtx = new MockAudioContext();
    const manager = new AudioManager({
      contextFactory: () => mockCtx as unknown as AudioContext,
      storage: null,
      autoUnlockOnGesture: false,
      autoStartMusicAndAmbient: false,
    });
    managersToCleanup.push(manager);
    await manager.unlock();

    // Trigger every required SFX
    manager.playFootstep('wood');
    manager.playFootstep('stone');
    manager.playFootstep('sand');
    manager.playFootstep('grass');
    manager.playLureCastWhoosh(0.8);
    manager.playWaterSplash('light');
    manager.playWaterSplash('heavy');
    manager.playFishBiteAlert();
    manager.playHookSetThwack();
    manager.playFishStruggleSplash(0.9);
    manager.playLineSnapWarning(0.9);
    manager.playLineSnap();
    manager.playCatchFanfare('common');
    const oscAfterCommon = mockCtx.oscillators.length;
    manager.playCatchFanfare('legendary');
    expect(mockCtx.oscillators.length - oscAfterCommon).toBeGreaterThan(10);
    manager.playQuestComplete();
    manager.playLevelUp();
    manager.playNetScoop();
    manager.playGearSwap();
    manager.playMapTravel();
    manager.triggerRiverBirdCall();
    manager.triggerCricketChirp();
    manager.triggerBuoyBell();
    manager.playCoinSound('buy');
    manager.playCoinSound('sell');
    manager.playMenuSound('open');
    manager.playMenuSound('click');
    manager.playMenuSound('close');
    manager.playMenuSound('error');

    expect(manager.getDiagnostics().activeSfxNodes).toBeGreaterThan(0);

    // Flush onended callbacks -> active SFX nodes must return to 0 (no leaks)
    mockCtx.flushEndedSources();
    expect(manager.getDiagnostics().activeSfxNodes).toBe(0);

    // Verify tension-dependent drag screech frequency scales up with tension
    const oscBefore = mockCtx.oscillators.length;
    manager.playDragScreech(0.2);
    const lowTensionOsc = mockCtx.oscillators[oscBefore];
    manager.playDragScreech(0.95);
    const highTensionOsc = mockCtx.oscillators[oscBefore + 1];

    expect(lowTensionOsc).toBeDefined();
    expect(highTensionOsc).toBeDefined();
    const lowFreq = lowTensionOsc?.frequency.scheduledCalls[0]?.args[0] ?? 0;
    const highFreq = highTensionOsc?.frequency.scheduledCalls[0]?.args[0] ?? 0;
    expect(highFreq).toBeGreaterThan(lowFreq);

    // Verify speed-dependent reel clicks
    const oscBeforeReel = mockCtx.oscillators.length;
    manager.updateReeling(true, 0.9, 0.25);
    expect(mockCtx.oscillators.length).toBeGreaterThan(oscBeforeReel);

    // Verify tension-dependent drag & warning loops
    const oscBeforeDrag = mockCtx.oscillators.length;
    manager.updateDrag(0.9, true, 0.25);
    manager.updateLineTensionWarning(0.95, 0.3);
    expect(mockCtx.oscillators.length).toBeGreaterThan(oscBeforeDrag);
  });

  it('integrates with EventBus and disposes cleanly with zero leaked nodes', async () => {
    vi.useFakeTimers();
    const mockCtx = new MockAudioContext();
    const bus = new EventBus();

    const manager = new AudioManager({
      contextFactory: () => mockCtx as unknown as AudioContext,
      storage: null,
      autoUnlockOnGesture: false,
    });
    managersToCleanup.push(manager);

    await manager.unlock();
    manager.bindEventBus(bus);

    // Advance fake timers so BGM scheduler & ambient generate nodes
    vi.advanceTimersByTime(600);
    expect(manager.getDiagnostics().activeAmbientNodes).toBeGreaterThan(0);

    bus.emit('world:locationChanged', { locationId: 'silver_river' });
    bus.emit('world:environmentUpdated', {
      timeOfDayHours: 14,
      weather: 'rain',
      tide: 'high',
      windSpeed: 8,
      windDirectionDeg: 120,
      waterTempC: 19,
    });
    bus.emit('fishing:cast', { distanceM: 32, angleDeg: 45 });
    bus.emit('fishing:stateChanged', { from: 'Casting', to: 'LureInWater' });
    bus.emit('fishing:bite', { speciesId: 'seabass', weightKg: 2.5 });
    bus.emit('fishing:stateChanged', { from: 'FishBite', to: 'HookSet' });
    bus.emit('fishing:stateChanged', { from: 'FishFighting', to: 'LandingFish' });
    bus.emit('fishing:caught', {
      speciesId: 'ryujin_leviathan',
      lengthCm: 280,
      weightKg: 140,
      isNewRecord: true,
    });
    bus.emit('rpg:currencyChanged', { balanceJpy: 6200, deltaJpy: 1200, reason: 'sell_fish' });
    bus.emit('rpg:questUpdated', { questId: 'q_tutorial_1', status: 'completed' });
    bus.emit('audio:playSfx', { id: 'menu_open' });
    bus.emit('audio:playSfx', { id: 'quest_complete' });
    bus.emit('audio:playSfx', { id: 'level_up' });
    bus.emit('audio:playSfx', { id: 'gear_swap' });
    bus.emit('audio:playSfx', { id: 'footstep', intensity: 0.6 });
    manager.updateFishingAudio(0.3, { phase: 'FishFighting', lineTension: 0.92, isReeling: true });
    bus.emit('audio:settingsChanged', {
      master: 0.7,
      music: 0.4,
      ambient: 0.5,
      sfx: 0.8,
      muted: false,
    });

    expect(manager.getSettings().masterVolume).toBe(0.7);
    expect(manager.getDiagnostics().environment.location).toBe('silver_river');
    expect(manager.getDiagnostics().environment.weather).toBe('rain');

    // Dispose tears down all nodes, sources, timers, and closes AudioContext
    manager.dispose();

    const diag = manager.getDiagnostics();
    expect(diag.disposed).toBe(true);
    expect(diag.bgmPlaying).toBe(false);
    expect(diag.ambientPlaying).toBe(false);
    expect(diag.activeSfxNodes).toBe(0);
    expect(diag.activeBgmNodes).toBe(0);
    expect(diag.activeAmbientNodes).toBe(0);
    expect(mockCtx.closeCalls).toBe(1);

    for (const node of mockCtx.createdNodes) {
      expect(node.disconnected).toBe(true);
    }

    // Further calls after dispose are safe no-ops
    expect(manager.init()).toBe(false);
    expect(await manager.unlock()).toBe(false);
    manager.playCatchFanfare('rare');
    expect(manager.getDiagnostics().activeSfxNodes).toBe(0);
  });
});
