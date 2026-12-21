export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  pixelScale: number; // 1 | 2
  showTouchControls: 'auto' | 'on' | 'off';
}

export interface SaveData {
  version: number;
  timestamp: number;
  scene: 'VillageScene' | 'CastleScene';
  checkpointId: string;
  respawnX: number;
  respawnY: number;
  hp: number;
  maxHp: number;
  collectedLore: string[];
  activatedShrines: string[];
  bossDefeated: boolean;
}

const SAVE_KEY = 'the_forgotten_save_v1';
const SETTINGS_KEY = 'the_forgotten_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.55,
  sfxVolume: 0.7,
  pixelScale: 1,
  showTouchControls: 'auto',
};

export const DEFAULT_SAVE: SaveData = {
  version: 1,
  timestamp: Date.now(),
  scene: 'VillageScene',
  checkpointId: 'village_start',
  respawnX: 140,
  respawnY: 420,
  hp: 100,
  maxHp: 100,
  collectedLore: [],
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
      if (!raw) return { ...DEFAULT_SAVE, collectedLore: [], activatedShrines: [] };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        ...DEFAULT_SAVE,
        ...parsed,
        collectedLore: Array.isArray(parsed.collectedLore) ? parsed.collectedLore : [],
        activatedShrines: Array.isArray(parsed.activatedShrines) ? parsed.activatedShrines : [],
      };
    } catch {
      return { ...DEFAULT_SAVE, collectedLore: [], activatedShrines: [] };
    }
  }

  public static save(data: SaveData): void {
    try {
      data.timestamp = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  public static createNewGame(): SaveData {
    const fresh: SaveData = {
      ...DEFAULT_SAVE,
      timestamp: Date.now(),
      collectedLore: [],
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
