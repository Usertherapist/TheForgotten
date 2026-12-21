import Phaser from 'phaser';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSnapshot } from '../systems/InputSystem';

export interface AttackHitbox {
  rect: Phaser.Geom.Rectangle;
  damage: number;
  knockbackX: number;
  heavy: boolean;
  hitIds: Set<string>;
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  public hp = 100;
  public maxHp = 100;
  public stamina = 100;
  public maxStamina = 100;
  public facing = 1; // 1 right, -1 left
  public isDead = false;

  // Movement tuning (crisp Metroidvania feel)
  private readonly moveSpeed = 245;
  private readonly groundAccel = 2200;
  private readonly airAccel = 1500;
  private readonly jumpVel = -520;
  private readonly dashSpeed = 520;

  // Timers
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private hurtTimer = 0;
  private afterImageTimer = 0;

  // 3-hit combo state
  private attackTimer = 0;
  private comboStep = 0; // 0 none, 1, 2, 3
  private comboWindowTimer = 0;
  private queuedAttack = false;
  public activeHitbox: AttackHitbox | null = null;
  private wasOnFloor = false;

  constructor(scene: Phaser.Scene, x: number, y: number, hp = 100, maxHp = 100) {
    super(scene, x, y, 'player', 0);
    this.hp = hp;
    this.maxHp = maxHp;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setScale(0.76);
    this.setDepth(20);
    this.setCollideWorldBounds(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(48, 108);
    body.setOffset(72, 40);
    body.setMaxVelocity(620, 780);

    this.play('player_idle');
  }

  public step(dt: number, input: InputSnapshot): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.isDead) {
      body.setVelocityX(0);
      return;
    }

    const onFloor = body.blocked.down;

    // Timers tick down deterministically
    if (onFloor) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (input.jumpJustPressed) this.jumpBufferTimer = 0.12;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.comboWindowTimer = Math.max(0, this.comboWindowTimer - dt);

    // Stamina regeneration
    if (this.dashTimer <= 0 && this.attackTimer <= 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 34 * dt);
    }

    // Invulnerability blink
    if (this.invulnTimer > 0 && this.dashTimer <= 0) {
      this.setAlpha(Math.floor(this.invulnTimer * 24) % 2 === 0 ? 0.45 : 1);
    } else {
      this.setAlpha(1);
    }

    // ---- Dash State ----
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      body.setAllowGravity(false);
      body.setVelocity(this.facing * this.dashSpeed, 0);
      this.afterImageTimer -= dt;
      if (this.afterImageTimer <= 0) {
        this.spawnAfterImage();
        this.afterImageTimer = 0.035;
      }
      if (this.dashTimer <= 0) {
        body.setAllowGravity(true);
        body.setVelocityX(this.facing * this.moveSpeed * 0.55);
      }
      this.wasOnFloor = onFloor;
      return;
    }

    // ---- Trigger Dash ----
    if (
      input.dashJustPressed &&
      this.dashCooldown <= 0 &&
      this.stamina >= 28 &&
      this.hurtTimer <= 0
    ) {
      if (input.moveX !== 0) this.facing = input.moveX;
      this.setFlipX(this.facing < 0);
      this.stamina -= 28;
      this.dashTimer = 0.19;
      this.dashCooldown = 0.48;
      this.invulnTimer = Math.max(this.invulnTimer, 0.26);
      this.attackTimer = 0;
      this.activeHitbox = null;
      this.play('player_dash', true);
      AudioSystem.playDash();
      this.spawnAfterImage();
      return;
    }

    // ---- Attack / 3-Hit Combo ----
    if (input.attackJustPressed && this.hurtTimer <= 0) {
      if (this.attackTimer > 0 && this.attackTimer < 0.2) {
        this.queuedAttack = true;
      } else if (this.attackTimer <= 0) {
        this.startComboAttack(input.moveX);
      }
    }

    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      // Keep hitbox tracking player during active swing frames
      if (this.activeHitbox) {
        const reach = this.comboStep === 3 ? 88 : 72;
        const hx = this.facing > 0 ? this.x + 8 : this.x - 8 - reach;
        this.activeHitbox.rect.setTo(hx, this.y - 34, reach, 64);
      }
      if (this.attackTimer <= 0.08) {
        this.activeHitbox = null;
      }
      // Subtle forward friction during slash
      body.setVelocityX(body.velocity.x * 0.84);
      if (this.attackTimer <= 0) {
        this.activeHitbox = null;
        if (this.queuedAttack && this.comboStep < 3) {
          this.queuedAttack = false;
          this.startComboAttack(input.moveX);
        } else {
          this.queuedAttack = false;
          this.comboWindowTimer = 0.32;
        }
      }
      this.wasOnFloor = onFloor;
      return;
    }

    // ---- Horizontal Movement ----
    if (this.hurtTimer <= 0) {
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
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.hurtTimer <= 0) {
      body.setVelocityY(this.jumpVel);
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      AudioSystem.playJump();
      this.spawnDust(this.x, this.y + 42);
    }

    // Cut upward jump velocity if jump button released early
    if (!input.jumpHeld && body.velocity.y < -180) {
      body.setVelocityY(body.velocity.y * 0.62);
    }

    // Landing puff
    if (onFloor && !this.wasOnFloor && body.velocity.y >= 0) {
      this.spawnDust(this.x, this.y + 44);
    }
    this.wasOnFloor = onFloor;

    // ---- Animation State ----
    if (this.hurtTimer > 0) {
      this.playIfNot('player_hurt');
    } else if (!onFloor) {
      this.playIfNot(body.velocity.y < 0 ? 'player_jump' : 'player_fall');
    } else if (Math.abs(body.velocity.x) > 22) {
      this.playIfNot('player_run');
    } else {
      this.playIfNot('player_idle');
    }
  }

  private startComboAttack(moveX: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (moveX !== 0) {
      this.facing = moveX;
      this.setFlipX(this.facing < 0);
    }

    if (this.comboWindowTimer > 0 && this.comboStep > 0 && this.comboStep < 3) {
      this.comboStep++;
    } else {
      this.comboStep = 1;
    }

    const isHeavy = this.comboStep === 3;
    this.attackTimer = isHeavy ? 0.36 : 0.25;
    this.comboWindowTimer = 0;

    // Forward micro-lunge
    body.setVelocityX(this.facing * (isHeavy ? 185 : 115));

    const animKey =
      this.comboStep === 1 ? 'player_atk1' : this.comboStep === 2 ? 'player_atk2' : 'player_atk3';
    this.play(animKey, true);
    AudioSystem.playSword(this.comboStep);

    // Turquoise slash arc VFX
    const slash = this.scene.add
      .sprite(this.x + this.facing * 44, this.y - 6, 'slash_arc', 0)
      .setFlipX(this.facing < 0)
      .setScale(isHeavy ? 0.92 : 0.68)
      .setDepth(22)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.88);
    slash.play('slash_vfx');
    slash.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => slash.destroy());

    const reach = isHeavy ? 88 : 72;
    const damage = this.comboStep === 1 ? 18 : this.comboStep === 2 ? 22 : 34;
    const hx = this.facing > 0 ? this.x + 8 : this.x - 8 - reach;
    this.activeHitbox = {
      rect: new Phaser.Geom.Rectangle(hx, this.y - 34, reach, 64),
      damage,
      knockbackX: this.facing * (isHeavy ? 270 : 175),
      heavy: isHeavy,
      hitIds: new Set<string>(),
    };
  }

  public takeDamage(amount: number, fromX: number): boolean {
    if (this.isDead || this.invulnTimer > 0) return false;

    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.95;
    this.hurtTimer = 0.24;
    this.attackTimer = 0;
    this.activeHitbox = null;

    const dir = this.x >= fromX ? 1 : -1;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(true);
    body.setVelocity(dir * 220, -210);

    AudioSystem.playPlayerHurt();
    this.scene.cameras.main.shake(150, 0.008);
    this.setTintFill(0xff6b78);
    this.scene.time.delayedCall(90, () => this.clearTint());

    if (this.hp <= 0) {
      this.isDead = true;
      this.play('player_death', true);
      return true;
    }
    this.play('player_hurt', true);
    return false;
  }

  public healFull(): void {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    const glow = this.scene.add
      .image(this.x, this.y, 'glow_cyan')
      .setScale(1.8)
      .setAlpha(0.8)
      .setDepth(25)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: glow,
      scale: 2.8,
      alpha: 0,
      duration: 550,
      onComplete: () => glow.destroy(),
    });
  }

  private spawnAfterImage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, 'player', this.frame.name)
      .setScale(this.scaleX, this.scaleY)
      .setFlipX(this.flipX)
      .setTint(0x4de8f0)
      .setAlpha(0.45)
      .setDepth(19);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 210,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDust(x: number, y: number): void {
    const puff = this.scene.add
      .image(x, y, 'smoke_puff')
      .setScale(0.32)
      .setAlpha(0.5)
      .setDepth(18);
    this.scene.tweens.add({
      targets: puff,
      scale: 0.58,
      alpha: 0,
      y: y - 10,
      duration: 280,
      onComplete: () => puff.destroy(),
    });
  }

  private playIfNot(key: string): void {
    if (this.anims.currentAnim?.key !== key) {
      this.play(key, true);
    }
  }
}
