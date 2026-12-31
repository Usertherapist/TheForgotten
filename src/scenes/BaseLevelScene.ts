import Phaser from 'phaser';
import { FixedStepSimulation } from '../core/SimulationLoop';
import { BaseEnemy } from '../entities/enemies/BaseEnemy';
import { IronWarden } from '../entities/enemies/IronWarden';
import { Player } from '../entities/Player';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSystem } from '../systems/InputSystem';
import { PlayableSceneKey, SaveData, SaveSystem } from '../systems/SaveSystem';

export interface ShrineObj {
  id: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Image;
  activated: boolean;
}

export interface PortalObj {
  x: number;
  y: number;
  label: string;
  onEnter: () => void;
}

/**
 * Shared Level Base for Forest, Castle, and Boss Arena.
 * Implements Zarvan-inspired fixed-timestep simulation, visual+geometric map alignment,
 * Gothic Shrine checkpoints (prayer + sword sheathing + full heal + persistent save),
 * retained turquoise halo/orb projectiles for The Bound, and Soulslike Death/World Reset.
 */
export abstract class BaseLevelScene extends Phaser.Scene {
  protected sim = new FixedStepSimulation();
  protected inputSys!: InputSystem;
  protected saveData!: SaveData;
  protected player!: Player;
  protected solids!: Phaser.Physics.Arcade.StaticGroup;
  protected oneWayPlatforms!: Phaser.Physics.Arcade.StaticGroup;
  protected enemies: BaseEnemy[] = [];
  protected projectiles!: Phaser.Physics.Arcade.Group;
  protected shrines: ShrineObj[] = [];
  protected portals: PortalObj[] = [];
  protected boss: IronWarden | null = null;
  protected areaName = 'THE OVERGROWN WILDS';
  protected deathHandled = false;

  protected initLevelCore(worldW: number, worldH: number, areaName: string): void {
    this.areaName = areaName;
    this.sim.reset();
    this.enemies = [];
    this.shrines = [];
    this.portals = [];
    this.boss = null;
    this.deathHandled = false;

    this.saveData = SaveSystem.load();
    this.inputSys = new InputSystem(this);

    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.solids = this.physics.add.staticGroup();
    this.oneWayPlatforms = this.physics.add.staticGroup();
    this.projectiles = this.physics.add.group({ allowGravity: false });

    this.game.events.emit('ui:sceneChanged', this.scene.key);
    this.game.events.emit('ui:areaBanner', areaName);
    this.cameras.main.fadeIn(650, 4, 7, 12);
  }

  /** Add invisible geometric solid floor/wall aligned precisely to the Visual Map */
  protected addSolidRect(x0: number, y0: number, width: number, height: number): void {
    const zone = this.add.zone(x0 + width / 2, y0 + height / 2, width, height);
    this.physics.add.existing(zone, true);
    this.solids.add(zone);
  }

  /** Add one-way walkable platform surface aligned precisely to the Visual Map */
  protected addPlatform(x0: number, yTop: number, x1: number, thickness = 18): void {
    const width = x1 - x0;
    const zone = this.add.zone(x0 + width / 2, yTop + thickness / 2, width, thickness);
    this.physics.add.existing(zone, true);
    const body = zone.body as Phaser.Physics.Arcade.StaticBody;
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
    this.oneWayPlatforms.add(zone);
  }

  /** Place one of the two Gothic Shrine Awakening sanctuaries (Forest Shrine or Castle Shrine) */
  protected addGothicShrine(id: string, x: number, groundY: number): ShrineObj {
    const alreadyLit = this.saveData.activatedShrines.includes(id);
    const sprite = this.add
      .sprite(x, groundY, 'gothic_shrine', alreadyLit ? 7 : 0)
      .setOrigin(0.5, 1)
      .setScale(0.76)
      .setDepth(12);

    const glow = this.add
      .image(x, groundY - 96, 'glow_warm')
      .setScale(alreadyLit ? 2.4 : 0.6)
      .setAlpha(alreadyLit ? 0.55 : 0.14)
      .setDepth(11)
      .setBlendMode(Phaser.BlendModes.ADD);

    if (alreadyLit) {
      sprite.play('shrine_lit');
    }

    const obj: ShrineObj = { id, x, y: groundY - 60, sprite, glow, activated: alreadyLit };
    this.shrines.push(obj);
    return obj;
  }

  /** Retained turquoise halo/orb ranged attack for The Bound */
  protected spawnBoundProjectile(x: number, y: number, vx: number, vy: number): void {
    const proj = this.projectiles.create(x, y, 'hit_spark') as Phaser.Physics.Arcade.Image;
    proj.setScale(0.56);
    proj.setDepth(24);
    proj.setBlendMode(Phaser.BlendModes.ADD);
    proj.setVelocity(vx, vy);
    proj.setData('damage', 16);

    // Subtle trailing halo pulse
    this.tweens.add({
      targets: proj,
      angle: 360,
      duration: 900,
      repeat: -1,
    });

    this.time.delayedCall(2600, () => {
      if (proj.active) proj.destroy();
    });
  }

  protected finalizePlayerAndCamera(
    spawnX: number,
    spawnY: number,
    worldW: number,
    worldH: number
  ): void {
    this.player = new Player(
      this,
      spawnX,
      spawnY,
      this.saveData.hp > 0 ? this.saveData.hp : this.saveData.maxHp,
      this.saveData.maxHp || 100,
      this.saveData.swordState
    );

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.player, this.oneWayPlatforms);

    for (const enemy of this.enemies) {
      this.physics.add.collider(enemy, this.solids);
      this.physics.add.collider(enemy, this.oneWayPlatforms);
    }

    // [ادیت دوربین]: +22% zoom & snappy action follow so characters are clearly readable on mobile
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(1.22);
    this.cameras.main.startFollow(this.player, true, 0.22, 0.22);
    this.cameras.main.setFollowOffset(0, 12);

    // Subtle atmospheric dust motes
    this.add
      .particles(0, 0, 'dust_mote', {
        x: { min: 0, max: worldW },
        y: { min: 40, max: worldH - 40 },
        lifespan: { min: 4500, max: 8500 },
        speedX: { min: -14, max: -3 },
        speedY: { min: -10, max: 5 },
        scale: { start: 0.35, end: 0.08 },
        alpha: { start: 0, end: 0.38 },
        tint: [0x8ee8f5, 0xc7d9e0],
        frequency: 170,
        blendMode: 'ADD',
      })
      .setDepth(28);

    // Immediately broadcast initial HUD state so health bars are synced from frame 1
    this.emitHudState();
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

    // Update enemies & resolve combat hitboxes
    const hitbox = this.player.activeHitbox;
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.isDead) continue;
      enemy.stepAI(dt, this.player);

      // Player sword hits enemy
      if (hitbox && !hitbox.hitIds.has(enemy.uid)) {
        const eb = enemy.getBounds();
        if (Phaser.Geom.Intersects.RectangleToRectangle(hitbox.rect, eb)) {
          hitbox.hitIds.add(enemy.uid);
          const killed = enemy.takeHit(hitbox.damage, hitbox.knockbackX, hitbox.heavy, this.player.x);
          this.sim.triggerHitStop(hitbox.heavy || killed ? 0.06 : 0.032);
          this.cameras.main.shake(hitbox.heavy ? 100 : 55, hitbox.heavy ? 0.005 : 0.0025);
        }
      }

      // Ordinary enemy body contact (Iron Warden has contactDamage = 0 and manages slide-underneath itself)
      if (!this.player.isDead && !enemy.isDead && enemy.contactDamage > 0 && !this.player.isSliding) {
        const pb = this.player.body as Phaser.Physics.Arcade.Body;
        const eb = enemy.body as Phaser.Physics.Arcade.Body;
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

    // Bound ranged projectiles vs player
    this.projectiles.children.each((child) => {
      const p = child as Phaser.Physics.Arcade.Image;
      if (!p.active || this.player.isDead) return true;
      if (Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y) < 32) {
        if (!this.player.isSliding) {
          this.player.takeDamage((p.getData('damage') as number) || 16, p.x);
          p.destroy();
        }
      }
      return true;
    });

    // Interactions (Shrines & Area Portals)
    let prompt: string | undefined;

    if (!this.player.isDead && !this.player.isBusyInTransition) {
      for (const sh of this.shrines) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, sh.x, sh.y) < 105) {
          prompt = sh.activated ? '[E] PRAY AT SHRINE' : '[E] AWAKEN SHRINE';
          if (input.interactJustPressed) {
            this.activateShrine(sh);
          }
          break;
        }
      }

      if (!prompt) {
        for (const portal of this.portals) {
          if (Phaser.Math.Distance.Between(this.player.x, this.player.y, portal.x, portal.y) < 105) {
            prompt = portal.label;
            if (input.interactJustPressed) {
              portal.onEnter();
            }
            break;
          }
        }
      }
    }

    // Soulslike Death & Full World Reset at Latest Activated Shrine
    if (this.player.isDead && !this.deathHandled) {
      this.deathHandled = true;
      this.emitHudState(prompt); // Immediately push 0 HP to HUD before death screen!
      this.game.events.emit('ui:death', () => {
        // Reload latest persistent checkpoint (preserves activatedShrines & bossDefeated, resets all enemies)
        const save = SaveSystem.load();
        save.scene = save.respawnScene;
        save.hp = save.maxHp;
        save.swordState = 'sword_on_back';
        SaveSystem.save(save);
        this.scene.start(save.respawnScene);
      });
      return;
    }

    this.emitHudState(prompt);
  }

  protected emitHudState(interactPrompt?: string): void {
    this.game.events.emit('hud:update', {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      swordState: this.player.swordState,
      areaName: this.areaName,
      bossName: this.boss?.engaged ? 'IRON WARDEN' : undefined,
      bossHp: this.boss?.engaged ? this.boss.hp : undefined,
      bossMaxHp: this.boss?.engaged ? this.boss.maxHp : undefined,
      interactPrompt,
    });
  }

  protected onLevelFixedStep(_dt: number): void {
    // Subclass hook
  }

  private activateShrine(sh: ShrineObj): void {
    AudioSystem.playShrine();

    if (!sh.activated) {
      sh.activated = true;
      sh.sprite.play('shrine_awaken');
      sh.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        if (sh.sprite.active) sh.sprite.play('shrine_lit');
      });
      this.tweens.add({
        targets: sh.glow,
        scale: 2.6,
        alpha: 0.62,
        duration: 700,
      });
    }

    // Play Garshasp's prayer + sword-sheathing animation (`Put_Sword_in`) -> `sword_on_back` + full heal!
    this.player.performShrinePrayer(() => {
      if (!this.saveData.activatedShrines.includes(sh.id)) {
        this.saveData.activatedShrines.push(sh.id);
      }
      const currentScene = this.scene.key as PlayableSceneKey;
      this.saveData.scene = currentScene;
      this.saveData.respawnScene = currentScene;
      this.saveData.checkpointId = sh.id;
      this.saveData.respawnX = sh.x;
      this.saveData.respawnY = sh.y;
      this.saveData.hp = this.player.maxHp;
      this.saveData.swordState = 'sword_on_back';
      SaveSystem.save(this.saveData);

      this.emitHudState();
      this.game.events.emit('ui:areaBanner', 'SHRINE AWAKENED — PROGRESS SAVED');
    });
  }
}
