/**
 * Project validation (Doc 04 §3, Doc 05 "validateProject returns path/code/message").
 * Errors block play/release; warnings are shown on the release checklist.
 */
import { MECHANICS, SLOT_KIND, type Chapter, type Issue, type Project } from './schema.ts';
import { checkPuzzleAnswer } from './chapter.ts';
import { localDate, unlockedSurprises } from './daily.ts';

export function validateProject(p: Project): Issue[] {
  const issues: Issue[] = [];
  const err = (path: string, code: string, message: string) => issues.push({ path, code, message, severity: 'error' });
  const warn = (path: string, code: string, message: string) => issues.push({ path, code, message, severity: 'warning' });

  const charIds = new Set<string>();
  dupCheck(p.characters.map((c) => c.id), 'characters', charIds, err);
  const assetById = new Map(p.assets.map((a) => [a.id, a]));
  if (assetById.size !== p.assets.length) err('assets', 'DUPLICATE_ID', 'Two assets share the same ID.');
  const rewardIds = new Set<string>();
  dupCheck(p.rewards.map((r) => r.id), 'rewards', rewardIds, err);
  const worldIds = new Set<string>();
  dupCheck(p.worlds.map((w) => w.id), 'worlds', worldIds, err);
  const sceneIds = new Set<string>();
  dupCheck(p.scenes.map((s) => s.id), 'scenes', sceneIds, err);

  const refAsset = (path: string, id: string | null | undefined, kind?: string) => {
    if (!id) return;
    const a = assetById.get(id);
    if (!a) err(path, 'MISSING_ASSET', `Refers to an asset that does not exist (${id}). A placeholder will be shown.`);
    else if (kind && a.kind !== kind) err(path, 'WRONG_ASSET_KIND', `Expected a ${kind} file but found ${a.kind}.`);
  };
  const refChar = (path: string, id: string | null | undefined) => {
    if (id && !charIds.has(id)) err(path, 'MISSING_CHARACTER', `Refers to a character that does not exist (${id}).`);
  };

  // Hero
  const heroes = p.characters.filter((c) => c.isHero);
  const heroId = p.settings.heroCharacterId;
  if (!heroId) err('settings.heroCharacterId', 'NO_HERO', 'Choose the main character (hero).');
  else refChar('settings.heroCharacterId', heroId);
  if (heroes.length > 1) warn('characters', 'MULTIPLE_HEROES', 'More than one character is marked as hero.');
  refChar('settings.messengerCharacterId', p.settings.messengerCharacterId);
  refAsset('settings.titleBackgroundAssetId', p.settings.titleBackgroundAssetId, 'image');
  refAsset('settings.titleMusicAssetId', p.settings.titleMusicAssetId, 'audio');

  // Characters
  p.characters.forEach((c, i) => {
    for (const [slot, aid] of Object.entries(c.assets)) {
      refAsset(`characters[${i}].assets.${slot}`, aid, SLOT_KIND[slot as keyof typeof SLOT_KIND]);
    }
    const hasPersonalMedia = c.assets.photo || c.assets.voice || c.assets.video;
    if (hasPersonalMedia && c.permission !== 'granted' && c.permission !== 'not_required') {
      warn(`characters[${i}].permission`, 'PERMISSION_PENDING', `${c.name}: personal photo/recording attached but permission is "${c.permission}".`);
    }
  });

  // Rewards
  p.rewards.forEach((r, i) => refAsset(`rewards[${i}].iconAssetId`, r.iconAssetId, 'image'));

  // Worlds & challenges
  const orders = new Set<number>();
  const keyUse = new Map<string, string>();
  p.worlds.forEach((w, i) => {
    const base = `worlds[${i}]`;
    if (orders.has(w.sortOrder)) err(`${base}.sortOrder`, 'DUPLICATE_ORDER', `Two worlds share position ${w.sortOrder}.`);
    orders.add(w.sortOrder);
    refAsset(`${base}.backgroundAssetId`, w.backgroundAssetId, 'image');
    refAsset(`${base}.musicAssetId`, w.musicAssetId, 'audio');
    w.cast.forEach((m, j) => refChar(`${base}.cast[${j}].characterId`, m.characterId));
    const ch = w.challenge;
    if (!MECHANICS.includes(ch.config.mechanic)) err(`${base}.challenge.config.mechanic`, 'UNSUPPORTED_MECHANIC', `Unsupported mechanic "${ch.config.mechanic}".`);
    if (!ch.rewardId) warn(`${base}.challenge.rewardId`, 'NO_REWARD', `${w.title}: no reward assigned.`);
    else if (!rewardIds.has(ch.rewardId)) err(`${base}.challenge.rewardId`, 'MISSING_REWARD', `${w.title}: reward ${ch.rewardId} does not exist.`);
    else if (keyUse.has(ch.rewardId)) err(`${base}.challenge.rewardId`, 'DUPLICATE_REWARD', `${w.title}: reward already awarded by ${keyUse.get(ch.rewardId)}.`);
    else keyUse.set(ch.rewardId, w.title);
    const c = ch.config;
    const cfg = `${base}.challenge.config`;
    if (c.mechanic === 'collect') {
      if (c.dropZones.length > 0 && c.dropZones.length !== c.items.length)
        err(`${cfg}.dropZones`, 'DROPZONE_MISMATCH', `${w.title}: each item needs exactly one marked spot (${c.items.length} items, ${c.dropZones.length} spots).`);
      c.items.forEach((t, j) => refAsset(`${cfg}.items[${j}].assetId`, t.assetId, 'image'));
      c.wanderers?.characterIds.forEach((id, j) => refChar(`${cfg}.wanderers.characterIds[${j}]`, id));
      if (c.itemsPerRound && c.itemsPerRound > c.items.length)
        warn(`${cfg}.itemsPerRound`, 'ITEMS_PER_ROUND', `${w.title}: ${c.itemsPerRound} items per round, but only ${c.items.length} items exist — all are used each round.`);
      if (ch.risk.timeLimitSec && c.itemsPerRound && c.itemsPerRound >= c.items.length)
        warn(`${cfg}.itemsPerRound`, 'TIMED_SAME_ITEMS', `${w.title}: a new try brings back the same items (in new places). Add more items than "items per round" for new things each try.`);
    }
    if (ch.risk.lives && (c.mechanic === 'collect' || c.mechanic === 'dialogue' || (c.mechanic === 'rescue' && !c.hazard)))
      warn(`${base}.challenge.risk.lives`, 'LIVES_UNUSED', `${w.title}: hearts are set, but this challenge has no way to lose one (add a clock, or a river/cliff for rescues).`);
    if (c.mechanic === 'rescue') {
      c.characterIds.forEach((id, j) => refChar(`${cfg}.characterIds[${j}]`, id));
      if (new Set(c.characterIds).size !== c.characterIds.length) err(`${cfg}.characterIds`, 'DUPLICATE_TARGET', `${w.title}: a character is listed twice.`);
      c.wanderers?.characterIds.forEach((id, j) => refChar(`${cfg}.wanderers.characterIds[${j}]`, id));
    }
    if (c.mechanic === 'catch') c.items.forEach((t, j) => refAsset(`${cfg}.items[${j}].assetId`, t.assetId, 'image'));
    if (c.mechanic === 'match') {
      if (new Set(c.pairs.map((x) => x.id)).size !== c.pairs.length) err(`${cfg}.pairs`, 'DUPLICATE_ID', `${w.title}: duplicate pair IDs.`);
    }
    if (c.mechanic === 'order') {
      if (new Set(c.steps.map((x) => x.id)).size !== c.steps.length) err(`${cfg}.steps`, 'DUPLICATE_ID', `${w.title}: duplicate step IDs.`);
    }
    if (w.chapter) validateChapterConfig(w.chapter, `${base}.chapter`, err, refChar, refAsset);
  });

  // Scenes & dialogue
  p.scenes.forEach((s, i) => {
    const base = `scenes[${i}]`;
    if ((s.placement === 'world-intro' || s.placement === 'world-outro') && (!s.worldId || !worldIds.has(s.worldId)))
      err(`${base}.worldId`, 'BROKEN_LINK', `Scene "${s.title || s.id}" is not linked to an existing world.`);
    s.lines.forEach((l, j) => {
      refChar(`${base}.lines[${j}].speakerId`, l.speakerId);
      refAsset(`${base}.lines[${j}].audioAssetId`, l.audioAssetId, 'audio');
      if (l.kind === 'authentic' && !l.approved)
        warn(`${base}.lines[${j}]`, 'UNAPPROVED_QUOTE', `Authentic line in "${s.title || s.id}" is not approved — it will be hidden from the player.`);
    });
  });

  // Greetings
  p.greetings.forEach((g, i) => {
    refChar(`greetings[${i}].fromCharacterId`, g.fromCharacterId);
    refAsset(`greetings[${i}].mediaAssetId`, g.mediaAssetId);
    if (!g.text.trim() && !g.mediaAssetId) warn(`greetings[${i}]`, 'EMPTY_GREETING', 'Greeting has no text or media.');
    if (g.isSample && g.approved) warn(`greetings[${i}].isSample`, 'SAMPLE_APPROVED', `Sample greeting from ${g.fromName || 'unknown'} is approved — the player will see this sample text as written. Replace it with the real message or untick approval.`);
    else if (g.isSample) warn(`greetings[${i}].isSample`, 'SAMPLE_GREETING', `Greeting from ${g.fromName || 'unknown'} is SAMPLE text — preview only until replaced with a real message and approved.`);
    else if (!g.approved) warn(`greetings[${i}].approved`, 'UNAPPROVED_GREETING', `Greeting from ${g.fromName || 'unknown'} is not approved — it will be hidden from the player.`);
  });

  // Finale
  const f = p.finale;
  f.requiredRewardIds.forEach((r, i) => {
    if (!rewardIds.has(r)) err(`finale.requiredRewardIds[${i}]`, 'MISSING_REWARD', `Finale requires reward ${r}, which does not exist.`);
    else if (!keyUse.has(r)) err(`finale.requiredRewardIds[${i}]`, 'UNREACHABLE_FINALE', `Finale requires reward ${r}, but no world awards it.`);
  });
  if (f.requiredRewardIds.length === 0 && p.worlds.length > 0)
    warn('finale.requiredRewardIds', 'FINALE_UNGATED', 'The finale does not require any keys.');
  f.reunionCharacterIds.forEach((id, i) => refChar(`finale.reunionCharacterIds[${i}]`, id));
  refAsset('finale.giftReveal.assetId', f.giftReveal.assetId);
  refAsset('finale.backgroundAssetId', f.backgroundAssetId, 'image');
  refAsset('finale.musicAssetId', f.musicAssetId, 'audio');
  if (p.worlds.length === 0) warn('worlds', 'NO_WORLDS', 'The adventure has no worlds yet.');
  if (f.futureMessage?.enabled && !p.worlds.some((w) => w.chapter)) warn('finale.futureMessage', 'FUTURE_WITHOUT_CHAPTERS', 'The future-message finale is enabled, but no world has a cinematic chapter.');

  return issues;
}

function validateChapterConfig(
  chapter: Chapter,
  base: string,
  err: (path: string, code: string, message: string) => void,
  refChar: (path: string, id: string | null | undefined) => void,
  refAsset: (path: string, id: string | null | undefined, kind?: string) => void,
) {
  const uniqueIds = (ids: string[], path: string) => {
    if (new Set(ids).size !== ids.length) err(path, 'DUPLICATE_ID', 'IDs in this chapter section must be unique.');
  };
  uniqueIds(chapter.hotspots.map((h) => h.id), `${base}.hotspots`);
  chapter.hotspots.forEach((h, i) => refChar(`${base}.hotspots[${i}].speakerId`, h.speakerId));
  uniqueIds(chapter.choice.options.map((o) => o.id), `${base}.choice.options`);
  refChar(`${base}.choice.speakerId`, chapter.choice.speakerId);
  const puzzle = chapter.puzzle;
  const optionAsset = (o: { assetId: string | null }, path: string) => refAsset(path, o.assetId, 'image');
  if (puzzle.kind === 'evidence' || puzzle.kind === 'sequence') {
    uniqueIds(puzzle.options.map((o) => o.id), `${base}.puzzle.options`);
    puzzle.options.forEach((o, i) => optionAsset(o, `${base}.puzzle.options[${i}].assetId`));
    const ids = new Set(puzzle.options.map((o) => o.id));
    puzzle.answerIds.forEach((id, i) => {
      if (!ids.has(id)) err(`${base}.puzzle.answerIds[${i}]`, 'UNKNOWN_ANSWER', `Answer option ${id} does not exist.`);
    });
    if (puzzle.kind === 'sequence' && (puzzle.answerIds.length !== puzzle.options.length || puzzle.options.some((o) => !puzzle.answerIds.includes(o.id))))
      err(`${base}.puzzle.answerIds`, 'SEQUENCE_INCOMPLETE', 'The correct sequence must include every option exactly once.');
  }
  if (puzzle.kind === 'match') {
    uniqueIds(puzzle.pairs.map((p) => p.id), `${base}.puzzle.pairs`);
    uniqueIds(puzzle.pairs.map((p) => p.right.id), `${base}.puzzle.pairs.right`);
    puzzle.pairs.forEach((p, i) => {
      optionAsset(p.left, `${base}.puzzle.pairs[${i}].left.assetId`);
      optionAsset(p.right, `${base}.puzzle.pairs[${i}].right.assetId`);
    });
  }
  if (puzzle.kind === 'debug') {
    uniqueIds(puzzle.stages.map((s) => s.id), `${base}.puzzle.stages`);
    puzzle.stages.forEach((s, i) => {
      uniqueIds(s.options.map((o) => o.id), `${base}.puzzle.stages[${i}].options`);
      if (!s.options.some((o) => o.id === s.correctOptionId)) err(`${base}.puzzle.stages[${i}].correctOptionId`, 'UNKNOWN_ANSWER', 'The correct debug option does not exist.');
      s.options.forEach((o, j) => optionAsset(o, `${base}.puzzle.stages[${i}].options[${j}].assetId`));
    });
  }
  if (puzzle.kind === 'strategy') {
    uniqueIds(puzzle.categories.map((c) => c.id), `${base}.puzzle.categories`);
    puzzle.categories.forEach((c, i) => {
      uniqueIds(c.options.map((o) => o.id), `${base}.puzzle.categories[${i}].options`);
      c.options.forEach((o, j) => optionAsset(o, `${base}.puzzle.categories[${i}].options[${j}].assetId`));
    });
    const visit = (i: number, answer: Record<string, string>): boolean => {
      if (i === puzzle.categories.length) return checkPuzzleAnswer(puzzle, answer).ok;
      const category = puzzle.categories[i];
      return category.options.some((o) => visit(i + 1, { ...answer, [category.id]: o.id }));
    };
    if (!visit(0, {})) err(`${base}.puzzle`, 'UNREACHABLE_PUZZLE', 'No combination satisfies the budget and every required outcome.');
  }
}

function dupCheck(ids: string[], path: string, into: Set<string>, err: (p: string, c: string, m: string) => void) {
  for (const id of ids) {
    if (into.has(id)) err(path, 'DUPLICATE_ID', `Duplicate ID "${id}" in ${path}.`);
    into.add(id);
  }
}

/** Worlds in play order. */
export function orderedWorlds(p: Pick<Project, 'worlds'>) {
  return [...p.worlds].sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * The player-facing view of a project: unapproved authentic content is removed so it can
 * never reach the player (QA-010, QA-020). Preview mode keeps it so creators can check it.
 */
export function toPlayableSnapshot(p: Project, mode: 'play' | 'preview'): Project {
  if (mode === 'preview') return p;
  const unlocked = new Set(unlockedSurprises(p, localDate()).map((s) => s.id));
  return {
    ...p,
    scenes: p.scenes.map((s) => ({ ...s, lines: s.lines.filter((l) => l.kind === 'fiction' || l.approved) })),
    greetings: p.greetings.filter((g) => g.approved),
    // DAY-01: the real player only receives approved surprises whose day has come (no peeking ahead)
    // (locked ones become empty placeholders so every surprise keeps its day)
    settings: {
      ...p.settings,
      daily: {
        ...p.settings.daily,
        surprises: p.settings.daily.surprises.map((s) =>
          unlocked.has(s.id) ? s : { id: s.id, text: '', fromCharacterId: null, signedAs: '', approved: false },
        ),
      },
    },
  };
}
