import { useEffect, useState } from 'react';
import { PLACEMENTS, type DialogueLine, type Scene } from '../../../../shared/schema.ts';
import { orderedWorlds } from '../../../../shared/validate.ts';
import { api } from '../../api/client.ts';
import { AssetPicker, CharacterSelect, Field, Modal, Text, uniqueId } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

const PLACEMENT_LABEL: Record<string, string> = { prologue: 'Prologue', 'world-intro': 'World intro', 'world-outro': 'World outro', finale: 'Finale' };

/** Story & dialogue (FR-009, FR-010, UI-08 Twine pattern): story flow + scene editor with fiction/authentic labels. */
export function StorySection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const worlds = orderedWorlds(project);
  // story flow order: prologue → per world (intro, outro) → finale
  const rank = (s: Scene) => {
    if (s.placement === 'prologue') return [0, 0, s.sortOrder];
    if (s.placement === 'finale') return [9999, 0, s.sortOrder];
    const wi = worlds.findIndex((w) => w.id === s.worldId);
    return [1 + wi, s.placement === 'world-intro' ? 0 : 1, s.sortOrder];
  };
  const flow = [...project.scenes].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
  const [selId, setSelId] = useState<string | null>(flow[0]?.id ?? null);
  const sel = project.scenes.find((s) => s.id === selId) ?? null;
  const [d, setD] = useState<Scene | null>(sel);
  const [adding, setAdding] = useState(false);
  useEffect(() => setD(sel), [selId, project.revision]);
  const dirty = d && sel && JSON.stringify(d) !== JSON.stringify(sel);
  const setLine = (i: number, l: Partial<DialogueLine>) => d && setD({ ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, ...l } : x)) });
  const moveLine = (i: number, dir: -1 | 1) => {
    if (!d) return;
    const lines = [...d.lines];
    const j = i + dir;
    if (j < 0 || j >= lines.length) return;
    [lines[i], lines[j]] = [lines[j], lines[i]];
    setD({ ...d, lines });
  };
  const worldTitle = (id: string | null) => worlds.find((w) => w.id === id)?.title ?? '—';

  return (
    <>
      <h2 className="page-title">Story & Dialogue</h2>
      <p className="page-sub">
        The story flows from the prologue through each world to the finale. Lines are <span className="pill fiction">Fiction</span> (written for the game) or <span className="pill">Authentic</span> (a real person's words — hidden from the player until approved).
      </p>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>Story flow</h3>
          <button className="btn small gold" onClick={() => setAdding(true)}>
            + Add scene
          </button>
        </div>
        <div className="flow">
          {flow.map((s, i) => (
            <span key={s.id} style={{ display: 'contents' }}>
              {i > 0 && <span className="flow-arrow">→</span>}
              <button className={`flow-node ${s.id === selId ? 'active' : ''}`} onClick={() => setSelId(s.id)}>
                <b>{s.title || s.id}</b>
                <small>
                  {PLACEMENT_LABEL[s.placement]}
                  {s.worldId ? ` · ${worldTitle(s.worldId)}` : ''} · {s.lines.length} lines
                </small>
                {s.lines.some((l) => l.kind === 'authentic' && !l.approved) && <span className="pill warn">needs approval</span>}
              </button>
            </span>
          ))}
          {flow.length === 0 && <span className="muted">No scenes yet.</span>}
        </div>
      </div>

      {d && sel && (
        <div className="card">
          <div className="grid cols-3">
            <Field label="Scene title">
              <Text value={d.title} onChange={(v) => setD({ ...d, title: v })} />
            </Field>
            <Field label="Plays at">
              <select value={d.placement} onChange={(e) => setD({ ...d, placement: e.target.value as Scene['placement'], worldId: e.target.value.startsWith('world') ? d.worldId ?? worlds[0]?.id ?? null : null })}>
                {PLACEMENTS.map((p) => (
                  <option key={p} value={p}>
                    {PLACEMENT_LABEL[p]}
                  </option>
                ))}
              </select>
            </Field>
            {d.placement.startsWith('world') && (
              <Field label="World">
                <select value={d.worldId ?? ''} onChange={(e) => setD({ ...d, worldId: e.target.value || null })}>
                  {worlds.map((w, i) => (
                    <option key={w.id} value={w.id}>
                      {i + 1}. {w.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          <h3>Lines</h3>
          {d.lines.map((l, i) => (
            <div className="line-row" key={l.id}>
              <div>
                <CharacterSelect project={project} value={l.speakerId} onChange={(v) => setLine(i, { speakerId: v })} />
                <div className="row" style={{ marginTop: 6 }}>
                  <select value={l.kind} onChange={(e) => setLine(i, { kind: e.target.value as DialogueLine['kind'] })} style={{ minHeight: 30, padding: 4 }}>
                    <option value="fiction">Fiction</option>
                    <option value="authentic">Authentic quote</option>
                  </select>
                </div>
                {l.kind === 'authentic' && (
                  <label className="check small" style={{ marginTop: 6 }}>
                    <input type="checkbox" checked={l.approved} onChange={(e) => setLine(i, { approved: e.target.checked })} /> Approved by the person
                  </label>
                )}
              </div>
              <div>
                <textarea value={l.text} maxLength={1000} onChange={(e) => setLine(i, { text: e.target.value })} style={{ minHeight: 64 }} />
                <div className="row small" style={{ marginTop: 4 }}>
                  <span className={`pill ${l.kind === 'fiction' ? 'fiction' : l.approved ? 'ok' : 'warn'}`}>{l.kind === 'fiction' ? 'Fiction' : l.approved ? 'Authentic · approved' : 'Authentic · hidden until approved'}</span>
                  <LineAudio ctx={ctx} value={l.audioAssetId} onChange={(v) => setLine(i, { audioAssetId: v })} />
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button className="btn small ghost" onClick={() => moveLine(i, -1)} disabled={i === 0} aria-label="Move up">
                  ↑
                </button>
                <button className="btn small ghost" onClick={() => moveLine(i, 1)} disabled={i === d.lines.length - 1} aria-label="Move down">
                  ↓
                </button>
                <button className="btn small ghost" onClick={() => setD({ ...d, lines: d.lines.filter((_, k) => k !== i) })} aria-label="Delete line">
                  🗑
                </button>
              </div>
            </div>
          ))}
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
            <div className="row">
              <button
                className="btn small ghost"
                onClick={() =>
                  setD({
                    ...d,
                    lines: [...d.lines, { id: uniqueId(`${d.id}-${d.lines.length + 1}`, d.lines.map((x) => x.id)), speakerId: null, text: '…', kind: 'fiction', approved: false, audioAssetId: null }],
                  })
                }
              >
                + Add line
              </button>
              <button
                className="btn small ghost"
                onClick={() => {
                  if (confirm(`Delete scene “${sel.title || sel.id}”?`)) ctx.save((p) => api.deleteEntity(p, 'scenes', sel.id)).then((ok) => ok && setSelId(null));
                }}
              >
                Delete scene
              </button>
            </div>
            <div className="row">
              <button className="btn ghost" disabled={!dirty} onClick={() => setD(sel)}>
                Undo
              </button>
              <button className="btn gold" disabled={!dirty || d.lines.some((l) => !l.text.trim())} onClick={() => ctx.save((p) => api.saveEntity(p, 'scenes', d))}>
                Save scene
              </button>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <AddScene
          ctx={ctx}
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            setSelId(id);
          }}
        />
      )}
    </>
  );
}

function LineAudio({ ctx, value, onChange }: { ctx: WorkspaceCtx; value: string | null; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small ghost" onClick={() => setOpen(true)}>
        {value ? '🔊 Voice clip' : '+ Voice clip'}
      </button>
      {open && (
        <Modal title="Voice clip for this line" onClose={() => setOpen(false)}>
          <AssetPicker project={ctx.project} kind="audio" value={value} onChange={onChange} upload={(f) => ctx.upload(f)} label="audio" />
          <div className="row end" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function AddScene({ ctx, onClose, onAdded }: { ctx: WorkspaceCtx; onClose: () => void; onAdded: (id: string) => void }) {
  const worlds = orderedWorlds(ctx.project);
  const [placement, setPlacement] = useState<Scene['placement']>('world-intro');
  const [worldId, setWorldId] = useState(worlds[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const base = placement.startsWith('world') ? `${worldId}-${placement === 'world-intro' ? 'intro' : 'outro'}` : placement;
  const id = uniqueId(base, ctx.project.scenes.map((s) => s.id));
  return (
    <Modal title="Add a scene" onClose={onClose}>
      <Field label="Plays at">
        <select value={placement} onChange={(e) => setPlacement(e.target.value as Scene['placement'])}>
          {PLACEMENTS.map((p) => (
            <option key={p} value={p}>
              {PLACEMENT_LABEL[p]}
            </option>
          ))}
        </select>
      </Field>
      {placement.startsWith('world') && (
        <Field label="World">
          <select value={worldId} onChange={(e) => setWorldId(e.target.value)}>
            {worlds.map((w, i) => (
              <option key={w.id} value={w.id}>
                {i + 1}. {w.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="row end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn gold"
          disabled={placement.startsWith('world') && !worldId}
          onClick={async () => {
            const s: Scene = {
              id,
              title: title || PLACEMENT_LABEL[placement],
              placement,
              worldId: placement.startsWith('world') ? worldId : null,
              sortOrder: ctx.project.scenes.length,
              lines: [{ id: `${id}-1`, speakerId: null, text: 'New line…', kind: 'fiction', approved: false, audioAssetId: null }],
            };
            if (await ctx.save((p) => api.saveEntity(p, 'scenes', s))) onAdded(id);
          }}
        >
          Add scene
        </button>
      </div>
    </Modal>
  );
}
