import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * Forsaken Guard — Ordinary melee enemy (weaker than Golden Knight).
 * Uses exclusively the new Forsaken Guard sprites (`fg_idle`, `fg_walk`, `fg_attack`, `fg_hit`, `fg_death`).
 * Right-facing single source of truth; flipX when facing left.
 */
export class ForsakenGuard extends BaseEnemy {
  private attackCooldown = 0;
  private attackTimer = 0;
  private hasDealtDamage = false;

  constructor(scene: Phaser.Scene, x: number, y: number, patrolRange = 95) {
    super(scene, x, y, 'fg_idle', 75, patrolRange);
    this.contactDamage = 14;
    this.setScale(1.72);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(34, 60);
    body.setOffset(31, 36);
    body.setCollideWorldBounds(true);
    this.play('fg_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      body.setVelocityX(body.velocity.x * 0.86);
      return;
    }

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const dist = Math.abs(dx);

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      body.setVelocityX(body.velocity.x * 0.84);
      // Only damage player if player is in front of guard's blade
      if (
        !this.hasDealtDamage &&
        this.attackTimer < 0.42 &&
        this.attackTimer > 0.16 &&
        dist < 96 &&
        dy < 72 &&
        Math.sign(dx) === this.facing
      ) {
        this.hasDealtDamage = true;
        player.takeDamage(18, this.x);
      }
      // Immediately mirror toward player once attack completes
      if (this.attackTimer <= 0 && !player.isDead && dist < 300) {
        this.facing = dx >= 0 ? 1 : -1;
        this.setFlipX(this.facing < 0);
      }
      return;
    }

    if (!player.isDead && dist < 290 && dy < 110) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      if (dist < 88 && this.attackCooldown <= 0) {
        this.attackTimer = 0.72;
        this.attackCooldown = 1.25;
        this.hasDealtDamage = false;
        body.setVelocityX(this.facing * 95);
        this.play('fg_attack', true);
      } else {
        const nextX = this.x + this.facing * 8;
        if (Math.abs(nextX - this.homeX) <= this.patrolRange + 35) {
          body.setVelocityX(this.facing * 86);
          this.playIfNot('fg_walk');
        } else {
          body.setVelocityX(0);
          this.playIfNot('fg_idle');
        }
      }
    } else {
      if (this.x <= this.homeX - this.patrolRange) this.facing = 1;
      else if (this.x >= this.homeX + this.patrolRange) this.facing = -1;
      this.setFlipX(this.facing < 0);
      body.setVelocityX(this.facing * 52);
      this.playIfNot('fg_walk');
    }
  }

  protected onHitAnim(): void {
    this.attackTimer = 0;
    this.play('fg_hit', true);
  }

  protected onDeathAnim(): void {
    this.play('fg_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 600,
        onComplete: () => this.destroy(),
      });
    });
  }
}
