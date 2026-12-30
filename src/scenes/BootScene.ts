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

    // ---- Main Menu Background + 3 New Visual Maps ----
    this.load.image('throne_hall', 'assets/backgrounds/throne_hall.png');
    this.load.image('forest_map', 'assets/maps/forest_map.png');
    this.load.image('castle_map', 'assets/maps/castle_map.png');
    this.load.image('boss_arena_map', 'assets/maps/boss_arena_map.png');

    // ---- New Gothic Shrine Awakening (8 frames, 220x260) ----
    this.load.spritesheet('gothic_shrine', 'assets/vfx/gothic_shrine.png', {
      frameWidth: 220,
      frameHeight: 260,
    });

    // ---- Garshasp (Dual Sword States, right-facing single source of truth, 96x96) ----
    const garshaspSheets = [
      'garshasp_back_idle',
      'garshasp_back_run',
      'garshasp_back_jump',
      'garshasp_back_slide',
      'garshasp_back_hit',
      'garshasp_back_death',
      'garshasp_hand_idle',
      'garshasp_hand_run',
      'garshasp_hand_jump',
      'garshasp_hand_slide',
      'garshasp_hand_hit',
      'garshasp_hand_death',
      'garshasp_combo_1',
      'garshasp_combo_2',
      'garshasp_draw',
      'garshasp_sheathe',
    ];
    for (const key of garshaspSheets) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 96, frameHeight: 96 });
    }

    // ---- Iron Warden Boss (96x96) ----
    for (const key of ['warden_idle', 'warden_walk', 'warden_kick', 'warden_punch', 'warden_death']) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 96, frameHeight: 96 });
    }

    // ---- Forsaken Guard & Golden Knight (96x96) ----
    for (const key of [
      'fg_idle',
      'fg_walk',
      'fg_attack',
      'fg_hit',
      'fg_death',
      'gk_idle',
      'gk_walk',
      'gk_attack',
      'gk_hit',
      'gk_death',
    ]) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 96, frameHeight: 96 });
    }

    // ---- The Bound (80x80) + Retained Turquoise Halo/Orb VFX ----
    for (const key of ['bound_idle', 'bound_move', 'bound_attack', 'bound_hit', 'bound_death']) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 80, frameHeight: 80 });
    }
    this.load.spritesheet('slash_arc', 'assets/vfx/slash_arc.png', { frameWidth: 160, frameHeight: 120 });
    this.load.image('hit_spark', 'assets/vfx/hit_spark.png');
    this.load.image('smoke_puff', 'assets/vfx/smoke_puff.png');
    this.load.image('blue_flame', 'assets/vfx/blue_flame.png');

    // ---- UI Buttons & Icons ----
    for (const key of [
      'btn_left',
      'btn_right',
      'btn_jump',
      'btn_attack',
      'btn_dash',
      'btn_pause',
      'btn_interact',
      'icon_heart',
      'icon_skull',
    ]) {
      this.load.image(key, `assets/ui/${key}.png`);
    }
  }

  public create(): void {
    this.createParticleTextures();
    this.createAnimations();
    this.scene.start('MainMenuScene');
  }

  private createParticleTextures(): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 3);
    g.generateTexture('dust_mote', 8, 8);
    g.clear();

    for (let r = 48; r >= 4; r -= 4) {
      const alpha = ((48 - r) / 48) * 0.08;
      g.fillStyle(0x4de8f0, alpha);
      g.fillCircle(48, 48, r);
    }
    g.generateTexture('glow_cyan', 96, 96);
    g.clear();

    for (let r = 44; r >= 4; r -= 4) {
      const alpha = ((44 - r) / 44) * 0.1;
      g.fillStyle(0xffc966, alpha);
      g.fillCircle(44, 44, r);
    }
    g.generateTexture('glow_warm', 88, 88);
    g.destroy();
  }

  private createAnimations(): void {
    const mk = (key: string, frames: number, frameRate: number, repeat: number) => {
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }),
        frameRate,
        repeat,
      });
    };

    // ---- Garshasp: Sword on Back ----
    mk('garshasp_back_idle', 8, 8, -1);
    mk('garshasp_back_run', 8, 13, -1);
    mk('garshasp_back_jump', 9, 13, 0);
    mk('garshasp_back_slide', 6, 15, 0);
    mk('garshasp_back_hit', 9, 20, 0);
    mk('garshasp_back_death', 9, 10, 0);

    // ---- Garshasp: Sword in Hand ----
    mk('garshasp_hand_idle', 8, 8, -1);
    mk('garshasp_hand_run', 8, 13, -1);
    mk('garshasp_hand_jump', 9, 13, 0);
    mk('garshasp_hand_slide', 6, 15, 0);
    mk('garshasp_hand_hit', 9, 20, 0);
    mk('garshasp_hand_death', 11, 10, 0);
    mk('garshasp_combo_1', 9, 20, 0);
    mk('garshasp_combo_2', 9, 20, 0);

    // ---- Garshasp: Sword Draw & Sheathe ----
    mk('garshasp_draw', 17, 26, 0);
    mk('garshasp_sheathe', 17, 22, 0);

    // ---- Iron Warden Boss ----
    mk('warden_idle', 8, 7, -1);
    mk('warden_walk', 8, 9, -1);
    mk('warden_kick', 8, 12, 0);
    mk('warden_punch', 16, 14, 0);
    mk('warden_death', 15, 9, 0);

    // ---- Forsaken Guard ----
    mk('fg_idle', 8, 7, -1);
    mk('fg_walk', 8, 9, -1);
    mk('fg_attack', 12, 14, 0);
    mk('fg_hit', 12, 24, 0);
    mk('fg_death', 12, 11, 0);

    // ---- Golden Knight ----
    mk('gk_idle', 8, 7, -1);
    mk('gk_walk', 8, 9, -1);
    mk('gk_attack', 6, 11, 0);
    mk('gk_hit', 4, 14, 0);
    mk('gk_death', 12, 11, 0);

    // ---- The Bound ----
    mk('bound_idle', 6, 7, -1);
    mk('bound_move', 8, 9, -1);
    mk('bound_attack', 6, 10, 0);
    mk('bound_hit', 4, 14, 0);
    mk('bound_death', 8, 9, 0);

    // ---- Gothic Shrine Awakening (8 frames) ----
    this.anims.create({
      key: 'shrine_awaken',
      frames: this.anims.generateFrameNumbers('gothic_shrine', { start: 0, end: 7 }),
      frameRate: 8,
      repeat: 0,
    });
    this.anims.create({
      key: 'shrine_lit',
      frames: this.anims.generateFrameNumbers('gothic_shrine', { start: 5, end: 7 }),
      frameRate: 5,
      repeat: -1,
    });

    // ---- Slash VFX ----
    mk('slash_arc', 5, 24, 0);
  }
}
