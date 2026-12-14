/**
 * Procedural noise & impulse-response buffer generators for Web Audio synthesis.
 * Buffers are generated mathematically in memory and cached per AudioContext so
 * SFX and ambient layers never re-allocate noise buffers on every trigger.
 */
export interface SharedNoiseBuffers {
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
  coastalReverbIR: AudioBuffer;
}

/**
 * Deterministic-friendly fast PRNG (Mulberry32) so buffer generation is consistent
 * and never depends on external files.
 */
function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWhiteNoiseBuffer(
  context: BaseAudioContext,
  durationSeconds = 3,
  seed = 0x51a701,
): AudioBuffer {
  const sampleRate = Math.max(8000, context.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSeconds));
  const buffer = context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const rand = createPrng(seed);

  for (let i = 0; i < length; i++) {
    data[i] = rand() * 2 - 1;
  }
  return buffer;
}

/**
 * Paul Kellet's refined pink-noise filter for natural ocean, wind, and rain spectra.
 */
export function createPinkNoiseBuffer(
  context: BaseAudioContext,
  durationSeconds = 4,
  seed = 0x91c402,
): AudioBuffer {
  const sampleRate = Math.max(8000, context.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSeconds));
  const buffer = context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const rand = createPrng(seed);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, sample));
  }
  return buffer;
}

/**
 * Warm low-frequency Brownian noise suitable for deep ocean swells and distant thunder/rumble.
 */
export function createBrownNoiseBuffer(
  context: BaseAudioContext,
  durationSeconds = 4,
  seed = 0x3b0f03,
): AudioBuffer {
  const sampleRate = Math.max(8000, context.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSeconds));
  const buffer = context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const rand = createPrng(seed);

  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = rand() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
  }
  return buffer;
}

/**
 * Generates a stereo coastal impulse response with gentle exponential decay and
 * progressive high-frequency air damping so seagulls, chimes, and koto notes sit
 * in a natural open-air space.
 */
export function createCoastalReverbIR(
  context: BaseAudioContext,
  durationSeconds = 1.9,
  decayRate = 2.6,
  seed = 0xc0a57a1,
): AudioBuffer {
  const sampleRate = Math.max(8000, context.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSeconds));
  const buffer = context.createBuffer(2, length, sampleRate);
  const rand = createPrng(seed);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decayRate);
      // Soft early-reflection fade-in over first ~8ms to avoid harsh pre-ringing
      const attack = Math.min(1, i / Math.max(1, sampleRate * 0.008));
      const white = rand() * 2 - 1;
      // Air absorption: progressively damp high frequencies toward the tail
      const alpha = 0.65 - 0.45 * t;
      lp = lp + alpha * (white - lp);
      data[i] = lp * env * attack * 0.65;
    }
  }
  return buffer;
}

export class NoiseBufferBank {
  private cached: SharedNoiseBuffers | null = null;

  public getBuffers(context: BaseAudioContext): SharedNoiseBuffers {
    if (!this.cached) {
      this.cached = {
        white: createWhiteNoiseBuffer(context),
        pink: createPinkNoiseBuffer(context),
        brown: createBrownNoiseBuffer(context),
        coastalReverbIR: createCoastalReverbIR(context),
      };
    }
    return this.cached;
  }

  public dispose(): void {
    this.cached = null;
  }
}
