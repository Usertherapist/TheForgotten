# THE FORGOTTEN

A 2D dark-fantasy action-platformer (Metroidvania-lite) built with **Phaser 3 + TypeScript + Vite**, using a **Zarvan-inspired fixed-timestep simulation architecture** (`60Hz` deterministic step, hit-stop freeze frames, serializable save state).

## Features
- **Throne Hall Main Menu** with flickering candle lighting, turquoise stained-glass glow, floating dust particles, New Game / Continue, Settings, and Credits.
- **Crisp Combat & Platforming:** Coyote time, jump buffering, variable jump height, 3-hit turquoise sword combo with slash VFX, dodge/dash with invincibility frames & ghost after-images, hit-stop, and screen shake.
- **Two Interconnected Areas:**
  1. **Forgotten Village** — 3-layer parallax ruins, dead trees, lanterns, hidden lore alcove, The Hollow enemies, Shrine checkpoints, and the Castle Gate.
  2. **Ancient Castle & Throne Arena** — Gothic stained glass, flickering blue braziers, Forsaken Guards, floating Bound casters, and the multi-phase boss **The Spear Warden — Sir Malakor**.
- **Procedural Dark-Fantasy Audio** (Web Audio API melancholic piano, castle drone, wind ambience, boss pulse, and combat SFX).
- **Responsive Controls:** Desktop Keyboard (`A/D` or Arrows, `Space/W` Jump, `J/Z` Attack, `K/Shift` Dash, `E` Interact, `Esc/P` Pause), Gamepad, and Mobile Touch controls.

## Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
