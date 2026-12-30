import { SwordState } from '../core/SimulationLoop';

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  pixelScale: number;
  showTouchControls: 'auto' | 'on' | 'off';
}

export type PlayableSceneKey = 'ForestScene' | 'CastleScene' | 'BossArenaScene';

export interface SaveData {
  version: number;
  timestamp: number;
  scene: PlayableSceneKey;
  checkpointId: string;
  respawnScene: PlayableSceneKey;
  respawnX: number;
  respawnY: number;
  hp: number;
  maxHp: number;
  swordState: SwordState;
  activatedShrines: string[];
  bossDefeated: boolean;
}

const SAVE_KEY = 'the_forgotten_save_v2';
const SETTINGS_KEY = 'the_forgotten_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.55,
  sfxVolume: 0.7,
  pixelScale: 1,
  showTouchControls: 'auto',
};

export const DEFAULT_SAVE: SaveData = {
  version: 2,
  timestamp: Date.now(),
  scene: 'ForestScene',
  checkpointId: 'forest_entry',
  respawnScene: 'ForestScene',
  respawnX: 130,
  respawnY: 740,
  hp: 100,
  maxHp: 100,
  swordState: 'sword_on_back',
  activatedShrines: [],
  bossDefeated: false,
};

export class SaveSystem {
  public static hasSave(): boolean {
    try {
      return localStorage.getItem(SAVE_KEY) !== null;
    } catch {
      return false;
    }
  }

  public static load(): SaveData {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { ...DEFAULT_SAVE, activatedShrines: [] };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const validScenes: PlayableSceneKey[] = ['ForestScene', 'CastleScene', 'BossArenaScene'];
      const scene = validScenes.includes(parsed.scene as PlayableSceneKey)
        ? (parsed.scene as PlayableSceneKey)
        : 'ForestScene';
      const respawnScene = validScenes.includes(parsed.respawnScene as PlayableSceneKey)
        ? (parsed.respawnScene as PlayableSceneKey)
        : scene;
      return {
        ...DEFAULT_SAVE,
        ...parsed,
        scene,
        respawnScene,
        swordState: parsed.swordState === 'sword_in_hand' ? 'sword_in_hand' : 'sword_on_back',
        activatedShrines: Array.isArray(parsed.activatedShrines) ? parsed.activatedShrines : [],
      };
    } catch {
      return { ...DEFAULT_SAVE, activatedShrines: [] };
    }
  }

  public static save(data: SaveData): void {
    try {
      data.timestamp = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }

  public static createNewGame(): SaveData {
    const fresh: SaveData = {
      ...DEFAULT_SAVE,
      timestamp: Date.now(),
      activatedShrines: [],
    };
    this.save(fresh);
    return fresh;
  }

  public static loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  public static saveSettings(settings: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }
}
