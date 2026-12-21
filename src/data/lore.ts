import { LoreEntry } from '../core/SimulationLoop';

export const LORE_ENTRIES: Record<string, LoreEntry> = {
  village_scroll: {
    id: 'village_scroll',
    title: 'Torn Parish Ledger',
    subtitle: 'Forgotten Village — Western Outskirts',
    icon: 'lore_scroll',
    body:
      'Day 412 of the Pale Fog.\n\n' +
      'The bells of the High Citadel stopped ringing three winters ago. First the lanterns turned cold blue, then the elders forgot their own names. Now they wander the cobbles with blades they no longer remember forging.\n\n' +
      'Only the Turquoise Shrines still remember who we were. Kindling one warms the blood—if only for a breath.',
  },
  village_letter: {
    id: 'village_letter',
    title: 'Unsealed Watchman’s Letter',
    subtitle: 'Forgotten Village — Ruined Bridge',
    icon: 'lore_letter',
    body:
      'My dearest Elara,\n\n' +
      'We sealed the inner drawbridge before the fog climbed the hill. The Spear Warden swore none would pass into the Throne Hall while the King’s seat remains empty.\n\n' +
      'If you find this beside the lantern post, do not follow me into the keep. The Forsaken Guards no longer answer to mortal voices.',
  },
  castle_decree: {
    id: 'castle_decree',
    title: 'Royal Decree of Silence',
    subtitle: 'Ancient Castle — Nave of Ashes',
    icon: 'lore_decree',
    body:
      'BY ORDER OF THE HOLLOW CROWN:\n\n' +
      'Let every portrait be veiled and every name struck from the ledger. To remember the flame is to feed the curse; to forget is mercy.\n\n' +
      'The Bound shall keep vigil above the cloisters until the last ember fades beneath the stained glass.',
  },
  castle_tome: {
    id: 'castle_tome',
    title: 'Chronicle of the Spear Warden',
    subtitle: 'Ancient Castle — Upper Cloister',
    icon: 'lore_open_book',
    body:
      'Last of the Royal Vanguards, Sir Malakor drank of the Azure Well so he might guard the empty throne beyond death.\n\n' +
      'His halberd cleaves with the cold fire of forgotten oaths. Should a nameless wanderer ever break his stance, the veil over the valley will finally lift.',
  },
};

export const TOTAL_LORE_COUNT = Object.keys(LORE_ENTRIES).length;
