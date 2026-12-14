import {
  GRAVITY_MPS2,
  clamp,
  type ActiveFishState,
  type FailReason,
  type FishAiBehaviorState,
  type FishingEnvironment,
  type FishingInput,
  type FishingWarnings,
  type IRng,
  type PlayerSkillBonuses,
  type TackleSetup,
} from './types';

export const LANDING_DISTANCE_M = 3.0;
export const LANDING_ESCAPE_DISTANCE_M = 4.6;
export const LANDING_STAMINA_RATIO = 0.25;

export interface FightStepMetrics {
  rodBend: number; // 0..1
  lineTension: number; // 0..1+ normalized to weakest link
  tensionKgf: number;
  weakestLinkKg: number;
  dragForceKgf: number;
  isLineSlack: boolean;
  warnings: FishingWarnings;
  readyToLand: boolean;
  failure: FailReason | null;
}

export interface FightMutableState {
  leaderIntegrity: number; // 0..100
  overTensionTimerSec: number;
  slackTimerSec: number;
  lineOutM: number;
  fightDurationSec: number;
  lateralSign: number;
}

export function createFightMutableState(
  initialDistanceM: number,
  tackle: TackleSetup
): FightMutableState {
  return {
    leaderIntegrity: tackle.leader ? clamp(tackle.leader.integrity, 1, 100) : 100,
    overTensionTimerSec: 0,
    slackTimerSec: 0,
    lineOutM: initialDistanceM,
    fightDurationSec: 0,
    lateralSign: 1,
  };
}

export function computeWeakestLink(
  tackle: TackleSetup,
  leaderIntegrity: number,
  skills: PlayerSkillBonuses
): {
  weakestLinkKg: number;
  mainStrengthKg: number;
  leaderStrengthKg: number;
  weakestPart: 'main' | 'leader';
  knotEfficiency: number;
} {
  const knotEfficiency = 0.9 + clamp(skills.equipmentKnowledge, 0, 100) * 0.0008;
  const mainStrengthKg =
    tackle.line.strengthKg * clamp(tackle.line.durability / 100, 0.15, 1.0) * knotEfficiency;
  const leaderStrengthKg = tackle.leader
    ? tackle.leader.strengthKg * clamp(leaderIntegrity / 100, 0.05, 1.0) * knotEfficiency
    : mainStrengthKg;

  if (tackle.leader && leaderStrengthKg < mainStrengthKg) {
    return {
      weakestLinkKg: leaderStrengthKg,
      mainStrengthKg,
      leaderStrengthKg,
      weakestPart: 'leader',
      knotEfficiency,
    };
  }
  return {
    weakestLinkKg: mainStrengthKg,
    mainStrengthKg,
    leaderStrengthKg,
    weakestPart: 'main',
    knotEfficiency,
  };
}

function pickNextAiBehavior(
  fish: ActiveFishState,
  env: FishingEnvironment,
  rng: IRng
): { state: FishAiBehaviorState; duration: number; lateralSign: number } {
  const r = rng.next();
  const staminaRatio = fish.stamina / Math.max(1, fish.maxStamina);
  const lateralSign = rng.next() < 0.5 ? -1 : 1;

  if (staminaRatio < 0.22 && r < 0.55) {
    return { state: 'rest', duration: 1.1 + rng.next() * 0.9, lateralSign };
  }

  switch (fish.species.fightStyle) {
    case 'seabass_jump':
      if (r < 0.32 && !fish.isAirborne && fish.distanceM > 3.5) {
        return { state: 'jump', duration: 0.9, lateralSign };
      }
      if (r < 0.6) return { state: 'headshake', duration: 1.0 + rng.next() * 0.7, lateralSign };
      if (r < 0.85) return { state: 'burst', duration: 1.1 + rng.next() * 0.8, lateralSign };
      return { state: 'rest', duration: 0.7 + rng.next() * 0.5, lateralSign };

    case 'chinu_dive':
      if (r < 0.45 && Math.abs(fish.position.y) < env.spotDepthM - 0.6) {
        return { state: 'dive', duration: 1.2 + rng.next() * 0.8, lateralSign };
      }
      if (r < 0.78) return { state: 'burst', duration: 0.9 + rng.next() * 0.7, lateralSign };
      return { state: 'headshake', duration: 0.9, lateralSign };

    case 'saba_speed':
      if (r < 0.58) return { state: 'lateral_run', duration: 1.3 + rng.next() * 1.0, lateralSign };
      if (r < 0.88) return { state: 'burst', duration: 1.0 + rng.next() * 0.6, lateralSign };
      return { state: 'circle', duration: 1.1, lateralSign };

    case 'sawara_slash':
      if (r < 0.45) return { state: 'burst', duration: 1.2 + rng.next() * 0.9, lateralSign };
      if (r < 0.78) return { state: 'headshake', duration: 1.1 + rng.next() * 0.6, lateralSign };
      return { state: 'lateral_run', duration: 1.2, lateralSign };

    case 'amberjack_power':
      if (r < 0.42) return { state: 'dive', duration: 1.5 + rng.next() * 1.0, lateralSign };
      if (r < 0.78) return { state: 'circle', duration: 1.6 + rng.next() * 1.0, lateralSign };
      return { state: 'burst', duration: 1.3 + rng.next() * 0.8, lateralSign };

    case 'tuna_endurance':
      if (r < 0.52) return { state: 'burst', duration: 1.8 + rng.next() * 1.4, lateralSign };
      if (r < 0.84) return { state: 'dive', duration: 1.6 + rng.next() * 1.1, lateralSign };
      return { state: 'circle', duration: 1.8, lateralSign };

    case 'bottom_hugger':
      if (r < 0.55) return { state: 'dive', duration: 1.4 + rng.next() * 0.9, lateralSign };
      if (r < 0.82) return { state: 'steady_pull', duration: 1.2, lateralSign };
      return { state: 'rest', duration: 1.0, lateralSign };

    case 'light_harbor':
    default:
      if (r < 0.45) return { state: 'lateral_run', duration: 0.9 + rng.next() * 0.6, lateralSign };
      if (r < 0.75) return { state: 'headshake', duration: 0.7 + rng.next() * 0.5, lateralSign };
      return { state: 'rest', duration: 0.7 + rng.next() * 0.5, lateralSign };
  }
}

function getAiForceMultiplier(state: FishAiBehaviorState): number {
  switch (state) {
    case 'burst':
      return 1.65;
    case 'dive':
      return 1.4;
    case 'lateral_run':
      return 1.32;
    case 'headshake':
      return 1.25;
    case 'jump':
      return 0.92;
    case 'circle':
      return 1.08;
    case 'steady_pull':
      return 0.95;
    case 'rest':
      return 0.42;
  }
}

/**
 * Fixed-timestep fish fight simulation: updates fish AI, movement, jump arc,
 * tension, drag slip, rod bend, leader abrasion, hook stability, and failure checks.
 */
export function stepFightPhysics(
  fish: ActiveFishState,
  fight: FightMutableState,
  tackle: TackleSetup,
  skills: PlayerSkillBonuses,
  env: FishingEnvironment,
  input: FishingInput,
  dt: number,
  rng: IRng
): FightStepMetrics {
  fight.fightDurationSec += dt;

  // Update AI behavior timer
  fish.aiTimer -= dt;
  if (fish.aiTimer <= 0) {
    const next = pickNextAiBehavior(fish, env, rng);
    fish.aiState = next.state;
    fish.aiTimer = next.duration;
    fight.lateralSign = next.lateralSign;

    if (next.state === 'jump' && !fish.isAirborne) {
      fish.isAirborne = true;
      fish.jumpHeightM = 0.05;
      fish.jumpVelocityY = 4.2 + clamp(fish.weightKg * 0.15, 0, 1.4);
    }
  }

  // Airborne jump physics
  if (fish.isAirborne) {
    fish.jumpVelocityY -= GRAVITY_MPS2 * dt;
    fish.jumpHeightM += fish.jumpVelocityY * dt;
    fish.headshakeIntensity = 0.85;
    if (fish.jumpHeightM <= 0) {
      fish.jumpHeightM = 0;
      fish.jumpVelocityY = 0;
      fish.isAirborne = false;
    }
  } else {
    fish.headshakeIntensity =
      fish.aiState === 'headshake' ? 0.75 + Math.sin(fight.fightDurationSec * 18) * 0.25 : 0.1;
  }

  // Fish propulsion force
  const avgWeight = Math.max(0.1, (fish.species.minWeightKg + fish.species.maxWeightKg) * 0.5);
  const weightScale = Math.pow(fish.weightKg / avgWeight, 0.72);
  const staminaRatio = clamp(fish.stamina / Math.max(1, fish.maxStamina), 0, 1);
  const fatigueFactor = 0.35 + 0.65 * staminaRatio;
  const aiMult = getAiForceMultiplier(fish.aiState);
  const fishPullKgf = fish.species.basePowerKg * weightScale * fatigueFactor * aiMult;

  // Player tackle forces
  const dragRatio = clamp(input.dragRatio, 0.05, 1.0);
  const dragForceKgf = tackle.reel.maxDragKg * dragRatio;
  const reelInput = clamp(input.reelInput, 0, 1);
  const rodLift = clamp(input.rodLift, 0, 1);

  const fightSkillFactor = 1 + clamp(skills.fighting, 0, 100) * 0.0025;
  const rodPumpBonusKgf = rodLift * tackle.rod.maxLoadKg * 0.22 * fightSkillFactor;
  const reelTensionAddKgf = reelInput * dragForceKgf * 0.24;

  // Nylon absorbs sudden headshake/jump shock slightly better than PE
  const shockDamping = tackle.line.material === 'nylon' ? 0.88 : 1.0;
  const headshakeSpike =
    fish.aiState === 'headshake' || fish.isAirborne
      ? (1 + 0.2 * Math.abs(Math.sin(fight.fightDurationSec * 16))) * shockDamping
      : 1.0;

  // Effective tension on line
  let tensionKgf: number;
  if (fish.isAirborne && reelInput < 0.2 && rodLift < 0.4) {
    // Jumping toward angler without keeping tension creates sudden slack!
    tensionKgf = Math.max(0.05, fishPullKgf * 0.14);
  } else if (fishPullKgf > dragForceKgf) {
    // Drag slips smoothly near drag limit plus slip spike
    const excess = fishPullKgf - dragForceKgf;
    tensionKgf = (dragForceKgf + excess * 0.18 + reelTensionAddKgf * 0.5) * headshakeSpike;
  } else {
    tensionKgf = (fishPullKgf + reelTensionAddKgf + rodPumpBonusKgf * 0.35) * headshakeSpike;
  }

  const linkInfo = computeWeakestLink(tackle, fight.leaderIntegrity, skills);
  const lineTension = tensionKgf / Math.max(0.1, linkInfo.weakestLinkKg);
  const rodBend = clamp(tensionKgf / Math.max(0.5, tackle.rod.maxLoadKg), 0, 1);

  // Horizontal & vertical movement
  const horizDist = Math.max(0.4, Math.hypot(fish.position.x, fish.position.z));
  const outX = fish.position.x / horizDist;
  const outZ = fish.position.z / horizDist;
  const perpX = -outZ;
  const perpZ = outX;

  let radialSpeed = 0; // + = swimming away, - = pulled toward angler
  if (fishPullKgf > dragForceKgf) {
    const netPullRatio = clamp((fishPullKgf - dragForceKgf) / Math.max(0.5, dragForceKgf), 0.05, 1.8);
    radialSpeed = fish.species.baseSpeedMps * 0.65 * netPullRatio;
  } else {
    const recoveryPower = reelInput * tackle.reel.retrieveRateMps * 1.1 + rodLift * 0.55;
    const resistance = clamp(fishPullKgf / Math.max(0.5, dragForceKgf + rodPumpBonusKgf), 0, 0.95);
    radialSpeed = -recoveryPower * (1 - resistance * 0.72);
  }

  let lateralSpeed = 0;
  if (fish.aiState === 'lateral_run' || fish.aiState === 'circle') {
    lateralSpeed = fight.lateralSign * fish.species.baseSpeedMps * 0.78 * fatigueFactor;
  } else if (fish.aiState === 'burst') {
    lateralSpeed = fight.lateralSign * fish.species.baseSpeedMps * 0.28 * fatigueFactor;
  }

  const vx = outX * radialSpeed + perpX * lateralSpeed;
  const vz = outZ * radialSpeed + perpZ * lateralSpeed;
  let vy = 0;
  if (fish.aiState === 'dive') {
    vy = -fish.species.baseSpeedMps * 0.45 * fatigueFactor;
  } else if (fish.aiState === 'jump') {
    vy = 1.2;
  } else if (rodLift > 0.5 && fishPullKgf <= dragForceKgf) {
    vy = 0.55 * rodLift;
  }

  fish.velocity = { x: vx, y: vy, z: vz };
  fish.position.x += vx * dt;
  fish.position.z = Math.max(0.8, fish.position.z + vz * dt);
  fish.position.y = clamp(fish.position.y + vy * dt, -env.spotDepthM, -0.1);
  fish.distanceM = Math.hypot(fish.position.x, fish.position.z);
  fish.headingRad = Math.atan2(vx, vz);

  fight.lineOutM = Math.max(fish.distanceM, Math.hypot(fish.position.x, fish.position.y, fish.position.z));

  // Drain fish stamina proportional to controlled tension + pumping
  const tensionWork = clamp(lineTension, 0.08, 1.1);
  const staminaBurnPerSec =
    (3.8 + tensionWork * 9.5 + rodLift * 2.4) *
    (fish.aiState === 'rest' ? 0.35 : fish.aiState === 'burst' ? 1.45 : 1.0) *
    fightSkillFactor;
  fish.stamina = Math.max(0, fish.stamina - staminaBurnPerSec * dt);

  // Leader abrasion (Sawara teeth, rocky bottom Chinu/Kasago)
  if (tackle.leader && fish.species.leaderAbrasionFactor > 0) {
    const materialResist =
      tackle.leader.material === 'fluoro' ? 0.45 : tackle.leader.material === 'nylon' ? 1.0 : 1.35;
    const rockyBonus = env.isRockyBottom && Math.abs(fish.position.y) >= env.spotDepthM * 0.75 ? 1.35 : 1.0;
    const activeFactor =
      fish.aiState === 'headshake' || fish.aiState === 'burst' || fish.aiState === 'dive' ? 1.45 : 0.65;
    const abrasionPerSec =
      fish.species.leaderAbrasionFactor *
      materialResist *
      rockyBonus *
      activeFactor *
      (0.4 + clamp(lineTension, 0, 1)) *
      2.4;
    fight.leaderIntegrity = Math.max(0, fight.leaderIntegrity - abrasionPerSec * dt);
  }

  // Slack line & hook stability
  const isLineSlack = lineTension < 0.12;
  if (isLineSlack) {
    fight.slackTimerSec += dt;
    const slackDrain = (fish.isAirborne || fish.aiState === 'headshake' ? 30 : 16) * dt;
    fish.hookStability = Math.max(0, fish.hookStability - slackDrain);
  } else {
    fight.slackTimerSec = 0;
    if (lineTension > 0.9 && (fish.aiState === 'headshake' || fish.isAirborne)) {
      fish.hookStability = Math.max(0, fish.hookStability - 12 * dt);
    } else if (lineTension >= 0.2 && lineTension <= 0.75) {
      fish.hookStability = Math.min(100, fish.hookStability + 1.8 * dt);
    }
  }

  // Over-tension snap timer (small shock tolerance buffer 0.15s)
  if (lineTension >= 1.0) {
    fight.overTensionTimerSec += dt;
  } else {
    fight.overTensionTimerSec = Math.max(0, fight.overTensionTimerSec - dt * 2.5);
  }

  // Failure checks
  let failure: FailReason | null = null;
  if (fight.leaderIntegrity <= 0) {
    failure = 'leader_break';
  } else if (fight.overTensionTimerSec >= 0.15) {
    failure = linkInfo.weakestPart === 'leader' ? 'leader_break' : 'line_snap';
  } else if (fish.hookStability <= 0) {
    failure = 'hook_slip';
  } else if (fight.lineOutM >= tackle.reel.spoolCapacityM) {
    failure = 'spool_empty';
  }

  const remainingSpoolM = Math.max(0, tackle.reel.spoolCapacityM - fight.lineOutM);
  const readyToLand =
    failure === null &&
    fish.distanceM <= LANDING_DISTANCE_M &&
    (fish.stamina <= fish.maxStamina * LANDING_STAMINA_RATIO ||
      (fish.weightKg < 0.8 && fish.distanceM <= 2.2));

  const warnings: FishingWarnings = {
    lineTension: lineTension >= 0.73,
    lineTensionSeverity: clamp((lineTension - 0.73) / 0.27, 0, 1),
    leaderDamage: tackle.leader !== null && fight.leaderIntegrity <= 55,
    leaderDamageSeverity:
      tackle.leader !== null ? clamp((55 - fight.leaderIntegrity) / 55, 0, 1) : 0,
    hookSlip: fish.hookStability <= 32 || fight.slackTimerSec >= 0.55,
    hookSlipSeverity: clamp(
      Math.max((32 - fish.hookStability) / 32, (fight.slackTimerSec - 0.35) / 1.0),
      0,
      1
    ),
    spoolLow: remainingSpoolM <= 15,
    netNeeded: readyToLand && fish.requiresNet,
  };

  return {
    rodBend,
    lineTension,
    tensionKgf,
    weakestLinkKg: linkInfo.weakestLinkKg,
    dragForceKgf,
    isLineSlack,
    warnings,
    readyToLand,
    failure,
  };
}
