import type { CatchResult, FailReason, FailureDetails, FishingPhase } from './types';

export interface TransitionResult {
  ok: boolean;
  from: FishingPhase;
  to: FishingPhase;
  reason?: string;
}

const ALLOWED_TRANSITIONS: Readonly<Record<FishingPhase, readonly FishingPhase[]>> = {
  Idle: ['Preparing'],
  Preparing: ['Casting', 'Idle'],
  Casting: ['LureInWater', 'Failed'],
  LureInWater: ['Retrieving', 'FishInterested', 'Idle', 'Failed'],
  Retrieving: ['LureInWater', 'FishInterested', 'Idle', 'Failed'],
  FishInterested: ['FishBite', 'Retrieving', 'LureInWater', 'Failed'],
  FishBite: ['HookSet', 'Failed'],
  HookSet: ['FishFighting', 'Failed'],
  FishFighting: ['LandingFish', 'Failed'],
  LandingFish: ['Success', 'FishFighting', 'Failed'],
  Success: ['Idle'],
  Failed: ['Idle'],
};

export const ALL_FISHING_PHASES: readonly FishingPhase[] = [
  'Idle',
  'Preparing',
  'Casting',
  'LureInWater',
  'Retrieving',
  'FishInterested',
  'FishBite',
  'HookSet',
  'FishFighting',
  'LandingFish',
  'Success',
  'Failed',
] as const;

export const FAIL_MESSAGES_VI: Readonly<Record<FailReason, string>> = {
  line_snap: 'Đứt dây chính! Lực kéo vượt quá giới hạn chịu tải của dây.',
  leader_break: 'Đứt dây ngọn (Leader)! Dây bị mài mòn hoặc quá tải.',
  hook_slip: 'Tuột lưỡi! Cá đã thoát do chùng dây hoặc giãy mạnh.',
  too_early: 'Giật cần quá sớm! Cá chưa cắn câu chắc.',
  too_late: 'Giật cần quá muộn! Cá đã nhả mồi.',
  spooked: 'Cá giật mình bỏ chạy!',
  net_required: 'Cá quá lớn! Cần vợt cá (Landing Net) để đưa lên bờ.',
  spool_empty: 'Hết dây trên ống máy (Spool)!',
  out_of_bounds: 'Ném mồi ra ngoài vùng nước hợp lệ!',
  cancelled: 'Đã thu cần và hủy lượt câu.',
};

export type PhaseChangeListener = (from: FishingPhase, to: FishingPhase, reason?: string) => void;

export class FishingStateMachine {
  private _phase: FishingPhase = 'Idle';
  private _phaseElapsedSec = 0;
  private _pendingCatch: CatchResult | null = null;
  private _catchClaimed = false;
  private _lastFailure: FailureDetails | null = null;
  private readonly listeners = new Set<PhaseChangeListener>();

  get phase(): FishingPhase {
    return this._phase;
  }

  get phaseElapsedSec(): number {
    return this._phaseElapsedSec;
  }

  get lastCatch(): CatchResult | null {
    return this._pendingCatch;
  }

  get lastFailure(): FailureDetails | null {
    return this._lastFailure;
  }

  get isCatchClaimed(): boolean {
    return this._catchClaimed;
  }

  onPhaseChange(listener: PhaseChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  canTransition(to: FishingPhase): boolean {
    const allowed = ALLOWED_TRANSITIONS[this._phase];
    return allowed.includes(to);
  }

  tickTimer(dt: number): void {
    if (dt > 0) {
      this._phaseElapsedSec += dt;
    }
  }

  transition(to: FishingPhase, reason?: string): TransitionResult {
    const from = this._phase;
    if (!this.canTransition(to)) {
      return {
        ok: false,
        from,
        to,
        reason: `INVALID_TRANSITION: ${from} -> ${to}`,
      };
    }

    if (to === 'Success' && !this._pendingCatch) {
      return {
        ok: false,
        from,
        to,
        reason: 'MISSING_CATCH_RESULT: cannot enter Success without verified CatchResult',
      };
    }

    if (to === 'Idle') {
      this._pendingCatch = null;
      this._catchClaimed = false;
      this._lastFailure = null;
    }

    this._phase = to;
    this._phaseElapsedSec = 0;
    for (const cb of this.listeners) {
      cb(from, to, reason);
    }

    return { ok: true, from, to, reason };
  }

  /**
   * Records a verified catch and enters Success. Can ONLY succeed from LandingFish,
   * and refuses duplicate generation if a catch is already recorded for this round.
   */
  completeCatch(result: CatchResult): TransitionResult {
    if (this._phase !== 'LandingFish') {
      return {
        ok: false,
        from: this._phase,
        to: 'Success',
        reason: `OUT_OF_STATE_CATCH: cannot complete catch from ${this._phase}`,
      };
    }
    if (this._pendingCatch !== null) {
      return {
        ok: false,
        from: this._phase,
        to: 'Success',
        reason: 'DOUBLE_CATCH_BLOCKED',
      };
    }
    this._pendingCatch = Object.freeze({ ...result });
    this._catchClaimed = false;
    return this.transition('Success', 'catch_verified');
  }

  /**
   * Single-use claim guard so RPG inventory/economy cannot receive or sell the same catch twice.
   */
  claimCatchResult(): CatchResult | null {
    if (this._phase !== 'Success' || this._pendingCatch === null || this._catchClaimed) {
      return null;
    }
    this._catchClaimed = true;
    return this._pendingCatch;
  }

  fail(reason: FailReason, speciesId?: string, customMessageVi?: string): TransitionResult {
    if (this._phase === 'Idle' || this._phase === 'Success' || this._phase === 'Failed') {
      return {
        ok: false,
        from: this._phase,
        to: 'Failed',
        reason: `INVALID_FAIL_STATE: ${this._phase}`,
      };
    }
    this._lastFailure = {
      reason,
      messageVi: customMessageVi ?? FAIL_MESSAGES_VI[reason],
      speciesId,
    };
    return this.transition('Failed', reason);
  }
}
