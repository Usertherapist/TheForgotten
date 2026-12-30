import { IronWarden } from '../entities/enemies/IronWarden';
import { AudioSystem } from '../systems/AudioSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { BaseLevelScene } from './BaseLevelScene';

/**
 * MAP 3: THE SUNKEN FORGE — IRON WARDEN BOSS ARENA
 * Visual Map: `boss_arena_map` (1672x941)
 * Geometric Map: Broad open central combat floor + reachable low & upper side ledges aligned with Boss Arena.html & Boss arena.png.
 * Boss: IRON WARDEN — stun-immune, slide-underneath recovery loop, permanent defeat persistence.
 */
export class BossArenaScene extends BaseLevelScene {
  constructor() {
    super('BossArenaScene');
  }

  public create(): void {
    const WORLD_W = 1672;
    const WORLD_H = 941;
    const GROUND_Y = 776;

    this.initLevelCore(WORLD_W, WORLD_H, 'The Sunken Forge');

    // Exact Visual Map (1:1 proportions)
    this.add.image(0, 0, 'boss_arena_map').setOrigin(0, 0).setDepth(0);

    // ---- Geometric Collisions (aligned 1:1 with Boss arena.png & Boss Arena.html) ----
    // Broad, completely open central combat floor
    this.addSolidRect(0, GROUND_Y, WORLD_W, 175);

    // Side arena walls (forge pillars)
    this.addSolidRect(0, 0, 125, GROUND_Y);
    this.addSolidRect(WORLD_W - 125, 0, 125, GROUND_Y);

    // Low & upper reachable forge ledges (one-way pass-through from below)
    this.addPlatform(145, 605, 455);
    this.addPlatform(1215, 605, 1525);
    this.addPlatform(145, 478, 385);
    this.addPlatform(1285, 478, 1525);

    // Return portal to Castle (only usable before boss engages or after boss is defeated)
    this.portals.push({
      x: 175,
      y: GROUND_Y - 56,
      label: '[E] RETURN TO CROWNLESS KEEP',
      onEnter: () => {
        if (this.boss && !this.boss.isDead && this.boss.engaged) return;
        this.saveData.scene = 'CastleScene';
        this.saveData.hp = this.player.hp;
        this.saveData.swordState = this.player.swordState;
        SaveSystem.save(this.saveData);
        this.scene.start('CastleScene');
      },
    });

    // ---- Boss: IRON WARDEN (preserves permanent defeat across deaths/restarts) ----
    if (!this.saveData.bossDefeated) {
      AudioSystem.playTheme('boss');
      this.boss = new IronWarden(this, 1080, GROUND_Y - 120, () => this.onBossDefeated());
      this.boss.engaged = true;
      this.enemies.push(this.boss);
      this.time.delayedCall(600, () => {
        this.game.events.emit('ui:areaBanner', 'IRON WARDEN');
      });
    } else {
      AudioSystem.playTheme('victory');
    }

    this.finalizePlayerAndCamera(260, GROUND_Y - 62, WORLD_W, WORLD_H);
  }

  private onBossDefeated(): void {
    this.saveData.bossDefeated = true;
    SaveSystem.save(this.saveData);
    this.emitHudState();

    this.time.delayedCall(1200, () => {
      this.game.events.emit('ui:victory');
    });
  }
}
