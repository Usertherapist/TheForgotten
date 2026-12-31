import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * Golden Knight — Elite melee enemy (Golden Knight > Forsaken Guard).
 * Higher durability (135 HP), heavier cleave damage (26 dmg), shorter stun window.
 * Uses exclusively the new Golden Knight assets (`gk_idle`, `gk_walk`, `gk_attack`, `gk_hit`, `gk_death`).
 */
export class GoldenKnight extends BaseEnemy {
  private attackCooldown = 0;
  private attackTimer = 0;
  private hasDealtDamage = false;

  constructor(scene: Phaser.Scene, x: number, y: number, patrolRange = 110) {
    super(scene, x, y, 'gk_idle', 135, patrolRange);
    this.contactDamage = 18;
    this.setScale(1.88);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(36, 62);
    body.setOffset(30, 34);
    body.setCollideWorldBounds(true);
    this.play('gk_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      body.setVelocityX(body.velocity.x * 0.85);
      return;
    }

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const dist = Math.abs(dx);

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      body.setVelocityX(body.velocity.x * 0.86);
      if (
        !this.hasDealtDamage &&
        this.attackTimer < 0.34 &&
        this.attackTimer > 0.12 &&
        dist < 112 &&
        dy < 82 &&
        Math.sign(dx) === this.facing
      ) {
        this.hasDealtDamage = true;
        player.takeDamage(26, this.x);
      }
      if (this.attackTimer <= 0 && !player.isDead && dist < 340) {
        this.facing = dx >= 0 ? 1 : -1;
        this.setFlipX(this.facing < 0);
      }
      return;
    }

    if (!player.isDead && dist < 340 && dy < 120) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      if (dist < 104 && this.attackCooldown <= 0) {
        this.attackTimer = 0.58;
        this.attackCooldown = 1.1;
        this.hasDealtDamage = false;
        body.setVelocityX(this.facing * 135);
        this.play('gk_attack', true);
      } else {
        const nextX = this.x + this.facing * 10;
        if (Math.abs(nextX - this.homeX) <= this.patrolRange + 45) {
          body.setVelocityX(this.facing * 98);
          this.playIfNot('gk_walk');
        } else {
          body.setVelocityX(0);
          this.playIfNot('gk_idle');
        }
      }
    } else {
      if (this.x <= this.homeX - this.patrolRange) this.facing = 1;
      else if (this.x >= this.homeX + this.patrolRange) this.facing = -1;
      this.setFlipX(this.facing < 0);
      body.setVelocityX(this.facing * 58);
      this.playIfNot('gk_walk');
    }
  }

  protected onHitAnim(): void {
    // Shorter stun than Forsaken Guard to reflect higher strength
    this.stunTimer = Math.min(this.stunTimer, 0.16);
    this.attackTimer = 0;
    this.play('gk_hit', true);
  }

  protected onDeathAnim(): void {
    this.play('gk_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 700,
        onComplete: () => this.destroy(),
      });
    });
  }
}
