import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * The Forsaken Guard: Rusted armored knight patrolling the Ancient Castle halls.
 * Durable, steady patrol, and heavy telegraphed blade/shield cleave.
 */
export class ForsakenGuard extends BaseEnemy {
  private attackCooldown = 0;
  private attackTimer = 0;
  private hasDealtDamage = false;

  constructor(scene: Phaser.Scene, x: number, y: number, patrolRange = 160) {
    super(scene, x, y, 'guard', 88, patrolRange);
    this.contactDamage = 16;
    this.setScale(0.84);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(54, 102);
    body.setOffset(45, 22);
    body.setCollideWorldBounds(true);
    this.play('guard_walk');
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
      if (!this.hasDealtDamage && this.attackTimer < 0.28 && dist < 82 && dy < 60) {
        this.hasDealtDamage = true;
        player.takeDamage(22, this.x);
      }
      return;
    }

    if (!player.isDead && dist < 310 && dy < 120) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      if (dist < 76 && this.attackCooldown <= 0) {
        this.attackTimer = 0.56;
        this.attackCooldown = 1.3;
        this.hasDealtDamage = false;
        body.setVelocityX(this.facing * 140);
        this.play('guard_attack', true);
      } else {
        body.setVelocityX(this.facing * 88);
        this.playIfNot('guard_walk');
      }
    } else {
      if (this.x < this.homeX - this.patrolRange) this.facing = 1;
      else if (this.x > this.homeX + this.patrolRange) this.facing = -1;
      this.setFlipX(this.facing < 0);
      body.setVelocityX(this.facing * 58);
      this.playIfNot('guard_walk');
    }
  }

  protected onDeathAnim(): void {
    this.play('guard_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 750,
        onComplete: () => this.destroy(),
      });
    });
  }
}
