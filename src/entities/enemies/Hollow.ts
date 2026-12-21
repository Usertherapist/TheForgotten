import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * The Hollow: Hunched Forgotten Village inhabitant.
 * Patrols cobbles, chases player on sight, and performs a telegraphed lunge-swipe.
 */
export class Hollow extends BaseEnemy {
  private attackCooldown = 0;
  private attackTimer = 0;
  private hasDealtDamage = false;

  constructor(scene: Phaser.Scene, x: number, y: number, patrolRange = 130) {
    super(scene, x, y, 'hollow', 48, patrolRange);
    this.contactDamage = 12;
    this.setScale(0.76);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(52, 92);
    body.setOffset(54, 28);
    body.setCollideWorldBounds(true);
    this.play('hollow_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      return;
    }

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const dist = Math.abs(dx);

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      body.setVelocityX(body.velocity.x * 0.85);
      if (!this.hasDealtDamage && this.attackTimer < 0.24 && dist < 68 && dy < 54) {
        this.hasDealtDamage = true;
        player.takeDamage(16, this.x);
      }
      return;
    }

    // Aggro & Chase
    if (!player.isDead && dist < 260 && dy < 110) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      if (dist < 64 && this.attackCooldown <= 0) {
        this.attackTimer = 0.44;
        this.attackCooldown = 1.15;
        this.hasDealtDamage = false;
        body.setVelocityX(this.facing * 130);
        this.play('hollow_attack', true);
      } else {
        body.setVelocityX(this.facing * 98);
        this.playIfNot('hollow_walk');
      }
    } else {
      // Gentle patrol
      if (this.x < this.homeX - this.patrolRange) this.facing = 1;
      else if (this.x > this.homeX + this.patrolRange) this.facing = -1;
      this.setFlipX(this.facing < 0);
      body.setVelocityX(this.facing * 52);
      this.playIfNot('hollow_walk');
    }
  }

  protected onDeathAnim(): void {
    this.play('hollow_death', true);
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
