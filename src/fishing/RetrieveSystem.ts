import {
  clamp,
  type DepthLayer,
  type FishingEnvironment,
  type FishingInput,
  type LureProfile,
  type ReelProfile,
  type RetrieveTechnique,
  type Vec3,
} from './types';

export interface RetrieveState {
  position: Vec3;
  velocity: Vec3;
  activeTechnique: RetrieveTechnique;
  actionIntensity: number; // 0..1
  reelDurationSec: number;
  pauseDurationSec: number;
  recentTwitchTimerSec: number;
  recentJerkTimerSec: number;
  sawStopAndGoCycle: boolean;
  twitchPhase: number;
}

export const RETRIEVE_END_DISTANCE_M = 1.2;

export function createInitialRetrieveState(landingPos: Vec3): RetrieveState {
  return {
    position: { x: landingPos.x, y: -0.05, z: landingPos.z },
    velocity: { x: 0, y: 0, z: 0 },
    activeTechnique: 'sink',
    actionIntensity: 0.15,
    reelDurationSec: 0,
    pauseDurationSec: 0,
    recentTwitchTimerSec: 0,
    recentJerkTimerSec: 0,
    sawStopAndGoCycle: false,
    twitchPhase: 0,
  };
}

export function classifyDepthLayer(depthM: number, spotDepthM: number): DepthLayer {
  const safeSpot = Math.max(2, spotDepthM);
  if (depthM <= 1.2) return 'surface';
  if (depthM <= safeSpot * 0.55) return 'mid';
  if (depthM <= safeSpot * 0.85) return 'deep';
  return 'bottom';
}

export interface RetrieveStepOutput {
  technique: RetrieveTechnique;
  reachedShore: boolean;
  isActivelyWorking: boolean;
  depthM: number;
  depthLayer: DepthLayer;
}

/**
 * Integrates lure position underwater and classifies the player's retrieve technique.
 */
export function stepRetrieve(
  state: RetrieveState,
  input: FishingInput,
  lure: LureProfile,
  reel: ReelProfile,
  env: FishingEnvironment,
  dt: number
): RetrieveStepOutput {
  const reelInput = clamp(input.reelInput, 0, 1);
  const rodLift = clamp(input.rodLift, 0, 1);

  if (state.recentTwitchTimerSec > 0) {
    state.recentTwitchTimerSec = Math.max(0, state.recentTwitchTimerSec - dt);
  }
  if (state.recentJerkTimerSec > 0) {
    state.recentJerkTimerSec = Math.max(0, state.recentJerkTimerSec - dt);
  }

  if (input.rodAction === 'twitch') {
    state.recentTwitchTimerSec = 0.75;
    state.twitchPhase += Math.PI * 0.85;
  } else if (input.rodAction === 'jerk') {
    state.recentJerkTimerSec = 0.9;
  }

  // Track reel vs pause timing for Stop & Go detection
  if (reelInput >= 0.18) {
    if (state.pauseDurationSec >= 0.35 && state.pauseDurationSec <= 3.0) {
      state.sawStopAndGoCycle = true;
    }
    state.reelDurationSec += dt;
    state.pauseDurationSec = 0;
  } else {
    state.pauseDurationSec += dt;
    if (state.pauseDurationSec > 3.2) {
      state.sawStopAndGoCycle = false;
      state.reelDurationSec = 0;
    }
  }

  // Classify retrieve technique
  let technique: RetrieveTechnique = 'sink';
  if (state.recentJerkTimerSec > 0) {
    technique = 'jigging';
  } else if (state.recentTwitchTimerSec > 0) {
    technique = 'twitching';
  } else if (rodLift >= 0.55 && reelInput < 0.3) {
    technique = 'rod_lift';
  } else if (reelInput < 0.08) {
    technique = state.sawStopAndGoCycle && state.pauseDurationSec <= 2.2 ? 'stop_and_go' : 'sink';
  } else if (state.sawStopAndGoCycle && state.reelDurationSec <= 2.2) {
    technique = 'stop_and_go';
  } else if (reelInput < 0.35) {
    technique = 'slow';
  } else if (reelInput < 0.68) {
    technique = 'steady';
  } else {
    technique = 'fast';
  }

  state.activeTechnique = technique;

  // Horizontal pull toward angler (0, 0, 0)
  const horizDist = Math.hypot(state.position.x, state.position.z);
  const dirX = horizDist > 0.001 ? -state.position.x / horizDist : 0;
  const dirZ = horizDist > 0.001 ? -state.position.z / horizDist : -1;

  const pullSpeed =
    reelInput * reel.retrieveRateMps +
    (input.rodAction === 'jerk' ? 1.8 : input.rodAction === 'twitch' ? 0.7 : 0) +
    rodLift * 0.45;

  let vx = dirX * pullSpeed;
  let vz = dirZ * pullSpeed;

  // Lateral darting during twitching
  if (technique === 'twitching') {
    const perpX = -dirZ;
    const perpZ = dirX;
    const dart = Math.sin(state.twitchPhase) * 0.85;
    vx += perpX * dart;
    vz += perpZ * dart;
  }

  // Vertical motion (y <= 0 is underwater)
  const currentDepth = Math.max(0, -state.position.y);
  let vy = 0;
  if (input.rodAction === 'jerk') {
    vy = 1.65;
  } else if (rodLift >= 0.55) {
    vy = 0.75 * rodLift;
  } else if (reelInput >= 0.1) {
    // Move smoothly toward lure targetDepthM modified by reel speed (faster reel runs shallower)
    const speedShallowFactor = clamp(1 - (reelInput - 0.4) * 0.45, 0.5, 1.25);
    const desiredDepth = clamp(lure.targetDepthM * speedShallowFactor, 0.05, env.spotDepthM);
    const depthDiff = desiredDepth - currentDepth;
    vy = -clamp(depthDiff * 1.4, -lure.sinkRateMps, 1.2);
  } else {
    // Free sink (popper/floating lures with sinkRate === 0 stay at surface)
    vy = lure.sinkRateMps > 0 ? -lure.sinkRateMps : 0.35;
  }

  state.velocity = { x: vx, y: vy, z: vz };
  state.position.x += vx * dt;
  state.position.y = clamp(state.position.y + vy * dt, -env.spotDepthM, -0.02);
  state.position.z += vz * dt;

  // Compute action intensity for bite model
  const speedNorm = clamp(pullSpeed / Math.max(1, reel.retrieveRateMps), 0, 1);
  if (technique === 'jigging' || technique === 'twitching') {
    state.actionIntensity = 0.9;
  } else if (technique === 'stop_and_go') {
    state.actionIntensity = 0.82;
  } else if (technique === 'sink') {
    state.actionIntensity = lure.sinkRateMps > 0 ? 0.35 : 0.25;
  } else {
    state.actionIntensity = clamp(0.35 + speedNorm * 0.55, 0.25, 0.95);
  }

  const newDist = Math.hypot(state.position.x, state.position.z);
  const newDepth = Math.max(0, -state.position.y);
  const reachedShore = newDist <= RETRIEVE_END_DISTANCE_M || state.position.z <= 0.6;
  const isActivelyWorking =
    technique !== 'sink' || (lure.sinkRateMps > 0 && newDepth < env.spotDepthM - 0.05);

  return {
    technique,
    reachedShore,
    isActivelyWorking,
    depthM: newDepth,
    depthLayer: classifyDepthLayer(newDepth, env.spotDepthM),
  };
}
