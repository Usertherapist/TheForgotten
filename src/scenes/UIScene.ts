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
  private interactTouchBtn: Phaser.GameObjects.Image | null = null;
  private dpadLeftBtn: Phaser.GameObjects.Image | null = null;
  private dpadRightBtn: Phaser.GameObjects.Image | null = null;
  private touchEnabled = false;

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

    // Quick touch-controls toggle button (helpful on tablets / desktop testing)
    const padToggle = this.add
      .text(width - 178, 34, '🎮', { fontSize: '20px' })
      .setOrigin(0.5)
      .setDepth(12)
      .setAlpha(0.75)
      .setInteractive({ useHandCursor: true });
    padToggle.on('pointerdown', () => {
      AudioSystem.playUiClick();
      this.touchEnabled = !this.touchEnabled;
      if (this.touchContainer) {
        this.touchContainer.setVisible(this.touchEnabled);
      } else if (this.touchEnabled) {
        this.createTouchPad();
      }
    });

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
    const isTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      this.sys.game.device.input.touch ||
      window.innerWidth <= 1024;
    const shouldShow =
      settings.showTouchControls === 'on' || (settings.showTouchControls === 'auto' && isTouch);
    this.touchEnabled = shouldShow;
    if (!shouldShow) return;
    this.createTouchPad();
  }

  private createTouchPad(): void {
    if (this.touchContainer) {
      this.touchContainer.setVisible(true);
      return;
    }

    const { width, height } = this.scale;
    const c = this.add.container(0, 0).setDepth(35);

    // ---- Ergonomic Left Thumb-Slide D-Pad (Left & Right) ----
    const dpadCenterX = 165;
    const dpadY = height - 104;

    const dpadBg = this.add
      .rectangle(dpadCenterX, dpadY, 240, 118, 0x071019, 0.34)
      .setStrokeStyle(2, 0x3b768c, 0.45);
    c.add(dpadBg);

    this.dpadLeftBtn = this.add.image(dpadCenterX - 62, dpadY, 'btn_left').setScale(0.96).setAlpha(0.85);
    this.dpadRightBtn = this.add.image(dpadCenterX + 62, dpadY, 'btn_right').setScale(0.96).setAlpha(0.85);
    c.add([this.dpadLeftBtn, this.dpadRightBtn]);

    // Single wide touch zone so sliding thumb left <-> right works seamlessly!
    const dpadZone = this.add
      .zone(dpadCenterX, dpadY, 270, 150)
      .setInteractive();
    let dpadPointerId: number | null = null;

    const updateDpadFromPointer = (pointer: Phaser.Input.Pointer) => {
      const goLeft = pointer.x < dpadCenterX;
      InputSystem.touch.left = goLeft;
      InputSystem.touch.right = !goLeft;
      this.dpadLeftBtn?.setTint(goLeft ? 0x7ef5ff : 0xffffff).setScale(goLeft ? 1.04 : 0.96);
      this.dpadRightBtn?.setTint(!goLeft ? 0x7ef5ff : 0xffffff).setScale(!goLeft ? 1.04 : 0.96);
    };

    const releaseDpad = () => {
      dpadPointerId = null;
      InputSystem.touch.left = false;
      InputSystem.touch.right = false;
      this.dpadLeftBtn?.clearTint().setScale(0.96);
      this.dpadRightBtn?.clearTint().setScale(0.96);
    };

    dpadZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      dpadPointerId = pointer.id;
      updateDpadFromPointer(pointer);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (dpadPointerId !== null && pointer.id === dpadPointerId && pointer.isDown) {
        updateDpadFromPointer(pointer);
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (dpadPointerId !== null && pointer.id === dpadPointerId) {
        releaseDpad();
      }
    });
    c.add(dpadZone);

    // ---- Right Action Cluster (Attack, Jump, Dash, Interact) ----
    const bindActionBtn = (
      x: number,
      y: number,
      key: string,
      scale: number,
      label: string,
      field: keyof typeof InputSystem.touch
    ) => {
      const ring = this.add
        .circle(x, y, 48 * scale, 0x08131f, 0.42)
        .setStrokeStyle(2, 0x458ea6, 0.55);
      const btn = this.add.image(x, y, key).setScale(scale).setAlpha(0.9);
      const lbl = this.add
        .text(x, y + 42 * scale, label, {
          fontFamily: 'Cinzel, serif',
          fontSize: '11px',
          color: '#b7dce8',
          stroke: '#04070d',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      const zone = this.add.zone(x, y, 104 * scale, 104 * scale).setInteractive();
      zone.on('pointerdown', () => {
        InputSystem.touch[field] = true;
        btn.setTint(0x7ef5ff).setScale(scale * 1.1);
        ring.setStrokeStyle(2, 0x7ef5ff, 0.95);
      });
      const release = () => {
        InputSystem.touch[field] = false;
        btn.clearTint().setScale(scale);
        ring.setStrokeStyle(2, 0x458ea6, 0.55);
      };
      zone.on('pointerup', release);
      zone.on('pointerout', release);
      c.add([ring, btn, lbl, zone]);
      return btn;
    };

    bindActionBtn(width - 96, height - 102, 'btn_attack', 1.0, 'ATK', 'attack');
    bindActionBtn(width - 214, height - 86, 'btn_jump', 0.94, 'JUMP', 'jump');
    bindActionBtn(width - 96, height - 214, 'btn_dash', 0.84, 'DASH', 'dash');
    this.interactTouchBtn = bindActionBtn(
      width - 214,
      height - 202,
      'btn_interact',
      0.8,
      'USE',
      'interact'
    );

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
      this.interactTouchBtn?.setTint(0x6ff5ff);
    } else {
      this.promptContainer.setVisible(false);
      this.interactTouchBtn?.clearTint();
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
