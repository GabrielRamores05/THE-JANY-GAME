/**
 * GIFTQUEST shared project contract — schema version 1.
 *
 * This is the single definition of a game project used by the backend (validation
 * before every write), the creator UI, the export/import package and the engine.
 * It contains NO celebrant-specific content. (Doc 04 §1–3, Annex A §1, DEV-015)
 */
import { z } from 'zod';

export const SCHEMA_VERSION = 1;
export const PACKAGE_FORMAT = 'giftquest.project-package';
export const PACKAGE_VERSION = 1;

// ---------- primitives ----------
/** Stable, immutable, project-scoped identifier (e.g. "H07", "world-2", uuid). */
export const zId = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, 'IDs use letters, numbers, - or _ (max 64)');
const str = (max: number) => z.string().trim().max(max);
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .nullable();

// ---------- Celebrant DNA (FR-003) ----------
export const DNA_CATEGORIES = [
  { key: 'identity', label: 'Identity', prompt: 'Who is the celebrant? Name, nickname, age, appearance, background.' },
  { key: 'personality', label: 'Personality', prompt: 'What qualities and strengths describe them?' },
  { key: 'interest', label: 'Interests', prompt: 'What hobbies, passions and activities do they love?' },
  { key: 'relationship', label: 'Relationships', prompt: 'Who are the important people and pets in their life?' },
  { key: 'memory', label: 'Memories', prompt: 'Which milestones or stories should the adventure remember?' },
  { key: 'humor', label: 'Humor', prompt: 'Inside jokes, funny habits or expressions (only ones they would enjoy).' },
  { key: 'preference', label: 'Preferences', prompt: 'Favourite food, colours, music, places, style.' },
  { key: 'achievement', label: 'Achievements', prompt: 'Accomplishments, talents and contributions.' },
  { key: 'aspiration', label: 'Aspirations', prompt: 'Dreams, ambitions and future goals.' },
  { key: 'emotional', label: 'Emotional message', prompt: 'What should they feel at the end?' },
  { key: 'gaming', label: 'Gaming', prompt: 'Preferred difficulty, length and play style.' },
  { key: 'boundary', label: 'Boundaries', prompt: 'Topics, jokes or content to avoid. Privacy limits.' },
] as const;
export type DnaCategoryKey = (typeof DNA_CATEGORIES)[number]['key'];
export const DNA_KEYS = DNA_CATEGORIES.map((c) => c.key) as [DnaCategoryKey, ...DnaCategoryKey[]];

export const zDnaEntry = z.object({
  text: str(4000).default(''),
  /** Where the fact came from — distinguishes supplied facts from fiction. */
  source: z.enum(['', 'owner', 'family', 'celebrant', 'fiction', 'other']).default(''),
  approved: z.boolean().default(false),
});
export type DnaEntry = z.infer<typeof zDnaEntry>;

export const zProfile = z.object({
  celebrantName: str(80).default(''),
  nickname: str(80).default(''),
  age: z.number().int().min(0).max(150).nullable().default(null),
  occasion: str(80).default('Birthday'),
  birthday: isoDate.default(null),
  deliveryDate: isoDate.default(null),
  dna: z.partialRecord(z.enum(DNA_KEYS), zDnaEntry).default({}),
});
export type Profile = z.infer<typeof zProfile>;

// ---------- Assets (FR-008, FR-018, FR-019) ----------
export const ASSET_KINDS = ['image', 'audio', 'video'] as const;
export const ASSET_STATUSES = ['placeholder', 'submitted', 'generated', 'approved', 'integrated'] as const;
export const zAsset = z.object({
  id: zId,
  kind: z.enum(ASSET_KINDS),
  mime: str(100),
  bytes: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  originalName: str(255).default(''),
  status: z.enum(ASSET_STATUSES).default('submitted'),
  rights: str(500).default(''),
  createdAt: z.string(),
});
export type Asset = z.infer<typeof zAsset>;

// ---------- Characters (FR-005, FR-006, FR-007) ----------
export const SPECIES = ['human', 'dog', 'cat', 'fictional', 'other'] as const;
export const PERMISSIONS = ['pending', 'granted', 'declined', 'not_required'] as const;
/** DEV-014 (amended): each character has independently replaceable asset slots. */
export const CHARACTER_SLOTS = ['photo', 'portrait', 'sprite', 'voice', 'video'] as const;
export type CharacterSlot = (typeof CHARACTER_SLOTS)[number];
export const SLOT_KIND: Record<CharacterSlot, (typeof ASSET_KINDS)[number]> = {
  photo: 'image',
  portrait: 'image',
  sprite: 'image',
  voice: 'audio',
  video: 'video',
};

export const zCharacter = z.object({
  id: zId,
  name: str(80).min(1, 'Name is required'),
  species: z.enum(SPECIES),
  relationship: str(80).default(''),
  role: str(200).default(''),
  description: str(1000).default(''),
  permission: z.enum(PERMISSIONS).default('pending'),
  isHero: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  /** Placeholder colour (hex) used by the generated cartoon placeholder. */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
  /** FIX-10: appearance of the generated figure, so it can resemble the real person/pet. null/auto = picked from the name. */
  look: z
    .object({
      skin: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
      hair: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
      eyes: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
      hairStyle: z.enum(['auto', 'long', 'short', 'curly', 'longCurly']).default('auto'),
      earrings: z.boolean().default(false),
      hairClip: z.boolean().default(false),
      pearls: z.boolean().default(false),
      facialHair: z.boolean().default(false),
      glasses: z.boolean().default(false),
      faceShape: z.object({
        jawWidth: z.number().min(.8).max(1.2),
        eyeTilt: z.number().min(-.3).max(.3),
        smile: z.number().min(0).max(1),
      }).optional(),
      /** relative size in the worlds (1 = normal), e.g. 1.3 for the biggest dog */
      size: z.number().min(0.6).max(1.6).default(1),
    })
    .default({ skin: null, hair: null, eyes: null, hairStyle: 'auto', earrings: false, hairClip: false, pearls: false, facialHair: false, glasses: false, size: 1 }),
  assets: z.partialRecord(z.enum(CHARACTER_SLOTS), zId.nullable()).default({}),
});
export type Character = z.infer<typeof zCharacter>;

// ---------- Rewards (FR-016) ----------
export const zReward = z.object({
  id: zId,
  label: str(80).min(1),
  quality: str(80).default(''),
  isKey: z.boolean().default(true),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#FFDC96'),
  iconAssetId: zId.nullable().default(null),
  sortOrder: z.number().int().default(0),
});
export type Reward = z.infer<typeof zReward>;

// ---------- Mechanics (FR-013, FR-014, Annex A) ----------
export const MECHANICS = ['collect', 'rescue', 'catch', 'match', 'order', 'dialogue'] as const;
export type MechanicId = (typeof MECHANICS)[number];

const zToken = z.object({
  id: zId,
  label: str(60).min(1),
  /** Emoji or short glyph used as the built-in cartoon placeholder icon. */
  icon: str(16).default('⭐'),
  assetId: zId.nullable().default(null),
});
export type Token = z.infer<typeof zToken>;

/** Characters that wander around a world (e.g. mischievous cats). Never cause failure. */
const zWanderers = z
  .object({
    characterIds: z.array(zId).max(30).default([]),
    /** If true, wanderers occasionally kick an uncollected item to a new spot. */
    mischief: z.boolean().default(false),
    /** FIX-05: wanderers may also HIDE an item: it turns almost invisible until the hero comes close. */
    hide: z.boolean().default(false),
  })
  .nullable()
  .default(null);

export const zCollectConfig = z.object({
  mechanic: z.literal('collect'),
  items: z.array(zToken).min(1).max(40),
  /** Optional "return to marked spot" variant: item i must be delivered to dropZones[i]. */
  dropZones: z.array(zToken).max(40).default([]),
  wanderers: zWanderers,
  /** Optional: each round draws this many item(+spot) pairs at random from `items` (used as a pool). null = all items. */
  itemsPerRound: z.number().int().min(1).max(40).nullable().default(null),
  /** Marked spots are solid furniture (FIX-02): the hero walks up to them and cannot walk over them. */
  solidSpots: z.boolean().default(true),
});
export const zRescueConfig = z.object({
  mechanic: z.literal('rescue'),
  /** Characters to rescue; each counts once. */
  characterIds: z.array(zId).min(1).max(40),
  wanderers: zWanderers,
  /** FIX-03: characters drift toward a river/cliff; one that reaches it falls (costs a heart when the challenge has hearts). */
  hazard: z
    .object({ kind: z.enum(['river', 'cliff']).default('river'), drift: z.number().min(0.2).max(3).default(1) })
    .nullable()
    .default(null),
});
export const zCatchConfig = z.object({
  mechanic: z.literal('catch'),
  items: z.array(zToken).min(1).max(20),
  /** How many items must be caught. A missed item falls again; with hearts (challenge.risk.lives) it also costs a heart. */
  target: z.number().int().min(1).max(50).default(8),
  /** Fall speed multiplier; 1 = gentle default. */
  speed: z.number().min(0.3).max(3).default(1),
});
export const zMatchConfig = z.object({
  mechanic: z.literal('match'),
  pairs: z
    .array(z.object({ id: zId, left: zToken, right: zToken }))
    .min(1)
    .max(8),
  leftTitle: str(40).default(''),
  rightTitle: str(40).default(''),
});
export const zOrderConfig = z.object({
  mechanic: z.literal('order'),
  steps: z
    .array(zToken.extend({ description: str(200).default('') }))
    .min(2)
    .max(8),
});
export const zDialogueConfig = z.object({ mechanic: z.literal('dialogue') });

export const zMechanicConfig = z.discriminatedUnion('mechanic', [
  zCollectConfig,
  zRescueConfig,
  zCatchConfig,
  zMatchConfig,
  zOrderConfig,
  zDialogueConfig,
]);
export type MechanicConfig = z.infer<typeof zMechanicConfig>;

export const zChallenge = z.object({
  id: zId,
  title: str(80).min(1),
  objective: str(300).default(''),
  config: zMechanicConfig,
  rewardId: zId.nullable().default(null),
  /** FIX-04 risk for any mechanic: a clock and/or hearts. Running out = the stage starts over with a new arrangement. */
  risk: z
    .object({
      timeLimitSec: z.number().int().min(5).max(900).nullable().default(null),
      lives: z.number().int().min(1).max(9).nullable().default(null),
    })
    .default({ timeLimitSec: null, lives: null }),
});
export type Challenge = z.infer<typeof zChallenge>;

// ---------- Investigation chapters (optional, cinematic story mode) ----------
/** A chapter is additive to a world: worlds without one keep the original Phaser mini-game. */
export const zChapterHotspot = z.object({
  id: zId,
  label: str(80).min(1),
  icon: str(16).default('🔎'),
  /** Percentage positions on the cinematic investigation field. */
  x: z.number().min(4).max(96),
  y: z.number().min(12).max(92),
  speakerId: zId.nullable().default(null),
  text: str(1000).min(1),
  clue: str(300).default(''),
  optional: z.boolean().default(false),
  futureLine: str(500).default(''),
});
export type ChapterHotspot = z.infer<typeof zChapterHotspot>;

export const zChapterChoiceOption = z.object({
  id: zId,
  label: str(180).min(1),
  response: str(1000).min(1),
  tags: z.array(zId).max(4).default([]),
  futureLine: str(500).default(''),
});
export type ChapterChoiceOption = z.infer<typeof zChapterChoiceOption>;
export const zChapterChoice = z.object({
  id: zId,
  speakerId: zId.nullable().default(null),
  prompt: str(500).min(1),
  options: z.array(zChapterChoiceOption).min(2).max(4),
});
export type ChapterChoice = z.infer<typeof zChapterChoice>;

const zChapterPuzzleOption = zToken.extend({
  detail: str(240).default(''),
  tags: z.array(zId).max(6).default([]),
  futureLine: str(500).default(''),
});
export type ChapterPuzzleOption = z.infer<typeof zChapterPuzzleOption>;
const chapterPuzzleBase = {
  prompt: str(500).min(1),
  hints: z.array(str(300)).max(4).default([]),
  successText: str(600).default(''),
  /** Null in the story. When set, a completed puzzle can be replayed against this optional clock. */
  challengeSeconds: z.number().int().min(15).max(300).nullable().default(null),
};
export const zEvidencePuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('evidence'),
  options: z.array(zChapterPuzzleOption).min(3).max(12),
  answerIds: z.array(zId).min(1).max(8),
});
export const zSequencePuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('sequence'),
  options: z.array(zChapterPuzzleOption).min(2).max(8),
  answerIds: z.array(zId).min(2).max(8),
});
export const zChapterMatchPuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('match'),
  pairs: z.array(z.object({ id: zId, left: zChapterPuzzleOption, right: zChapterPuzzleOption })).min(2).max(8),
});
export const zCodePuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('code'),
  answer: str(24).min(1),
  placeholder: str(40).default('Enter the decoded message'),
});
export const zDebugPuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('debug'),
  stages: z
    .array(
      z.object({
        id: zId,
        prompt: str(500).min(1),
        options: z.array(zChapterPuzzleOption).min(2).max(4),
        correctOptionId: zId,
        successText: str(300).default(''),
      }),
    )
    .min(1)
    .max(5),
});
export const zStrategyPuzzle = z.object({
  ...chapterPuzzleBase,
  kind: z.literal('strategy'),
  categories: z
    .array(
      z.object({
        id: zId,
        title: str(80).min(1),
        options: z.array(zChapterPuzzleOption.extend({ cost: z.number().int().min(0).max(1000).default(0) })).min(2).max(5),
      }),
    )
    .min(2)
    .max(4),
  budget: z.number().int().min(0).max(4000),
  requiredTags: z.array(zId).min(1).max(12),
});
export const zChapterPuzzle = z.discriminatedUnion('kind', [zEvidencePuzzle, zSequencePuzzle, zChapterMatchPuzzle, zCodePuzzle, zDebugPuzzle, zStrategyPuzzle]);
export type ChapterPuzzle = z.infer<typeof zChapterPuzzle>;

export const zChapter = z.object({
  briefing: str(700).min(1),
  objective: str(300).min(1),
  hotspots: z.array(zChapterHotspot).min(1).max(12),
  choice: zChapterChoice,
  puzzle: zChapterPuzzle,
  resolution: str(800).min(1),
  futureLine: str(500).min(1),
});
export type Chapter = z.infer<typeof zChapter>;

// ---------- Worlds (FR-011, FR-012) ----------
export const zTheme = z.object({
  /** Opt-in block-room presentation for solid, item-to-furniture delivery rooms. */
  view: z.enum(['first-person-blocks', 'third-person-blocks']).optional(),
  sky: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#BDE3FF'),
  ground: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#9BD67A'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#FFDC96'),
  /** FIX-06: drawn setting for the world (scenery behind the play area). */
  scene: z.enum(['meadow', 'house', 'city', 'farm', 'market', 'village']).default('meadow'),
  /** Decorative emoji scattered on the map as placeholder scenery. */
  decor: z.array(str(16)).max(12).default([]),
});
export const zCastMember = z.object({
  characterId: zId,
  /** Short line shown when the hero interacts. Fiction unless approved authentic. */
  line: str(300).default(''),
});
export const zWorld = z.object({
  id: zId,
  sortOrder: z.number().int(),
  title: str(80).min(1),
  subtitle: str(120).default(''),
  /** Which Celebrant DNA fact this world is based on (personalization traceability). */
  dnaLink: str(200).default(''),
  theme: zTheme.default({ sky: '#BDE3FF', ground: '#9BD67A', accent: '#FFDC96', scene: 'meadow', decor: [] }),
  backgroundAssetId: zId.nullable().default(null),
  musicAssetId: zId.nullable().default(null),
  cast: z.array(zCastMember).max(30).default([]),
  challenge: zChallenge,
  /** Optional cinematic investigation/choice/puzzle layer. Absent = legacy challenge. */
  chapter: zChapter.nullable().optional(),
});
export type World = z.infer<typeof zWorld>;

// ---------- Story & dialogue (FR-009, FR-010) ----------
export const PLACEMENTS = ['prologue', 'world-intro', 'world-outro', 'finale'] as const;
export const zDialogueLine = z.object({
  id: zId,
  /** null = narrator. */
  speakerId: zId.nullable().default(null),
  text: str(1000).min(1),
  /** fiction = written for the game; authentic = a real statement that needs approval. */
  kind: z.enum(['fiction', 'authentic']).default('fiction'),
  approved: z.boolean().default(false),
  audioAssetId: zId.nullable().default(null),
});
export type DialogueLine = z.infer<typeof zDialogueLine>;
export const zScene = z.object({
  id: zId,
  title: str(80).default(''),
  placement: z.enum(PLACEMENTS),
  worldId: zId.nullable().default(null),
  sortOrder: z.number().int().default(0),
  lines: z.array(zDialogueLine).max(60).default([]),
});
export type Scene = z.infer<typeof zScene>;

// ---------- Finale & greetings (FR-017, FR-019, FR-020) ----------
export const zGreeting = z.object({
  id: zId,
  fromCharacterId: zId.nullable().default(null),
  fromName: str(80).default(''),
  text: str(4000).default(''),
  mediaAssetId: zId.nullable().default(null),
  /** Authentic greetings must be approved by the sender/owner before they are shown to the player. */
  approved: z.boolean().default(false),
  /** Placeholder text written for testing — NOT from the family. Shown in preview; hidden from the player unless approved. */
  isSample: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type Greeting = z.infer<typeof zGreeting>;

export const zFinale = z.object({
  title: str(120).default('The Grand Finale'),
  narratorLine: str(500).default(''),
  birthdayMessage: str(200).default(''),
  futureMessage: z
    .object({
      enabled: z.boolean().default(false),
      title: str(120).default('The restored transmission'),
      opening: str(800).default(''),
      closing: str(800).default(''),
    })
    .default({ enabled: false, title: 'The restored transmission', opening: '', closing: '' }),
  requiredRewardIds: z.array(zId).default([]),
  /** Characters shown in the reunion; empty = everyone. */
  reunionCharacterIds: z.array(zId).default([]),
  reasonsEnabled: z.boolean().default(false),
  reasons: z.array(str(300)).max(50).default([]),
  giftReveal: z
    .object({
      enabled: z.boolean().default(false),
      title: str(120).default(''),
      text: str(1000).default(''),
      assetId: zId.nullable().default(null),
    })
    .default({ enabled: false, title: '', text: '', assetId: null }),
  backgroundAssetId: zId.nullable().default(null),
  musicAssetId: zId.nullable().default(null),
});
export type Finale = z.infer<typeof zFinale>;

// ---------- Project-level game settings ----------
export const zDailySurprise = z.object({
  id: zId,
  text: str(1200).default(''),
  fromCharacterId: zId.nullable().default(null),
  signedAs: str(80).default(''),
  /** Only approved surprises are ever sent to the real player. */
  approved: z.boolean().default(false),
});
export type DailySurprise = z.infer<typeof zDailySurprise>;

export const zGameSettings = z.object({
  heroCharacterId: zId.nullable().default(null),
  /** Character who delivers the prologue message (e.g. a pet). */
  messengerCharacterId: zId.nullable().default(null),
  /** Optional abilities (FR-015). Disabling must never block completion. */
  abilities: z.object({ dash: z.boolean().default(true) }).default({ dash: true }),
  prologue: z
    .object({
      enabled: z.boolean().default(true),
      practiceItem: zToken.default({ id: 'practice', label: 'Practice star', icon: '⭐', assetId: null }),
    })
    .default({ enabled: true, practiceItem: { id: 'practice', label: 'Practice star', icon: '⭐', assetId: null } }),
  titleBackgroundAssetId: zId.nullable().default(null),
  titleMusicAssetId: zId.nullable().default(null),
  /** DAY-01 Daily surprises: one message unlocks per day from the start date (empty = the birthday). */
  daily: z
    .object({
      startDate: isoDate.default(null),
      surprises: z.array(zDailySurprise).max(400).default([]),
    })
    .default({ startDate: null, surprises: [] }),
});
export type GameSettings = z.infer<typeof zGameSettings>;

// ---------- Project aggregate ----------
export const zProjectMeta = z.object({
  title: str(120).min(1, 'Title is required'),
  subtitle: str(160).default(''),
  edition: str(60).default(''),
  tagline: str(200).default(''),
  status: z.enum(['draft', 'approved']).default('draft'),
  settings: zGameSettings.default(zGameSettings.parse({})),
});
export type ProjectMeta = z.infer<typeof zProjectMeta>;

export const zProject = zProjectMeta.extend({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: zId,
  revision: z.number().int().positive().default(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  profile: zProfile,
  characters: z.array(zCharacter).max(200),
  assets: z.array(zAsset).max(2000),
  rewards: z.array(zReward).max(50),
  worlds: z.array(zWorld).max(30),
  scenes: z.array(zScene).max(200),
  greetings: z.array(zGreeting).max(200),
  finale: zFinale,
});
export type Project = z.infer<typeof zProject>;

export type ProjectSummary = {
  id: string;
  title: string;
  subtitle: string;
  celebrantName: string;
  occasion: string;
  birthday: string | null;
  deliveryDate: string | null;
  status: 'draft' | 'approved';
  revision: number;
  updatedAt: string;
  counts: { characters: number; worlds: number; assets: number; greetings: number };
  issues: { errors: number; warnings: number };
  heroPortraitAssetId: string | null;
};

// ---------- Player progress (FR-025) ----------
export const zChapterProgress = z.object({
  investigatedIds: z.array(zId).default([]),
  choiceId: zId.nullable().default(null),
  puzzleSolved: z.boolean().default(false),
  /** Consequence vocabulary from the selected dialogue and puzzle options. */
  choiceTags: z.array(zId).default([]),
  puzzleTags: z.array(zId).default([]),
  /** Future-message lines contributed by the accepted puzzle solution. */
  puzzleLines: z.array(str(500)).max(12).default([]),
  hintsUsed: z.number().int().min(0).max(4).default(0),
  bestScore: z.number().int().min(0).max(100000).nullable().default(null),
});
export type ChapterProgress = z.infer<typeof zChapterProgress>;
/** ARC-01: replayable arcade games unlocked after the finale. */
export const ARCADE_GAMES = ['dog-dash', 'yarn-grid', 'food-rush', 'garden-merge', 'bug-squash', 'tidy-up', 'shop-stack'] as const;
export type ArcadeGame = (typeof ARCADE_GAMES)[number];

export const zProgress = z.object({
  prologueDone: z.boolean().default(false),
  completedWorldIds: z.array(zId).default([]),
  rewardIds: z.array(zId).default([]),
  finaleSeen: z.boolean().default(false),
  lastWorldId: zId.nullable().default(null),
  muted: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
  dashEnabled: z.boolean().default(true),
  /** Display preference for projector/TV viewing (DEV-018). */
  textSize: z.enum(['normal', 'large', 'xlarge']).default('normal'),
  /** Optional cinematic chapter state, keyed by world ID. Legacy worlds need no entry. */
  chapters: z.record(zId, zChapterProgress).default({}),
  /** ARC-01: best score per arcade game (unlocked after the finale). */
  arcadeBest: z.partialRecord(z.enum(ARCADE_GAMES), z.number().int().min(0).max(1_000_000)).default({}),
  /** ARC: finished arcade rounds (each one unlocks an album sticker). */
  arcadePlays: z.number().int().min(0).default(0),
  /** DAY-02 today's challenge (server's local date) and how many were completed in total. */
  daily: z.object({ date: z.string().default(''), best: z.number().int().min(0).default(0), done: z.boolean().default(false) }).default({ date: '', best: 0, done: false }),
  dailyWins: z.number().int().min(0).default(0),
  /** DAY-01 last date the player opened the daily surprise (for the "new" badge). */
  surpriseSeenDate: z.string().default(''),
  updatedAt: z.string().default(''),
});
export type Progress = z.infer<typeof zProgress>;
export const PLAYER_IDS = { play: 'player', preview: 'preview' } as const;

// ---------- Export package (DEV-009 amended) ----------
export const zPackageManifestEntry = z.object({
  assetId: zId,
  path: z.string().regex(/^media\/[A-Za-z0-9_-]{1,64}\.[a-z0-9]{2,5}$/),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  bytes: z.number().int().nonnegative(),
});
export const zPackage = z.object({
  format: z.literal(PACKAGE_FORMAT),
  packageVersion: z.literal(PACKAGE_VERSION),
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string().default(''),
  exportedAt: z.string().default(''),
  project: zProject,
  progress: z.array(z.object({ playerId: zId, data: zProgress })).default([]),
  manifest: z.array(zPackageManifestEntry).default([]),
});
export type ProjectPackage = z.infer<typeof zPackage>;

export type Issue = { path: string; code: string; message: string; severity: 'error' | 'warning' };
