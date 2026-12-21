import Phaser from 'phaser';
import { Hollow } from '../entities/enemies/Hollow';
import { AudioSystem } from '../systems/AudioSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { BaseLevelScene } from './BaseLevelScene';

/**
 * Level 1: FORGOTTEN VILLAGE
 * 3-layer parallax dark-fantasy village with decaying wooden ruins, gravestones,
 * hidden alcove lore scroll, The Hollow enemies, Shrine checkpoints, and the Castle Gate.
 */
export class VillageScene extends BaseLevelScene {
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private bgFg!: Phaser.GameObjects.TileSprite;

  constructor() {
    super('VillageScene');
  }

  public create(): void {
    const WORLD_W = 3400;
    const WORLD_H = 720;
    const GROUND_Y = 590;

    this.initLevelCore(WORLD_W, WORLD_H, 'Forgotten Village');
    AudioSystem.playTheme('village');

    const { width, height } = this.scale;

    // ---- 3-Layer Parallax Background ----
    this.bgSky = this.add
      .tileSprite(0, 0, width, height, 'parallax_sky')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setTileScale(0.75, 1.45)
      .setDepth(0);

    this.bgMid = this.add
      .tileSprite(0, 175, width, 360, 'parallax_mid')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setTileScale(0.85, 1.05)
      .setDepth(1);

    this.bgFg = this.add
      .tileSprite(0, 290, width, 340, 'parallax_fg')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setTileScale(0.85, 0.95)
      .setDepth(2);

    // ---- Main Stone Cobble Ground ----
    this.buildTiledPlatform(0, GROUND_Y, 1380, 140, 'tile_stone_cobble', 0.65);
    // Small chasm over ruined ravine (x: 1380..1530) with wooden bridge platform
    this.buildTiledPlatform(1395, GROUND_Y - 12, 120, 26, 'tile_wood_plank', 0.55);
    this.buildTiledPlatform(1530, GROUND_Y, 1870, 140, 'tile_stone_cobble', 0.65);

    // ---- Elevated Platforms & Hidden Alcove ----
    // Early wooden scaffold leading to hidden western lore alcove
    this.buildTiledPlatform(560, 468, 160, 24, 'tile_wood_plank', 0.52);
    this.buildTiledPlatform(760, 365, 220, 24, 'tile_wood_dark', 0.52);

    // Mid-village ruined cottage terrace
    this.buildTiledPlatform(1680, 470, 210, 24, 'tile_wood_plank', 0.52);
    this.buildTiledPlatform(1960, 395, 180, 24, 'tile_stone_brick', 0.52);

    // Bridge approach ledges
    this.buildTiledPlatform(2450, 475, 170, 24, 'tile_stone_brick', 0.52);
    this.buildTiledPlatform(2710, 410, 170, 24, 'tile_wood_plank', 0.52);

    // ---- Village Props & Atmospheric Storytelling ----
    const prop = (key: string, x: number, y: number, scale = 0.85, depth = 7) =>
      this.add.image(x, y, key).setOrigin(0.5, 1).setScale(scale).setDepth(depth);

    prop('prop_tree_dead_1', 120, GROUND_Y, 1.05, 5);
    prop('prop_gravestone_1', 260, GROUND_Y, 0.85, 6);
    prop('prop_cross', 330, GROUND_Y, 0.85, 6);
    prop('prop_fence', 430, GROUND_Y, 0.9, 6);
    prop('prop_crate', 515, GROUND_Y, 0.72, 7);
    prop('prop_barrel', 555, GROUND_Y, 0.7, 7);
    prop('prop_roof_1', 870, 365, 1.05, 6);
    prop('prop_tree_dead_2', 1080, GROUND_Y, 0.95, 5);
    prop('prop_cart', 1210, GROUND_Y, 0.88, 7);
    prop('prop_well', 1780, GROUND_Y, 0.95, 7);
    prop('prop_gravestone_2', 2060, GROUND_Y, 0.85, 6);
    prop('prop_tree_dead_1', 2280, GROUND_Y, 1.1, 5);
    prop('prop_fence', 2560, GROUND_Y, 0.9, 6);
    prop('prop_arch_stone', 2840, GROUND_Y, 1.35, 6);
    prop('prop_banner_torn', 3090, GROUND_Y - 120, 0.95, 8);
    prop('prop_banner_blue', 3290, GROUND_Y - 120, 0.95, 8);

    // Hanging lanterns with warm flickering glows
    for (const lx of [390, 1140, 1920, 2660, 3120]) {
      prop('prop_lantern_hang', lx, GROUND_Y - 105, 0.75, 8);
      const g = this.add
        .image(lx, GROUND_Y - 125, 'glow_warm')
        .setScale(1.1)
        .setAlpha(0.45)
        .setDepth(9)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: g,
        alpha: 0.25,
        duration: 900 + Math.random() * 500,
        yoyo: true,
        repeat: -1,
      });
    }

    // ---- Shrines ----
    this.addShrine('village_shrine_1', 210, GROUND_Y);
    this.addShrine('village_shrine_2', 2180, GROUND_Y);

    // ---- Lore Collectibles ----
    this.addLorePickup('village_scroll', 865, 315); // Hidden elevated alcove!
    this.addLorePickup('village_letter', 2790, 360); // Near bridge lantern

    // ---- Enemies: The Hollow ----
    const hollowSpawns = [
      [680, GROUND_Y - 60, 140],
      [1040, GROUND_Y - 60, 150],
      [1780, 410, 80],
      [2010, GROUND_Y - 60, 160],
      [2640, GROUND_Y - 60, 170],
    ];
    for (const [hx, hy, range] of hollowSpawns) {
      this.enemies.push(new Hollow(this, hx, hy, range));
    }

    // ---- Castle Gate Portal at East End ----
    const gate = prop('prop_gate', 3210, GROUND_Y, 1.55, 8);
    const gateGlow = this.add
      .image(3210, GROUND_Y - 82, 'glow_cyan')
      .setScale(2.3)
      .setAlpha(0.42)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: gateGlow,
      alpha: 0.68,
      scale: 2.6,
      duration: 1300,
      yoyo: true,
      repeat: -1,
    });
    void gate;

    this.portals.push({
      x: 3210,
      y: GROUND_Y - 65,
      label: '[E] ENTER ANCIENT CASTLE',
      onEnter: () => {
        AudioSystem.playShrine();
        this.saveData.scene = 'CastleScene';
        this.saveData.checkpointId = 'castle_entrance';
        this.saveData.respawnX = 140;
        this.saveData.respawnY = 520;
        this.saveData.hp = this.player.hp;
        SaveSystem.save(this.saveData);

        this.cameras.main.fadeOut(650, 4, 7, 12);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('CastleScene');
        });
      },
    });

    // Spawn player at saved checkpoint if in VillageScene, else start
    const spawnX = this.saveData.scene === 'VillageScene' ? this.saveData.respawnX : 140;
    const spawnY = this.saveData.scene === 'VillageScene' ? this.saveData.respawnY : GROUND_Y - 70;

    this.finalizePlayerAndCamera(spawnX, spawnY, WORLD_W, WORLD_H);
  }

  protected onLevelFixedStep(): void {
    const camX = this.cameras.main.scrollX;
    this.bgSky.tilePositionX = camX * 0.08;
    this.bgMid.tilePositionX = camX * 0.28;
    this.bgFg.tilePositionX = camX * 0.56;
  }
}
