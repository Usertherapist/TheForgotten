import Phaser from 'phaser';
import { AudioSystem } from '../systems/AudioSystem';
import { PlayableSceneKey, SaveSystem } from '../systems/SaveSystem';

interface MenuItem {
  label: string;
  enabled: boolean;
  action: () => void;
  textObj?: Phaser.GameObjects.Text;
}

export class MainMenuScene extends Phaser.Scene {
  private items: MenuItem[] = [];
  private selectedIndex = 0;
  private selectorLeft!: Phaser.GameObjects.Text;
  private selectorRight!: Phaser.GameObjects.Text;
  private modalContainer: Phaser.GameObjects.Container | null = null;
  private bg!: Phaser.GameObjects.Image;
  private stainedGlow!: Phaser.GameObjects.Image;
  private candleGlows: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('MainMenuScene');
  }

  public create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    this.cameras.main.fadeIn(900, 5, 8, 13);

    // Ensure audio unlocks on first interaction
    this.input.once('pointerdown', () => AudioSystem.playTheme('menu'));
    this.input.keyboard?.once('keydown', () => AudioSystem.playTheme('menu'));

    // Fullscreen Throne Hall (Option D)
    this.bg = this.add.image(cx, cy, 'throne_hall');
    const scale = Math.max(width / this.bg.width, height / this.bg.height);
    this.bg.setScale(scale * 1.03);

    // Subtle dark vignette for crisp readability
    const vignette = this.add.graphics();
    vignette.fillGradientStyle(0x04070d, 0x04070d, 0x04070d, 0x04070d, 0.72, 0.72, 0.2, 0.2);
    vignette.fillRect(0, 0, width, height * 0.32);
    vignette.fillGradientStyle(0x04070d, 0x04070d, 0x04070d, 0x04070d, 0.15, 0.15, 0.88, 0.88);
    vignette.fillRect(0, height * 0.56, width, height * 0.44);

    // Pulsing turquoise stained-glass glow behind the empty throne
    this.stainedGlow = this.add
      .image(cx, height * 0.42, 'glow_cyan')
      .setScale(4.2)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Flickering candle glows matched to throne room candelabras
    const candleSpots = [
      [0.23, 0.65],
      [0.30, 0.62],
      [0.37, 0.65],
      [0.59, 0.65],
      [0.73, 0.65],
      [0.81, 0.83],
      [0.05, 0.80],
    ];
    this.candleGlows = candleSpots.map(([rx, ry]) =>
      this.add
        .image(width * rx, height * ry, 'glow_warm')
        .setScale(1.15)
        .setAlpha(0.45)
        .setBlendMode(Phaser.BlendModes.ADD)
    );

    // Floating dust & cyan ember particles
    this.add.particles(0, 0, 'dust_mote', {
      x: { min: 0, max: width },
      y: { min: height * 0.15, max: height },
      lifespan: { min: 4500, max: 8500 },
      speedY: { min: -16, max: -5 },
      speedX: { min: -8, max: 8 },
      scale: { start: 0.45, end: 0.1 },
      alpha: { start: 0, end: 0.55 },
      tint: [0x6beeff, 0xc9dce6, 0xffe4b3],
      frequency: 110,
      blendMode: 'ADD',
    });

    // Minimal, mysterious Logo (Option C)
    this.add
      .text(cx, height * 0.15, 'THE FORGOTTEN', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#e5f2f7',
        letterSpacing: 14,
        stroke: '#060c14',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    // Subtle glowing turquoise divider line under title
    const line = this.add.graphics();
    line.fillStyle(0x4de1e8, 0.75);
    line.fillRect(cx - 130, height * 0.215, 260, 2);
    line.fillStyle(0x4de1e8, 0.25);
    line.fillRect(cx - 210, height * 0.215, 420, 1);

    this.add
      .text(cx, height * 0.245, 'A CHRONICLE OF ASH AND AZURE FLAME', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '15px',
        color: '#88b4c4',
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    // Menu Items
    const hasSave = SaveSystem.hasSave();
    this.items = [
      {
        label: 'NEW GAME',
        enabled: true,
        action: () => {
          AudioSystem.playUiClick();
          const fresh = SaveSystem.createNewGame();
          this.startGame(fresh.scene);
        },
      },
      {
        label: 'CONTINUE',
        enabled: hasSave,
        action: () => {
          if (!hasSave) return;
          AudioSystem.playUiClick();
          const save = SaveSystem.load();
          this.startGame(save.respawnScene);
        },
      },
      {
        label: 'SETTINGS',
        enabled: true,
        action: () => {
          AudioSystem.playUiClick();
          this.openSettingsModal();
        },
      },
      {
        label: 'CREDITS',
        enabled: true,
        action: () => {
          AudioSystem.playUiClick();
          this.openCreditsModal();
        },
      },
    ];

    this.selectedIndex = hasSave ? 1 : 0;

    const startY = height * 0.65;
    const spacing = 44;

    this.selectorLeft = this.add
      .text(cx - 120, startY, '◆', {
        fontFamily: 'Cinzel, serif',
        fontSize: '16px',
        color: '#5cf2ff',
      })
      .setOrigin(0.5);

    this.selectorRight = this.add
      .text(cx + 120, startY, '◆', {
        fontFamily: 'Cinzel, serif',
        fontSize: '16px',
        color: '#5cf2ff',
      })
      .setOrigin(0.5);

    this.items.forEach((item, idx) => {
      const y = startY + idx * spacing;
      const t = this.add
        .text(cx, y, item.label, {
          fontFamily: 'Cinzel, Georgia, serif',
          fontSize: '21px',
          color: item.enabled ? '#d4e6ef' : '#4a5a66',
          letterSpacing: 5,
          stroke: '#05080f',
          strokeThickness: 4,
        })
        .setOrigin(0.5);

      if (item.enabled) {
        t.setInteractive({ useHandCursor: true });
        t.on('pointerover', () => {
          if (this.modalContainer) return;
          this.selectedIndex = idx;
          this.refreshSelection();
        });
        t.on('pointerdown', () => {
          if (this.modalContainer) return;
          item.action();
        });
      }
      item.textObj = t;
    });

    this.refreshSelection();

    // Controls hint footer
    this.add
      .text(cx, height - 24, 'MOVE: A/D or ARROWS   •   JUMP: SPACE / W   •   ATTACK / DRAW: J / Z   •   SLIDE: K / SHIFT   •   SHRINE / PORTAL: E', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '13px',
        color: '#6e8c9c',
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    // Keyboard navigation
    this.input.keyboard?.on('keydown-UP', () => this.moveSelection(-1));
    this.input.keyboard?.on('keydown-W', () => this.moveSelection(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveSelection(1));
    this.input.keyboard?.on('keydown-S', () => this.moveSelection(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.confirmSelection());
    this.input.keyboard?.on('keydown-SPACE', () => this.confirmSelection());
    this.input.keyboard?.on('keydown-ESC', () => this.closeModal());
  }

  public update(time: number): void {
    // Subtle breathing motion on stained-glass glow & candles
    this.stainedGlow.setAlpha(0.45 + Math.sin(time * 0.0018) * 0.14);
    this.candleGlows.forEach((g, idx) => {
      g.setAlpha(0.36 + Math.sin(time * 0.009 + idx * 1.7) * 0.12);
    });
  }

  private moveSelection(dir: number): void {
    if (this.modalContainer) return;
    let next = this.selectedIndex;
    for (let i = 0; i < this.items.length; i++) {
      next = (next + dir + this.items.length) % this.items.length;
      if (this.items[next].enabled) {
        this.selectedIndex = next;
        AudioSystem.playUiClick();
        this.refreshSelection();
        return;
      }
    }
  }

  private confirmSelection(): void {
    if (this.modalContainer) {
      this.closeModal();
      return;
    }
    const item = this.items[this.selectedIndex];
    if (item?.enabled) item.action();
  }

  private refreshSelection(): void {
    const { width } = this.scale;
    const cx = width / 2;
    this.items.forEach((item, idx) => {
      if (!item.textObj) return;
      if (!item.enabled) {
        item.textObj.setColor('#495965');
        return;
      }
      const active = idx === this.selectedIndex;
      item.textObj.setColor(active ? '#6ff5ff' : '#c6dbe6');
      item.textObj.setScale(active ? 1.07 : 1.0);
      if (active) {
        this.selectorLeft.setPosition(cx - 135, item.textObj.y);
        this.selectorRight.setPosition(cx + 135, item.textObj.y);
      }
    });
  }

  private startGame(targetScene: PlayableSceneKey): void {
    this.cameras.main.fadeOut(600, 4, 7, 12);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(targetScene);
      this.scene.launch('UIScene', { activeScene: targetScene });
    });
  }

  private closeModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy(true);
      this.modalContainer = null;
    }
  }

  private openSettingsModal(): void {
    this.closeModal();
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    const settings = SaveSystem.loadSettings();

    const container = this.add.container(0, 0).setDepth(50);
    const dimmer = this.add
      .rectangle(cx, cy, width, height, 0x02050a, 0.78)
      .setInteractive();
    const panel = this.add
      .rectangle(cx, cy, 520, 360, 0x0b121c, 0.96)
      .setStrokeStyle(2, 0x3b6e82);

    const heading = this.add
      .text(cx, cy - 135, 'SETTINGS', {
        fontFamily: 'Cinzel, serif',
        fontSize: '26px',
        color: '#7ef3ff',
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    const makeRow = (y: number, label: string, getValue: () => string, onToggle: () => void) => {
      const lbl = this.add
        .text(cx - 210, y, label, {
          fontFamily: 'Cinzel, serif',
          fontSize: '16px',
          color: '#c9dde8',
        })
        .setOrigin(0, 0.5);
      const val = this.add
        .text(cx + 210, y, getValue(), {
          fontFamily: 'Cinzel, serif',
          fontSize: '16px',
          color: '#5cf2ff',
        })
        .setOrigin(1, 0.5)
        .setInteractive({ useHandCursor: true });
      val.on('pointerdown', () => {
        AudioSystem.playUiClick();
        onToggle();
        val.setText(getValue());
        SaveSystem.saveSettings(settings);
        AudioSystem.setVolumes(settings.musicVolume, settings.sfxVolume);
      });
      container.add([lbl, val]);
    };

    container.add([dimmer, panel, heading]);

    makeRow(
      cy - 60,
      'MUSIC VOLUME',
      () => `${Math.round(settings.musicVolume * 100)}%`,
      () => {
        const steps = [0, 0.25, 0.55, 0.8, 1];
        const idx = steps.findIndex((s) => Math.abs(s - settings.musicVolume) < 0.08);
        settings.musicVolume = steps[(idx + 1) % steps.length];
      }
    );

    makeRow(
      cy - 5,
      'SFX VOLUME',
      () => `${Math.round(settings.sfxVolume * 100)}%`,
      () => {
        const steps = [0, 0.35, 0.7, 1];
        const idx = steps.findIndex((s) => Math.abs(s - settings.sfxVolume) < 0.08);
        settings.sfxVolume = steps[(idx + 1) % steps.length];
      }
    );

    makeRow(
      cy + 50,
      'TOUCH CONTROLS',
      () => settings.showTouchControls.toUpperCase(),
      () => {
        const modes: Array<'auto' | 'on' | 'off'> = ['auto', 'on', 'off'];
        settings.showTouchControls = modes[(modes.indexOf(settings.showTouchControls) + 1) % modes.length];
      }
    );

    const closeBtn = this.add
      .text(cx, cy + 130, '[ CLOSE ]', {
        fontFamily: 'Cinzel, serif',
        fontSize: '18px',
        color: '#e0f4fa',
        letterSpacing: 4,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      AudioSystem.playUiClick();
      this.closeModal();
    });

    container.add(closeBtn);
    this.modalContainer = container;
  }

  private openCreditsModal(): void {
    this.closeModal();
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const container = this.add.container(0, 0).setDepth(50);
    const dimmer = this.add.rectangle(cx, cy, width, height, 0x02050a, 0.82).setInteractive();
    const panel = this.add
      .rectangle(cx, cy, 520, 340, 0x0b121c, 0.96)
      .setStrokeStyle(2, 0x3b6e82);

    const heading = this.add
      .text(cx, cy - 125, 'CREDITS', {
        fontFamily: 'Cinzel, serif',
        fontSize: '26px',
        color: '#7ef3ff',
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    const body = this.add
      .text(
        cx,
        cy - 10,
        'THE FORGOTTEN\n\n' +
          'Engine: Phaser 3 + TypeScript + Vite\n' +
          'Architecture: Zarvan-Inspired Fixed-Step Simulation\n' +
          'Audio: Procedural Web Audio Dark-Fantasy Synth\n\n' +
          'Built with care for atmospheric 2D action-platforming.',
        {
          fontFamily: 'Crimson Text, Georgia, serif',
          fontSize: '18px',
          color: '#c9dde8',
          align: 'center',
          lineSpacing: 8,
        }
      )
      .setOrigin(0.5);

    const closeBtn = this.add
      .text(cx, cy + 125, '[ RETURN ]', {
        fontFamily: 'Cinzel, serif',
        fontSize: '18px',
        color: '#6ff5ff',
        letterSpacing: 4,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      AudioSystem.playUiClick();
      this.closeModal();
    });

    container.add([dimmer, panel, heading, body, closeBtn]);
    this.modalContainer = container;
  }
}
