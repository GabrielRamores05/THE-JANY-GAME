/** Pure progression rules shared by backend and player (FR-012, FR-016, FR-025). */
import { orderedWorlds } from './validate.ts';
import type { Progress, Project } from './schema.ts';

/** Award by set insertion: replaying a world never duplicates a reward (QA-013, QA-016). */
export function applyWorldCompletion(progress: Progress, project: Project, worldId: string): Progress {
  const world = project.worlds.find((w) => w.id === worldId);
  if (!world) throw new Error(`Unknown world ${worldId}`);
  const completed = progress.completedWorldIds.includes(worldId)
    ? progress.completedWorldIds
    : [...progress.completedWorldIds, worldId];
  const rid = world.challenge.rewardId;
  const rewards = rid && !progress.rewardIds.includes(rid) ? [...progress.rewardIds, rid] : progress.rewardIds;
  return { ...progress, completedWorldIds: completed, rewardIds: rewards, lastWorldId: worldId };
}

/** Worlds unlock sequentially: world N is open when world N-1 is complete (and the prologue, if enabled). */
export function isWorldUnlocked(progress: Progress, project: Project, worldId: string): boolean {
  const worlds = orderedWorlds(project);
  const idx = worlds.findIndex((w) => w.id === worldId);
  if (idx < 0) return false;
  if (project.settings.prologue.enabled && !progress.prologueDone) return false;
  if (idx === 0) return true;
  return progress.completedWorldIds.includes(worlds[idx - 1].id);
}

export function isFinaleUnlocked(progress: Progress, project: Project): boolean {
  const required = project.finale.requiredRewardIds;
  if (required.length === 0) return orderedWorlds(project).every((w) => progress.completedWorldIds.includes(w.id));
  return required.every((r) => progress.rewardIds.includes(r));
}

export function nextWorldId(progress: Progress, project: Project): string | null {
  const w = orderedWorlds(project).find((x) => !progress.completedWorldIds.includes(x.id));
  return w ? w.id : null;
}
