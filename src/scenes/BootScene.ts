import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public preload(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    this.cameras.main.setBackgroundColor('#06090f');

    const title = this.add
      .text(cx, cy - 54, 'THE FORGOTTEN', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '34px',
        color: '#cfe7f0',
        letterSpacing: 8,
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(cx, cy - 16, 'AWAKENING THE ASHES...', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '15px',
        color: '#6e94a8',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 28, 320, 8, 0x131d2b).setStrokeStyle(1, 0x2b4d63);
    const barFill = this.add.rectangle(cx - 158, cy + 28, 0, 4, 0x4de1e8).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = 316 * val;
    });

    this.load.on('complete', () => {
      title.destroy();
      subtitle.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // ---- Backgrounds ----
    this.load.image('throne_hall', 'assets/backgrounds/throne_hall.png');
    this.load.image('parallax_sky', 'assets/backgrounds/parallax_sky.png');
    this.load.image('parallax_mid', 'assets/backgrounds/parallax_mid.png');
    this.load.image('parallax_fg', 'assets/backgrounds/parallax_fg.png');

    // ---- Character & Enemy Spritesheets ----
    this.load.spritesheet('player', 'assets/sprites/player.png', { frameWidth: 192, frameHeight: 152 });
    this.load.spritesheet('hollow', 'assets/sprites/hollow.png', { frameWidth: 160, frameHeight: 124 });
    this.load.spritesheet('guard', 'assets/sprites/guard.png', { frameWidth: 144, frameHeight: 128 });
    this.load.spritesheet('bound', 'assets/sprites/bound.png', { frameWidth: 144, frameHeight: 144 });
    this.load.spritesheet('spear_boss', 'assets/sprites/spear_boss.png', { frameWidth: 272, frameHeight: 196 });

    // ---- Shrines & VFX ----
    this.load.spritesheet('shrine', 'assets/vfx/shrine.png', { frameWidth: 320, frameHeight: 332 });
    this.load.spritesheet('slash_arc', 'assets/vfx/slash_arc.png', { frameWidth: 160, frameHeight: 120 });
    this.load.image('brazier_blue', 'assets/vfx/brazier_blue.png');
    this.load.image('candles_group', 'assets/vfx/candles_group.png');
    this.load.image('lantern_blue', 'assets/vfx/lantern_blue.png');
    this.load.image('hit_spark', 'assets/vfx/hit_spark.png');
    this.load.image('smoke_puff', 'assets/vfx/smoke_puff.png');
    this.load.image('blue_flame', 'assets/vfx/blue_flame.png');

    // ---- Lore Collectibles ----
    for (const key of [
      'lore_scroll',
      'lore_decree',
      'lore_letter',
      'lore_book',
      'lore_open_book',
      'lore_key',
      'lore_amulet',
    ]) {
      this.load.image(key, `assets/vfx/${key}.png`);
    }

    // ---- UI ----
    for (const key of [
      'player_hp_frame',
      'boss_hp_frame',
      'btn_left',
      'btn_right',
      'btn_jump',
      'btn_attack',
      'btn_heavy',
      'btn_dash',
      'btn_pause',
      'btn_interact',
      'icon_heart',
      'icon_skull',
      'icon_scroll',
      'icon_shrine',
      'icon_key',
    ]) {
      this.load.image(key, `assets/ui/${key}.png`);
    }

    // ---- Modular Tiles & Props ----
    for (const key of [
      'tile_stone_top',
      'tile_stone_dark',
      'tile_stone_cobble',
      'tile_stone_brick',
      'tile_stone_wall',
      'tile_castle_wall',
      'tile_castle_blue',
      'tile_wood_plank',
      'tile_wood_dark',
      'prop_banner_blue',
      'prop_banner_torn',
      'prop_window_gothic',
      'prop_window_broken',
      'prop_fence',
      'prop_gate',
      'prop_arch_stone',
      'prop_pillar',
      'prop_statue',
      'prop_tree_dead_1',
      'prop_tree_dead_2',
      'prop_gravestone_1',
      'prop_gravestone_2',
      'prop_cross',
      'prop_lantern_hang',
      'prop_crate',
      'prop_barrel',
      'prop_chest',
      'prop_cart',
      'prop_wood_platform',
      'prop_roof_1',
      'prop_well',
      'prop_chain',
    ]) {
      this.load.image(key, `assets/tilesets/${key}.png`);
    }
  }

  public create(): void {
    this.createAnimations();
    this.createParticleTextures();
    this.scene.start('MainMenuScene');
  }

  private createParticleTextures(): void {
    // Crisp soft dust mote
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 3);
    g.generateTexture('dust_mote', 8, 8);
    g.clear();

    // Soft radial glow for turquoise candles & shrines
    for (let r = 48; r >= 4; r -= 4) {
      const alpha = ((48 - r) / 48) * 0.08;
      g.fillStyle(0x4de8f0, alpha);
      g.fillCircle(48, 48, r);
    }
    g.generateTexture('glow_cyan', 96, 96);
    g.clear();

    for (let r = 36; r >= 4; r -= 4) {
      const alpha = ((36 - r) / 36) * 0.1;
      g.fillStyle(0xffc978, alpha);
      g.fillCircle(36, 36, r);
    }
    g.generateTexture('glow_warm', 72, 72);
    g.destroy();
  }

  private createAnimations(): void {
    const range = (row: number, cols: number, count: number, startOffset = 0) =>
      this.anims.generateFrameNumbers('player', {
        start: row * cols + startOffset,
        end: row * cols + startOffset + count - 1,
      });

    // Player (10 cols per row)
    this.anims.create({ key: 'player_idle', frames: range(0, 10, 7), frameRate: 7, repeat: -1 });
    this.anims.create({ key: 'player_run', frames: range(1, 10, 9), frameRate: 13, repeat: -1 });
    this.anims.create({ key: 'player_jump', frames: range(2, 10, 4, 0), frameRate: 12, repeat: 0 });
    this.anims.create({ key: 'player_fall', frames: range(2, 10, 3, 4), frameRate: 10, repeat: -1 });
    this.anims.create({ key: 'player_land', frames: range(2, 10, 3, 7), frameRate: 14, repeat: 0 });
    this.anims.create({ key: 'player_atk1', frames: range(3, 10, 7), frameRate: 18, repeat: 0 });
    this.anims.create({ key: 'player_atk2', frames: range(4, 10, 7), frameRate: 18, repeat: 0 });
    this.anims.create({ key: 'player_atk3', frames: range(5, 10, 10), frameRate: 20, repeat: 0 });
    this.anims.create({ key: 'player_dash', frames: range(6, 10, 7), frameRate: 22, repeat: 0 });
    this.anims.create({ key: 'player_hurt', frames: range(7, 10, 3, 0), frameRate: 12, repeat: 0 });
    this.anims.create({ key: 'player_death', frames: range(7, 10, 8, 0), frameRate: 10, repeat: 0 });

    // Hollow (7 cols per row: [6, 7, 3, 6])
    this.anims.create({
      key: 'hollow_idle',
      frames: this.anims.generateFrameNumbers('hollow', { start: 0, end: 5 }),
      frameRate: 6,
      repeat: -1,
    });
    this.anims.create({
      key: 'hollow_walk',
      frames: this.anims.generateFrameNumbers('hollow', { start: 7, end: 13 }),
      frameRate: 9,
      repeat: -1,
    });
    this.anims.create({
      key: 'hollow_attack',
      frames: this.anims.generateFrameNumbers('hollow', { start: 14, end: 16 }),
      frameRate: 9,
      repeat: 0,
    });
    this.anims.create({
      key: 'hollow_death',
      frames: this.anims.generateFrameNumbers('hollow', { start: 21, end: 26 }),
      frameRate: 10,
      repeat: 0,
    });

    // Forsaken Guard (8 cols per row: [8, 7, 8])
    this.anims.create({
      key: 'guard_walk',
      frames: this.anims.generateFrameNumbers('guard', { start: 0, end: 7 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: 'guard_attack',
      frames: this.anims.generateFrameNumbers('guard', { start: 8, end: 14 }),
      frameRate: 12,
      repeat: 0,
    });
    this.anims.create({
      key: 'guard_death',
      frames: this.anims.generateFrameNumbers('guard', { start: 16, end: 23 }),
      frameRate: 10,
      repeat: 0,
    });

    // The Bound (9 cols per row: [9, 8])
    this.anims.create({
      key: 'bound_float',
      frames: this.anims.generateFrameNumbers('bound', { start: 0, end: 8 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: 'bound_cast',
      frames: this.anims.generateFrameNumbers('bound', { start: 9, end: 15 }),
      frameRate: 11,
      repeat: 0,
    });
    this.anims.create({
      key: 'bound_death',
      frames: this.anims.generateFrameNumbers('bound', { start: 14, end: 16 }),
      frameRate: 8,
      repeat: 0,
    });

    // Spear Boss (12 cols per row: [10, 12])
    this.anims.create({
      key: 'boss_idle',
      frames: this.anims.generateFrameNumbers('spear_boss', { start: 0, end: 3 }),
      frameRate: 6,
      repeat: -1,
    });
    this.anims.create({
      key: 'boss_walk',
      frames: this.anims.generateFrameNumbers('spear_boss', { start: 4, end: 7 }),
      frameRate: 9,
      repeat: -1,
    });
    this.anims.create({
      key: 'boss_sweep',
      frames: this.anims.generateFrameNumbers('spear_boss', { start: 5, end: 9 }),
      frameRate: 11,
      repeat: 0,
    });
    this.anims.create({
      key: 'boss_lunge',
      frames: this.anims.generateFrameNumbers('spear_boss', { start: 12, end: 19 }),
      frameRate: 13,
      repeat: 0,
    });
    this.anims.create({
      key: 'boss_death',
      frames: this.anims.generateFrameNumbers('spear_boss', { start: 20, end: 23 }),
      frameRate: 7,
      repeat: 0,
    });

    // Shrine activation & lit loop
    this.anims.create({
      key: 'shrine_activate',
      frames: this.anims.generateFrameNumbers('shrine', { start: 0, end: 5 }),
      frameRate: 8,
      repeat: 0,
    });
    this.anims.create({
      key: 'shrine_lit',
      frames: this.anims.generateFrameNumbers('shrine', { start: 4, end: 5 }),
      frameRate: 4,
      repeat: -1,
    });

    // Slash Arc VFX
    this.anims.create({
      key: 'slash_vfx',
      frames: this.anims.generateFrameNumbers('slash_arc', { start: 0, end: 4 }),
      frameRate: 24,
      repeat: 0,
    });
  }
}
