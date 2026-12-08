import { describe, expect, it } from 'vitest';
import { ARCADE_GAMES, zProgress, zGameSettings } from '../../shared/schema.ts';
import { DAILY_TARGET, applyArcadeScore, dailyGame, surpriseDate, trophies, unlockedStickers, unlockedSurprises } from '../../shared/daily.ts';
import { toPlayableSnapshot } from '../../shared/validate.ts';
import { demoPackage } from '../../fixtures/demoProject.ts';

const project = demoPackage().project;

describe('DAY-02 daily challenge', () => {
  it('features a different game on consecutive days and covers every game', () => {
    const days = Array.from({ length: 14 }, (_, i) => surpriseDate('2026-12-01', i));
    const games = days.map(dailyGame);
    for (let i = 1; i < games.length; i++) expect(games[i]).not.toBe(games[i - 1]);
    expect(new Set(games).size).toBe(ARCADE_GAMES.length);
  });
  it('counts plays, keeps the best and completes the challenge once', () => {
    const today = '2026-12-10';
    const g = dailyGame(today);
    let p = zProgress.parse({});
    p = applyArcadeScore(p, g, 1, today);
    expect(p).toMatchObject({ arcadePlays: 1, daily: { date: today, best: 1, done: false }, dailyWins: 0 });
    p = applyArcadeScore(p, g, DAILY_TARGET[g], today);
    p = applyArcadeScore(p, g, DAILY_TARGET[g] + 5, today);
    expect(p).toMatchObject({ arcadePlays: 3, daily: { done: true }, dailyWins: 1 });
    expect(p.arcadeBest[g]).toBe(DAILY_TARGET[g] + 5);
    const other = ARCADE_GAMES.find((x) => x !== g)!;
    expect(applyArcadeScore(p, other, 999, today).dailyWins).toBe(1);
  });
});

describe('DAY-03/04 stickers and trophies', () => {
  it('unlocks one sticker per round plus daily wins, never more than the cast', () => {
    const p = zProgress.parse({ arcadePlays: 2, dailyWins: 1 });
    expect(unlockedStickers(project, p)).toHaveLength(Math.min(3, project.characters.length));
    expect(unlockedStickers(project, zProgress.parse({ arcadePlays: 999 }))).toHaveLength(project.characters.length);
  });
  it('awards trophies from best scores', () => {
    const t = trophies(project, zProgress.parse({ arcadeBest: { 'dog-dash': 15 } }));
    expect(t.find((x) => x.id === 'dog-dash-1')?.got).toBe(true);
    expect(t.find((x) => x.id === 'dog-dash-2')?.got).toBe(false);
  });
});

describe('DAY-01 daily surprises', () => {
  const withSurprises = {
    ...project,
    settings: zGameSettings.parse({
      ...project.settings,
      daily: {
        startDate: '2026-12-10',
        surprises: [
          { id: 's1', text: 'Day one', approved: true },
          { id: 's2', text: 'Day two', approved: true },
          { id: 's3', text: 'Not approved', approved: false },
        ],
      },
    }),
  };
  it('unlocks one per day from the start date', () => {
    expect(unlockedSurprises(withSurprises, '2026-12-09')).toHaveLength(0);
    expect(unlockedSurprises(withSurprises, '2026-12-10').map((s) => s.id)).toEqual(['s1']);
    expect(unlockedSurprises(withSurprises, '2026-12-20').map((s) => s.id)).toEqual(['s1', 's2']);
    expect(unlockedSurprises(withSurprises, '2026-12-20', true).map((s) => s.id)).toEqual(['s1', 's2', 's3']);
  });
  it('never sends future or unapproved surprises to the real player', () => {
    const snap = toPlayableSnapshot(withSurprises, 'play');
    const texts = snap.settings.daily.surprises.map((s) => s.text);
    expect(texts).not.toContain('Not approved');
    expect(snap.settings.daily.surprises).toHaveLength(3); // positions kept, so each keeps its day
  });
});
