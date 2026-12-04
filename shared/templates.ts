/** Generic, celebrant-neutral defaults used when a creator adds new content (no personal data). */
import type { Character, MechanicConfig, MechanicId, Project, Scene, World } from './schema.ts';
import { SCHEMA_VERSION, zFinale, zGameSettings, zProfile } from './schema.ts';

export const MECHANIC_INFO: Record<MechanicId, { label: string; icon: string; description: string }> = {
  collect: { label: 'Collect', icon: '🧺', description: 'Walk around and pick up items. Optionally return each item to a marked spot.' },
  rescue: { label: 'Rescue', icon: '🐾', description: 'Find characters (e.g. pets) and bring them along — each counts once.' },
  catch: { label: 'Catch', icon: '🍩', description: 'Items fall from the sky; move left/right to catch them. Misses fall again.' },
  match: { label: 'Match', icon: '🧩', description: 'Pair each card on the left with its partner on the right.' },
  order: { label: 'Order', icon: '🔢', description: 'Put the steps in the right order.' },
  dialogue: { label: 'Story only', icon: '💬', description: 'A story scene; completes when the dialogue is finished.' },
};

export function defaultMechanicConfig(m: MechanicId): MechanicConfig {
  switch (m) {
    case 'collect':
      return {
        mechanic: 'collect',
        items: [1, 2, 3].map((i) => ({ id: `item-${i}`, label: `Item ${i}`, icon: '⭐', assetId: null })),
        dropZones: [],
        wanderers: null,
        itemsPerRound: null,
        solidSpots: true,
      };
    case 'rescue':
      return { mechanic: 'rescue', characterIds: [], wanderers: null, hazard: null };
    case 'catch':
      return { mechanic: 'catch', items: [{ id: 'treat', label: 'Treat', icon: '🍪', assetId: null }], target: 8, speed: 1 };
    case 'match':
      return {
        mechanic: 'match',
        leftTitle: '',
        rightTitle: '',
        pairs: [1, 2, 3].map((i) => ({
          id: `pair-${i}`,
          left: { id: `l${i}`, label: `Card ${i}`, icon: '🔷', assetId: null },
          right: { id: `r${i}`, label: `Match ${i}`, icon: '🔶', assetId: null },
        })),
      };
    case 'order':
      return {
        mechanic: 'order',
        steps: ['First', 'Second', 'Third'].map((l, i) => ({ id: `step-${i + 1}`, label: l, icon: `${i + 1}️⃣`, assetId: null, description: '' })),
      };
    case 'dialogue':
      return { mechanic: 'dialogue' };
  }
}

export function newWorld(id: string, sortOrder: number, mechanic: MechanicId = 'collect'): World {
  return {
    id,
    sortOrder,
    title: `World ${sortOrder}`,
    subtitle: '',
    dnaLink: '',
    theme: { sky: '#BDE3FF', ground: '#9BD67A', accent: '#FFDC96', scene: 'meadow', decor: ['🌳', '🌼'] },
    backgroundAssetId: null,
    musicAssetId: null,
    cast: [],
    challenge: { id: `${id}-challenge`, title: 'Challenge', objective: '', config: defaultMechanicConfig(mechanic), rewardId: null, risk: { timeLimitSec: null, lives: null } },
  };
}

export function newCharacter(id: string, name: string, species: Character['species'], sortOrder: number): Character {
  return { id, name, species, relationship: '', role: '', description: '', permission: 'pending', isHero: false, sortOrder, color: null, look: { skin: null, hair: null, eyes: null, hairStyle: 'auto', earrings: false, hairClip: false, pearls: false, facialHair: false, glasses: false, size: 1 }, assets: {} };
}

export type NewProjectInput = {
  title: string;
  celebrantName: string;
  occasion?: string;
  birthday?: string | null;
  deliveryDate?: string | null;
};

/** A blank, valid project: one hero, a prologue scene and an (empty) finale. */
export function blankProject(id: string, input: NewProjectInput, nowIso: string): Project {
  const name = input.celebrantName.trim() || 'Hero';
  const occasion = input.occasion?.trim() || 'Birthday';
  const hero: Character = { ...newCharacter('hero', name, 'human', 0), isHero: true, relationship: 'Celebrant', role: 'Main character', permission: 'not_required' };
  const prologue: Scene = {
    id: 'prologue',
    title: 'Prologue',
    placement: 'prologue',
    worldId: null,
    sortOrder: 0,
    lines: [{ id: 'prologue-1', speakerId: null, text: `Today is a special day for ${name}. An adventure is about to begin!`, kind: 'fiction', approved: false, audioAssetId: null }],
  };
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    title: input.title.trim(),
    subtitle: '',
    edition: '',
    tagline: '',
    status: 'draft',
    settings: zGameSettings.parse({ heroCharacterId: 'hero' }),
    revision: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    profile: zProfile.parse({ celebrantName: name, occasion, birthday: input.birthday || null, deliveryDate: input.deliveryDate || null }),
    characters: [hero],
    assets: [],
    rewards: [],
    worlds: [],
    scenes: [prologue],
    greetings: [],
    finale: zFinale.parse({ title: 'The Grand Finale', birthdayMessage: `Happy ${occasion}, ${name}!` }),
  };
}
