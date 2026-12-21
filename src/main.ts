import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { CastleScene } from './scenes/CastleScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { UIScene } from './scenes/UIScene';
import { VillageScene } from './scenes/VillageScene';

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
      gravity: { x: 0, y: 1280 },
      debug: false,
    },
  },
  scene: [BootScene, MainMenuScene, VillageScene, CastleScene, UIScene],
};

new Phaser.Game(config);
