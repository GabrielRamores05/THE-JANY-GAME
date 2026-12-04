import { useState } from 'react';
import type { Reward } from '../../../../shared/schema.ts';
import { api } from '../../api/client.ts';
import { slug, uniqueId } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Rewards / keys (FR-016). Each key represents a quality revealed in the finale. */
export function RewardsSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const rewards = [...project.rewards].sort((a, b) => a.sortOrder - b.sortOrder);
  const [drafts, setDrafts] = useState<Record<string, Reward>>({});
  const [newLabel, setNewLabel] = useState('');
  const get = (r: Reward) => drafts[r.id] ?? r;
  const set = (r: Reward, p: Partial<Reward>) => setDrafts({ ...drafts, [r.id]: { ...get(r), ...p } });
  const usedBy = (id: string) => project.worlds.filter((w) => w.challenge.rewardId === id).map((w) => w.title);

  return (
    <>
      <h2 className="page-title">Rewards / Keys</h2>
      <p className="page-sub">Keys are earned in worlds and revealed in the finale as the celebrant's qualities. The finale opens when the required keys are collected (set in Finale).</p>
      <div className="card">
        <table className="list">
          <thead>
            <tr>
              <th>Colour</th>
              <th>Key name</th>
              <th>Quality revealed</th>
              <th>Counts as key</th>
              <th>Earned in</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rewards.map((r0) => {
              const r = get(r0);
              const dirty = JSON.stringify(r) !== JSON.stringify(r0);
              return (
                <tr key={r.id}>
                  <td>
                    <input type="color" value={r.color} onChange={(e) => set(r0, { color: e.target.value.toUpperCase() })} style={{ width: 44, height: 34 }} />
                  </td>
                  <td>
                    <input value={r.label} maxLength={80} onChange={(e) => set(r0, { label: e.target.value })} />
                    <div className="small muted">ID {r.id}</div>
                  </td>
                  <td>
                    <input value={r.quality} maxLength={80} onChange={(e) => set(r0, { quality: e.target.value })} placeholder="e.g. Kindness" />
                  </td>
                  <td>
                    <input type="checkbox" checked={r.isKey} onChange={(e) => set(r0, { isKey: e.target.checked })} />
                  </td>
                  <td className="small">{usedBy(r.id).join(', ') || <span className="pill warn">not used</span>}</td>
                  <td>
                    <div className="row">
                      <button
                        className="btn small gold"
                        disabled={!dirty || !r.label.trim()}
                        onClick={async () => {
                          if (await ctx.save((p) => api.saveEntity(p, 'rewards', r))) {
                            const { [r.id]: _, ...rest } = drafts;
                            setDrafts(rest);
                          }
                        }}
                      >
                        Save
                      </button>
                      <button className="btn small ghost" onClick={() => ctx.save((p) => api.deleteEntity(p, 'rewards', r.id))} title="Delete (blocked if a world or the finale uses it)">
                        🗑
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 14 }}>
          <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="New key name, e.g. Key of Courage" style={{ maxWidth: 320 }} />
          <button
            className="btn"
            disabled={!newLabel.trim()}
            onClick={async () => {
              const id = uniqueId(slug(newLabel, 'key'), project.rewards.map((r) => r.id));
              const r: Reward = { id, label: newLabel.trim(), quality: '', isKey: true, color: '#FFDC96', iconAssetId: null, sortOrder: rewards.length + 1 };
              if (await ctx.save((p) => api.saveEntity(p, 'rewards', r))) setNewLabel('');
            }}
          >
            + Add key
          </button>
        </div>
      </div>
    </>
  );
}
