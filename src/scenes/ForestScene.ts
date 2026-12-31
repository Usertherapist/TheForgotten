import { Bound } from '../entities/enemies/Bound';
import { ForsakenGuard } from '../entities/enemies/ForsakenGuard';
import { AudioSystem } from '../systems/AudioSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { BaseLevelScene } from './BaseLevelScene';

/**
 * MAP 1: THE OVERGROWN WILDS (Forest)
 * Visual Map: `forest_map` (1672x941)
 * Geometric Map: Exact platform & floor surfaces aligned 1:1 with Forest.html & Forest.png.
 * Contains: Forsaken Guards, The Bound (canopy ranged nest), Forest Shrine at right end, and Castle entrance.
 * Zero Hollows, zero lore notes, zero generic decorative props.
 */
export class ForestScene extends BaseLevelScene {
  constructor() {
    super('ForestScene');
  }

  public create(): void {
    const WORLD_W = 1672;
    const WORLD_H = 941;
    const GROUND_Y = 818;

    this.initLevelCore(WORLD_W, WORLD_H, 'The Overgrown Wilds');
    AudioSystem.playTheme('village');

    // Exact Visual Map (1:1 proportions)
    this.add.image(0, 0, 'forest_map').setOrigin(0, 0).setDepth(0);

    // ---- Geometric Collisions (measured to exact mossy platform tops in Forest.png) ----
    // Main floor
    this.addSolidRect(0, GROUND_Y, WORLD_W, 130);

    // Low outer ledges
    this.addPlatform(65, 614, 355);
    this.addPlatform(1345, 614, 1635);

    // Lower mid platforms
    this.addPlatform(395, 562, 585);
    this.addPlatform(1125, 562, 1320);

    // High side platforms & central suspended root bridge
    this.addPlatform(255, 442, 465);
    this.addPlatform(605, 442, 1105);
    this.addPlatform(1245, 442, 1455);

    // Upper canopy stepping ledges
    this.addPlatform(410, 330, 616);
    this.addPlatform(1078, 330, 1262);

    // Top canopy platform
    this.addPlatform(724, 234, 936);

    // ---- Forest Shrine (1 of 2 sanctuaries — placed at end of Forest) ----
    this.addGothicShrine('forest_shrine', 1475, GROUND_Y);

    // ---- Transition Portal to The Crownless Keep (Castle) ----
    this.portals.push({
      x: 1610,
      y: GROUND_Y - 56,
      label: '[E] ENTER THE CROWNLESS KEEP',
      onEnter: () => {
        AudioSystem.playShrine();
        this.saveData.scene = 'CastleScene';
        this.saveData.hp = this.player.hp;
        this.saveData.swordState = this.player.swordState;
        SaveSystem.save(this.saveData);
        this.cameras.main.fadeOut(550, 4, 7, 12);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('CastleScene');
        });
      },
    });

    // ---- Intentional Enemy Placement (elevated platforms per Forest.html — main ground floor kept clear!) ----
    this.enemies.push(new ForsakenGuard(this, 490, 562 - 60, 65)); // Left lower-mid platform
    this.enemies.push(new ForsakenGuard(this, 1220, 562 - 60, 65)); // Right lower-mid platform
    this.enemies.push(new ForsakenGuard(this, 855, 442 - 60, 160)); // Central root bridge ambush
    this.enemies.push(new ForsakenGuard(this, 360, 442 - 60, 70)); // Left high perch

    // The Bound — Canopy Ranged Nest (retains turquoise halo/orb projectile)
    this.enemies.push(
      new Bound(this, 830, 190, (x, y, vx, vy) => this.spawnBoundProjectile(x, y, vx, vy))
    );

    // Spawn at Forest Shrine if that is the active checkpoint, else Player Entry on left
    const atShrine =
      this.saveData.respawnScene === 'ForestScene' && this.saveData.checkpointId === 'forest_shrine';
    const spawnX = atShrine ? this.saveData.respawnX : 130;
    const spawnY = atShrine ? this.saveData.respawnY : GROUND_Y - 62;

    this.finalizePlayerAndCamera(spawnX, spawnY, WORLD_W, WORLD_H);
  }
}
