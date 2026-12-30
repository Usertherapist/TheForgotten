import Phaser from 'phaser';
import { GameHUDState } from '../core/SimulationLoop';
import { AudioSystem } from '../systems/AudioSystem';
import { InputSystem } from '../systems/InputSystem';
import { SaveSystem } from '../systems/SaveSystem';

const DEATH_MESSAGES = [
  'Maybe skill issue.',
  'Really?',
  'That was embarrassing.',
  'You had one job.',
  'Not your finest moment.',
  'Impressive. In the wrong way.',
  'The sword was not the problem.',
  'Try remembering how to dodge.',
  'Even the dead are disappointed.',
  'Was that intentional?',
  'So much for destiny.',
  'Back to the beginning.',
  'The enemy barely noticed.',
  'Another glorious failure.',
  'Perhaps try again.',
  'That went well... not.',
  'The shrine remembers.',
  'Better luck next time.',
  'You call that fighting?',
  'A legendary failure.',
];

export class UIScene extends Phaser.Scene {
  private activeGameSceneKey = 'ForestScene';
  private lastDeathMsgIdx = -1;

  // Dynamic Player Health & Stamina Bars (NEVER static!)
  private hpBarBg!: Phaser.GameObjects.Rectangle;
  private hpTrail!: Phaser.GameObjects.Rectangle;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private staminaFill!: Phaser.GameObjects.Rectangle;
  private swordBadge!: Phaser.GameObjects.Text;
  private areaSmallText!: Phaser.GameObjects.Text;
  private readonly hpMaxWidth = 236;
  private readonly stMaxWidth = 176;

  // Dynamic Boss Health Bar (NEVER static!)
  private bossContainer!: Phaser.GameObjects.Container;
  private bossTrail!: Phaser.GameObjects.Rectangle;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHpText!: Phaser.GameObjects.Text;
  private readonly bossMaxWidth = 520;

  // Prompt & Area banner
  private promptContainer!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerLine!: Phaser.GameObjects.Rectangle;

  // Overlays & Touch Pad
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

    // ---- Top-Left Dynamic Player Health & Stamina HUD ----
    const hudPanel = this.add
      .rectangle(22, 18, 294, 62, 0x070d14, 0.82)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0x3b5868)
      .setDepth(9);
    void hudPanel;

    this.add.image(44, 41, 'icon_heart').setScale(0.38).setDepth(12);

    // Health bar track + smooth damage trail + live crimson fill
    this.hpBarBg = this.add
      .rectangle(66, 36, this.hpMaxWidth, 14, 0x1a0c10)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x5c2b33)
      .setDepth(10);
    this.hpTrail = this.add
      .rectangle(66, 36, this.hpMaxWidth, 12, 0xe8a060)
      .setOrigin(0, 0.5)
      .setDepth(11);
    this.hpFill = this.add
      .rectangle(66, 36, this.hpMaxWidth, 12, 0xc92a3a)
      .setOrigin(0, 0.5)
      .setDepth(12);
    this.hpText = this.add
      .text(66 + this.hpMaxWidth - 4, 36, '100 / 100', {
        fontFamily: 'Cinzel, serif',
        fontSize: '10px',
        color: '#f5e4e6',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(1, 0.5)
      .setDepth(13);

    // Stamina / Slide bar
    this.add
      .rectangle(66, 57, this.stMaxWidth, 8, 0x0d1b24)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x264c5c)
      .setDepth(10);
    this.staminaFill = this.add
      .rectangle(66, 57, this.stMaxWidth, 6, 0x45d8e8)
      .setOrigin(0, 0.5)
      .setDepth(12);

    // Sword stance indicator
    this.swordBadge = this.add
      .text(250, 57, 'SHEATHED', {
        fontFamily: 'Cinzel, serif',
        fontSize: '9px',
        color: '#88b8c9',
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5)
      .setDepth(12);

    this.areaSmallText = this.add
      .text(24, 90, 'THE OVERGROWN WILDS', {
        fontFamily: 'Cinzel, serif',
        fontSize: '12px',
        color: '#9bbcc9',
        letterSpacing: 3,
        stroke: '#05080f',
        strokeThickness: 3,
      })
      .setDepth(12);

    // Top-Right Pause & Touchpad Toggle (no lore counter!)
    const pauseBtn = this.add
      .image(width - 36, 34, 'btn_pause')
      .setScale(0.45)
      .setDepth(12)
      .setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', () => this.togglePause());

    const padToggle = this.add
      .text(width - 88, 34, '🎮', { fontSize: '20px' })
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

    // ---- Bottom Dynamic Boss Health Bar (IRON WARDEN) ----
    this.bossContainer = this.add.container(width / 2, height - 56).setDepth(15).setVisible(false);
    const bossBg = this.add
      .rectangle(0, 4, this.bossMaxWidth + 12, 22, 0x090c12, 0.9)
      .setStrokeStyle(2, 0x73353e);
    const bossTrack = this.add
      .rectangle(-this.bossMaxWidth / 2, 4, this.bossMaxWidth, 14, 0x1d0b0e)
      .setOrigin(0, 0.5);
    this.bossTrail = this.add
      .rectangle(-this.bossMaxWidth / 2, 4, this.bossMaxWidth, 14, 0xe8a45c)
      .setOrigin(0, 0.5);
    this.bossFill = this.add
      .rectangle(-this.bossMaxWidth / 2, 4, this.bossMaxWidth, 14, 0xb82434)
      .setOrigin(0, 0.5);
    this.bossNameText = this.add
      .text(0, -22, 'IRON WARDEN', {
        fontFamily: 'Cinzel, serif',
        fontSize: '18px',
        color: '#e8d8d2',
        letterSpacing: 6,
        stroke: '#04070d',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.bossHpText = this.add
      .text(this.bossMaxWidth / 2 - 6, 4, '420 / 420', {
        fontFamily: 'Cinzel, serif',
        fontSize: '10px',
        color: '#f2e4e4',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(1, 0.5);
    this.bossContainer.add([
      bossBg,
      bossTrack,
      this.bossTrail,
      this.bossFill,
      this.bossNameText,
      this.bossHpText,
    ]);

    // ---- Interact Prompt Pill ----
    this.promptContainer = this.add.container(width / 2, height - 114).setDepth(14).setVisible(false);
    const promptBg = this.add
      .rectangle(0, 0, 290, 32, 0x09131e, 0.88)
      .setStrokeStyle(1, 0xd4a65a);
    this.promptText = this.add
      .text(0, 0, '[E] INTERACT', {
        fontFamily: 'Cinzel, serif',
        fontSize: '13px',
        color: '#f5d99d',
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    this.promptContainer.add([promptBg, this.promptText]);

    // ---- Area Transition Banner ----
    this.bannerText = this.add
      .text(width / 2, height * 0.22, '', {
        fontFamily: 'Cinzel, serif',
        fontSize: '34px',
        color: '#e5f0f2',
        letterSpacing: 10,
        stroke: '#04070c',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(20);
    this.bannerLine = this.add
      .rectangle(width / 2, height * 0.22 + 28, 280, 2, 0xc9a05c)
      .setAlpha(0)
      .setDepth(20);

    this.buildTouchControls();

    // ---- Global Events ----
    this.game.events.on('hud:update', this.onHudUpdate, this);
    this.game.events.on('ui:areaBanner', this.showAreaBanner, this);
    this.game.events.on('ui:pauseToggle', this.togglePause, this);
    this.game.events.on('ui:death', this.showDeathScreen, this);
    this.game.events.on('ui:victory', this.showVictoryCredits, this);
    this.game.events.on('ui:sceneChanged', (key: string) => {
      this.activeGameSceneKey = key;
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hud:update', this.onHudUpdate, this);
      this.game.events.off('ui:areaBanner', this.showAreaBanner, this);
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

    const dpadCenterX = 165;
    const dpadY = height - 104;

    const dpadBg = this.add
      .rectangle(dpadCenterX, dpadY, 240, 118, 0x071019, 0.34)
      .setStrokeStyle(2, 0x3b768c, 0.45);
    c.add(dpadBg);

    this.dpadLeftBtn = this.add.image(dpadCenterX - 62, dpadY, 'btn_left').setScale(0.96).setAlpha(0.85);
    this.dpadRightBtn = this.add.image(dpadCenterX + 62, dpadY, 'btn_right').setScale(0.96).setAlpha(0.85);
    c.add([this.dpadLeftBtn, this.dpadRightBtn]);

    const dpadZone = this.add.zone(dpadCenterX, dpadY, 270, 150).setInteractive();
    let dpadPointerId: number | null = null;

    const updateDpad = (pointer: Phaser.Input.Pointer) => {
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
      updateDpad(pointer);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (dpadPointerId !== null && pointer.id === dpadPointerId && pointer.isDown) {
        updateDpad(pointer);
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (dpadPointerId !== null && pointer.id === dpadPointerId) {
        releaseDpad();
      }
    });
    c.add(dpadZone);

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
    bindActionBtn(width - 96, height - 214, 'btn_dash', 0.84, 'SLIDE', 'dash');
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
    // ---- LIVE PLAYER HEALTH BAR UPDATE ----
    const hp = Math.max(0, Math.round(state.hp));
    const maxHp = Math.max(1, Math.round(state.maxHp));
    const hpRatio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    const targetHpW = this.hpMaxWidth * hpRatio;

    this.hpFill.setDisplaySize(targetHpW, 12);
    this.hpFill.setVisible(hp > 0);
    // Smoothly catch up yellow damage trail
    if (this.hpTrail.displayWidth > targetHpW) {
      this.hpTrail.setDisplaySize(
        Math.max(targetHpW, this.hpTrail.displayWidth - 2.4),
        12
      );
    } else {
      this.hpTrail.setDisplaySize(targetHpW, 12);
    }
    this.hpTrail.setVisible(this.hpTrail.displayWidth > 0.5);
    this.hpText.setText(`${hp} / ${maxHp}`);

    // Stamina bar
    const stRatio = Phaser.Math.Clamp(state.stamina / Math.max(1, state.maxStamina), 0, 1);
    this.staminaFill.setDisplaySize(this.stMaxWidth * stRatio, 6);

    // Sword stance badge
    this.swordBadge.setText(state.swordState === 'sword_in_hand' ? 'DRAWN' : 'SHEATHED');
    this.swordBadge.setColor(state.swordState === 'sword_in_hand' ? '#f0c674' : '#88b8c9');
    this.areaSmallText.setText(state.areaName.toUpperCase());

    // ---- LIVE BOSS HEALTH BAR UPDATE ----
    if (state.bossName && state.bossMaxHp && state.bossHp !== undefined && state.bossHp > 0) {
      this.bossContainer.setVisible(true);
      const bHp = Math.max(0, Math.round(state.bossHp));
      const bMax = Math.max(1, Math.round(state.bossMaxHp));
      const bRatio = Phaser.Math.Clamp(bHp / bMax, 0, 1);
      const targetBossW = this.bossMaxWidth * bRatio;

      this.bossFill.setDisplaySize(targetBossW, 14);
      this.bossFill.setVisible(bHp > 0);
      if (this.bossTrail.displayWidth > targetBossW) {
        this.bossTrail.setDisplaySize(
          Math.max(targetBossW, this.bossTrail.displayWidth - 3.2),
          14
        );
      } else {
        this.bossTrail.setDisplaySize(targetBossW, 14);
      }
      this.bossNameText.setText(state.bossName);
      this.bossHpText.setText(`${bHp} / ${bMax}`);
    } else {
      this.bossContainer.setVisible(false);
    }

    if (state.interactPrompt) {
      this.promptContainer.setVisible(true);
      this.promptText.setText(state.interactPrompt);
      this.interactTouchBtn?.setTint(0xf5d99d);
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
      duration: 600,
      hold: 1650,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
  }

  private togglePause(): void {
    if (this.deathModal || this.victoryModal) return;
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
        color: '#e5e9e7',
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
    mkBtn(cy + 34, 'RETURN TO SHRINE', () => {
      this.togglePause();
      this.scene.stop(this.activeGameSceneKey);
      const save = SaveSystem.load();
      save.hp = save.maxHp;
      save.swordState = 'sword_on_back';
      SaveSystem.save(save);
      this.scene.start(save.respawnScene);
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

  /**
   * Minimalist Pure-Black Soulslike Death Screen:
   * Main Title: "YOU ARE FORGOTTEN"
   * Secondary Message: 1 randomly selected sarcastic message (non-repeating consecutive deaths).
   */
  private showDeathScreen(onRespawn: () => void): void {
    if (this.deathModal) return;
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    // Pick random message avoiding consecutive duplicate
    let idx = Math.floor(Math.random() * DEATH_MESSAGES.length);
    if (idx === this.lastDeathMsgIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (DEATH_MESSAGES.length - 1))) % DEATH_MESSAGES.length;
    }
    this.lastDeathMsgIdx = idx;
    const secondary = DEATH_MESSAGES[idx];

    const c = this.add.container(0, 0).setDepth(65).setAlpha(0);
    const blackBg = this.add.rectangle(cx, cy, width, height, 0x000000, 1).setInteractive();

    const mainTitle = this.add
      .text(cx, cy - 18, 'YOU ARE FORGOTTEN', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '48px',
        color: '#d8dcdb',
        letterSpacing: 12,
      })
      .setOrigin(0.5);

    const subMsg = this.add
      .text(cx, cy + 40, secondary, {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '20px',
        color: '#8f9699',
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    c.add([blackBg, mainTitle, subMsg]);
    this.deathModal = c;

    this.tweens.add({
      targets: c,
      alpha: 1,
      duration: 900,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        const proceed = () => {
          if (!this.deathModal) return;
          this.deathModal.destroy(true);
          this.deathModal = null;
          onRespawn();
        };
        // Short delay then allow tap/key or auto-respawn
        this.time.delayedCall(900, () => {
          if (!this.deathModal) return;
          blackBg.once('pointerdown', proceed);
          this.input.keyboard?.once('keydown', proceed);
        });
        this.time.delayedCall(2600, proceed);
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
    const dim = this.add.rectangle(cx, cy, width, height, 0x03060a, 0.94).setInteractive();
    const title = this.add
      .text(cx, cy - 80, 'IRON WARDEN FELLED', {
        fontFamily: 'Cinzel, serif',
        fontSize: '42px',
        color: '#e5d4b0',
        letterSpacing: 9,
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(cx, cy + 4, 'THE FORGOTTEN\n\nThank you for playing.', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '22px',
        color: '#b4c2c7',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const btn = this.add
      .text(cx, cy + 125, '[ RETURN TO TITLE ]', {
        fontFamily: 'Cinzel, serif',
        fontSize: '18px',
        color: '#e5d4b0',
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

    c.add([dim, title, sub, btn]);
    this.victoryModal = c;

    this.tweens.add({ targets: c, alpha: 1, duration: 1100 });
  }
}
