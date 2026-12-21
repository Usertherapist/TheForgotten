import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * The Bound: Floating masked servant of the Ancient Castle.
 * Hovers eerily in mid-air and casts azure orbs at the player.
 */
export class Bound extends BaseEnemy {
  private baseY: number;
  private hoverPhase = Math.random() * Math.PI * 2;
  private castCooldown = 1.4;
  private castTimer = 0;
  private onSpawnOrb?: (x: number, y: number, vx: number, vy: number) => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    onSpawnOrb?: (x: number, y: number, vx: number, vy: number) => void
  ) {
    super(scene, x, y, 'bound', 62, 110);
    this.baseY = y;
    this.onSpawnOrb = onSpawnOrb;
    this.contactDamage = 14;
    this.setScale(0.76);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(48, 96);
    body.setOffset(48, 28);
    this.play('bound_float');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    this.hoverPhase += dt * 2.6;
    this.castCooldown = Math.max(0, this.castCooldown - dt);

    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      body.setVelocityY(0);
      return;
    }

    // Gentle vertical float
    const targetY = this.baseY + Math.sin(this.hoverPhase) * 18;
    body.setVelocityY((targetY - this.y) * 3.5);

    const dx = player.x - this.x;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (this.castTimer > 0) {
      this.castTimer -= dt;
      body.setVelocityX(0);
      return;
    }

    if (!player.isDead && dist < 390) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      // Keep comfortable casting distance
      if (dist < 140) {
        body.setVelocityX(-this.facing * 75);
      } else if (dist > 260) {
        body.setVelocityX(this.facing * 68);
      } else {
        body.setVelocityX(0);
      }

      if (this.castCooldown <= 0) {
        this.castTimer = 0.55;
        this.castCooldown = 2.25;
        this.play('bound_cast', true);
        this.scene.time.delayedCall(260, () => {
          if (this.isDead || !this.active) return;
          const angle = Phaser.Math.Angle.Between(this.x, this.y - 10, player.x, player.y - 10);
          const speed = 225;
          this.onSpawnOrb?.(
            this.x + this.facing * 24,
            this.y - 10,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed
          );
        });
      } else {
        this.playIfNot('bound_float');
      }
    } else {
      body.setVelocityX(Math.cos(this.hoverPhase * 0.5) * 34);
      this.playIfNot('bound_float');
    }
  }

  protected onDeathAnim(): void {
    this.play('bound_death', true);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 24,
      duration: 650,
      onComplete: () => this.destroy(),
    });
  }
}
