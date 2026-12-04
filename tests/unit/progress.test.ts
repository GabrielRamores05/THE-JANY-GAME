import { describe, expect, it } from 'vitest';
import { demoProject } from '../../fixtures/demoProject.ts';
import { applyWorldCompletion, isFinaleUnlocked, isWorldUnlocked, nextWorldId } from '../../shared/progress.ts';
import { zProgress } from '../../shared/schema.ts';
import { orderedWorlds, toPlayableSnapshot, validateProject } from '../../shared/validate.ts';

describe('progress rules (FR-016, FR-025)', () => {
  const p = demoProject();
  const [w1, w2] = orderedWorlds(p);
  it('worlds unlock in order after the prologue', () => {
    let s = zProgress.parse({});
    expect(isWorldUnlocked(s, p, w1.id)).toBe(false);
    s = { ...s, prologueDone: true };
    expect(isWorldUnlocked(s, p, w1.id)).toBe(true);
    expect(isWorldUnlocked(s, p, w2.id)).toBe(false);
    s = applyWorldCompletion(s, p, w1.id);
    expect(isWorldUnlocked(s, p, w2.id)).toBe(true);
    expect(nextWorldId(s, p)).toBe(w2.id);
  });
  it('replaying a world never duplicates rewards; finale needs all required keys', () => {
    let s = { ...zProgress.parse({}), prologueDone: true };
    s = applyWorldCompletion(s, p, w1.id);
    s = applyWorldCompletion(s, p, w1.id);
    expect(new Set(s.rewardIds).size).toBe(s.rewardIds.length);
    expect(isFinaleUnlocked(s, p)).toBe(false);
    s = applyWorldCompletion(s, p, w2.id);
    expect(isFinaleUnlocked(s, p)).toBe(true);
  });
});

describe('validation & snapshot (FR-019, FR-036)', () => {
  it('demo fixture has no errors', () => {
    expect(validateProject(demoProject()).filter((i) => i.severity === 'error')).toEqual([]);
  });
  it('play snapshot drops unapproved greetings; preview keeps them', () => {
    const p = demoProject();
    expect(toPlayableSnapshot(p, 'play').greetings.every((g) => g.approved)).toBe(true);
    expect(toPlayableSnapshot(p, 'preview').greetings.length).toBe(p.greetings.length);
  });
});
