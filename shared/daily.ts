/**
 * DAY-01…04 everyday features: daily challenge, daily surprises, album stickers and trophies.
 * Pure rules shared by the server and the player. No personal content belongs here.
 */
import { ARCADE_GAMES, type ArcadeGame, type Character, type DailySurprise, type Progress, type Project } from './schema.ts';

/** Local calendar date as YYYY-MM-DD. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Score to reach for today's challenge in each game: fair for a few tries, not trivial. */
export const DAILY_TARGET: Record<ArcadeGame, number> = {
  'dog-dash': 12,
  'yarn-grid': 150,
  'food-rush': 30,
  'garden-merge': 600,
  'bug-squash': 25,
  'tidy-up': 20,
  'shop-stack': 15,
};

/** Today's featured game; never the same game two days in a row. */
export function dailyGame(date: string): ArcadeGame {
  const days = Math.floor(Date.parse(date + 'T12:00:00Z') / 86_400_000);
  const n = ARCADE_GAMES.length;
  // walk a fixed shuffle of the games, one step per day
  const order = [...ARCADE_GAMES].sort((a, b) => hash('order' + a) - hash('order' + b));
  return order[((days % n) + n) % n];
}

/** Records a finished arcade round in the progress (plays, best, today's challenge). */
export function applyArcadeScore(cur: Progress, game: ArcadeGame, score: number, today: string): Progress {
  const next: Progress = { ...cur, arcadePlays: cur.arcadePlays + 1 };
  if ((cur.arcadeBest[game] ?? -1) < score) next.arcadeBest = { ...cur.arcadeBest, [game]: score };
  if (dailyGame(today) === game) {
    const d = cur.daily.date === today ? cur.daily : { date: today, best: 0, done: false };
    const done = d.done || score >= DAILY_TARGET[game];
    next.daily = { date: today, best: Math.max(d.best, score), done };
    if (done && !d.done) next.dailyWins = cur.dailyWins + 1;
  }
  return next;
}

/** Album order: a fixed shuffle of the cast so each new sticker is a little surprise. */
export function stickerOrder(project: Pick<Project, 'characters' | 'id'>): Character[] {
  return [...project.characters].sort((a, b) => hash(project.id + a.id) - hash(project.id + b.id));
}

/** One sticker per finished round, plus one per completed daily challenge. */
export function unlockedStickers(project: Pick<Project, 'characters' | 'id'>, p: Pick<Progress, 'arcadePlays' | 'dailyWins'>) {
  return stickerOrder(project).slice(0, p.arcadePlays + p.dailyWins);
}

export type Trophy = { id: string; icon: string; title: string; how: string; got: boolean };

const TIERS: Record<ArcadeGame, [number, number, number]> = {
  'dog-dash': [5, 15, 30],
  'yarn-grid': [50, 200, 500],
  'food-rush': [15, 40, 80],
  'garden-merge': [200, 1000, 3000],
  'bug-squash': [10, 30, 60],
  'tidy-up': [10, 25, 50],
  'shop-stack': [5, 15, 30],
};
const GAME_NAME: Record<ArcadeGame, string> = {
  'dog-dash': 'Dog Dash',
  'yarn-grid': 'Yarn Grid',
  'food-rush': 'Food Rush',
  'garden-merge': 'Garden Merge',
  'bug-squash': 'Bug Squash',
  'tidy-up': 'Tidy Up',
  'shop-stack': 'Shop Stack',
};

export function trophies(project: Pick<Project, 'characters' | 'id'>, p: Progress): Trophy[] {
  const out: Trophy[] = [];
  for (const g of ARCADE_GAMES) {
    const best = p.arcadeBest[g] ?? 0;
    TIERS[g].forEach((t, i) =>
      out.push({ id: `${g}-${i}`, icon: ['🥉', '🥈', '🥇'][i], title: `${GAME_NAME[g]} ${['bronze', 'silver', 'gold'][i]}`, how: `Score ${t} in ${GAME_NAME[g]}`, got: best >= t }),
    );
  }
  const played = ARCADE_GAMES.filter((g) => p.arcadeBest[g] != null).length;
  out.push({ id: 'all-games', icon: '🕹️', title: 'Tried them all', how: 'Play every arcade game once', got: played === ARCADE_GAMES.length });
  for (const [n, icon] of [[1, '⭐'], [7, '🌟'], [30, '💫']] as const)
    out.push({ id: `daily-${n}`, icon, title: `${n} daily challenge${n > 1 ? 's' : ''}`, how: `Complete ${n} daily challenge${n > 1 ? 's' : ''} (any days, no rush)`, got: p.dailyWins >= n });
  const total = project.characters.length;
  for (const n of [5, 15, total].filter((x, i, a) => x <= total && a.indexOf(x) === i))
    out.push({ id: `album-${n}`, icon: n === total ? '📒' : '🏷️', title: n === total ? 'Full album' : `${n} stickers`, how: n === total ? 'Collect every sticker' : `Collect ${n} stickers`, got: unlockedStickers(project, p).length >= n });
  return out;
}

/** Day index of a date relative to the start (0 = first day). */
function dayIndex(start: string, today: string) {
  return Math.floor((Date.parse(today + 'T12:00:00Z') - Date.parse(start + 'T12:00:00Z')) / 86_400_000);
}

export function surpriseStart(project: Pick<Project, 'settings' | 'profile'>) {
  return project.settings.daily.startDate ?? project.profile.birthday ?? null;
}

/** The date each surprise unlocks: surprise i on start + i days. */
export function surpriseDate(start: string, i: number) {
  const d = new Date(Date.parse(start + 'T12:00:00Z') + i * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/** Surprises unlocked by today, newest last. Unapproved ones only when includeUnapproved (Test play). */
export function unlockedSurprises(project: Pick<Project, 'settings' | 'profile'>, today: string, includeUnapproved = false): (DailySurprise & { date: string })[] {
  const start = surpriseStart(project);
  if (!start) return [];
  const n = dayIndex(start, today);
  return project.settings.daily.surprises
    .map((s, i) => ({ ...s, date: surpriseDate(start, i) }))
    .filter((s, i) => i <= n && (includeUnapproved || s.approved) && s.text.trim());
}
