import { useEffect, useState } from 'react';
import { DNA_CATEGORIES, type DnaEntry, type Profile } from '../../../../shared/schema.ts';
import { api } from '../../api/client.ts';
import { Field } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Celebrant DNA interview (FR-003, UI-09 Typeform pattern): one friendly question at a time, skippable. */
export function DnaSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [d, setD] = useState<Profile>(project.profile);
  const [i, setI] = useState(-1); // -1 = basics card
  useEffect(() => setD(project.profile), [project.revision]);
  const dirty = JSON.stringify(d) !== JSON.stringify(project.profile);
  const cat = DNA_CATEGORIES[i];
  const entry: DnaEntry = cat ? d.dna[cat.key] ?? { text: '', source: '', approved: false } : { text: '', source: '', approved: false };
  const setEntry = (e: Partial<DnaEntry>) => cat && setD({ ...d, dna: { ...d.dna, [cat.key]: { ...entry, ...e } } });
  const saveAnd = async (next: number) => {
    if (dirty) {
      const ok = await ctx.save((p) => api.saveProfile(p, d));
      if (!ok) return;
    }
    setI(next);
  };

  return (
    <>
      <h2 className="page-title">Celebrant DNA</h2>
      <p className="page-sub">A creative profile — not a test. Answer what you know, skip the rest, and come back any time.</p>
      <div className="dna-wrap">
        <nav className="card dna-rail" aria-label="DNA categories">
          <button className={i === -1 ? 'active' : ''} onClick={() => saveAnd(-1)}>
            <span className={`dot ${d.celebrantName ? 'filled' : ''}`} /> Basics
          </button>
          {DNA_CATEGORIES.map((c, k) => (
            <button key={c.key} className={i === k ? 'active' : ''} onClick={() => saveAnd(k)}>
              <span className={`dot ${d.dna[c.key]?.text.trim() ? 'filled' : ''}`} /> {c.label}
            </button>
          ))}
        </nav>
        <div className="card dna-card">
          {i === -1 ? (
            <>
              <div className="small muted">Step 1 of {DNA_CATEGORIES.length + 1}</div>
              <div className="q">Who is this adventure for?</div>
              <div className="grid cols-2">
                <Field label="Name">
                  <input value={d.celebrantName} onChange={(e) => setD({ ...d, celebrantName: e.target.value })} />
                </Field>
                <Field label="Nickname">
                  <input value={d.nickname} onChange={(e) => setD({ ...d, nickname: e.target.value })} />
                </Field>
                <Field label="Age (optional)">
                  <input type="number" min={0} max={150} value={d.age ?? ''} onChange={(e) => setD({ ...d, age: e.target.value === '' ? null : Number(e.target.value) })} />
                </Field>
                <Field label="Occasion">
                  <input value={d.occasion} onChange={(e) => setD({ ...d, occasion: e.target.value })} />
                </Field>
                <Field label="Occasion date">
                  <input type="date" value={d.birthday ?? ''} onChange={(e) => setD({ ...d, birthday: e.target.value || null })} />
                </Field>
                <Field label="Private delivery date">
                  <input type="date" value={d.deliveryDate ?? ''} onChange={(e) => setD({ ...d, deliveryDate: e.target.value || null })} />
                </Field>
              </div>
            </>
          ) : (
            <>
              <div className="small muted">
                Step {i + 2} of {DNA_CATEGORIES.length + 1} · {cat.label}
              </div>
              <div className="q">{cat.prompt}</div>
              <textarea style={{ minHeight: 160, fontSize: 16 }} value={entry.text} onChange={(e) => setEntry({ text: e.target.value })} placeholder="Type freely — a few words or a few sentences. Leave blank to skip." />
              <div className="grid cols-2" style={{ marginTop: 12 }}>
                <Field label="Where does this come from?" hint="Keeps real facts separate from invented story ideas.">
                  <select value={entry.source} onChange={(e) => setEntry({ source: e.target.value as DnaEntry['source'] })}>
                    <option value="">— not specified —</option>
                    <option value="owner">Creator (my own knowledge)</option>
                    <option value="family">Family member</option>
                    <option value="celebrant">The celebrant</option>
                    <option value="fiction">Fiction / story idea (not a fact)</option>
                    <option value="other">Other</option>
                  </select>
                </Field>
                <Field label="Approval">
                  <label className="check">
                    <input type="checkbox" checked={entry.approved} onChange={(e) => setEntry({ approved: e.target.checked })} /> Approved for use in the game
                  </label>
                </Field>
              </div>
              {entry.source === 'fiction' && <div className="notice info">Marked as fiction — it will never be presented as a real fact.</div>}
            </>
          )}
          <div style={{ flex: 1 }} />
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
            <button className="btn ghost" disabled={i === -1} onClick={() => saveAnd(i - 1)}>
              ← Back
            </button>
            <div className="row">
              {i < DNA_CATEGORIES.length - 1 && (
                <button className="btn ghost" onClick={() => saveAnd(i + 1)}>
                  Skip
                </button>
              )}
              <button className="btn gold" onClick={() => saveAnd(Math.min(DNA_CATEGORIES.length - 1, i + 1))}>
                {i === DNA_CATEGORIES.length - 1 ? 'Save' : 'Save & continue →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
