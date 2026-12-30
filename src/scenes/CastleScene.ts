import { Bound } from '../entities/enemies/Bound';
import { ForsakenGuard } from '../entities/enemies/ForsakenGuard';
import { GoldenKnight } from '../entities/enemies/GoldenKnight';
import { AudioSystem } from '../systems/AudioSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { BaseLevelScene } from './BaseLevelScene';

/**
 * MAP 2: THE CROWNLESS KEEP (Castle)
 * Visual Map: `castle_map` (1729x910)
 * Geometric Map: Exact balconies, broken central stairs, wall-walks & high gallery aligned with Castel.html & Castel.png.
 * Contains: Forsaken Guards, stronger Golden Knights (Golden Knight > Forsaken Guard),
 * The Bound on upper balconies, Castle Shrine at right end, and portal to The Sunken Forge (Boss Arena).
 */
export class CastleScene extends BaseLevelScene {
  constructor() {
    super('CastleScene');
  }

  public create(): void {
    const WORLD_W = 1729;
    const WORLD_H = 910;
    const GROUND_Y = 824;

    this.initLevelCore(WORLD_W, WORLD_H, 'The Crownless Keep');
    AudioSystem.playTheme('castle');

    // Exact Visual Map (1:1 proportions)
    this.add.image(0, 0, 'castle_map').setOrigin(0, 0).setDepth(0);

    // ---- Geometric Collisions (aligned 1:1 with Castel.png & Castel.html) ----
    // Main floor
    this.addSolidRect(0, GROUND_Y, WORLD_W, 96);

    // Side low balconies
    this.addPlatform(35, 660, 395);
    this.addPlatform(1340, 660, 1695);

    // Broken central staircase stepping blocks
    this.addPlatform(595, 695, 715);
    this.addPlatform(710, 635, 825);
    this.addPlatform(905, 635, 1020);
    this.addPlatform(1015, 695, 1135);

    // Mid balconies
    this.addPlatform(425, 540, 665);
    this.addPlatform(1065, 540, 1305);

    // Upper wall-walks (statue terraces)
    this.addPlatform(65, 376, 455);
    this.addPlatform(1275, 376, 1665);

    // Split central high gallery
    this.addPlatform(605, 382, 820);
    this.addPlatform(910, 382, 1125);

    // Upper cross balcony
    this.addPlatform(762, 285, 968);

    // ---- Castle Shrine (2 of 2 sanctuaries — placed at end of Castle before Boss Arena) ----
    this.addGothicShrine('castle_shrine', 1530, GROUND_Y);

    // ---- Portal back to Forest (left) & forward to Boss Arena (right) ----
    this.portals.push({
      x: 75,
      y: GROUND_Y - 56,
      label: '[E] RETURN TO OVERGROWN WILDS',
      onEnter: () => {
        this.saveData.scene = 'ForestScene';
        this.saveData.hp = this.player.hp;
        this.saveData.swordState = this.player.swordState;
        SaveSystem.save(this.saveData);
        this.scene.start('ForestScene');
      },
    });

    this.portals.push({
      x: 1668,
      y: GROUND_Y - 56,
      label: '[E] ENTER THE SUNKEN FORGE',
      onEnter: () => {
        AudioSystem.playShrine();
        this.saveData.scene = 'BossArenaScene';
        this.saveData.hp = this.player.hp;
        this.saveData.swordState = this.player.swordState;
        SaveSystem.save(this.saveData);
        this.cameras.main.fadeOut(550, 4, 7, 12);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('BossArenaScene');
        });
      },
    });

    // ---- Intentional Enemy Placement (valid platforms only) ----
    // Main floor & mid balconies: Golden Knights (stronger elites) + Forsaken Guards
    this.enemies.push(new GoldenKnight(this, 865, GROUND_Y - 62, 160));
    this.enemies.push(new ForsakenGuard(this, 545, 540 - 60, 85));
    this.enemies.push(new GoldenKnight(this, 1185, 540 - 62, 85));

    // Upper wall-walks: The Bound (ranged casters with retained turquoise halo/orb projectiles)
    this.enemies.push(
      new Bound(this, 260, 325, (x, y, vx, vy) => this.spawnBoundProjectile(x, y, vx, vy))
    );
    this.enemies.push(
      new Bound(this, 1470, 325, (x, y, vx, vy) => this.spawnBoundProjectile(x, y, vx, vy))
    );

    const atShrine =
      this.saveData.respawnScene === 'CastleScene' && this.saveData.checkpointId === 'castle_shrine';
    const spawnX = atShrine ? this.saveData.respawnX : 145;
    const spawnY = atShrine ? this.saveData.respawnY : GROUND_Y - 62;

    this.finalizePlayerAndCamera(spawnX, spawnY, WORLD_W, WORLD_H);
  }
}
