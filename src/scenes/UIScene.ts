import Phaser from 'phaser';
import { GameHUDState, LoreEntry } from '../core/SimulationLoop';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSystem } from '../systems/InputSystem';
import { SaveSystem } from '../systems/SaveSystem';

export class UIScene extends Phaser.Scene {
  private activeGameSceneKey = 'VillageScene';

  // HUD elements
  private hpFill!: Phaser.GameObjects.Rectangle;
  private staminaFill!: Phaser.GameObjects.Rectangle;
  private loreText!: Phaser.GameObjects.Text;
  private areaSmallText!: Phaser.GameObjects.Text;

  // Boss bar
  private bossContainer!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossNameText!: Phaser.GameObjects.Text;

  // Prompt & Area banner
  private promptContainer!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerLine!: Phaser.GameObjects.Rectangle;

  // Overlays
  private loreModal: Phaser.GameObjects.Container | null = null;
  private pauseModal: Phaser.GameObjects.Container | null = null;
  private deathModal: Phaser.GameObjects.Container | null = null;
  private victoryModal: Phaser.GameObjects.Container | null = null;
  private touchContainer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('UIScene');
  }

  public init(data: { activeScene?: string }): void {
    if (data?.activeScene) this.activeGameSceneKey = data.activeScene;
  }

  public create(): void {
    const { width, height } = this.scale;

    // ---- Top-Left Player HUD ----
    // Fill bars positioned precisely inside player_hp_frame.png
    this.hpFill = this.add.rectangle(64, 41, 178, 9, 0xc42838).setOrigin(0, 0.5).setDepth(10);
    this.staminaFill = this.add.rectangle(64, 57, 118, 7, 0x3ad6e8).setOrigin(0, 0.5).setDepth(10);
    this.add.image(16, 12, 'player_hp_frame').setOrigin(0, 0).setScale(0.56).setDepth(11);

    this.areaSmallText = this.add
      .text(24, 92, 'FORGOTTEN VILLAGE', {
        fontFamily: 'Cinzel, serif',
        fontSize: '12px',
        color: '#88b5c7',
        letterSpacing: 3,
        stroke: '#05080f',
        strokeThickness: 3,
      })
      .setDepth(12);

    // Top-Right Lore Counter + Pause button
    this.add.image(width - 134, 34, 'icon_scroll').setScale(0.32).setDepth(12);
    this.loreText = this.add
      .text(width - 110, 34, '0 / 4', {
        fontFamily: 'Cinzel, serif',
        fontSize: '16px',
        color: '#d8ecf5',
        stroke: '#05080f',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(12);

    const pauseBtn = this.add
      .image(width - 36, 34, 'btn_pause')
      .setScale(0.45)
      .setDepth(12)
      .setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', () => this.togglePause());

    // ---- Bottom Boss Health Bar ----
    this.bossContainer = this.add.container(width / 2, height - 64).setDepth(15).setVisible(false);
    this.bossFill = this.add.rectangle(-212, 3, 424, 15, 0xc22737).setOrigin(0, 0.5);
    const bossFrame = this.add.image(0, 0, 'boss_hp_frame').setScale(0.68);
    this.bossNameText = this.add
      .text(0, -34, 'THE SPEAR WARDEN — SIR MALAKOR', {
        fontFamily: 'Cinzel, serif',
        fontSize: '16px',
        color: '#e2f4fa',
        letterSpacing: 4,
        stroke: '#04070d',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.bossContainer.add([this.bossFill, bossFrame, this.bossNameText]);

    // ---- Interact Prompt Pill ----
    this.promptContainer = this.add.container(width / 2, height - 116).setDepth(14).setVisible(false);
    const promptBg = this.add
      .rectangle(0, 0, 260, 32, 0x09131e, 0.86)
      .setStrokeStyle(1, 0x4de1e8);
    this.promptText = this.add
      .text(0, 0, '[E] INTERACT', {
        fontFamily: 'Cinzel, serif',
        fontSize: '13px',
        color: '#7ef5ff',
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    this.promptContainer.add([promptBg, this.promptText]);

    // ---- Area Transition Banner ----
    this.bannerText = this.add
      .text(width / 2, height * 0.24, '', {
        fontFamily: 'Cinzel, serif',
        fontSize: '34px',
        color: '#e5f5fa',
        letterSpacing: 10,
        stroke: '#04070c',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(20);
    this.bannerLine = this.add
      .rectangle(width / 2, height * 0.24 + 28, 280, 2, 0x4de1e8)
      .setAlpha(0)
      .setDepth(20);

    // ---- Responsive Mobile Touch Controls ----
    this.buildTouchControls();

    // ---- Global Events from Game Scenes ----
    this.game.events.on('hud:update', this.onHudUpdate, this);
    this.game.events.on('ui:areaBanner', this.showAreaBanner, this);
    this.game.events.on('ui:lore', this.showLoreOverlay, this);
    this.game.events.on('ui:pauseToggle', this.togglePause, this);
    this.game.events.on('ui:death', this.showDeathScreen, this);
    this.game.events.on('ui:victory', this.showVictoryCredits, this);
    this.game.events.on('ui:sceneChanged', (key: string) => {
      this.activeGameSceneKey = key;
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hud:update', this.onHudUpdate, this);
      this.game.events.off('ui:areaBanner', this.showAreaBanner, this);
      this.game.events.off('ui:lore', this.showLoreOverlay, this);
      this.game.events.off('ui:pauseToggle', this.togglePause, this);
      this.game.events.off('ui:death', this.showDeathScreen, this);
      this.game.events.off('ui:victory', this.showVictoryCredits, this);
    });
  }

  private buildTouchControls(): void {
    const settings = SaveSystem.loadSettings();
    const isTouch = this.sys.game.device.input.touch || window.innerWidth < 900;
    const shouldShow =
      settings.showTouchControls === 'on' || (settings.showTouchControls === 'auto' && isTouch);
    if (!shouldShow) return;

    const { width, height } = this.scale;
    const c = this.add.container(0, 0).setDepth(30).setAlpha(0.76);

    const bindBtn = (
      x: number,
      y: number,
      key: string,
      scale: number,
      field: keyof typeof InputSystem.touch
    ) => {
      const btn = this.add.image(x, y, key).setScale(scale).setInteractive();
      btn.on('pointerdown', () => {
        InputSystem.touch[field] = true;
        btn.setTint(0x7ef5ff);
      });
      const release = () => {
        InputSystem.touch[field] = false;
        btn.clearTint();
      };
      btn.on('pointerup', release);
      btn.on('pointerout', release);
      c.add(btn);
    };

    // Left D-Pad
    bindBtn(72, height - 74, 'btn_left', 0.72, 'left');
    bindBtn(162, height - 74, 'btn_right', 0.72, 'right');

    // Right Action Cluster
    bindBtn(width - 74, height - 76, 'btn_attack', 0.78, 'attack');
    bindBtn(width - 158, height - 64, 'btn_jump', 0.72, 'jump');
    bindBtn(width - 74, height - 160, 'btn_dash', 0.68, 'dash');
    bindBtn(width - 158, height - 152, 'btn_interact', 0.62, 'interact');

    this.touchContainer = c;
  }

  private onHudUpdate(state: GameHUDState): void {
    const hpRatio = Phaser.Math.Clamp(state.hp / Math.max(1, state.maxHp), 0, 1);
    const stRatio = Phaser.Math.Clamp(state.stamina / Math.max(1, state.maxStamina), 0, 1);
    this.hpFill.width = 178 * hpRatio;
    this.staminaFill.width = 118 * stRatio;
    this.loreText.setText(`${state.loreCount} / ${state.totalLore}`);
    this.areaSmallText.setText(state.areaName.toUpperCase());

    if (state.bossName && state.bossMaxHp && state.bossHp !== undefined && state.bossHp > 0) {
      this.bossContainer.setVisible(true);
      const bRatio = Phaser.Math.Clamp(state.bossHp / state.bossMaxHp, 0, 1);
      this.bossFill.width = 424 * bRatio;
      this.bossFill.setFillStyle(state.bossPhase === 2 ? 0x38d8f0 : 0xc22737);
      this.bossNameText.setText(
        state.bossPhase === 2 ? `${state.bossName} — AWAKENED` : state.bossName
      );
    } else {
      this.bossContainer.setVisible(false);
    }

    if (state.interactPrompt) {
      this.promptContainer.setVisible(true);
      this.promptText.setText(state.interactPrompt);
    } else {
      this.promptContainer.setVisible(false);
    }
  }

  private showAreaBanner(title: string): void {
    this.tweens.killTweensOf([this.bannerText, this.bannerLine]);
    this.bannerText.setText(title.toUpperCase()).setAlpha(0);
    this.bannerLine.setAlpha(0);
    this.tweens.add({
      targets: [this.bannerText, this.bannerLine],
      alpha: 1,
      duration: 650,
      hold: 1800,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
  }

  private showLoreOverlay(entry: LoreEntry): void {
    if (this.loreModal) return;
    this.scene.pause(this.activeGameSceneKey);
    AudioSystem.playLorePickup();

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const c = this.add.container(0, 0).setDepth(45);
    const dim = this.add.rectangle(cx, cy, width, height, 0x02050b, 0.82).setInteractive();
    const panel = this.add.rectangle(cx, cy, 580, 390, 0x0b121c, 0.96).setStrokeStyle(2, 0x489eb3);
    const icon = this.add.image(cx, cy - 138, entry.icon).setScale(0.65);

    const title = this.add
      .text(cx, cy - 82, entry.title.toUpperCase(), {
        fontFamily: 'Cinzel, serif',
        fontSize: '22px',
        color: '#7ef3ff',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(cx, cy - 54, entry.subtitle, {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontStyle: 'italic',
        fontSize: '15px',
        color: '#88a9ba',
      })
      .setOrigin(0.5);

    const body = this.add
      .text(cx, cy + 36, entry.body, {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '17px',
        color: '#d9e8f0',
        align: 'center',
        wordWrap: { width: 500 },
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    const close = this.add
      .text(cx, cy + 162, '[ CLICK OR PRESS E / ESC TO CONTINUE ]', {
        fontFamily: 'Cinzel, serif',
        fontSize: '13px',
        color: '#5de5f5',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    const dismiss = () => {
      AudioSystem.playUiClick();
      c.destroy(true);
      this.loreModal = null;
      this.scene.resume(this.activeGameSceneKey);
    };

    dim.once('pointerdown', dismiss);
    this.input.keyboard?.once('keydown-E', dismiss);
    this.input.keyboard?.once('keydown-ESC', dismiss);
    this.input.keyboard?.once('keydown-ENTER', dismiss);

    c.add([dim, panel, icon, title, sub, body, close]);
    this.loreModal = c;
  }

  private togglePause(): void {
    if (this.loreModal || this.deathModal || this.victoryModal) return;
    if (this.pauseModal) {
      this.pauseModal.destroy(true);
      this.pauseModal = null;
      this.scene.resume(this.activeGameSceneKey);
      return;
    }

    this.scene.pause(this.activeGameSceneKey);
    AudioSystem.playUiClick();

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const c = this.add.container(0, 0).setDepth(50);
    const dim = this.add.rectangle(cx, cy, width, height, 0x02050b, 0.78).setInteractive();
    const panel = this.add.rectangle(cx, cy, 380, 290, 0x0b121c, 0.96).setStrokeStyle(2, 0x3b6e82);
    const title = this.add
      .text(cx, cy - 95, 'PAUSED', {
        fontFamily: 'Cinzel, serif',
        fontSize: '28px',
        color: '#7ef3ff',
        letterSpacing: 8,
      })
      .setOrigin(0.5);

    const mkBtn = (y: number, text: string, cb: () => void) => {
      const t = this.add
        .text(cx, y, text, {
          fontFamily: 'Cinzel, serif',
          fontSize: '18px',
          color: '#d4e8f2',
          letterSpacing: 4,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setColor('#6ff5ff'));
      t.on('pointerout', () => t.setColor('#d4e8f2'));
      t.on('pointerdown', () => {
        AudioSystem.playUiClick();
        cb();
      });
      c.add(t);
    };

    c.add([dim, panel, title]);
    mkBtn(cy - 20, 'RESUME', () => this.togglePause());
    mkBtn(cy + 34, 'RESTART CHECKPOINT', () => {
      this.togglePause();
      this.scene.stop(this.activeGameSceneKey);
      const save = SaveSystem.load();
      this.scene.start(save.scene);
    });
    mkBtn(cy + 88, 'MAIN MENU', () => {
      this.pauseModal?.destroy(true);
      this.pauseModal = null;
      this.scene.stop(this.activeGameSceneKey);
      this.scene.stop('UIScene');
      AudioSystem.playTheme('menu');
      this.scene.start('MainMenuScene');
    });

    this.pauseModal = c;
  }

  private showDeathScreen(onRespawn: () => void): void {
    if (this.deathModal) return;
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const c = this.add.container(0, 0).setDepth(60).setAlpha(0);
    const dim = this.add.rectangle(cx, cy, width, height, 0x050206, 0.84);
    const skull = this.add.image(cx, cy - 68, 'icon_skull').setScale(0.85);
    const title = this.add
      .text(cx, cy, 'YOU HAVE FALLEN', {
        fontFamily: 'Cinzel, serif',
        fontSize: '42px',
        color: '#d93848',
        letterSpacing: 10,
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    const sub = this.add
      .text(cx, cy + 52, 'THE AZURE FLAME CALLS YOU BACK...', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '17px',
        color: '#9db8c7',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    c.add([dim, skull, title, sub]);
    this.deathModal = c;

    this.tweens.add({
      targets: c,
      alpha: 1,
      duration: 850,
      hold: 1500,
      onComplete: () => {
        c.destroy(true);
        this.deathModal = null;
        onRespawn();
      },
    });
  }

  private showVictoryCredits(): void {
    if (this.victoryModal) return;
    AudioSystem.playTheme('victory');

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const c = this.add.container(0, 0).setDepth(70).setAlpha(0);
    const dim = this.add.rectangle(cx, cy, width, height, 0x03070e, 0.92).setInteractive();
    const glow = this.add
      .image(cx, cy - 70, 'glow_cyan')
      .setScale(3.5)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    const title = this.add
      .text(cx, cy - 110, 'THE VEIL IS LIFTED', {
        fontFamily: 'Cinzel, serif',
        fontSize: '40px',
        color: '#7ef5ff',
        letterSpacing: 9,
        stroke: '#04070d',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const save = SaveSystem.load();
    const epilogue = this.add
      .text(
        cx,
        cy + 4,
        'Sir Malakor, the Spear Warden, kneels at last before the empty throne.\n' +
          'The pale fog retreats from the Forgotten Village as dawn breaks through the stained glass.\n\n' +
          `Lore Fragments Recovered: ${save.collectedLore.length} / 4\n` +
          `Shrines Rekindled: ${save.activatedShrines.length}\n\n` +
          'THANK YOU FOR PLAYING THE FORGOTTEN',
        {
          fontFamily: 'Crimson Text, Georgia, serif',
          fontSize: '19px',
          color: '#d4e7f0',
          align: 'center',
          lineSpacing: 8,
        }
      )
      .setOrigin(0.5);

    const btn = this.add
      .text(cx, cy + 150, '[ RETURN TO TITLE ]', {
        fontFamily: 'Cinzel, serif',
        fontSize: '18px',
        color: '#6ff5ff',
        letterSpacing: 5,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    btn.on('pointerdown', () => {
      AudioSystem.playUiClick();
      c.destroy(true);
      this.victoryModal = null;
      this.scene.stop(this.activeGameSceneKey);
      this.scene.stop('UIScene');
      AudioSystem.playTheme('menu');
      this.scene.start('MainMenuScene');
    });

    c.add([dim, glow, title, epilogue, btn]);
    this.victoryModal = c;

    this.tweens.add({
      targets: c,
      alpha: 1,
      duration: 1200,
    });
  }
}
