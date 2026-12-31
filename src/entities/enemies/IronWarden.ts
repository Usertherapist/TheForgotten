import Phaser from 'phaser';
import { AudioSystem } from '../../systems/AudioSystem';
import { Player } from '../Player';
import { BaseEnemy } from './BaseEnemy';

type WardenState = 'idle' | 'stalk' | 'punch' | 'kick' | 'recovery' | 'turning';

/**
 * IRON WARDEN — Redesigned Boss Encounter (The Sunken Forge)
 * Key Mechanics:
 * - Noticeably larger than Garshasp (scale 2.35 vs 1.22), allowing Garshasp to slide underneath!
 * - 100% STUN IMMUNE to ordinary player attacks.
 * - Uses ONLY supplied animations (`warden_idle`, `warden_walk`, `warden_punch`, `warden_kick`, `warden_death`).
 * - Slide-Underneath Loop:
 *   When Garshasp slides from one side of Iron Warden to the opposite side underneath his legs,
 *   Iron Warden briefly pauses in a predictable `recovery` window (~1.15s) before smoothly turning around,
 *   giving Garshasp a clear, fair damage opening.
 */
export class IronWarden extends BaseEnemy {
  public engaged = false;

  private aiState: WardenState = 'idle';
  private stateTimer = 0.75;
  private hasDealtDamage = false;
  private attackCounter = 0;
  private lastPlayerSide = -1; // -1 left of boss, +1 right of boss
  private onDefeated?: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number, onDefeated?: () => void) {
    super(scene, x, y, 'warden_idle', 420, 420);
    this.onDefeated = onDefeated;
    this.stunImmune = true; // Iron Warden NEVER enters ordinary stun!
    this.contactDamage = 0; // Contact handled carefully so Garshasp can slide underneath!
    this.facing = -1; // Faces left toward entering player
    this.setFlipX(true);
    this.setScale(3.15);
    this.setDepth(21);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(40, 74);
    body.setOffset(28, 22);
    body.setCollideWorldBounds(true);

    this.play('warden_idle');
  }

  public stepAI(dt: number, player: Player): void {
    if (this.isDead || !this.engaged) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const dist = Math.abs(dx);
    const currentSide = dx >= 0 ? 1 : -1;

    // ---- Detect Garshasp Sliding Underneath Iron Warden to the Opposite Side ----
    if (
      currentSide !== this.lastPlayerSide &&
      dist < 135 &&
      (player.isSliding || this.aiState === 'punch' || this.aiState === 'kick' || this.aiState === 'stalk')
    ) {
      // Only trigger recovery pause if player crossed behind Iron Warden's current facing!
      if (currentSide !== this.facing && this.aiState !== 'recovery' && this.aiState !== 'turning') {
        this.enterSlideRecovery();
      }
    }
    this.lastPlayerSide = currentSide;

    // Body contact damage ONLY when Garshasp is NOT sliding underneath!
    if (!player.isDead && !player.isSliding && dist < 48 && dy < 70 && this.aiState !== 'recovery') {
      player.takeDamage(14, this.x);
    }

    this.stateTimer -= dt;

    switch (this.aiState) {
      case 'idle':
        body.setVelocityX(body.velocity.x * 0.8);
        this.playIfNot('warden_idle');
        if (this.stateTimer <= 0) {
          this.facing = currentSide;
          this.setFlipX(this.facing < 0);
          this.aiState = 'stalk';
          this.stateTimer = 1.4;
        }
        break;

      case 'stalk':
        // Face player while stalking
        if (currentSide !== this.facing && dist > 60) {
          this.aiState = 'turning';
          this.stateTimer = 0.25;
          body.setVelocityX(0);
          this.playIfNot('warden_idle');
          break;
        }
        body.setVelocityX(this.facing * 112);
        this.playIfNot('warden_walk');

        if (dist < 180 || this.stateTimer <= 0) {
          this.attackCounter++;
          if (this.attackCounter % 2 === 1) {
            this.startPunch();
          } else {
            this.startKick();
          }
        }
        break;

      case 'punch':
        body.setVelocityX(body.velocity.x * 0.84);
        // Active slam window in middle of 16-frame Punch animation (~1.14s total)
        if (
          !this.hasDealtDamage &&
          this.stateTimer < 0.58 &&
          this.stateTimer > 0.26 &&
          !player.isSliding &&
          dist < 190 &&
          Math.sign(dx) === this.facing &&
          dy < 135
        ) {
          this.hasDealtDamage = true;
          player.takeDamage(30, this.x);
          this.scene.cameras.main.shake(180, 0.009);
        }
        if (this.stateTimer <= 0) {
          this.aiState = 'recovery';
          this.stateTimer = 0.75;
          this.playIfNot('warden_idle');
        }
        break;

      case 'kick':
        body.setVelocityX(body.velocity.x * 0.85);
        // Active sweep window in middle of 8-frame Kick animation (~0.66s total)
        if (
          !this.hasDealtDamage &&
          this.stateTimer < 0.36 &&
          this.stateTimer > 0.14 &&
          !player.isSliding &&
          dist < 168 &&
          Math.sign(dx) === this.facing &&
          dy < 115
        ) {
          this.hasDealtDamage = true;
          player.takeDamage(24, this.x);
          this.scene.cameras.main.shake(140, 0.007);
        }
        if (this.stateTimer <= 0) {
          this.aiState = 'recovery';
          this.stateTimer = 0.65;
          this.playIfNot('warden_idle');
        }
        break;

      case 'recovery':
        // Predictable opening window after Garshasp slides underneath or after heavy attack!
        body.setVelocityX(body.velocity.x * 0.8);
        this.playIfNot('warden_idle');
        if (this.stateTimer <= 0) {
          this.aiState = 'turning';
          this.stateTimer = 0.22;
        }
        break;

      case 'turning':
        body.setVelocityX(0);
        this.playIfNot('warden_idle');
        if (this.stateTimer <= 0) {
          this.facing = currentSide;
          this.setFlipX(this.facing < 0);
          this.aiState = 'stalk';
          this.stateTimer = 1.2;
        }
        break;
    }
  }

  private enterSlideRecovery(): void {
    this.aiState = 'recovery';
    this.stateTimer = 1.15; // Clear, rewarding damage window before Iron Warden turns!
    this.hasDealtDamage = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(0);
    this.playIfNot('warden_idle');
  }

  private startPunch(): void {
    this.aiState = 'punch';
    this.stateTimer = 1.14;
    this.hasDealtDamage = false;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(this.facing * 95);
    this.play('warden_punch', true);
    AudioSystem.playBossSweep();
  }

  private startKick(): void {
    this.aiState = 'kick';
    this.stateTimer = 0.68;
    this.hasDealtDamage = false;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(this.facing * 120);
    this.play('warden_kick', true);
    AudioSystem.playBossSweep();
  }

  protected onDeathAnim(): void {
    this.scene.cameras.main.shake(420, 0.014);
    this.play('warden_death', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.onDefeated?.();
    });
  }
}
