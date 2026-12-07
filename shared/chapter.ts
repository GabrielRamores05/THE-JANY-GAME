/** Pure rules for optional cinematic chapters. No personal project content belongs here. */
import { z } from 'zod';
import { zId, zChapterProgress, type Chapter, type ChapterProgress, type ChapterPuzzle, type Progress, type Project } from './schema.ts';

export type PuzzleVerdict = { ok: boolean; tags: string[]; futureLines: string[] };
const failed: PuzzleVerdict = { ok: false, tags: [], futureLines: [] };
const unique = (xs: string[]) => [...new Set(xs)];
const sameIds = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);
const normalCode = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase();

export function emptyChapterProgress(): ChapterProgress {
  return zChapterProgress.parse({});
}

export function requiredChapterHotspots(chapter: Chapter) {
  return chapter.hotspots.filter((h) => !h.optional).map((h) => h.id);
}

export function chapterReadyForPuzzle(chapter: Chapter, state: ChapterProgress) {
  return !!state.choiceId && requiredChapterHotspots(chapter).every((id) => state.investigatedIds.includes(id));
}

/** Validate an untrusted player answer. Correct options contribute consequence tags/lines. */
export function checkPuzzleAnswer(puzzle: ChapterPuzzle, answer: unknown): PuzzleVerdict {
  if (puzzle.kind === 'evidence' || puzzle.kind === 'sequence') {
    const parsed = z.array(zId).safeParse(answer);
    if (!parsed.success) return failed;
    const ids = parsed.data;
    const ok = puzzle.kind === 'evidence' ? sameIds(ids, puzzle.answerIds) : ids.length === puzzle.answerIds.length && ids.every((id, i) => id === puzzle.answerIds[i]);
    if (!ok) return failed;
    const selected = puzzle.options.filter((o) => ids.includes(o.id));
    return { ok: true, tags: unique(selected.flatMap((o) => o.tags)), futureLines: selected.map((o) => o.futureLine).filter(Boolean) };
  }
  if (puzzle.kind === 'match') {
    const parsed = z.record(zId, zId).safeParse(answer);
    if (!parsed.success) return failed;
    const entries = Object.entries(parsed.data);
    if (entries.length !== puzzle.pairs.length || !puzzle.pairs.every((p) => parsed.data[p.id] === p.right.id)) return failed;
    return { ok: true, tags: unique(puzzle.pairs.flatMap((p) => [...p.left.tags, ...p.right.tags])), futureLines: puzzle.pairs.flatMap((p) => [p.left.futureLine, p.right.futureLine]).filter(Boolean) };
  }
  if (puzzle.kind === 'code') {
    const parsed = z.string().max(100).safeParse(answer);
    return parsed.success && normalCode(parsed.data) === normalCode(puzzle.answer) ? { ok: true, tags: [], futureLines: [] } : failed;
  }
  if (puzzle.kind === 'debug') {
    const parsed = z.array(zId).safeParse(answer);
    if (!parsed.success || parsed.data.length !== puzzle.stages.length || !puzzle.stages.every((s, i) => parsed.data[i] === s.correctOptionId)) return failed;
    const selected = puzzle.stages.map((s) => s.options.find((o) => o.id === s.correctOptionId)!);
    return { ok: true, tags: unique(selected.flatMap((o) => o.tags)), futureLines: selected.map((o) => o.futureLine).filter(Boolean) };
  }
  const parsed = z.record(zId, zId).safeParse(answer);
  if (!parsed.success) return failed;
  const selections = Object.entries(parsed.data);
  if (selections.length !== puzzle.categories.length) return failed;
  const selected = puzzle.categories.map((c) => {
    const id = parsed.data[c.id];
    return c.options.find((o) => o.id === id);
  });
  if (selected.some((o) => !o) || selections.some(([cid]) => !puzzle.categories.some((c) => c.id === cid))) return failed;
  const options = selected.filter((o): o is NonNullable<typeof o> => !!o);
  const tags = unique(options.flatMap((o) => o.tags));
  const cost = options.reduce((n, o) => n + o.cost, 0);
  if (cost > puzzle.budget || !puzzle.requiredTags.every((t) => tags.includes(t))) return failed;
  return { ok: true, tags, futureLines: options.map((o) => o.futureLine).filter(Boolean) };
}

export type FutureTransmission = {
  title: string;
  opening: string;
  closing: string;
  chapters: { worldId: string; title: string; lines: string[] }[];
};

/** Assemble the future-self reveal from stable chapter content and persistent player choices. */
export function futureTransmission(project: Project, progress: Progress): FutureTransmission | null {
  const config = project.finale.futureMessage;
  if (!config?.enabled || !project.worlds.some((w) => w.chapter)) return null;
  const chapters = [...project.worlds]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((w) => w.chapter)
    .map((w) => {
      const chapter = w.chapter!;
      const state = progress.chapters[w.id] ?? emptyChapterProgress();
      const choice = chapter.choice.options.find((o) => o.id === state.choiceId);
      const discoveries = chapter.hotspots.filter((h) => h.optional && state.investigatedIds.includes(h.id)).map((h) => h.futureLine).filter(Boolean);
      return {
        worldId: w.id,
        title: w.title,
        lines: unique([chapter.futureLine, choice?.futureLine ?? '', ...discoveries, ...state.puzzleLines].filter(Boolean)),
      };
    });
  return { title: config.title, opening: config.opening, closing: config.closing, chapters };
}
