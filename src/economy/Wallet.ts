import type { OperationResult } from '@/inventory/types';
import type { WalletSnapshot, WalletTransaction } from './types';

/**
 * Strict non-negative JPY wallet. Never permits negative balances or invalid amounts.
 */
export class Wallet {
  private balanceJpy: number;
  private totalEarnedJpy: number;
  private totalSpentJpy: number;

  constructor(initial?: Partial<WalletSnapshot>) {
    const startBalance = initial?.balanceJpy ?? 0;
    const startEarned = initial?.totalEarnedJpy ?? 0;
    const startSpent = initial?.totalSpentJpy ?? 0;

    if (!Number.isFinite(startBalance) || startBalance < 0) {
      throw new Error('Wallet balance cannot be negative');
    }
    this.balanceJpy = Math.floor(startBalance);
    this.totalEarnedJpy = Math.max(0, Math.floor(startEarned));
    this.totalSpentJpy = Math.max(0, Math.floor(startSpent));
  }

  public getBalance(): number {
    return this.balanceJpy;
  }

  public canAfford(amountJpy: number): boolean {
    return Number.isFinite(amountJpy) && amountJpy >= 0 && this.balanceJpy >= Math.floor(amountJpy);
  }

  public credit(amountJpy: number, reason: string, timestamp = Date.now()): OperationResult<WalletTransaction> {
    if (!Number.isFinite(amountJpy) || amountJpy <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_AMOUNT',
        errorVi: 'Số tiền cộng phải lớn hơn 0.',
      };
    }
    const wholeAmount = Math.floor(amountJpy);
    if (wholeAmount <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_AMOUNT',
        errorVi: 'Số tiền cộng phải lớn hơn 0.',
      };
    }

    this.balanceJpy += wholeAmount;
    this.totalEarnedJpy += wholeAmount;

    return {
      ok: true,
      data: {
        amountJpy: wholeAmount,
        balanceAfterJpy: this.balanceJpy,
        reason,
        timestamp,
      },
    };
  }

  public debit(amountJpy: number, reason: string, timestamp = Date.now()): OperationResult<WalletTransaction> {
    if (!Number.isFinite(amountJpy) || amountJpy <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_AMOUNT',
        errorVi: 'Số tiền thanh toán phải lớn hơn 0.',
      };
    }
    const wholeAmount = Math.floor(amountJpy);
    if (wholeAmount <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_AMOUNT',
        errorVi: 'Số tiền thanh toán phải lớn hơn 0.',
      };
    }
    if (this.balanceJpy < wholeAmount) {
      return {
        ok: false,
        errorCode: 'INSUFFICIENT_FUNDS',
        errorVi: `Không đủ JPY (cần ${wholeAmount.toLocaleString('en-US')} JPY, hiện có ${this.balanceJpy.toLocaleString('en-US')} JPY).`,
      };
    }

    this.balanceJpy -= wholeAmount;
    this.totalSpentJpy += wholeAmount;

    return {
      ok: true,
      data: {
        amountJpy: -wholeAmount,
        balanceAfterJpy: this.balanceJpy,
        reason,
        timestamp,
      },
    };
  }

  public getSnapshot(): WalletSnapshot {
    return {
      balanceJpy: this.balanceJpy,
      totalEarnedJpy: this.totalEarnedJpy,
      totalSpentJpy: this.totalSpentJpy,
    };
  }
}
