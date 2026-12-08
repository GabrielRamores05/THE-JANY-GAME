import type { DailySurprise, Project } from '../../../../shared/schema.ts';
import { localDate, surpriseDate, surpriseStart } from '../../../../shared/daily.ts';
import { api } from '../../api/client.ts';
import { CharacterSelect, Field, Text, uniqueId, useDraft } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

type Daily = Project['settings']['daily'];

/** DAY-01 editor: one message per day, unlocked from the start date. Only approved messages reach the player. */
export function DailySection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [d, setD] = useDraft<Daily>(project.settings.daily, String(project.revision));
  const dirty = JSON.stringify(d) !== JSON.stringify(project.settings.daily);
  const start = d.startDate ?? project.profile.birthday ?? null;
  const today = localDate();
  const setItem = (i: number, patch: Partial<DailySurprise>) => setD({ ...d, surprises: d.surprises.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const move = (i: number, by: number) => {
    const xs = [...d.surprises];
    const [x] = xs.splice(i, 1);
    xs.splice(i + by, 0, x);
    setD({ ...d, surprises: xs });
  };
  const add = () =>
    setD({
      ...d,
      surprises: [...d.surprises, { id: uniqueId('surprise', d.surprises.map((s) => s.id)), text: '', fromCharacterId: null, signedAs: '', approved: false }],
    });
  const ready = d.surprises.filter((s) => s.approved && s.text.trim()).length;

  return (
    <>
      <h2 className="page-title">Daily surprises</h2>
      <p className="page-sub">
        After the finale, a 🎁 button on the map opens one new message every day: a memory, a joke, a photo caption, a note from family. Write as many as you like. Message 1 opens on the start day, message 2 the next day, and so on. Only messages ticked “Ready” are shown.
      </p>
      <div className="card">
        <div className="grid cols-2">
          <Field label="First day" hint={d.startDate ? '' : project.profile.birthday ? `Empty = the birthday (${project.profile.birthday}).` : 'Set a date, or the birthday under “About the birthday person”.'}>
            <input type="date" value={d.startDate ?? ''} onChange={(e) => setD({ ...d, startDate: e.target.value || null })} />
          </Field>
          <div>
            <p>
              <b>{ready}</b> of {d.surprises.length} message{d.surprises.length === 1 ? '' : 's'} ready
              {start && ready > 0 ? ` · enough for ${ready} day${ready === 1 ? '' : 's'}` : ''}.
            </p>
            <p className="small muted">Tip: “🧪 Test play” shows every message so you can read them in the game before their day.</p>
          </div>
        </div>
      </div>
      {d.surprises.map((s, i) => {
        const date = start ? surpriseDate(start, i) : null;
        return (
          <div className="card" key={s.id} style={{ borderLeft: `6px solid ${s.approved && s.text.trim() ? '#36C98B' : '#FFC93C'}` }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>
                Day {i + 1}
                {date && <span className="muted small"> · opens {date}{date === today ? ' (today)' : date < today ? ' (already open)' : ''}</span>}
              </h3>
              <div className="row">
                <button className="btn small ghost" disabled={i === 0} onClick={() => move(i, -1)} title="Show this one a day earlier">
                  ↑ Earlier
                </button>
                <button className="btn small ghost" disabled={i === d.surprises.length - 1} onClick={() => move(i, 1)} title="Show this one a day later">
                  ↓ Later
                </button>
                <button className="btn small ghost" onClick={() => setD({ ...d, surprises: d.surprises.filter((_, k) => k !== i) })}>
                  Delete
                </button>
              </div>
            </div>
            <Field label="Message">
              <textarea value={s.text} maxLength={1200} rows={3} onChange={(e) => setItem(i, { text: e.target.value })} placeholder="e.g. Remember the day the dogs ate the birthday cake? …" />
            </Field>
            <div className="grid cols-2">
              <Field label="From (shows their picture)">
                <CharacterSelect project={project} value={s.fromCharacterId} onChange={(v) => setItem(i, { fromCharacterId: v })} allowNone="— nobody —" />
              </Field>
              <Field label="Signed as">
                <Text value={s.signedAs} onChange={(v) => setItem(i, { signedAs: v })} maxLength={80} />
              </Field>
            </div>
            <label className="check">
              <input type="checkbox" checked={s.approved} onChange={(e) => setItem(i, { approved: e.target.checked })} /> Ready: show this message to the birthday person on its day
            </label>
          </div>
        );
      })}
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
        <button className="btn" onClick={add}>
          + Add a message
        </button>
        <div className="row">
          <button className="btn ghost" disabled={!dirty} onClick={() => setD(project.settings.daily)}>
            Undo changes
          </button>
          <button className="btn gold" disabled={!dirty} onClick={() => ctx.save((p) => api.saveMeta(p, { settings: { ...p.settings, daily: d } }))}>
            Save surprises
          </button>
        </div>
      </div>
    </>
  );
}

void surpriseStart;
