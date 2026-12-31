import Phaser from 'phaser';
import { SwordState } from '../core/SimulationLoop';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSnapshot } from '../systems/InputSystem';

export interface AttackHitbox {
  rect: Phaser.Geom.Rectangle;
  damage: number;
  knockbackX: number;
  heavy: boolean;
  hitIds: Set<string>;
}

/**
 * Garshasp — Main Player
 * Features:
 * - Dual Sword States: `sword_on_back` vs `sword_in_hand` (strictly separated animations)
 * - First Attack draws sword (`garshasp_draw`, 17f) without dealing attack damage
 * - Alternating 2-hit attack sequence (`garshasp_combo_1` <-> `garshasp_combo_2`)
 * - Tomb/Shrine prayer + sheathing animation (`garshasp_sheathe`, 17f) -> `sword_on_back`
 * - Fast, long, responsive Slide mechanic designed to cross underneath Iron Warden
 * - Right-facing sprites as single source of truth; automatic `flipX` when facing left
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  public hp = 100;
  public maxHp = 100;
  public stamina = 100;
  public maxStamina = 100;
  public facing = 1; // 1 right, -1 left
  public swordState: SwordState = 'sword_on_back';
  public isDead = false;

  // Movement & Platforming tuning (boosted for reliable mobile tap jumps across all 3 maps)
  private readonly moveSpeed = 285;
  private readonly groundAccel = 2500;
  private readonly airAccel = 1750;
  private readonly jumpVel = -860; // Generously clears every 204px tier even on quick mobile taps
  private readonly slideSpeed = 540;
  private readonly slideDuration = 0.38; // ~205px slide distance: crosses cleanly underneath scaled Iron Warden

  // Timers & states
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private slideTimer = 0;
  private slideCooldown = 0;
  private invulnTimer = 0;
  private stunTimer = 0;
  private afterImageTimer = 0;

  // Sword transition & combat state
  private isDrawingSword = false;
  private isSheathingSword = false;
  private attackTimer = 0;
  private nextAttackIndex: 1 | 2 = 1;
  private queuedAttack = false;
  public activeHitbox: AttackHitbox | null = null;
  private wasOnFloor = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp = 100,
    maxHp = 100,
    initialSwordState: SwordState = 'sword_on_back'
  ) {
    super(scene, x, y, initialSwordState === 'sword_in_hand' ? 'garshasp_hand_idle' : 'garshasp_back_idle', 0);
    this.hp = hp;
    this.maxHp = maxHp;
    this.swordState = initialSwordState;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setScale(1.78);
    this.setDepth(20);
    this.setCollideWorldBounds(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(32, 64);
    body.setOffset(32, 32);
    body.setMaxVelocity(680, 920);

    this.play(this.stateAnim('idle'));
  }

  public get isSliding(): boolean {
    return this.slideTimer > 0;
  }

  public get isBusyInTransition(): boolean {
    return this.isDrawingSword || this.isSheathingSword;
  }

  private stateAnim(action: 'idle' | 'run' | 'jump' | 'slide' | 'hit' | 'death'): string {
    const prefix = this.swordState === 'sword_in_hand' ? 'garshasp_hand' : 'garshasp_back';
    return `${prefix}_${action}`;
  }

  public step(dt: number, input: InputSnapshot): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.isDead) {
      body.setVelocityX(0);
      return;
    }

    const onFloor = body.blocked.down;

    if (onFloor) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (input.jumpJustPressed) this.jumpBufferTimer = 0.13;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.stunTimer = Math.max(0, this.stunTimer - dt);

    // Stamina regen
    if (this.slideTimer <= 0 && this.attackTimer <= 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 38 * dt);
    }

    // Invulnerability blink
    if (this.invulnTimer > 0 && this.slideTimer <= 0) {
      this.setAlpha(Math.floor(this.invulnTimer * 24) % 2 === 0 ? 0.5 : 1);
    } else {
      this.setAlpha(1);
    }

    // Lock movement during uninterruptible draw / sheathe animations
    if (this.isDrawingSword || this.isSheathingSword) {
      body.setVelocityX(body.velocity.x * 0.78);
      this.wasOnFloor = onFloor;
      return;
    }

    // ---- Fast, Long Slide State ----
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      body.setVelocityX(this.facing * this.slideSpeed);
      this.afterImageTimer -= dt;
      if (this.afterImageTimer <= 0) {
        this.spawnAfterImage();
        this.afterImageTimer = 0.045;
      }
      if (this.slideTimer <= 0) {
        // Restore normal standing collision height (bottom = 32 + 64 = 96, exact boots!)
        body.setSize(32, 64);
        body.setOffset(32, 32);
        body.setVelocityX(this.facing * this.moveSpeed * 0.5);
      }
      this.wasOnFloor = onFloor;
      return;
    }

    // ---- Trigger Slide (Primary Evasion Mechanic — No Parry) ----
    if (
      input.dashJustPressed &&
      this.slideCooldown <= 0 &&
      this.stamina >= 22 &&
      this.stunTimer <= 0
    ) {
      if (input.moveX !== 0) this.facing = input.moveX;
      this.setFlipX(this.facing < 0);
      this.stamina -= 22;
      this.slideTimer = this.slideDuration;
      this.slideCooldown = 0.42;
      this.invulnTimer = Math.max(this.invulnTimer, this.slideDuration + 0.06);
      this.attackTimer = 0;
      this.activeHitbox = null;

      // Lower hitbox during slide so Garshasp slips cleanly under Iron Warden (bottom = 64 + 32 = 96)
      body.setSize(36, 32);
      body.setOffset(30, 64);
      this.play(this.stateAnim('slide'), true);
      AudioSystem.playDash();
      this.spawnDust(this.x, this.y + 42);
      return;
    }

    // ---- Attack / Sword Drawing ----
    if (input.attackJustPressed && this.stunTimer <= 0) {
      if (this.swordState === 'sword_on_back') {
        // First attack press ONLY draws the sword (does not trigger an attack)
        this.startDrawSword();
        return;
      }
      if (this.attackTimer > 0 && this.attackTimer < 0.22) {
        this.queuedAttack = true;
      } else if (this.attackTimer <= 0) {
        this.startSwordAttack(input.moveX);
      }
    }

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      if (this.activeHitbox) {
        const reach = 102;
        const hx = this.facing > 0 ? this.x + 12 : this.x - 12 - reach;
        this.activeHitbox.rect.setTo(hx, this.y - 48, reach, 96);
      }
      if (this.attackTimer <= 0.1) {
        this.activeHitbox = null;
      }
      body.setVelocityX(body.velocity.x * 0.82);
      if (this.attackTimer <= 0) {
        this.activeHitbox = null;
        if (this.queuedAttack) {
          this.queuedAttack = false;
          this.startSwordAttack(input.moveX);
        }
      }
      this.wasOnFloor = onFloor;
      return;
    }

    // ---- Horizontal Movement ----
    if (this.stunTimer <= 0) {
      const targetVx = input.moveX * this.moveSpeed;
      const accel = onFloor ? this.groundAccel : this.airAccel;
      const dv = targetVx - body.velocity.x;
      const maxStep = accel * dt;
      const newVx =
        Math.abs(dv) <= maxStep ? targetVx : body.velocity.x + Math.sign(dv) * maxStep;
      body.setVelocityX(newVx);

      if (input.moveX !== 0) {
        this.facing = input.moveX;
        this.setFlipX(this.facing < 0);
      }
    }

    // ---- Jump (Coyote + Buffer + Variable Height) ----
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.stunTimer <= 0) {
      body.setVelocityY(this.jumpVel);
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      AudioSystem.playJump();
      this.spawnDust(this.x, this.y + 44);
    }

    // Gentle variable jump cut so quick mobile taps still reach upper platforms effortlessly
    if (!input.jumpHeld && body.velocity.y < -440) {
      body.setVelocityY(body.velocity.y * 0.86);
    }

    if (onFloor && !this.wasOnFloor && body.velocity.y >= 0) {
      this.spawnDust(this.x, this.y + 44);
    }
    this.wasOnFloor = onFloor;

    // ---- State-Specific Animation Playback ----
    if (this.stunTimer > 0) {
      this.playIfNot(this.stateAnim('hit'));
    } else if (!onFloor) {
      this.playIfNot(this.stateAnim('jump'));
    } else if (Math.abs(body.velocity.x) > 20) {
      this.playIfNot(this.stateAnim('run'));
    } else {
      this.playIfNot(this.stateAnim('idle'));
    }
  }

  /**
   * First attack press when sword is on back:
   * Plays supplied `Put_Sword_out` (17f) and transitions to `sword_in_hand`.
   */
  private startDrawSword(): void {
    if (this.isDrawingSword || this.swordState === 'sword_in_hand') return;
    this.isDrawingSword = true;
    this.activeHitbox = null;
    this.queuedAttack = false;
    AudioSystem.playSword(1);
    this.play('garshasp_draw', true);
    this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (!this.active || this.isDead) return;
      this.isDrawingSword = false;
      this.swordState = 'sword_in_hand';
      this.nextAttackIndex = 1;
      this.play('garshasp_hand_idle', true);
    });
  }

  /**
   * Alternating 2-hit attack sequence (`garshasp_combo_1` <-> `garshasp_combo_2`).
   */
  private startSwordAttack(moveX: number): void {
    if (this.swordState !== 'sword_in_hand') return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (moveX !== 0) {
      this.facing = moveX;
      this.setFlipX(this.facing < 0);
    }

    const attackNum = this.nextAttackIndex;
    this.nextAttackIndex = attackNum === 1 ? 2 : 1;

    this.attackTimer = 0.42;
    body.setVelocityX(this.facing * 125);

    const animKey = attackNum === 1 ? 'garshasp_combo_1' : 'garshasp_combo_2';
    this.play(animKey, true);
    AudioSystem.playSword(attackNum);

    const reach = 102;
    const damage = attackNum === 1 ? 22 : 26;
    const hx = this.facing > 0 ? this.x + 12 : this.x - 12 - reach;
    this.activeHitbox = {
      rect: new Phaser.Geom.Rectangle(hx, this.y - 48, reach, 96),
      damage,
      knockbackX: this.facing * (attackNum === 2 ? 210 : 155),
      heavy: attackNum === 2,
      hitIds: new Set<string>(),
    };
  }

  /**
   * Shrine / Tomb prayer interaction:
   * Plays `Put_Sword_in` (17f) to return sword to back, transitions to `sword_on_back`,
   * heals to full, and invokes `onDone`.
   */
  public performShrinePrayer(onDone: () => void): void {
    if (this.isDead || this.isSheathingSword || this.isDrawingSword) return;
    this.isSheathingSword = true;
    this.attackTimer = 0;
    this.slideTimer = 0;
    this.activeHitbox = null;

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(0);

    const finishPrayer = () => {
      if (!this.active) return;
      this.isSheathingSword = false;
      this.swordState = 'sword_on_back';
      this.healFull();
      this.play('garshasp_back_idle', true);
      onDone();
    };

    if (this.swordState === 'sword_in_hand') {
      this.play('garshasp_sheathe', true);
      this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, finishPrayer);
    } else {
      // Already sword on back: brief solemn pause & golden aura
      this.play('garshasp_back_idle', true);
      this.scene.time.delayedCall(420, finishPrayer);
    }
  }

  public takeDamage(amount: number, fromX: number): boolean {
    if (this.isDead || this.invulnTimer > 0) return false;

    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    this.stunTimer = 0.22; // Brief stun so player recovers quickly
    this.attackTimer = 0;
    this.slideTimer = 0;
    this.isDrawingSword = false;
    this.isSheathingSword = false;
    this.activeHitbox = null;

    const dir = this.x >= fromX ? 1 : -1;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(32, 64);
    body.setOffset(32, 32);
    body.setVelocity(dir * 190, -180);

    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      AudioSystem.playPlayerDeath();
      this.scene.cameras.main.shake(200, 0.008);
      this.play(this.stateAnim('death'), true);
      return true;
    }

    AudioSystem.playPlayerHurt();
    this.scene.cameras.main.shake(120, 0.006);
    this.setTintFill(0xff6b78);
    this.scene.time.delayedCall(80, () => {
      if (this.active) this.clearTint();
    });

    this.play(this.stateAnim('hit'), true);
    return false;
  }

  public healFull(): void {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    const glow = this.scene.add
      .image(this.x, this.y, 'glow_warm')
      .setScale(1.8)
      .setAlpha(0.85)
      .setDepth(25)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: glow,
      scale: 3.0,
      alpha: 0,
      duration: 600,
      onComplete: () => glow.destroy(),
    });
  }

  private spawnAfterImage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setScale(this.scaleX, this.scaleY)
      .setFlipX(this.flipX)
      .setTint(0x6beeff)
      .setAlpha(0.38)
      .setDepth(19);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 200,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDust(x: number, y: number): void {
    const puff = this.scene.add
      .image(x, y, 'smoke_puff')
      .setScale(0.28)
      .setAlpha(0.45)
      .setDepth(18);
    this.scene.tweens.add({
      targets: puff,
      scale: 0.52,
      alpha: 0,
      y: y - 10,
      duration: 250,
      onComplete: () => puff.destroy(),
    });
  }

  private playIfNot(key: string): void {
    if (this.anims.currentAnim?.key !== key) {
      this.play(key, true);
    }
  }
}
