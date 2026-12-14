import type { AudioMixer } from './AudioMixer';
import type { SharedNoiseBuffers } from './NoiseBufferGenerator';
import {
  type CoinSoundType,
  type FishRarityAudio,
  type FootstepSurface,
  type MenuSoundType,
  type SplashIntensity,
  clamp01,
  clampRange,
} from './types';

export class SfxEngine {
  private readonly context: AudioContext;
  private readonly mixer: AudioMixer;
  private readonly buffers: SharedNoiseBuffers;

  private readonly activeSources = new Set<AudioScheduledSourceNode>();
  private readonly activeNodes = new Set<AudioNode>();
  private activeVoiceCount = 0;
  private readonly maxConcurrentVoices = 28;

  private reelAccumSec = 0;
  private dragAccumSec = 0;
  private tensionWarnAccumSec = 0;
  private disposed = false;

  constructor(context: AudioContext, mixer: AudioMixer, buffers: SharedNoiseBuffers) {
    this.context = context;
    this.mixer = mixer;
    this.buffers = buffers;
  }

  public getActiveNodeCount(): number {
    return this.activeNodes.size;
  }

  public getActiveVoiceCount(): number {
    return this.activeVoiceCount;
  }

  private canSpawnVoice(): boolean {
    return !this.disposed && this.context.state !== 'closed' && this.activeVoiceCount < this.maxConcurrentVoices;
  }

  private registerVoice(
    leader: AudioScheduledSourceNode,
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[],
  ): void {
    this.activeVoiceCount++;
    for (const s of sources) this.activeSources.add(s);
    for (const n of nodes) this.activeNodes.add(n);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoiceCount = Math.max(0, this.activeVoiceCount - 1);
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

    leader.onended = cleanup;
  }

  public playFootstep(surface: FootstepSurface = 'wood'): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const jitter = 0.9 + Math.random() * 0.2;

    if (surface === 'sand' || surface === 'grass') {
      const dur = surface === 'sand' ? 0.095 : 0.08;
      const noise = this.context.createBufferSource();
      noise.buffer = this.buffers.pink;

      const filter = this.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (surface === 'sand' ? 1400 : 1950) * jitter;
      filter.Q.value = surface === 'sand' ? 0.9 : 1.3;

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(surface === 'sand' ? 0.13 : 0.1, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.mixer.sfxBus);

      this.registerVoice(noise, [noise], [noise, filter, env]);
      noise.start(now, Math.random() * 0.5, dur + 0.02);
      return;
    }

    // Wood (harbor pier) or stone (breakwater)
    const dur = surface === 'wood' ? 0.075 : 0.055;
    const osc = this.context.createOscillator();
    osc.type = surface === 'wood' ? 'triangle' : 'sine';
    const baseFreq = (surface === 'wood' ? 165 : 290) * jitter;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + dur);

    const thudEnv = this.context.createGain();
    thudEnv.gain.setValueAtTime(0.0001, now);
    thudEnv.gain.linearRampToValueAtTime(surface === 'wood' ? 0.16 : 0.13, now + 0.005);
    thudEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const grit = this.context.createBufferSource();
    grit.buffer = this.buffers.pink;
    const gritFilter = this.context.createBiquadFilter();
    gritFilter.type = 'bandpass';
    gritFilter.frequency.value = surface === 'wood' ? 850 : 2100;
    gritFilter.Q.value = 1.2;

    const gritEnv = this.context.createGain();
    gritEnv.gain.setValueAtTime(0.0001, now);
    gritEnv.gain.linearRampToValueAtTime(0.06, now + 0.004);
    gritEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

    osc.connect(thudEnv);
    thudEnv.connect(this.mixer.sfxBus);
    grit.connect(gritFilter);
    gritFilter.connect(gritEnv);
    gritEnv.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc, grit], [osc, thudEnv, grit, gritFilter, gritEnv]);
    osc.start(now);
    osc.stop(now + dur + 0.02);
    grit.start(now, Math.random() * 0.5, 0.045);
  }

  public playLureCastWhoosh(power = 0.7): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const p = clamp01(power);
    const dur = 0.22 + p * 0.14;

    const noise = this.context.createBufferSource();
    noise.buffer = this.buffers.white;

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.1;
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1650 + p * 1200, now + dur * 0.42);
    filter.frequency.exponentialRampToValueAtTime(480, now + dur);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.16 + p * 0.14, now + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(noise, [noise], [noise, filter, env]);
    noise.start(now, 0, dur + 0.02);
  }

  public playWaterSplash(intensity: SplashIntensity | number = 'light'): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const heavy =
      typeof intensity === 'number' ? intensity >= 0.55 : intensity === 'heavy';
    const strength =
      typeof intensity === 'number' ? clampRange(intensity, 0.2, 1) : heavy ? 0.9 : 0.4;

    const dur = heavy ? 0.44 : 0.2;
    const noise = this.context.createBufferSource();
    noise.buffer = this.buffers.pink;

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = heavy ? 0.75 : 1.25;
    filter.frequency.setValueAtTime(heavy ? 1100 : 1650, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 360 : 620, now + dur);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.18 + strength * 0.18, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);
    env.connect(this.mixer.sfxReverbSend);

    // Bubble plop accent
    const bubble = this.context.createOscillator();
    bubble.type = 'sine';
    const bStart = heavy ? 320 : 540;
    bubble.frequency.setValueAtTime(bStart, now + 0.02);
    bubble.frequency.exponentialRampToValueAtTime(bStart * 2.1, now + 0.11);

    const bubbleEnv = this.context.createGain();
    bubbleEnv.gain.setValueAtTime(0.0001, now + 0.015);
    bubbleEnv.gain.linearRampToValueAtTime(0.09 + strength * 0.07, now + 0.035);
    bubbleEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    bubble.connect(bubbleEnv);
    bubbleEnv.connect(this.mixer.sfxBus);

    this.registerVoice(
      noise,
      [noise, bubble],
      [noise, filter, env, bubble, bubbleEnv],
    );

    noise.start(now, Math.random() * 0.4, dur + 0.02);
    bubble.start(now + 0.015);
    bubble.stop(now + 0.16);
  }

  public playReelClick(speed = 0.5): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const s = clamp01(speed);

    const osc = this.context.createOscillator();
    osc.type = 'triangle';
    const startFreq = 1350 + s * 650;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.48, now + 0.022);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065 + s * 0.045, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc], [osc, env]);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /**
   * Frame-update helper for continuous reeling clicks whose cadence scales with speed (0..1).
   */
  public updateReeling(isReeling: boolean, speed: number, dt: number): void {
    if (!isReeling || speed <= 0.03 || this.disposed) {
      this.reelAccumSec = 0;
      return;
    }
    const clampedSpeed = clamp01(speed);
    const clicksPerSec = 3.5 + clampedSpeed * 12.5;
    const interval = 1 / clicksPerSec;
    this.reelAccumSec += Math.max(0, dt);

    if (this.reelAccumSec >= interval) {
      this.reelAccumSec %= interval;
      this.playReelClick(clampedSpeed);
    }
  }

  /**
   * Tension-dependent spinning reel drag screech (0..1 tension).
   */
  public playDragScreech(tension = 0.7): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const t = clamp01(tension);
    const dur = 0.075 + t * 0.055;

    const osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    const baseFreq = 1350 + t * 1750;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * (0.94 + t * 0.14), now + dur);

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + t * 1900;
    filter.Q.value = 3.2;

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.05 + t * 0.08, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc], [osc, filter, env]);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  public updateDrag(tension: number, isLinePulling: boolean, dt: number): void {
    if (!isLinePulling || tension < 0.35 || this.disposed) {
      this.dragAccumSec = 0;
      return;
    }
    const t = clamp01(tension);
    const burstsPerSec = 5 + t * 13;
    const interval = 1 / burstsPerSec;
    this.dragAccumSec += Math.max(0, dt);

    if (this.dragAccumSec >= interval) {
      this.dragAccumSec %= interval;
      this.playDragScreech(t);
    }
  }

  public playFishBiteAlert(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    // Bright two-note marimba/bell alert + subtle bobber splash pop
    const notes = [880, 1318.51];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.085;
      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

      osc.connect(env);
      env.connect(this.mixer.sfxBus);
      env.connect(this.mixer.sfxReverbSend);

      this.registerVoice(osc, [osc], [osc, env]);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  public playHookSetThwack(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    const osc = this.context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);

    const oscEnv = this.context.createGain();
    oscEnv.gain.setValueAtTime(0.0001, now);
    oscEnv.gain.linearRampToValueAtTime(0.24, now + 0.006);
    oscEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    const snap = this.context.createBufferSource();
    snap.buffer = this.buffers.white;
    const snapFilter = this.context.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2200, now);
    snapFilter.frequency.exponentialRampToValueAtTime(800, now + 0.12);
    snapFilter.Q.value = 1.6;

    const snapEnv = this.context.createGain();
    snapEnv.gain.setValueAtTime(0.0001, now);
    snapEnv.gain.linearRampToValueAtTime(0.18, now + 0.005);
    snapEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(oscEnv);
    oscEnv.connect(this.mixer.sfxBus);
    snap.connect(snapFilter);
    snapFilter.connect(snapEnv);
    snapEnv.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc, snap], [osc, oscEnv, snap, snapFilter, snapEnv]);
    osc.start(now);
    osc.stop(now + 0.18);
    snap.start(now, 0, 0.13);
  }

  public playFishStruggleSplash(intensity = 0.7): void {
    if (!this.canSpawnVoice()) return;
    const s = clampRange(intensity, 0.25, 1.0);
    this.playWaterSplash(Math.max(0.55, s));

    // Add a quick secondary surface tail-thrash burst
    const now = this.context.currentTime || 0;
    const t0 = now + 0.11;
    const dur = 0.24;

    const thrash = this.context.createBufferSource();
    thrash.buffer = this.buffers.pink;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t0);
    filter.frequency.exponentialRampToValueAtTime(520, t0 + dur);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.14 * s, t0 + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    thrash.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(thrash, [thrash], [thrash, filter, env]);
    thrash.start(t0, Math.random() * 0.5, dur + 0.02);
  }

  public playLineSnapWarning(severity = 0.85): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const s = clamp01(severity);

    const osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    const freq = 920 + s * 680;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 1.08, now + 0.08);

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq * 1.15;
    filter.Q.value = 4.0;

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.08 + s * 0.06, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc], [osc, filter, env]);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public updateLineTensionWarning(tension: number, dt: number): void {
    if (tension < 0.82 || this.disposed) {
      this.tensionWarnAccumSec = 0;
      return;
    }
    const severity = clamp01((tension - 0.82) / 0.18);
    const interval = 0.42 - severity * 0.24; // 0.42s -> 0.18s pulse
    this.tensionWarnAccumSec += Math.max(0, dt);

    if (this.tensionWarnAccumSec >= interval) {
      this.tensionWarnAccumSec %= interval;
      this.playLineSnapWarning(severity);
    }
  }

  public playLineSnap(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    // Sharp snap crack
    const crack = this.context.createBufferSource();
    crack.buffer = this.buffers.white;
    const hp = this.context.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;

    const crackEnv = this.context.createGain();
    crackEnv.gain.setValueAtTime(0.0001, now);
    crackEnv.gain.linearRampToValueAtTime(0.28, now + 0.003);
    crackEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    // Descending broken-string twang
    const twang = this.context.createOscillator();
    twang.type = 'sawtooth';
    twang.frequency.setValueAtTime(760, now);
    twang.frequency.exponentialRampToValueAtTime(115, now + 0.26);

    const twangEnv = this.context.createGain();
    twangEnv.gain.setValueAtTime(0.0001, now);
    twangEnv.gain.linearRampToValueAtTime(0.16, now + 0.006);
    twangEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    crack.connect(hp);
    hp.connect(crackEnv);
    crackEnv.connect(this.mixer.sfxBus);

    twang.connect(twangEnv);
    twangEnv.connect(this.mixer.sfxBus);
    twangEnv.connect(this.mixer.sfxReverbSend);

    this.registerVoice(twang, [twang, crack], [crack, hp, crackEnv, twang, twangEnv]);
    crack.start(now, 0, 0.15);
    twang.start(now);
    twang.stop(now + 0.3);
  }

  public playCatchFanfare(rarity: FishRarityAudio = 'common'): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    // 100% original uplifting coastal Yo-pentatonic arpeggio
    const baseNotes =
      rarity === 'legendary'
        ? [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51] // D5 E5 G5 A5 B5 D6 E6
        : rarity === 'epic'
          ? [587.33, 659.25, 783.99, 880.0, 1174.66, 1318.51] // D5 E5 G5 A5 D6 E6
          : rarity === 'rare' || rarity === 'uncommon'
            ? [587.33, 783.99, 880.0, 1174.66] // D5 G5 A5 D6
            : [587.33, 783.99, 880.0]; // D5 G5 A5

    // Legendary catches open with a warm low taiko/ocean-drum boom & resolve with a shimmering chord
    if (rarity === 'legendary') {
      const drum = this.context.createOscillator();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(110, now);
      drum.frequency.exponentialRampToValueAtTime(46, now + 0.32);

      const drumEnv = this.context.createGain();
      drumEnv.gain.setValueAtTime(0.0001, now);
      drumEnv.gain.linearRampToValueAtTime(0.24, now + 0.012);
      drumEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      drum.connect(drumEnv);
      drumEnv.connect(this.mixer.sfxBus);
      drumEnv.connect(this.mixer.sfxReverbSend);
      this.registerVoice(drum, [drum], [drum, drumEnv]);
      drum.start(now);
      drum.stop(now + 0.45);
    }

    const stepSec = rarity === 'legendary' ? 0.078 : 0.085;
    baseNotes.forEach((freq, idx) => {
      const t0 = now + idx * stepSec;
      const isLast = idx === baseNotes.length - 1;
      const dur = isLast ? (rarity === 'legendary' ? 1.15 : 0.72) : 0.34;

      const osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);

      const shimmer = this.context.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(freq * 2, t0);

      const shimmerGain = this.context.createGain();
      shimmerGain.gain.value = rarity === 'legendary' ? 0.34 : 0.25;

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(isLast ? 0.19 : 0.14, t0 + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(env);
      env.connect(this.mixer.sfxBus);
      env.connect(this.mixer.sfxReverbSend);

      this.registerVoice(osc, [osc, shimmer], [osc, shimmer, shimmerGain, env]);
      osc.start(t0);
      shimmer.start(t0);
      osc.stop(t0 + dur + 0.03);
      shimmer.stop(t0 + dur + 0.03);
    });

    if (rarity === 'legendary') {
      const chordTime = now + (baseNotes.length - 1) * stepSec;
      const chordFreqs = [587.33, 880.0, 1174.66]; // D5 + A5 + D6 harmonic shimmer
      chordFreqs.forEach((f) => {
        if (!this.canSpawnVoice()) return;
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, chordTime);

        const env = this.context.createGain();
        env.gain.setValueAtTime(0.0001, chordTime);
        env.gain.linearRampToValueAtTime(0.075, chordTime + 0.04);
        env.gain.exponentialRampToValueAtTime(0.0001, chordTime + 1.25);

        osc.connect(env);
        env.connect(this.mixer.sfxBus);
        env.connect(this.mixer.sfxReverbSend);

        this.registerVoice(osc, [osc], [osc, env]);
        osc.start(chordTime);
        osc.stop(chordTime + 1.28);
      });
    }
  }

  public playQuestComplete(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const notes = [392.0, 493.88, 587.33, 783.99]; // G4 B4 D5 G5

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.08;
      const dur = idx === notes.length - 1 ? 0.55 : 0.24;

      const osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.13, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      env.connect(this.mixer.sfxBus);
      env.connect(this.mixer.sfxReverbSend);

      this.registerVoice(osc, [osc], [osc, env]);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  public playLevelUp(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const notes = [587.33, 880.0, 1174.66]; // D5 A5 D6

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.095;
      const dur = idx === notes.length - 1 ? 0.65 : 0.28;

      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.15, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      env.connect(this.mixer.sfxBus);
      env.connect(this.mixer.sfxReverbSend);

      this.registerVoice(osc, [osc], [osc, env]);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  public playNetScoop(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;
    const dur = 0.24;

    const noise = this.context.createBufferSource();
    noise.buffer = this.buffers.pink;

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.5);
    filter.frequency.exponentialRampToValueAtTime(480, now + dur);

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);
    env.connect(this.mixer.sfxReverbSend);

    this.registerVoice(noise, [noise], [noise, filter, env]);
    noise.start(now, Math.random() * 0.4, dur + 0.02);
  }

  public playGearSwap(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    [520, 780].forEach((freq, idx) => {
      const t0 = now + idx * 0.045;
      const osc = this.context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.04);

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.11, t0 + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);

      osc.connect(env);
      env.connect(this.mixer.sfxBus);

      this.registerVoice(osc, [osc], [osc, env]);
      osc.start(t0);
      osc.stop(t0 + 0.06);
    });
  }

  public playMapTravel(): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    // Gentle warm ferry horn / breeze chord transition
    const horn = this.context.createOscillator();
    horn.type = 'triangle';
    horn.frequency.setValueAtTime(220, now);
    horn.frequency.linearRampToValueAtTime(293.66, now + 0.28);

    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 880;

    const env = this.context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.12, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

    horn.connect(filter);
    filter.connect(env);
    env.connect(this.mixer.sfxBus);
    env.connect(this.mixer.sfxReverbSend);

    this.registerVoice(horn, [horn], [horn, filter, env]);
    horn.start(now);
    horn.stop(now + 0.55);
  }

  public playCoinSound(type: CoinSoundType = 'coin'): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    const sequence =
      type === 'sell'
        ? [1318.51, 1760.0, 2093.0]
        : type === 'buy'
          ? [987.77, 1318.51]
          : [1396.91, 2093.0];

    sequence.forEach((freq, idx) => {
      const t0 = now + idx * 0.06;
      const dur = idx === sequence.length - 1 ? 0.26 : 0.14;

      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const overtone = this.context.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.41, t0);

      const overGain = this.context.createGain();
      overGain.gain.value = 0.22;

      const env = this.context.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.13, t0 + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(this.mixer.sfxBus);
      env.connect(this.mixer.sfxReverbSend);

      this.registerVoice(osc, [osc, overtone], [osc, overtone, overGain, env]);
      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + dur + 0.02);
      overtone.stop(t0 + dur + 0.02);
    });
  }

  public playMenuSound(type: MenuSoundType = 'click'): void {
    if (!this.canSpawnVoice()) return;
    const now = this.context.currentTime || 0;

    const osc = this.context.createOscillator();
    const env = this.context.createGain();
    let dur = 0.05;

    switch (type) {
      case 'hover':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(860, now);
        dur = 0.025;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.04, now + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        break;
      case 'open':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
        dur = 0.11;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.11, now + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        break;
      case 'close':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(560, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
        dur = 0.095;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.1, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        break;
      case 'error':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(145, now + 0.12);
        dur = 0.14;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.14, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        break;
      case 'click':
      default:
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(460, now + 0.04);
        dur = 0.05;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.11, now + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        break;
    }

    osc.connect(env);
    env.connect(this.mixer.sfxBus);

    this.registerVoice(osc, [osc], [osc, env]);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    }
    this.activeSources.clear();

    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
    this.activeNodes.clear();
    this.activeVoiceCount = 0;
  }
}
