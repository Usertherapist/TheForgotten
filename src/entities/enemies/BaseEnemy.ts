import Phaser from 'phaser';
import { AudioSystem } from '../../systems/AudioSystem';
import { Player } from '../Player';

export abstract class BaseEnemy extends Phaser.Physics.Arcade.Sprite {
  public readonly uid: string;
  public hp: number;
  public maxHp: number;
  public contactDamage = 14;
  public isDead = false;
  public stunImmune = false;
  protected facing = 1; // 1 right (original sprite), -1 left (flipX)
  protected stunTimer = 0;
  protected homeX: number;
  protected patrolRange: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    maxHp: number,
    patrolRange = 110
  ) {
    super(scene, x, y, texture, 0);
    this.uid = `${texture}_${Math.round(x)}_${Math.round(y)}_${Math.random().toString(36).slice(2, 6)}`;
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.homeX = x;
    this.patrolRange = patrolRange;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
  }

  public abstract stepAI(dt: number, player: Player): void;

  public takeHit(damage: number, knockbackX: number, heavy = false): boolean {
    if (this.isDead) return false;

    this.hp = Math.max(0, this.hp - damage);
    AudioSystem.playHit(heavy);

    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => {
      if (this.active) this.clearTint();
    });

    const spark = this.scene.add
      .image(this.x, this.y - 10, 'hit_spark')
      .setScale(heavy ? 0.55 : 0.4)
      .setDepth(26)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: spark,
      scale: heavy ? 0.95 : 0.72,
      alpha: 0,
      duration: 180,
      onComplete: () => spark.destroy(),
    });

    if (this.hp <= 0) {
      this.die();
      return true;
    }

    // Apply brief stun + hit animation ONLY for ordinary enemies (Iron Warden is stun-immune!)
    if (!this.stunImmune) {
      this.stunTimer = heavy ? 0.24 : 0.18;
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocityX(knockbackX * 0.7);
      this.onHitAnim();
    }
    return false;
  }

  protected onHitAnim(): void {
    // Subclasses trigger their supplied Hit animation
  }

  protected die(): void {
    this.isDead = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false;
    this.onDeathAnim();
  }

  protected abstract onDeathAnim(): void;

  protected playIfNot(key: string): void {
    if (this.anims.currentAnim?.key !== key) {
      this.play(key, true);
    }
  }
}
