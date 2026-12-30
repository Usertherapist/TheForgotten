import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { BossArenaScene } from './scenes/BossArenaScene';
import { CastleScene } from './scenes/CastleScene';
import { ForestScene } from './scenes/ForestScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { UIScene } from './scenes/UIScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 1280,
  height: 720,
  backgroundColor: '#06090f',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  powerPreference: 'high-performance',
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    gamepad: true,
    activePointers: 5,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 1350 },
      debug: false,
    },
  },
  scene: [BootScene, MainMenuScene, ForestScene, CastleScene, BossArenaScene, UIScene],
};

new Phaser.Game(config);
