import Phaser from 'phaser';
import { AudioSystem } from '../../systems/AudioSystem';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

type BossState = 'idle' | 'stalk' | 'sweep' | 'lunge' | 'recover';

/**
 * The Spear Warden — Sir Malakor
 * Multi-phase Ancient Castle Boss with glowing azure spear sweeps, high-speed lunges,
 * and Phase II (Awakened) shockwave bursts.
 */
export class SpearBoss extends BaseEnemy {
  public phase: 1 | 2 = 1;
  public engaged = false;

  private aiState: BossState = 'idle';
  private stateTimer = 0.8;
  private hasDealtDamage = false;
  private attackIndex = 0;
  private onSpawnWave?: (x: number, y: number, dir: number) => void;
  private onDefeated?: () => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    onSpawnWave?: (x: number, y: number, dir: number) => void,
    onDefeated?: () => void
  ) {
    super(scene, x, y, 'spear_boss', 340, 260);
    this.onSpawnWave = onSpawnWave;
    this.onDefeated = onDefeated;
    this.contactDamage = 18;
    this.setScale(0.95);
    this.setDepth(21);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(82, 152);
    body.setOffset(95, 40);
    body.setCollideWorldBounds(true);

    this.play('boss_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead || !this.engaged) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    // Trigger Phase 2 at 50% HP
    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.enterPhaseTwo();
    }

    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      // Boss has poise: does not get interrupted during attacks
    }

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const dist = Math.abs(dx);
    const speedMult = this.phase === 2 ? 1.28 : 1.0;

    this.stateTimer -= dt;

    switch (this.aiState) {
      case 'idle':
      case 'recover':
        body.setVelocityX(body.velocity.x * 0.82);
        this.facing = dx >= 0 ? 1 : -1;
        this.setFlipX(this.facing < 0);
        this.playIfNot('boss_idle');
        if (this.stateTimer <= 0) {
          this.aiState = 'stalk';
          this.stateTimer = this.phase === 2 ? 0.85 : 1.25;
        }
        break;

      case 'stalk':
        this.facing = dx >= 0 ? 1 : -1;
        this.setFlipX(this.facing < 0);
        body.setVelocityX(this.facing * 125 * speedMult);
        this.playIfNot('boss_walk');

        if (dist < 135 || this.stateTimer <= 0) {
          this.attackIndex++;
          if (this.attackIndex % 2 === 0 && dist > 110) {
            this.startLunge();
          } else {
            this.startSweep();
          }
        }
        break;

      case 'sweep':
        body.setVelocityX(body.velocity.x * 0.88);
        if (!this.hasDealtDamage && this.stateTimer < 0.34 && dist < 145 && dy < 90) {
          this.hasDealtDamage = true;
          player.takeDamage(this.phase === 2 ? 26 : 20, this.x);
        }
        if (this.stateTimer <= 0) {
          this.aiState = 'recover';
          this.stateTimer = this.phase === 2 ? 0.45 : 0.72;
        }
        break;

      case 'lunge':
        if (this.stateTimer > 0.25) {
          body.setVelocityX(this.facing * 365 * speedMult);
        } else {
          body.setVelocityX(body.velocity.x * 0.8);
        }
        if (!this.hasDealtDamage && this.stateTimer < 0.48 && dist < 115 && dy < 75) {
          this.hasDealtDamage = true;
          player.takeDamage(this.phase === 2 ? 28 : 22, this.x);
        }
        if (this.stateTimer <= 0) {
          this.aiState = 'recover';
          this.stateTimer = this.phase === 2 ? 0.5 : 0.85;
        }
        break;
    }
  }

  private startSweep(): void {
    this.aiState = 'sweep';
    this.stateTimer = 0.62;
    this.hasDealtDamage = false;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(this.facing * 120);
    this.play('boss_sweep', true);
    AudioSystem.playBossSweep();

    // Giant turquoise slash visual + Phase 2 shockwave
    this.scene.time.delayedCall(220, () => {
      if (this.isDead || !this.active) return;
      const slash = this.scene.add
        .sprite(this.x + this.facing * 68, this.y - 8, 'slash_arc', 0)
        .setFlipX(this.facing < 0)
        .setScale(1.45)
        .setDepth(23)
        .setBlendMode(Phaser.BlendModes.ADD);
      slash.play('slash_vfx');
      slash.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => slash.destroy());

      if (this.phase === 2) {
        this.onSpawnWave?.(this.x + this.facing * 50, this.y + 22, this.facing);
      }
    });
  }

  private startLunge(): void {
    this.aiState = 'lunge';
    this.stateTimer = 0.68;
    this.hasDealtDamage = false;
    this.play('boss_lunge', true);
    AudioSystem.playBossSweep();
  }

  private enterPhaseTwo(): void {
    this.phase = 2;
    this.scene.cameras.main.shake(380, 0.014);
    AudioSystem.playShrine();

    const burst = this.scene.add
      .image(this.x, this.y, 'glow_cyan')
      .setScale(2.4)
      .setAlpha(0.95)
      .setDepth(24)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: burst,
      scale: 5.5,
      alpha: 0,
      duration: 700,
      onComplete: () => burst.destroy(),
    });

    // Twin shockwaves outward
    this.onSpawnWave?.(this.x - 40, this.y + 22, -1);
    this.onSpawnWave?.(this.x + 40, this.y + 22, 1);
  }

  protected onDeathAnim(): void {
    this.scene.cameras.main.shake(450, 0.016);
    this.play('boss_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.onDefeated?.();
    });
  }
}
