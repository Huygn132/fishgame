import type { GameEventMap, GameEventName } from '../core/GameEvents';
import {
  computeHookWindowSec,
  createFishInterest,
  rollFishInterest,
  spawnHookedFish,
  stepFishInterest,
  type FishInterestState,
} from './BiteModel';
import {
  DEFAULT_LAUNCH_ELEVATION_RAD,
  MIN_CAST_CHARGE,
  createCastFlight,
  stepCastFlight,
  type CastFlightState,
  type CastLaunchParams,
} from './CastingPhysics';
import {
  LANDING_ESCAPE_DISTANCE_M,
  computeWeakestLink,
  createFightMutableState,
  stepFightPhysics,
  type FightMutableState,
} from './FightPhysics';
import { FishingStateMachine, type TransitionResult } from './FishingStateMachine';
import {
  classifyDepthLayer,
  createInitialRetrieveState,
  stepRetrieve,
  type RetrieveState,
} from './RetrieveSystem';
import {
  FIXED_DT,
  clamp,
  createSeededRng,
  type ActiveFishState,
  type CatchResult,
  type FishSpeciesProfile,
  type FishingEnvironment,
  type FishingInput,
  type FishingPhase,
  type FishingTelemetry,
  type FishingWarnings,
  type IRng,
  type PlayerSkillBonuses,
  type TackleSetup,
} from './types';

export interface FishingEventEmitter {
  emit<K extends GameEventName>(event: K, payload: GameEventMap[K]): void;
}

export interface FishingSimulationConfig {
  tackle: TackleSetup;
  environment: FishingEnvironment;
  speciesPool: readonly FishSpeciesProfile[];
  skills?: PlayerSkillBonuses;
  rng?: IRng;
  eventBus?: FishingEventEmitter;
  nowMs?: () => number;
}

export interface HookSetResult {
  ok: boolean;
  quality?: 'perfect' | 'good';
  reason?: string;
}

export interface LandAttemptResult {
  ok: boolean;
  catchResult?: CatchResult;
  reason?: string;
}

const DEFAULT_SKILLS: PlayerSkillBonuses = {
  fishing: 0,
  casting: 0,
  fighting: 0,
  equipmentKnowledge: 0,
};

const EMPTY_WARNINGS: FishingWarnings = {
  lineTension: false,
  lineTensionSeverity: 0,
  leaderDamage: false,
  leaderDamageSeverity: 0,
  hookSlip: false,
  hookSlipSeverity: 0,
  spoolLow: false,
  netNeeded: false,
};

const HOOKSET_SETTLE_SEC = 0.35;
const CAST_CHARGE_RATE = 1 / 1.4; // 1.4s to full charge
const BITE_EVAL_INTERVAL_SEC = 0.25;
const LANDING_TIMEOUT_SEC = 6.5;

export interface TackleValidationResult {
  ok: boolean;
  reason?:
    | 'MISSING_ROD'
    | 'MISSING_REEL'
    | 'MISSING_LINE'
    | 'MISSING_LURE'
    | 'BROKEN_TACKLE';
}

export function validateTackleSetup(tackle: Partial<TackleSetup> | null | undefined): TackleValidationResult {
  if (!tackle || !tackle.rod) return { ok: false, reason: 'MISSING_ROD' };
  if (!tackle.reel) return { ok: false, reason: 'MISSING_REEL' };
  if (!tackle.line) return { ok: false, reason: 'MISSING_LINE' };
  if (!tackle.lure) return { ok: false, reason: 'MISSING_LURE' };
  if (tackle.rod.durability <= 0 || tackle.reel.durability <= 0 || tackle.line.durability <= 0) {
    return { ok: false, reason: 'BROKEN_TACKLE' };
  }
  return { ok: true };
}

export class FishingSimulation {
  private readonly fsm = new FishingStateMachine();
  private tackle: TackleSetup;
  private env: FishingEnvironment;
  private speciesPool: readonly FishSpeciesProfile[];
  private skills: PlayerSkillBonuses;
  private rng: IRng;
  private eventBus?: FishingEventEmitter;
  private nowMs: () => number;

  private accumulatorSec = 0;
  private castCharge = 0;
  private aimYawRad = 0;
  private launchElevationRad = DEFAULT_LAUNCH_ELEVATION_RAD;

  private castFlight: CastFlightState | null = null;
  private retrieveState: RetrieveState | null = null;
  private splashIntensity = 0;
  private activeWorkTimeSec = 0;
  private biteEvalTimerSec = 0;

  private interestState: FishInterestState | null = null;
  private pendingBiteSpecies: FishSpeciesProfile | null = null;
  private hookWindowDurationSec = 1.2;
  private hookQuality: 'perfect' | 'good' = 'good';

  private activeFish: ActiveFishState | null = null;
  private fightState: FightMutableState | null = null;

  private lastRodBend = 0;
  private lastLineTension = 0;
  private lastTensionKgf = 0;
  private lastDragRatio = 0.5;
  private lastDragForceKgf = 0;
  private lastIsLineSlack = false;
  private lastWarnings: FishingWarnings = { ...EMPTY_WARNINGS };

  private catchCounter = 0;

  constructor(config: FishingSimulationConfig) {
    this.tackle = config.tackle;
    this.env = config.environment;
    this.speciesPool = config.speciesPool;
    this.skills = config.skills ?? { ...DEFAULT_SKILLS };
    this.rng = config.rng ?? createSeededRng(Date.now());
    this.eventBus = config.eventBus;
    this.nowMs = config.nowMs ?? (() => Date.now());

    this.fsm.onPhaseChange((from, to, reason) => {
      this.eventBus?.emit('fishing:stateChanged', { from, to, reason });
      if (to === 'Failed' && this.fsm.lastFailure) {
        this.eventBus?.emit('fishing:failed', { reason: this.fsm.lastFailure.reason });
      }
    });
  }

  get phase(): FishingPhase {
    return this.fsm.phase;
  }

  get isSwapGearBlocked(): boolean {
    return this.fsm.phase !== 'Idle';
  }

  tryUpdateTackle(tackle: TackleSetup): { ok: boolean; reason?: string } {
    if (this.isSwapGearBlocked) {
      return { ok: false, reason: 'SWAP_BLOCKED_ACTIVE_FISHING' };
    }
    const validation = validateTackleSetup(tackle);
    if (!validation.ok) {
      return { ok: false, reason: validation.reason };
    }
    this.tackle = tackle;
    return { ok: true };
  }

  updateTackle(tackle: TackleSetup): void {
    this.tackle = tackle;
  }

  updateEnvironment(env: FishingEnvironment): void {
    this.env = env;
  }

  updateSkills(skills: PlayerSkillBonuses): void {
    this.skills = skills;
  }

  setSpeciesPool(pool: readonly FishSpeciesProfile[]): void {
    this.speciesPool = pool;
  }

  /**
   * Begins preparing a cast from Idle. Validates tackle completeness & durability.
   */
  startPrepare(aimYawRad = 0, launchElevationRad = DEFAULT_LAUNCH_ELEVATION_RAD): TransitionResult {
    const validation = validateTackleSetup(this.tackle);
    if (!validation.ok) {
      return {
        ok: false,
        from: this.fsm.phase,
        to: 'Preparing',
        reason: validation.reason,
      };
    }
    const res = this.fsm.transition('Preparing', 'start_prepare');
    if (res.ok) {
      this.castCharge = 0;
      this.aimYawRad = clamp(aimYawRad, -Math.PI / 3, Math.PI / 3);
      this.launchElevationRad = clamp(launchElevationRad, 0.35, 0.96);
    }
    return res;
  }

  /**
   * Releases the charged cast. If charge is below minimum, cancels cleanly to Idle.
   */
  releaseCast(overrideParams?: Partial<CastLaunchParams>): TransitionResult {
    if (this.fsm.phase !== 'Preparing') {
      return {
        ok: false,
        from: this.fsm.phase,
        to: 'Casting',
        reason: `INVALID_PHASE: cannot releaseCast from ${this.fsm.phase}`,
      };
    }

    const charge = overrideParams?.charge ?? this.castCharge;
    if (charge < MIN_CAST_CHARGE) {
      this.castCharge = 0;
      return this.fsm.transition('Idle', 'insufficient_charge');
    }

    const yaw = overrideParams?.aimYawRad ?? this.aimYawRad;
    const elev = overrideParams?.launchElevationRad ?? this.launchElevationRad;
    this.aimYawRad = clamp(yaw, -Math.PI / 3, Math.PI / 3);
    this.launchElevationRad = clamp(elev, 0.35, 0.96);

    this.castFlight = createCastFlight(this.tackle, this.skills, this.env, {
      charge,
      aimYawRad: this.aimYawRad,
      launchElevationRad: this.launchElevationRad,
    });
    this.splashIntensity = 0;
    this.activeWorkTimeSec = 0;
    this.biteEvalTimerSec = 0;
    this.interestState = null;
    this.pendingBiteSpecies = null;
    this.activeFish = null;
    this.fightState = null;

    return this.fsm.transition('Casting', 'cast_released');
  }

  /**
   * Cancels preparing or reels in / cuts line depending on phase.
   */
  cancelOrRetrieveOut(): TransitionResult {
    const p = this.fsm.phase;
    if (p === 'Preparing') {
      this.castCharge = 0;
      return this.fsm.transition('Idle', 'cancelled_prepare');
    }
    if (p === 'LureInWater' || p === 'Retrieving') {
      this.clearActiveWaterState();
      return this.fsm.transition('Idle', 'retrieved_out');
    }
    if (
      p === 'Casting' ||
      p === 'FishInterested' ||
      p === 'FishBite' ||
      p === 'HookSet' ||
      p === 'FishFighting' ||
      p === 'LandingFish'
    ) {
      const spId = this.activeFish?.species.id ?? this.pendingBiteSpecies?.id;
      this.clearActiveWaterState();
      return this.fsm.fail('cancelled', spId);
    }
    return {
      ok: false,
      from: p,
      to: 'Idle',
      reason: `CANNOT_CANCEL_FROM_${p}`,
    };
  }

  /**
   * Player hook-set command. Succeeds only during FishBite within hook window.
   * Pressing during Retrieving or FishInterested triggers clear `too_early` failure feedback.
   */
  triggerHookSet(): HookSetResult {
    const p = this.fsm.phase;
    if (p === 'Retrieving' || p === 'FishInterested') {
      const spId = this.interestState?.species.id;
      this.clearActiveWaterState();
      this.fsm.fail('too_early', spId);
      return { ok: false, reason: 'too_early' };
    }

    if (p !== 'FishBite' || !this.pendingBiteSpecies || !this.retrieveState) {
      return { ok: false, reason: `INVALID_STATE: ${p}` };
    }

    const ratio = this.fsm.phaseElapsedSec / Math.max(0.1, this.hookWindowDurationSec);
    if (ratio > 1) {
      const spId = this.pendingBiteSpecies.id;
      this.clearActiveWaterState();
      this.fsm.fail('too_late', spId);
      return { ok: false, reason: 'too_late' };
    }

    const quality: 'perfect' | 'good' = ratio >= 0.18 && ratio <= 0.78 ? 'perfect' : 'good';
    this.hookQuality = quality;

    const fish = spawnHookedFish(
      this.pendingBiteSpecies,
      this.retrieveState.position,
      this.skills,
      this.rng
    );
    if (quality === 'perfect') {
      fish.hookStability = 96;
      fish.stamina *= 0.92;
    } else {
      fish.hookStability = 78;
    }

    this.activeFish = fish;
    this.fightState = createFightMutableState(fish.distanceM, this.tackle);
    this.interestState = null;
    this.pendingBiteSpecies = null;

    this.fsm.transition('HookSet', quality);
    return { ok: true, quality };
  }

  /**
   * Player attempts to land the fish once in LandingFish phase.
   */
  attemptLand(useNet: boolean): LandAttemptResult {
    if (this.fsm.phase !== 'LandingFish' || !this.activeFish || !this.fightState) {
      return {
        ok: false,
        reason: `OUT_OF_STATE_LANDING: ${this.fsm.phase}`,
      };
    }

    const fish = this.activeFish;
    if (fish.requiresNet && (!useNet || !this.tackle.hasLandingNet)) {
      this.fsm.fail('net_required', fish.species.id);
      return { ok: false, reason: 'net_required' };
    }

    this.catchCounter += 1;
    const result: CatchResult = {
      catchId: `catch_${this.nowMs()}_${this.catchCounter}`,
      verified: true,
      speciesId: fish.species.id,
      speciesNameVi: fish.species.nameVi,
      rarity: fish.species.rarity,
      weightKg: fish.weightKg,
      lengthCm: fish.lengthCm,
      quality: fish.quality,
      locationId: this.env.locationId,
      spotId: this.env.spotId,
      lureId: this.tackle.lure.id,
      fightDurationSec: Number(this.fightState.fightDurationSec.toFixed(2)),
      hookQuality: this.hookQuality,
      caughtAtMs: this.nowMs(),
    };

    const res = this.fsm.completeCatch(result);
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }

    this.eventBus?.emit('fishing:caught', {
      speciesId: result.speciesId,
      lengthCm: result.lengthCm,
      weightKg: result.weightKg,
      isNewRecord: false,
    });

    return { ok: true, catchResult: result };
  }

  /**
   * Single-use catch claim guard for RPG inventory/economy.
   */
  claimCatchResult(): CatchResult | null {
    return this.fsm.claimCatchResult();
  }

  /**
   * Resets from Success or Failed back to Idle after player acknowledges result.
   */
  acknowledgeResult(): TransitionResult {
    if (this.fsm.phase !== 'Success' && this.fsm.phase !== 'Failed') {
      return {
        ok: false,
        from: this.fsm.phase,
        to: 'Idle',
        reason: `NOT_RESULT_PHASE: ${this.fsm.phase}`,
      };
    }
    this.clearActiveWaterState();
    return this.fsm.transition('Idle', 'acknowledged');
  }

  /**
   * Advances simulation using fixed timestep accumulator (`FIXED_DT = 1/60s`).
   */
  step(dtSec: number, input: FishingInput): void {
    const safeDt = clamp(dtSec, 0, 0.25);
    this.accumulatorSec += safeDt;
    while (this.accumulatorSec >= FIXED_DT) {
      this.stepFixed(input, FIXED_DT);
      this.accumulatorSec -= FIXED_DT;
    }
  }

  /**
   * Executes one fixed-timestep tick (useful for deterministic headless unit tests).
   */
  stepFixed(input: FishingInput, dt = FIXED_DT): void {
    this.fsm.tickTimer(dt);
    this.lastDragRatio = clamp(input.dragRatio, 0.05, 1.0);
    this.lastDragForceKgf = this.tackle.reel.maxDragKg * this.lastDragRatio;

    switch (this.fsm.phase) {
      case 'Idle':
      case 'Success':
      case 'Failed':
        this.resetTransientTelemetry();
        break;

      case 'Preparing':
        this.castCharge = clamp(this.castCharge + CAST_CHARGE_RATE * dt, 0, 1);
        if (input.aimYawRad !== undefined) {
          this.aimYawRad = clamp(input.aimYawRad, -Math.PI / 3, Math.PI / 3);
        }
        if (input.launchElevationRad !== undefined) {
          this.launchElevationRad = clamp(input.launchElevationRad, 0.35, 0.96);
        }
        this.lastRodBend = this.castCharge * 0.35;
        break;

      case 'Casting':
        this.stepCasting(dt);
        break;

      case 'LureInWater':
      case 'Retrieving':
        this.stepWaterAndBiteEval(input, dt);
        break;

      case 'FishInterested':
        this.stepInterest(input, dt);
        break;

      case 'FishBite':
        this.stepBiteWindow();
        break;

      case 'HookSet':
        this.stepHookSet();
        break;

      case 'FishFighting':
        this.stepFight(input, dt);
        break;

      case 'LandingFish':
        this.stepLanding(input, dt);
        break;
    }
  }

  private stepCasting(dt: number): void {
    if (!this.castFlight) {
      this.fsm.fail('out_of_bounds');
      return;
    }
    const impact = stepCastFlight(this.castFlight, this.tackle.lure, this.env, dt);
    if (!impact) return;

    this.splashIntensity = impact.splashIntensity;
    if (!impact.landedInWater) {
      this.castFlight = null;
      this.fsm.fail('out_of_bounds');
      return;
    }

    this.eventBus?.emit('fishing:cast', {
      distanceM: impact.distanceM,
      angleDeg: (this.aimYawRad * 180) / Math.PI,
    });
    this.retrieveState = createInitialRetrieveState(impact.position);
    this.castFlight = null;
    this.fsm.transition('LureInWater', 'water_impact');
  }

  private stepWaterAndBiteEval(input: FishingInput, dt: number): void {
    if (!this.retrieveState) {
      this.fsm.transition('Idle', 'missing_lure_state');
      return;
    }

    const out = stepRetrieve(
      this.retrieveState,
      input,
      this.tackle.lure,
      this.tackle.reel,
      this.env,
      dt
    );

    if (out.reachedShore) {
      this.clearActiveWaterState();
      this.fsm.transition('Idle', 'lure_retrieved_to_shore');
      return;
    }

    const shouldBeRetrieving =
      out.technique !== 'sink' || input.reelInput >= 0.08 || input.rodAction !== 'none';
    if (this.fsm.phase === 'LureInWater' && shouldBeRetrieving) {
      this.fsm.transition('Retrieving', out.technique);
    } else if (this.fsm.phase === 'Retrieving' && !shouldBeRetrieving) {
      this.fsm.transition('LureInWater', 'paused_sink');
    }

    this.lastRodBend = clamp(input.reelInput * 0.14 + input.rodLift * 0.25, 0, 0.45);
    this.lastLineTension = clamp(0.06 + input.reelInput * 0.08, 0.04, 0.2);

    if (out.isActivelyWorking) {
      this.activeWorkTimeSec += dt;
    }

    this.biteEvalTimerSec += dt;
    if (this.biteEvalTimerSec >= BITE_EVAL_INTERVAL_SEC) {
      const evalDt = this.biteEvalTimerSec;
      this.biteEvalTimerSec = 0;

      const selected = rollFishInterest(
        {
          speciesPool: this.speciesPool,
          env: this.env,
          lure: this.tackle.lure,
          depthM: out.depthM,
          depthLayer: out.depthLayer,
          technique: out.technique,
          actionIntensity: this.retrieveState.actionIntensity,
          skills: this.skills,
          activeWorkTimeSec: this.activeWorkTimeSec,
          isActivelyWorking: out.isActivelyWorking,
        },
        evalDt,
        this.rng
      );

      if (selected) {
        this.interestState = createFishInterest(selected, this.retrieveState.position, this.rng);
        this.fsm.transition('FishInterested', selected.id);
      }
    }
  }

  private stepInterest(input: FishingInput, dt: number): void {
    if (!this.retrieveState || !this.interestState) {
      this.fsm.transition('LureInWater', 'interest_reset');
      return;
    }

    const out = stepRetrieve(
      this.retrieveState,
      input,
      this.tackle.lure,
      this.tackle.reel,
      this.env,
      dt
    );
    if (out.reachedShore) {
      this.clearActiveWaterState();
      this.fsm.transition('Idle', 'lure_retrieved_out');
      return;
    }

    const status = stepFishInterest(this.interestState, this.retrieveState.position, dt);
    if (status === 'nibble') {
      this.lastRodBend = 0.28;
      this.lastLineTension = 0.22;
    } else if (status === 'strike') {
      const sp = this.interestState.species;
      this.pendingBiteSpecies = sp;
      this.hookWindowDurationSec = computeHookWindowSec(sp, this.tackle.lure, this.skills);
      this.interestState = null;
      this.lastRodBend = 0.45;
      this.lastLineTension = 0.35;
      this.eventBus?.emit('fishing:bite', {
        speciesId: sp.id,
        weightKg: Number(((sp.minWeightKg + sp.maxWeightKg) * 0.5).toFixed(2)),
      });
      this.fsm.transition('FishBite', sp.id);
    }
  }

  private stepBiteWindow(): void {
    this.lastRodBend = 0.52;
    this.lastLineTension = 0.42;
    if (this.fsm.phaseElapsedSec > this.hookWindowDurationSec) {
      const spId = this.pendingBiteSpecies?.id;
      this.clearActiveWaterState();
      this.fsm.fail('too_late', spId);
    }
  }

  private stepHookSet(): void {
    this.lastRodBend = 0.72;
    this.lastLineTension = 0.55;
    if (this.fsm.phaseElapsedSec >= HOOKSET_SETTLE_SEC) {
      if (!this.activeFish || this.activeFish.hookStability <= 0) {
        this.fsm.fail('hook_slip', this.activeFish?.species.id);
        return;
      }
      this.fsm.transition('FishFighting', this.activeFish.species.id);
    }
  }

  private stepFight(input: FishingInput, dt: number): void {
    if (!this.activeFish || !this.fightState) {
      this.fsm.fail('hook_slip');
      return;
    }

    const metrics = stepFightPhysics(
      this.activeFish,
      this.fightState,
      this.tackle,
      this.skills,
      this.env,
      input,
      dt,
      this.rng
    );

    this.lastRodBend = metrics.rodBend;
    this.lastLineTension = metrics.lineTension;
    this.lastTensionKgf = metrics.tensionKgf;
    this.lastDragForceKgf = metrics.dragForceKgf;
    this.lastIsLineSlack = metrics.isLineSlack;
    this.lastWarnings = metrics.warnings;

    if (metrics.failure) {
      const spId = this.activeFish.species.id;
      this.fsm.fail(metrics.failure, spId);
      return;
    }

    if (metrics.readyToLand) {
      this.fsm.transition('LandingFish', this.activeFish.species.id);
    }
  }

  private stepLanding(input: FishingInput, dt: number): void {
    if (!this.activeFish || !this.fightState) {
      this.fsm.fail('hook_slip');
      return;
    }

    const metrics = stepFightPhysics(
      this.activeFish,
      this.fightState,
      this.tackle,
      this.skills,
      this.env,
      input,
      dt,
      this.rng
    );

    this.lastRodBend = metrics.rodBend;
    this.lastLineTension = metrics.lineTension;
    this.lastTensionKgf = metrics.tensionKgf;
    this.lastIsLineSlack = metrics.isLineSlack;
    this.lastWarnings = { ...metrics.warnings, netNeeded: this.activeFish.requiresNet };

    if (metrics.failure) {
      this.fsm.fail(metrics.failure, this.activeFish.species.id);
      return;
    }

    if (
      this.activeFish.distanceM > LANDING_ESCAPE_DISTANCE_M ||
      this.fsm.phaseElapsedSec > LANDING_TIMEOUT_SEC
    ) {
      // Fish surges back out for another brief run
      this.activeFish.stamina = Math.min(
        this.activeFish.maxStamina,
        this.activeFish.stamina + this.activeFish.maxStamina * 0.14
      );
      this.fsm.transition('FishFighting', 'fish_surged_during_landing');
    }
  }

  private resetTransientTelemetry(): void {
    this.lastRodBend = 0;
    this.lastLineTension = 0;
    this.lastTensionKgf = 0;
    this.lastIsLineSlack = false;
    this.lastWarnings = { ...EMPTY_WARNINGS };
  }

  private clearActiveWaterState(): void {
    this.castFlight = null;
    this.retrieveState = null;
    this.interestState = null;
    this.pendingBiteSpecies = null;
    this.activeFish = null;
    this.fightState = null;
    this.activeWorkTimeSec = 0;
    this.biteEvalTimerSec = 0;
    this.resetTransientTelemetry();
  }

  /**
   * Produces a clean, read-only telemetry snapshot for Three.js rendering, HUD, and audio.
   */
  getTelemetry(): FishingTelemetry {
    const link = computeWeakestLink(
      this.tackle,
      this.fightState?.leaderIntegrity ?? this.tackle.leader?.integrity ?? 100,
      this.skills
    );

    const lurePos = this.castFlight
      ? { ...this.castFlight.position }
      : this.activeFish
        ? { ...this.activeFish.position }
        : this.retrieveState
          ? { ...this.retrieveState.position }
          : { x: 0, y: this.tackle.rod.lengthM * 0.8, z: 0.5 };

    const lureVel = this.castFlight
      ? { ...this.castFlight.velocity }
      : this.retrieveState
        ? { ...this.retrieveState.velocity }
        : { x: 0, y: 0, z: 0 };

    const lureDepthM = lurePos.y < 0 ? -lurePos.y : 0;
    const lineOutM = this.fightState
      ? this.fightState.lineOutM
      : this.castFlight || this.retrieveState
        ? Math.hypot(lurePos.x, lurePos.y, lurePos.z)
        : 0;

    return {
      phase: this.fsm.phase,
      phaseElapsedSec: this.fsm.phaseElapsedSec,
      castCharge: this.castCharge,
      aimYawRad: this.aimYawRad,
      launchElevationRad: this.launchElevationRad,
      rodBend: this.lastRodBend,
      lineTension: this.lastLineTension,
      tensionKgf: this.lastTensionKgf,
      weakestLinkKg: link.weakestLinkKg,
      dragSettingRatio: this.lastDragRatio,
      dragForceKgf: this.lastDragForceKgf,
      lineOutM,
      remainingSpoolM: Math.max(0, this.tackle.reel.spoolCapacityM - lineOutM),
      leaderIntegrity: this.fightState?.leaderIntegrity ?? this.tackle.leader?.integrity ?? 100,
      hookStability: this.activeFish?.hookStability ?? 100,
      isLineSlack: this.lastIsLineSlack,
      lurePosition: lurePos,
      lureVelocity: lureVel,
      lureDepthM,
      lureDepthLayer: classifyDepthLayer(lureDepthM, this.env.spotDepthM),
      retrieveTechnique: this.retrieveState?.activeTechnique ?? 'none',
      splashIntensity: this.splashIntensity,
      interestProgress: this.interestState
        ? clamp(this.interestState.elapsedSec / this.interestState.approachDurationSec, 0, 1)
        : 0,
      isNibble: this.interestState?.isNibbleActive ?? false,
      hookWindowProgress:
        this.fsm.phase === 'FishBite'
          ? clamp(this.fsm.phaseElapsedSec / Math.max(0.1, this.hookWindowDurationSec), 0, 1)
          : 0,
      hookWindowDurationSec: this.hookWindowDurationSec,
      fish: this.activeFish
        ? {
            speciesId: this.activeFish.species.id,
            speciesNameVi: this.activeFish.species.nameVi,
            rarity: this.activeFish.species.rarity,
            position: { ...this.activeFish.position },
            distanceM: this.activeFish.distanceM,
            depthM: Math.max(0, -this.activeFish.position.y),
            headingRad: this.activeFish.headingRad,
            staminaRatio: clamp(
              this.activeFish.stamina / Math.max(1, this.activeFish.maxStamina),
              0,
              1
            ),
            jumpHeightM: this.activeFish.jumpHeightM,
            isAirborne: this.activeFish.isAirborne,
            headshakeIntensity: this.activeFish.headshakeIntensity,
            aiState: this.activeFish.aiState,
            weightKg: this.activeFish.weightKg,
            lengthCm: this.activeFish.lengthCm,
            requiresNet: this.activeFish.requiresNet,
          }
        : null,
      warnings: { ...this.lastWarnings },
      lastCatch: this.fsm.lastCatch,
      lastFailure: this.fsm.lastFailure,
    };
  }
}
