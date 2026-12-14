import type { AudioMixer } from './AudioMixer';
import type { AudioLocationId, TimeOfDayPhase } from './types';
import { isNightPhase } from './AmbientEngine';

/**
 * Original generative coastal Japanese-inspired pentatonic BGM engine.
 * Uses Yo-scale (D E G A B) and Ritsu-inspired coastal intervals with:
 * - Warm plucked koto / acoustic nylon synth layer
 * - Gentle drifting ocean pad chord layer
 * - Sparse wind-chime / bell shimmer accents
 * Zero copyrighted melodies, zero external audio assets.
 */

export interface BgmMoodProfile {
  id: 'blue_harbor' | 'silver_river' | 'emerald_island';
  scaleHz: readonly number[];
  padChords: readonly (readonly number[])[];
  motifs: readonly (readonly number[])[];
  stepDurationSec: number;
  calmFactor: number;
}

// 1) Blue Harbor: Japanese Yo pentatonic in D (D, E, G, A, B)
const HARBOR_SCALE_HZ: readonly number[] = [
  293.66, // D4
  329.63, // E4
  392.0, // G4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
];

const HARBOR_PAD_CHORDS: readonly (readonly number[])[] = [
  [146.83, 220.0, 329.63], // Dsus2 / D5+9
  [196.0, 293.66, 440.0], // Gsus2
  [164.81, 246.94, 392.0], // Em7
  [220.0, 293.66, 493.88], // Asus4/9
];

const HARBOR_MOTIFS: readonly (readonly number[])[] = [
  [0, 2, 3, -1, 5, 3, 2, 1],
  [2, 3, 5, 4, -1, 3, 2, 0],
  [5, 3, 2, -1, 1, 2, 3, -1],
  [0, 1, 3, 5, 6, 5, 3, 2],
];

// 2) Silver River: Serene Ritsu / Major Pentatonic in C (C, D, E, G, A)
const RIVER_SCALE_HZ: readonly number[] = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0, // G4
  440.0, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
];

const RIVER_PAD_CHORDS: readonly (readonly number[])[] = [
  [130.81, 196.0, 293.66], // Csus2
  [174.61, 261.63, 392.0], // Fadd9
  [220.0, 261.63, 392.0], // Am7
  [196.0, 261.63, 440.0], // Gsus4/9
];

const RIVER_MOTIFS: readonly (readonly number[])[] = [
  [0, 2, 3, 5, 4, 3, 2, -1],
  [3, 4, 5, -1, 3, 2, 1, 0],
  [5, 6, 5, 3, 2, -1, 3, 2],
  [0, 1, 2, 3, 5, 3, 2, -1],
];

// 3) Emerald Island: Breezy coastal E-minor/Dorian pentatonic (E, F#, G, B, D)
const ISLAND_SCALE_HZ: readonly number[] = [
  329.63, // E4
  369.99, // F#4
  392.0, // G4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  783.99, // G5
  987.77, // B5
];

const ISLAND_PAD_CHORDS: readonly (readonly number[])[] = [
  [164.81, 246.94, 369.99], // Em9
  [196.0, 293.66, 493.88], // Gmaj7
  [146.83, 220.0, 369.99], // Dmaj7/9
  [246.94, 329.63, 493.88], // Bm7sus4
];

const ISLAND_MOTIFS: readonly (readonly number[])[] = [
  [0, 2, 3, 4, -1, 5, 4, 3],
  [3, 4, 5, 6, 5, -1, 3, 2],
  [4, 3, 2, -1, 1, 2, 3, -1],
  [0, 1, 3, 5, 7, 5, 4, 2],
];

export function getBgmMoodProfile(
  location: AudioLocationId | string,
  timeOfDay: TimeOfDayPhase | number,
): BgmMoodProfile {
  const loc = String(location).toLowerCase();
  const night = isNightPhase(timeOfDay);

  if (loc.includes('river')) {
    return {
      id: 'silver_river',
      scaleHz: RIVER_SCALE_HZ,
      padChords: RIVER_PAD_CHORDS,
      motifs: RIVER_MOTIFS,
      stepDurationSec: night ? 0.54 : 0.47,
      calmFactor: night ? 0.72 : 0.9,
    };
  }

  if (loc.includes('island') || loc.includes('emerald')) {
    return {
      id: 'emerald_island',
      scaleHz: ISLAND_SCALE_HZ,
      padChords: ISLAND_PAD_CHORDS,
      motifs: ISLAND_MOTIFS,
      stepDurationSec: night ? 0.5 : 0.42,
      calmFactor: night ? 0.76 : 1.04,
    };
  }

  return {
    id: 'blue_harbor',
    scaleHz: HARBOR_SCALE_HZ,
    padChords: HARBOR_PAD_CHORDS,
    motifs: HARBOR_MOTIFS,
    stepDurationSec: night ? 0.52 : 0.44,
    calmFactor: night ? 0.74 : 1.0,
  };
}

export class BgmEngine {
  private readonly context: AudioContext;
  private readonly mixer: AudioMixer;

  private playing = false;
  private disposed = false;
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  private stepIndex = 0;
  private barIndex = 0;
  private nextStepTime = 0;
  private moodProfile: BgmMoodProfile = getBgmMoodProfile('blue_harbor', 'day');

  private readonly activeSources = new Set<AudioScheduledSourceNode>();
  private readonly activeNodes = new Set<AudioNode>();

  constructor(context: AudioContext, mixer: AudioMixer) {
    this.context = context;
    this.mixer = mixer;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getActiveNodeCount(): number {
    return this.activeNodes.size;
  }

  public getMoodProfile(): BgmMoodProfile {
    return this.moodProfile;
  }

  public setMood(location: AudioLocationId | string, timeOfDay: TimeOfDayPhase | number): void {
    this.moodProfile = getBgmMoodProfile(location, timeOfDay);
  }

  public start(): void {
    if (this.disposed || this.playing) return;
    this.playing = true;
    this.nextStepTime = (this.context.currentTime || 0) + 0.08;

    this.schedulerTimer = setInterval(() => {
      this.scheduleAhead();
    }, 180);

    // Schedule initial bar immediately if context is already running
    this.scheduleAhead();
  }

  public stop(): void {
    if (!this.playing && this.schedulerTimer === null && this.activeNodes.size === 0) return;
    this.playing = false;

    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.activeSources.clear();

    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    }
    this.activeNodes.clear();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
  }

  private scheduleAhead(): void {
    if (!this.playing || this.disposed || this.context.state !== 'running') {
      return;
    }

    const now = this.context.currentTime || 0;
    // Recover cleanly if tab was backgrounded and nextStepTime fell behind
    if (this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.05;
    }

    const lookaheadEnd = now + 0.5;
    while (this.nextStepTime < lookaheadEnd) {
      this.scheduleStep(this.nextStepTime);
      this.nextStepTime += this.moodProfile.stepDurationSec;
    }
  }

  private scheduleStep(time: number): void {
    const stepInBar = this.stepIndex % 8;
    const { scaleHz, padChords, motifs, stepDurationSec, calmFactor } = this.moodProfile;

    // Trigger warm coastal pad chord at the start of every 2 bars (16 steps)
    if (this.stepIndex % 16 === 0) {
      const chordIndex = Math.floor(this.barIndex / 2) % padChords.length;
      const chord = padChords[chordIndex];
      if (chord) {
        this.triggerPadChord(chord, time, stepDurationSec * 15.5, calmFactor);
      }
    }

    // Select motif deterministically with gentle variation across bars
    const motifIdx = this.barIndex % motifs.length;
    const motif = motifs[motifIdx];
    const noteScaleIdx = motif ? motif[stepInBar] : undefined;

    if (typeof noteScaleIdx === 'number' && noteScaleIdx >= 0) {
      // Subtle octave or neighbor variation every 4th bar
      const variedIdx =
        this.barIndex % 4 === 3 && stepInBar === 6
          ? Math.min(scaleHz.length - 1, noteScaleIdx + 1)
          : noteScaleIdx;
      const freq = scaleHz[variedIdx];
      if (typeof freq === 'number') {
        const velocity = (stepInBar === 0 ? 0.14 : 0.1) * calmFactor;
        this.triggerKotoPluck(freq, time, velocity);
      }
    }

    // Sparse delicate wind-chime accent on bar boundary
    if (stepInBar === 4 && this.barIndex % 3 === 1) {
      const chimeFreq = scaleHz[6 + (this.barIndex % 2)];
      if (typeof chimeFreq === 'number') {
        this.triggerHarmonicChime(chimeFreq * 2, time + 0.06, 0.032 * calmFactor);
      }
    }

    this.stepIndex++;
    if (this.stepIndex % 8 === 0) {
      this.barIndex++;
    }
  }

  private triggerKotoPluck(freq: number, time: number, gainPeak: number): void {
    const dur = 1.35;

    const oscFundamental = this.context.createOscillator();
    oscFundamental.type = 'triangle';
    oscFundamental.frequency.setValueAtTime(freq, time);

    const oscOvertone = this.context.createOscillator();
    oscOvertone.type = 'sine';
    oscOvertone.frequency.setValueAtTime(freq * 2, time);

    const overtoneGain = this.context.createGain();
    overtoneGain.gain.setValueAtTime(0.32, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.02, time + 0.35);

    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 6), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + dur);
    filter.Q.value = 1.2;

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    oscFundamental.connect(filter);
    oscOvertone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);

    env.connect(this.mixer.musicBus);
    env.connect(this.mixer.musicReverbSend);
    if (this.mixer.musicDelaySend) {
      env.connect(this.mixer.musicDelaySend);
    }

    const nodes: AudioNode[] = [oscFundamental, oscOvertone, overtoneGain, filter, env];
    this.registerVoice(oscFundamental, [oscFundamental, oscOvertone], nodes);

    oscFundamental.start(time);
    oscOvertone.start(time);
    oscFundamental.stop(time + dur + 0.03);
    oscOvertone.stop(time + dur + 0.03);
  }

  private triggerPadChord(
    freqs: readonly number[],
    time: number,
    duration: number,
    calmFactor: number,
  ): void {
    const perVoicePeak = (0.042 / Math.max(1, freqs.length)) * calmFactor;
    const padFilter = this.context.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(780, time);
    padFilter.frequency.linearRampToValueAtTime(1050, time + duration * 0.45);
    padFilter.frequency.linearRampToValueAtTime(680, time + duration);

    const padEnv = this.context.createGain();
    const attack = Math.min(1.3, duration * 0.25);
    const releaseStart = Math.max(time + attack + 0.1, time + duration - 1.5);
    padEnv.gain.setValueAtTime(0.0001, time);
    padEnv.gain.linearRampToValueAtTime(perVoicePeak * freqs.length, time + attack);
    padEnv.gain.setValueAtTime(perVoicePeak * freqs.length, releaseStart);
    padEnv.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    padFilter.connect(padEnv);
    padEnv.connect(this.mixer.musicBus);
    padEnv.connect(this.mixer.musicReverbSend);

    const oscs: OscillatorNode[] = [];
    const nodes: AudioNode[] = [padFilter, padEnv];

    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      if (typeof f !== 'number') continue;
      const osc = this.context.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = i === 1 ? -4 : i === 2 ? 4 : 0;
      osc.connect(padFilter);
      oscs.push(osc);
      nodes.push(osc);
    }

    const leader = oscs[0];
    if (!leader) return;

    this.registerVoice(leader, oscs, nodes);
    for (const osc of oscs) {
      osc.start(time);
      osc.stop(time + duration + 0.05);
    }
  }

  private triggerHarmonicChime(freq: number, time: number, peak: number): void {
    const dur = 1.6;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(env);
    env.connect(this.mixer.musicReverbSend);
    env.connect(this.mixer.musicBus);

    const nodes: AudioNode[] = [osc, env];
    this.registerVoice(osc, [osc], nodes);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private registerVoice(
    leader: AudioScheduledSourceNode,
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[],
  ): void {
    for (const s of sources) this.activeSources.add(s);
    for (const n of nodes) this.activeNodes.add(n);

    leader.onended = () => {
      for (const s of sources) this.activeSources.delete(s);
      for (const n of nodes) {
        this.activeNodes.delete(n);
        try {
          n.disconnect();
        } catch {
          // Ignore already disconnected
        }
      }
    };
  }
}
