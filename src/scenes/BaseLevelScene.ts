import Phaser from 'phaser';
import { FixedStepSimulation } from '../core/SimulationLoop';
import { LORE_ENTRIES, TOTAL_LORE_COUNT } from '../data/lore';
import { BaseEnemy } from '../entities/enemies/BaseEnemy';
import { SpearBoss } from '../entities/enemies/SpearBoss';
import { Player } from '../entities/Player';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSystem } from '../systems/InputSystem';
import { SaveData, SaveSystem } from '../systems/SaveSystem';

export interface ShrineObj {
  id: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Image;
  activated: boolean;
}

export interface LorePickupObj {
  id: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  collected: boolean;
}

export interface PortalObj {
  x: number;
  y: number;
  label: string;
  onEnter: () => void;
}

export abstract class BaseLevelScene extends Phaser.Scene {
  protected sim = new FixedStepSimulation();
  protected inputSys!: InputSystem;
  protected saveData!: SaveData;
  protected player!: Player;
  protected solids!: Phaser.Physics.Arcade.StaticGroup;
  protected enemies: BaseEnemy[] = [];
  protected projectiles!: Phaser.Physics.Arcade.Group;
  protected shrines: ShrineObj[] = [];
  protected lorePickups: LorePickupObj[] = [];
  protected portals: PortalObj[] = [];
  protected boss: SpearBoss | null = null;
  protected areaName = 'FORGOTTEN VILLAGE';
  protected deathHandled = false;

  protected initLevelCore(worldW: number, worldH: number, areaName: string): void {
    this.areaName = areaName;
    this.sim.reset();
    this.enemies = [];
    this.shrines = [];
    this.lorePickups = [];
    this.portals = [];
    this.boss = null;
    this.deathHandled = false;

    this.saveData = SaveSystem.load();
    this.inputSys = new InputSystem(this);

    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.solids = this.physics.add.staticGroup();
    this.projectiles = this.physics.add.group({ allowGravity: false });

    this.game.events.emit('ui:sceneChanged', this.scene.key);
    this.game.events.emit('ui:areaBanner', areaName);
    this.cameras.main.fadeIn(700, 4, 7, 12);
  }

  protected finalizePlayerAndCamera(spawnX: number, spawnY: number, worldW: number, worldH: number): void {
    this.player = new Player(this, spawnX, spawnY, this.saveData.hp || 100, this.saveData.maxHp || 100);
    this.physics.add.collider(this.player, this.solids);

    this.enemies.forEach((e) => {
      this.physics.add.collider(e, this.solids);
    });

    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setFollowOffset(0, 40);

    // Ambient drifting dust/fog motes
    this.add
      .particles(0, 0, 'dust_mote', {
        x: { min: 0, max: worldW },
        y: { min: 40, max: worldH - 40 },
        lifespan: { min: 4000, max: 8000 },
        speedX: { min: -18, max: -4 },
        speedY: { min: -12, max: 6 },
        scale: { start: 0.4, end: 0.08 },
        alpha: { start: 0, end: 0.45 },
        tint: [0x6beeff, 0xa8c6d4],
        frequency: 140,
        blendMode: 'ADD',
      })
      .setDepth(28);
  }

  /** Build a tiled solid stone/wood floor or platform using real sliced tiles */
  protected buildTiledPlatform(
    x: number,
    y: number,
    width: number,
    height: number,
    tileKey: string,
    tileScale = 0.65
  ): Phaser.GameObjects.TileSprite {
    const ts = this.add
      .tileSprite(x + width / 2, y + height / 2, width, height, tileKey)
      .setTileScale(tileScale, tileScale)
      .setDepth(10);
    this.physics.add.existing(ts, true);
    this.solids.add(ts);
    return ts;
  }

  protected addShrine(id: string, x: number, groundY: number): ShrineObj {
    const alreadyLit = this.saveData.activatedShrines.includes(id);
    const sprite = this.add
      .sprite(x, groundY, 'shrine', alreadyLit ? 5 : 0)
      .setOrigin(0.5, 1)
      .setScale(0.54)
      .setDepth(12);

    const glow = this.add
      .image(x, groundY - 76, 'glow_cyan')
      .setScale(alreadyLit ? 2.1 : 0.7)
      .setAlpha(alreadyLit ? 0.55 : 0.15)
      .setDepth(11)
      .setBlendMode(Phaser.BlendModes.ADD);

    if (alreadyLit) {
      sprite.play('shrine_lit');
    }

    const obj: ShrineObj = { id, x, y: groundY - 56, sprite, glow, activated: alreadyLit };
    this.shrines.push(obj);
    return obj;
  }

  protected addLorePickup(id: string, x: number, y: number): LorePickupObj | null {
    const entry = LORE_ENTRIES[id];
    if (!entry) return null;
    const collected = this.saveData.collectedLore.includes(id);

    const glow = this.add
      .image(x, y, 'glow_cyan')
      .setScale(1.0)
      .setAlpha(collected ? 0.12 : 0.48)
      .setDepth(13)
      .setBlendMode(Phaser.BlendModes.ADD);

    const sprite = this.add
      .image(x, y, entry.icon)
      .setScale(0.45)
      .setAlpha(collected ? 0.45 : 1)
      .setDepth(14);

    this.tweens.add({
      targets: [sprite, glow],
      y: y - 8,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const obj: LorePickupObj = { id, x, y, sprite, glow, collected };
    this.lorePickups.push(obj);
    return obj;
  }

  protected spawnProjectile(x: number, y: number, vx: number, vy: number, isWave = false): void {
    const tex = isWave ? 'blue_flame' : 'hit_spark';
    const proj = this.projectiles.create(x, y, tex) as Phaser.Physics.Arcade.Image;
    proj.setScale(isWave ? 0.72 : 0.48);
    proj.setDepth(24);
    proj.setBlendMode(Phaser.BlendModes.ADD);
    proj.setVelocity(vx, vy);
    proj.setData('damage', isWave ? 22 : 14);

    this.time.delayedCall(2400, () => {
      if (proj.active) proj.destroy();
    });
  }

  public update(_time: number, delta: number): void {
    this.sim.advance(delta, (dt) => this.fixedStep(dt));
  }

  protected fixedStep(dt: number): void {
    const input = this.inputSys.poll();

    if (input.pauseJustPressed) {
      this.game.events.emit('ui:pauseToggle');
      return;
    }

    this.player.step(dt, input);
    this.onLevelFixedStep(dt);

    // Update enemies & combat collisions
    const hitbox = this.player.activeHitbox;
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.isDead) continue;
      enemy.stepAI(dt, this.player);

      // Player sword hits enemy
      if (hitbox && !hitbox.hitIds.has(enemy.uid)) {
        const eb = enemy.getBounds();
        if (Phaser.Geom.Intersects.RectangleToRectangle(hitbox.rect, eb)) {
          hitbox.hitIds.add(enemy.uid);
          const killed = enemy.takeHit(hitbox.damage, hitbox.knockbackX, hitbox.heavy);
          this.sim.triggerHitStop(hitbox.heavy || killed ? 0.065 : 0.035);
          this.cameras.main.shake(hitbox.heavy ? 120 : 65, hitbox.heavy ? 0.006 : 0.003);
        }
      }

      // Enemy body contact hits player
      if (!this.player.isDead && !enemy.isDead) {
        const pb = (this.player.body as Phaser.Physics.Arcade.Body);
        const eb = (enemy.body as Phaser.Physics.Arcade.Body);
        if (
          pb &&
          eb &&
          eb.enable &&
          Phaser.Geom.Intersects.RectangleToRectangle(
            new Phaser.Geom.Rectangle(pb.x, pb.y, pb.width, pb.height),
            new Phaser.Geom.Rectangle(eb.x, eb.y, eb.width, eb.height)
          )
        ) {
          this.player.takeDamage(enemy.contactDamage, enemy.x);
        }
      }
    }

    // Projectiles vs player
    this.projectiles.children.each((child) => {
      const p = child as Phaser.Physics.Arcade.Image;
      if (!p.active || this.player.isDead) return true;
      if (Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y) < 34) {
        this.player.takeDamage((p.getData('damage') as number) || 14, p.x);
        p.destroy();
      }
      return true;
    });

    // Interactions (Shrines, Lore, Portals)
    let prompt: string | undefined;

    for (const sh of this.shrines) {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, sh.x, sh.y) < 88) {
        prompt = sh.activated ? '[E] REST AT SHRINE' : '[E] KINDLE SHRINE';
        if (input.interactJustPressed) {
          this.activateShrine(sh);
        }
        break;
      }
    }

    if (!prompt) {
      for (const lp of this.lorePickups) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, lp.x, lp.y) < 68) {
          prompt = `[E] READ ${LORE_ENTRIES[lp.id].title.toUpperCase()}`;
          if (input.interactJustPressed) {
            this.collectLore(lp);
          }
          break;
        }
      }
    }

    if (!prompt) {
      for (const portal of this.portals) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, portal.x, portal.y) < 92) {
          prompt = portal.label;
          if (input.interactJustPressed) {
            portal.onEnter();
          }
          break;
        }
      }
    }

    // Handle Player Death -> Respawn loop
    if (this.player.isDead && !this.deathHandled) {
      this.deathHandled = true;
      this.game.events.emit('ui:death', () => {
        const save = SaveSystem.load();
        save.hp = save.maxHp;
        SaveSystem.save(save);
        this.scene.start(save.scene);
      });
    }

    // Push HUD snapshot
    this.game.events.emit('hud:update', {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      areaName: this.areaName,
      loreCount: this.saveData.collectedLore.length,
      totalLore: TOTAL_LORE_COUNT,
      bossName: this.boss?.engaged ? 'THE SPEAR WARDEN — SIR MALAKOR' : undefined,
      bossHp: this.boss?.engaged ? this.boss.hp : undefined,
      bossMaxHp: this.boss?.engaged ? this.boss.maxHp : undefined,
      bossPhase: this.boss?.phase,
      interactPrompt: prompt,
    });
  }

  protected onLevelFixedStep(_dt: number): void {
    // Override in subclasses for parallax / boss triggers
  }

  private activateShrine(sh: ShrineObj): void {
    AudioSystem.playShrine();
    this.player.healFull();

    if (!sh.activated) {
      sh.activated = true;
      sh.sprite.play('shrine_activate');
      sh.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        sh.sprite.play('shrine_lit');
      });
      this.tweens.add({
        targets: sh.glow,
        scale: 2.3,
        alpha: 0.62,
        duration: 600,
      });
    }

    if (!this.saveData.activatedShrines.includes(sh.id)) {
      this.saveData.activatedShrines.push(sh.id);
    }
    this.saveData.scene = this.scene.key as 'VillageScene' | 'CastleScene';
    this.saveData.checkpointId = sh.id;
    this.saveData.respawnX = sh.x;
    this.saveData.respawnY = sh.y;
    this.saveData.hp = this.player.maxHp;
    SaveSystem.save(this.saveData);

    this.game.events.emit('ui:areaBanner', 'SHRINE KINDLED — PROGRESS SAVED');
  }

  private collectLore(lp: LorePickupObj): void {
    if (!lp.collected) {
      lp.collected = true;
      lp.sprite.setAlpha(0.45);
      lp.glow.setAlpha(0.12);
      if (!this.saveData.collectedLore.includes(lp.id)) {
        this.saveData.collectedLore.push(lp.id);
        SaveSystem.save(this.saveData);
      }
    }
    this.game.events.emit('ui:lore', LORE_ENTRIES[lp.id]);
  }
}
