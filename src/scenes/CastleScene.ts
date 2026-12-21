import Phaser from 'phaser';
import { Bound } from '../entities/enemies/Bound';
import { ForsakenGuard } from '../entities/enemies/ForsakenGuard';
import { SpearBoss } from '../entities/enemies/SpearBoss';
import { AudioSystem } from '../systems/AudioSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { BaseLevelScene } from './BaseLevelScene';

/**
 * Level 2: ANCIENT CASTLE + THRONE BOSS ARENA
 * Massive gothic stone interior with stained glass, flickering blue braziers,
 * The Forsaken Guard & The Bound enemies, leading to Sir Malakor (The Spear Warden).
 */
export class CastleScene extends BaseLevelScene {
  private bossTriggered = false;
  private arenaGateBarrier: Phaser.GameObjects.Rectangle | null = null;
  private arenaGateCollider: Phaser.Physics.Arcade.Collider | null = null;

  constructor() {
    super('CastleScene');
  }

  public create(): void {
    const WORLD_W = 3760;
    const WORLD_H = 720;
    const GROUND_Y = 595;

    this.initLevelCore(WORLD_W, WORLD_H, 'Ancient Castle');
    AudioSystem.playTheme('castle');
    this.bossTriggered = false;

    // ---- Gothic Castle Backdrop (Nave & Cloisters: x 0..2520) ----
    this.add
      .tileSprite(0, 0, 2560, WORLD_H, 'tile_castle_wall')
      .setOrigin(0, 0)
      .setTileScale(0.9, 0.9)
      .setTint(0x4b5c6e)
      .setDepth(0);

    // ---- Throne Boss Arena Backdrop (x 2540..3760) using exact Throne Hall Art! ----
    const arenaBg = this.add
      .image(3150, WORLD_H / 2 - 20, 'throne_hall')
      .setDepth(1);
    const arenaScale = Math.max(1260 / arenaBg.width, WORLD_H / arenaBg.height);
    arenaBg.setScale(arenaScale);

    // ---- Solid Stone Floor ----
    this.buildTiledPlatform(0, GROUND_Y, WORLD_W, 130, 'tile_stone_brick', 0.65);

    // ---- Upper Cloister Platforms ----
    this.buildTiledPlatform(420, 465, 220, 24, 'tile_stone_top', 0.52);
    this.buildTiledPlatform(760, 365, 240, 24, 'tile_stone_top', 0.52);
    this.buildTiledPlatform(1280, 455, 230, 24, 'tile_stone_top', 0.52);
    this.buildTiledPlatform(1620, 365, 250, 24, 'tile_stone_top', 0.52);
    this.buildTiledPlatform(1980, 465, 190, 24, 'tile_stone_top', 0.52);

    // ---- Gothic Windows, Pillars, Banners, Statues, Blue Braziers ----
    const prop = (key: string, x: number, y: number, scale = 0.9, depth = 5) =>
      this.add.image(x, y, key).setOrigin(0.5, 1).setScale(scale).setDepth(depth);

    for (let x = 220; x <= 2300; x += 340) {
      prop(x % 680 === 220 ? 'prop_window_gothic' : 'prop_window_broken', x, 345, 1.3, 2);
      this.add
        .image(x, 230, 'glow_cyan')
        .setScale(2.1)
        .setAlpha(0.28)
        .setDepth(3)
        .setBlendMode(Phaser.BlendModes.ADD);
    }

    for (let x = 140; x <= 2460; x += 290) {
      prop('prop_pillar', x, GROUND_Y, 1.55, 4);
    }

    for (const bx of [360, 940, 1500, 2120]) {
      prop('prop_banner_blue', bx, 320, 1.0, 5);
      prop('brazier_blue', bx, GROUND_Y, 0.65, 7);
      const glow = this.add
        .image(bx, GROUND_Y - 56, 'glow_cyan')
        .setScale(1.45)
        .setAlpha(0.45)
        .setDepth(8)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: glow,
        alpha: 0.24,
        duration: 850 + Math.random() * 450,
        yoyo: true,
        repeat: -1,
      });
    }

    prop('prop_statue', 620, GROUND_Y, 1.25, 6);
    prop('prop_statue', 1840, GROUND_Y, 1.25, 6);
    prop('candles_group', 2410, GROUND_Y, 0.72, 7);

    // ---- Pre-Boss Shrine Checkpoint ----
    this.addShrine('castle_shrine_1', 2310, GROUND_Y);

    // ---- Castle Lore Collectibles ----
    this.addLorePickup('castle_decree', 880, 315);
    this.addLorePickup('castle_tome', 1745, 315);

    // ---- Return Portal to Forgotten Village ----
    this.portals.push({
      x: 75,
      y: GROUND_Y - 60,
      label: '[E] RETURN TO FORGOTTEN VILLAGE',
      onEnter: () => {
        this.saveData.scene = 'VillageScene';
        this.saveData.respawnX = 3090;
        this.saveData.respawnY = 520;
        this.saveData.hp = this.player.hp;
        SaveSystem.save(this.saveData);
        this.scene.start('VillageScene');
      },
    });

    // ---- Enemies: Forsaken Guards & The Bound ----
    this.enemies.push(new ForsakenGuard(this, 650, GROUND_Y - 70, 150));
    this.enemies.push(new ForsakenGuard(this, 1460, GROUND_Y - 70, 170));
    this.enemies.push(new ForsakenGuard(this, 2020, GROUND_Y - 70, 130));

    this.enemies.push(
      new Bound(this, 1080, 310, (x, y, vx, vy) => this.spawnProjectile(x, y, vx, vy, false))
    );
    this.enemies.push(
      new Bound(this, 1790, 290, (x, y, vx, vy) => this.spawnProjectile(x, y, vx, vy, false))
    );

    // ---- Boss: The Spear Warden — Sir Malakor ----
    this.boss = new SpearBoss(
      this,
      3340,
      GROUND_Y - 105,
      (x, y, dir) => this.spawnProjectile(x, y, dir * 320, 0, true),
      () => this.onBossDefeated()
    );
    this.enemies.push(this.boss);

    const spawnX = this.saveData.scene === 'CastleScene' ? this.saveData.respawnX : 140;
    const spawnY = this.saveData.scene === 'CastleScene' ? this.saveData.respawnY : GROUND_Y - 70;

    this.finalizePlayerAndCamera(spawnX, spawnY, WORLD_W, WORLD_H);
  }

  protected onLevelFixedStep(): void {
    // Trigger Boss Encounter when player enters the Throne Hall
    if (!this.bossTriggered && this.boss && !this.boss.isDead && this.player.x > 2630) {
      this.bossTriggered = true;
      this.boss.engaged = true;
      AudioSystem.playTheme('boss');
      this.game.events.emit('ui:areaBanner', 'THE SPEAR WARDEN — SIR MALAKOR');
      this.cameras.main.shake(260, 0.008);

      // Seal arena entrance with glowing turquoise mist barrier
      this.arenaGateBarrier = this.add
        .rectangle(2545, 360, 26, 480, 0x4de8f0, 0.28)
        .setStrokeStyle(2, 0x8af7ff, 0.8)
        .setDepth(25);
      this.physics.add.existing(this.arenaGateBarrier, true);
      this.arenaGateCollider = this.physics.add.collider(this.player, this.arenaGateBarrier);
    }
  }

  private onBossDefeated(): void {
    this.saveData.bossDefeated = true;
    SaveSystem.save(this.saveData);

    if (this.arenaGateBarrier) {
      this.arenaGateBarrier.destroy();
      this.arenaGateBarrier = null;
    }
    if (this.arenaGateCollider) {
      this.arenaGateCollider.destroy();
      this.arenaGateCollider = null;
    }

    this.time.delayedCall(1200, () => {
      this.game.events.emit('ui:victory');
    });
  }
}
