import { FISH_SPECIES } from '../data/fishData';
import { LEADERS, LINES, LURES, REELS, RODS, SUPPORT_GEAR } from '../data/equipmentData';
import type {
  FishSpecies,
  LeaderDef,
  LineDef,
  LureDef,
  ReelDef,
  RodDef,
  SupportGearDef,
} from '../data/types';
import {
  FishingSimulation,
  validateTackleSetup,
  type FishingEventEmitter,
} from './FishingSimulation';
import { adaptFishSpecies, buildTackleSetupFromDefs } from './dataAdapter';
import type {
  CatchResult,
  FishingEnvironment,
  FishingPhase,
  FishingTelemetry,
  IRng,
  LocationId,
  PlayerSkillBonuses,
  RetrieveTechnique,
  RodActionInput,
  TackleSetup,
  TideState,
  WeatherType,
} from './types';

export type RetrieveMode = 'auto' | Exclude<RetrieveTechnique, 'none'>;
export type RodDirection = 'center' | 'left' | 'right' | 'up';

/** Structural match for GameCoordinator's FishingWorldContext (zero Three.js coupling). */
export interface WorldContextLike {
  locationId: LocationId;
  zoneId: string;
  waterDepthM: number;
  maxCastRangeM: number;
  baitfishRichness: number;
  weather: WeatherType;
  tide: TideState;
  timeOfDayHours: number;
  windSpeedMps: number;
  windDirectionDeg: number;
  waterTempC: number;
}

/** Structural match for FishingVisualTelemetry (zero Three.js coupling). */
export interface VisualTelemetryLike {
  phase: FishingPhase;
  rodBend: number;
  lineTension: number;
  lureLocalPos: { x: number; y: number; z: number };
  fishLocalPos?: { x: number; y: number; z: number };
  fishAirborne?: boolean;
  requiresNet?: boolean;
  swapGearBlocked?: boolean;
  retrieveMode?: RetrieveMode;
  rodDirection?: RodDirection;
}

export interface FishingBridgeControllerOptions {
  eventBus?: FishingEventEmitter;
  rng?: IRng;
  speciesDefs?: readonly FishSpecies[];
  tackleDefs?: {
    rod: RodDef;
    reel: ReelDef;
    line: LineDef;
    leader: LeaderDef | null;
    lure: LureDef;
    landingNet: SupportGearDef | null;
    hookSharpener?: SupportGearDef | null;
  };
  skills?: PlayerSkillBonuses;
  onCatchVerified?: (result: CatchResult) => void;
}

function getStarterTackleDefs() {
  const rod = RODS.find((r) => r.isStarter) ?? RODS[0]!;
  const reel = REELS.find((r) => r.isStarter) ?? REELS[0]!;
  const line = LINES.find((l) => l.isStarter) ?? LINES[0]!;
  const lure = LURES.find((l) => l.isStarter) ?? LURES[0]!;
  const leader: LeaderDef | null = LEADERS[0] ?? null;
  const landingNet = SUPPORT_GEAR.find((s) => s.supportCategory === 'landing_net') ?? null;
  return { rod, reel, line, leader, lure, landingNet };
}

function toFishingEnvironment(ctx: WorldContextLike): FishingEnvironment {
  return {
    locationId: ctx.locationId,
    spotId: ctx.zoneId,
    timeOfDayHours: ctx.timeOfDayHours,
    weather: ctx.weather,
    tide: ctx.tide,
    windSpeedMps: ctx.windSpeedMps,
    windDirectionDeg: ctx.windDirectionDeg,
    waterTempC: ctx.waterTempC,
    spotDepthM: Math.max(2, ctx.waterDepthM),
    maxCastRangeM: Math.max(15, ctx.maxCastRangeM),
    minWaterDistanceM: 2.0,
    hasBaitfishSchool: ctx.baitfishRichness >= 1.15,
  };
}

/**
 * Pure-TS bridge implementing GameCoordinator's `FishingBridge` interface
 * without importing Three.js or DOM modules.
 */
export class FishingBridgeController {
  public readonly simulation: FishingSimulation;
  private currentTackle: TackleSetup;
  private reelingActive = false;
  private dragRatio = 0.55;
  private rodLift = 0;
  private pendingRodAction: RodActionInput = 'none';
  private retrieveMode: RetrieveMode = 'auto';
  private rodDirection: RodDirection = 'center';
  private releasingLine = false;
  private retrievePatternTimerSec = 0;
  private onCatchVerified?: (result: CatchResult) => void;

  constructor(options: FishingBridgeControllerOptions = {}) {
    const tackleDefs = options.tackleDefs ?? getStarterTackleDefs();
    const speciesDefs = options.speciesDefs ?? FISH_SPECIES;
    this.onCatchVerified = options.onCatchVerified;
    this.currentTackle = buildTackleSetupFromDefs(tackleDefs);

    this.simulation = new FishingSimulation({
      tackle: this.currentTackle,
      environment: {
        locationId: 'blue_harbor',
        spotId: 'zone_pier_north',
        timeOfDayHours: 8.5,
        weather: 'sunny',
        tide: 'rising',
        windSpeedMps: 3.0,
        windDirectionDeg: 135,
        waterTempC: 21.0,
        spotDepthM: 5.5,
        maxCastRangeM: 45,
        minWaterDistanceM: 2.0,
        hasBaitfishSchool: false,
      },
      speciesPool: speciesDefs.map(adaptFishSpecies),
      skills: options.skills,
      rng: options.rng,
      eventBus: options.eventBus,
    });
  }

  get swapGearBlocked(): boolean {
    return this.simulation.isSwapGearBlocked;
  }

  get requiresNet(): boolean {
    return Boolean(this.simulation.getTelemetry().fish?.requiresNet);
  }

  get isReleasingLine(): boolean {
    return this.releasingLine;
  }

  getDragRatio(): number {
    return this.dragRatio;
  }

  getRetrieveMode(): RetrieveMode {
    return this.retrieveMode;
  }

  getRodDirection(): RodDirection {
    return this.rodDirection;
  }

  canCast(inWaterZone = true): { ok: boolean; reason?: string } {
    if (!inWaterZone) {
      return { ok: false, reason: 'CAST_ON_LAND_BLOCKED' };
    }
    return validateTackleSetup(this.currentTackle);
  }

  trySwapTackle(nextTackle: TackleSetup): { ok: boolean; reason?: string } {
    const res = this.simulation.tryUpdateTackle(nextTackle);
    if (res.ok) {
      this.currentTackle = nextTackle;
    }
    return res;
  }

  enterFishingMode(context: WorldContextLike): void {
    this.simulation.updateEnvironment(toFishingEnvironment(context));
    this.reelingActive = false;
    this.rodLift = 0;
    this.pendingRodAction = 'none';
    this.releasingLine = false;
    this.retrievePatternTimerSec = 0;
  }

  exitFishingMode(): void {
    this.reelingActive = false;
    this.rodLift = 0;
    this.pendingRodAction = 'none';
    this.releasingLine = false;
    this.retrievePatternTimerSec = 0;
    const p = this.simulation.phase;
    if (p === 'Success' || p === 'Failed') {
      this.simulation.acknowledgeResult();
    } else if (p !== 'Idle') {
      this.simulation.cancelOrRetrieveOut();
      if (this.simulation.phase === 'Failed') {
        this.simulation.acknowledgeResult();
      }
    }
  }

  /**
   * Context-sensitive primary action press (Space / Click):
   * - Idle: begin cast charge (if tackle is valid & not broken)
   * - Retrieving / FishInterested / FishBite: trigger hook set
   * - LandingFish: attempt landing (uses net if equipped)
   * - Success / Failed: acknowledge and return to Idle
   */
  handleActionPress(): void {
    const phase = this.simulation.phase;
    if (phase === 'Idle') {
      this.simulation.startPrepare(this.getAimYawFromRodDirection());
      return;
    }
    if (phase === 'Retrieving' || phase === 'FishInterested' || phase === 'FishBite') {
      this.simulation.triggerHookSet();
      return;
    }
    if (phase === 'LandingFish') {
      const t = this.simulation.getTelemetry();
      const res = this.simulation.attemptLand(Boolean(t.fish?.requiresNet));
      if (res.ok) {
        const claimed = this.simulation.claimCatchResult();
        if (claimed) {
          this.onCatchVerified?.(claimed);
        }
      }
      return;
    }
    if (phase === 'Success' || phase === 'Failed') {
      this.simulation.acknowledgeResult();
    }
  }

  handleActionRelease(): void {
    if (this.simulation.phase === 'Preparing') {
      this.simulation.releaseCast();
    }
  }

  setReeling(active: boolean): void {
    this.reelingActive = active;
  }

  setRetrieveMode(mode: RetrieveMode): void {
    this.retrieveMode = mode;
    this.retrievePatternTimerSec = 0;
  }

  setDragRatio(ratio: number): void {
    this.dragRatio = Math.max(0.05, Math.min(1, ratio));
  }

  adjustDrag(deltaRatio: number): number {
    this.setDragRatio(this.dragRatio + deltaRatio);
    return this.dragRatio;
  }

  releaseLine(active: boolean): void {
    this.releasingLine = active;
  }

  setRodLift(lift: number): void {
    this.rodLift = Math.max(0, Math.min(1, lift));
  }

  setRodDirection(direction: RodDirection): void {
    this.rodDirection = direction;
  }

  triggerRodAction(action: RodActionInput): void {
    this.pendingRodAction = action;
  }

  getFullTelemetry(): FishingTelemetry {
    return this.simulation.getTelemetry();
  }

  private getAimYawFromRodDirection(): number {
    if (this.rodDirection === 'left') return -0.35;
    if (this.rodDirection === 'right') return 0.35;
    return 0;
  }

  private computeStepInputs(dt: number): {
    reelInput: number;
    rodAction: RodActionInput;
    rodLift: number;
    dragRatio: number;
  } {
    let rodAction = this.pendingRodAction;
    this.pendingRodAction = 'none';

    const dirLift = this.rodDirection === 'up' ? 0.85 : this.rodDirection !== 'center' ? 0.35 : 0;
    let effectiveLift = Math.max(this.rodLift, dirLift);

    if (this.releasingLine) {
      return {
        reelInput: 0,
        rodAction,
        rodLift: 0,
        dragRatio: 0.06,
      };
    }

    let reelInput = this.reelingActive ? 0.65 : 0;
    const phase = this.simulation.phase;
    const inRetrievePhase =
      phase === 'LureInWater' || phase === 'Retrieving' || phase === 'FishInterested';

    if (inRetrievePhase && this.retrieveMode !== 'auto') {
      this.retrievePatternTimerSec += dt;
      switch (this.retrieveMode) {
        case 'sink':
          reelInput = 0;
          effectiveLift = 0;
          break;
        case 'slow':
          reelInput = this.reelingActive ? 0.24 : 0;
          break;
        case 'steady':
          reelInput = this.reelingActive ? 0.5 : 0;
          break;
        case 'fast':
          reelInput = this.reelingActive ? 0.88 : 0;
          break;
        case 'stop_and_go': {
          const cycle = this.retrievePatternTimerSec % 2.2;
          reelInput = this.reelingActive && cycle < 1.3 ? 0.55 : 0;
          break;
        }
        case 'jigging': {
          const cycle = this.retrievePatternTimerSec % 1.2;
          if (this.reelingActive && cycle < dt * 1.5 && rodAction === 'none') {
            rodAction = 'jerk';
          }
          reelInput = this.reelingActive ? 0.25 : 0;
          break;
        }
        case 'twitching': {
          const cycle = this.retrievePatternTimerSec % 0.8;
          if (this.reelingActive && cycle < dt * 1.5 && rodAction === 'none') {
            rodAction = 'twitch';
          }
          reelInput = this.reelingActive ? 0.45 : 0;
          break;
        }
        case 'rod_lift':
          reelInput = this.reelingActive ? 0.15 : 0;
          effectiveLift = Math.max(effectiveLift, 0.8);
          break;
      }
    }

    return {
      reelInput,
      rodAction,
      rodLift: effectiveLift,
      dragRatio: this.dragRatio,
    };
  }

  update(dt: number, context: WorldContextLike): VisualTelemetryLike {
    this.simulation.updateEnvironment(toFishingEnvironment(context));
    const stepIn = this.computeStepInputs(dt);

    this.simulation.step(dt, {
      reelInput: stepIn.reelInput,
      rodAction: stepIn.rodAction,
      rodLift: stepIn.rodLift,
      dragRatio: stepIn.dragRatio,
      aimYawRad: this.getAimYawFromRodDirection(),
    });

    const t = this.simulation.getTelemetry();
    return {
      phase: t.phase,
      rodBend: t.rodBend,
      lineTension: t.lineTension,
      lureLocalPos: t.lurePosition,
      fishLocalPos: t.fish?.position,
      fishAirborne: t.fish?.isAirborne,
      requiresNet: Boolean(t.fish?.requiresNet),
      swapGearBlocked: this.swapGearBlocked,
      retrieveMode: this.retrieveMode,
      rodDirection: this.rodDirection,
    };
  }
}
