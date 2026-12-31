import Phaser from 'phaser';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

/**
 * The Bound — Special Ranged Enemy.
 * Uses the new Bound character sprites (`bound_idle`, `bound_move`, `bound_attack`, `bound_hit`, `bound_death`)
 * while RETAINING its iconic turquoise halo/orb ranged projectile attack effect!
 */
export class Bound extends BaseEnemy {
  private baseY: number;
  private hoverPhase = Math.random() * Math.PI * 2;
  private castCooldown = 1.6;
  private castTimer = 0;
  private onSpawnOrb?: (x: number, y: number, vx: number, vy: number) => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    onSpawnOrb?: (x: number, y: number, vx: number, vy: number) => void
  ) {
    super(scene, x, y, 'bound_idle', 65, 90);
    this.baseY = y;
    this.onSpawnOrb = onSpawnOrb;
    this.contactDamage = 14;
    this.setScale(1.65);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(34, 54);
    body.setOffset(23, 18);
    this.play('bound_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    this.hoverPhase += dt * 2.5;
    this.castCooldown = Math.max(0, this.castCooldown - dt);

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      body.setVelocityY(0);
      return;
    }

    // Smooth hover
    const targetY = this.baseY + Math.sin(this.hoverPhase) * 14;
    body.setVelocityY((targetY - this.y) * 3.5);

    const dx = player.x - this.x;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (this.castTimer > 0) {
      this.castTimer -= dt;
      body.setVelocityX(0);
      return;
    }

    if (!player.isDead && dist < 440) {
      this.facing = dx >= 0 ? 1 : -1;
      this.setFlipX(this.facing < 0);

      if (dist < 150) {
        body.setVelocityX(-this.facing * 68);
        this.playIfNot('bound_move');
      } else if (dist > 310) {
        body.setVelocityX(this.facing * 62);
        this.playIfNot('bound_move');
      } else {
        body.setVelocityX(0);
        this.playIfNot('bound_idle');
      }

      if (this.castCooldown <= 0) {
        this.castTimer = 0.6;
        this.castCooldown = 2.4;
        this.play('bound_attack', true);

        // Retained turquoise halo charge VFX before launching orb
        const halo = this.scene.add
          .image(this.x + this.facing * 20, this.y - 8, 'glow_cyan')
          .setScale(0.95)
          .setAlpha(0.85)
          .setDepth(23)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({
          targets: halo,
          scale: 1.5,
          alpha: 0,
          duration: 320,
          onComplete: () => halo.destroy(),
        });

        this.scene.time.delayedCall(260, () => {
          if (this.isDead || !this.active) return;
          const angle = Phaser.Math.Angle.Between(this.x, this.y - 8, player.x, player.y - 10);
          const speed = 240;
          this.onSpawnOrb?.(
            this.x + this.facing * 22,
            this.y - 8,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed
          );
        });
      }
    } else {
      body.setVelocityX(Math.cos(this.hoverPhase * 0.5) * 28);
      this.playIfNot('bound_idle');
    }
  }

  protected onHitAnim(): void {
    this.castTimer = 0;
    this.play('bound_hit', true);
  }

  protected onDeathAnim(): void {
    this.play('bound_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        y: this.y - 18,
        duration: 500,
        onComplete: () => this.destroy(),
      });
    });
  }
}
