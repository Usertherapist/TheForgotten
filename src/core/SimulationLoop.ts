/**
 * Zarvan-inspired Fixed-Timestep Simulation Core
 * Decouples deterministic gameplay simulation (60Hz) from variable display refresh rates,
 * with built-in hit-stop freeze frames.
 */

export const FIXED_DT = 1 / 60;
export const FIXED_DT_MS = 1000 / 60;
export const MAX_ACCUM_MS = 100;

export class FixedStepSimulation {
  private accumulator = 0;
  private tickCount = 0;
  private hitStopTimer = 0;

  public triggerHitStop(durationSec: number): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
  }

  public isFrozen(): boolean {
    return this.hitStopTimer > 0;
  }

  public get ticks(): number {
    return this.tickCount;
  }

  public advance(deltaMs: number, stepFn: (dt: number, tick: number) => void): number {
    const clamped = Math.min(deltaMs, MAX_ACCUM_MS);
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - clamped / 1000);
      return 0;
    }

    this.accumulator += clamped;
    let steps = 0;
    while (this.accumulator >= FIXED_DT_MS && steps < 4) {
      this.tickCount++;
      stepFn(FIXED_DT, this.tickCount);
      this.accumulator -= FIXED_DT_MS;
      steps++;
    }
    return this.accumulator / FIXED_DT_MS;
  }

  public reset(): void {
    this.accumulator = 0;
    this.hitStopTimer = 0;
  }
}

export type SwordState = 'sword_on_back' | 'sword_in_hand';

export interface GameHUDState {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  swordState: SwordState;
  areaName: string;
  bossName?: string;
  bossHp?: number;
  bossMaxHp?: number;
  interactPrompt?: string;
}
