import type { Finale, Greeting } from '../../../../shared/schema.ts';
import { api } from '../../api/client.ts';
import { AssetPicker, CharacterChips, CharacterSelect, Field, Text, uniqueId, useDraft } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Finale & greetings (FR-017, FR-019, FR-020). Authentic greetings are hidden until approved. */
export function FinaleSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [f, setF] = useDraft<Finale>(project.finale, String(project.revision));
  const dirty = JSON.stringify(f) !== JSON.stringify(project.finale);
  const keys = project.rewards.filter((r) => r.isKey);
  const greetings = [...project.greetings].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 className="page-title">Finale & greetings</h2>
        <a className="btn small gold" href={`#/preview/${project.id}/finale`} title="Play the finale now in Test play, including sample greetings (no need to finish the worlds)">
          🏰 Test the finale
        </a>
      </div>
      <p className="page-sub">The emotional climax: reunion, keys revealed as qualities, family messages, and the birthday celebration.</p>
      <div className="grid cols-2">
        <div className="card">
          <Field label="Finale title">
            <Text value={f.title} onChange={(v) => setF({ ...f, title: v })} maxLength={120} />
          </Field>
          <Field label="Narrator line (revelation)">
            <Text multiline value={f.narratorLine} onChange={(v) => setF({ ...f, narratorLine: v })} maxLength={500} />
          </Field>
          <Field label="Birthday message (big final text)">
            <Text value={f.birthdayMessage} onChange={(v) => setF({ ...f, birthdayMessage: v })} maxLength={200} />
          </Field>
          <Field label="Keys required to open the finale" hint="If none are selected the finale is open from the start (not recommended).">
            <div className="chip-list">
              {keys.map((r) => (
                <button key={r.id} type="button" className={`chip ${f.requiredRewardIds.includes(r.id) ? 'on' : ''}`} onClick={() => setF({ ...f, requiredRewardIds: f.requiredRewardIds.includes(r.id) ? f.requiredRewardIds.filter((x) => x !== r.id) : [...f.requiredRewardIds, r.id] })}>
                  🔑 {r.label}
                </button>
              ))}
              <button type="button" className="btn small ghost" onClick={() => setF({ ...f, requiredRewardIds: keys.map((r) => r.id) })}>
                Require all
              </button>
            </div>
          </Field>
        </div>
        <div className="card">
          <Field label="Reunion characters" hint="Leave all unselected to show everyone.">
            <CharacterChips project={project} selected={f.reunionCharacterIds} onToggle={(id) => setF({ ...f, reunionCharacterIds: f.reunionCharacterIds.includes(id) ? f.reunionCharacterIds.filter((x) => x !== id) : [...f.reunionCharacterIds, id] })} />
          </Field>
          <Field label="Finale background image">
            <AssetPicker project={project} kind="image" value={f.backgroundAssetId} onChange={(v) => setF({ ...f, backgroundAssetId: v })} upload={(file) => ctx.upload(file)} label="image" />
          </Field>
          <Field label="Finale music">
            <AssetPicker project={project} kind="audio" value={f.musicAssetId} onChange={(v) => setF({ ...f, musicAssetId: v })} upload={(file) => ctx.upload(file)} label="audio" />
          </Field>
        </div>
      </div>
      <div className="grid cols-2">
        <div className="card">
          <label className="check">
            <input type="checkbox" checked={f.reasonsEnabled} onChange={(e) => setF({ ...f, reasonsEnabled: e.target.checked })} /> Show a list of reasons we love them
          </label>
          {f.reasonsEnabled && (
            <Field label="Reasons (one per line)" hint={`${f.reasons.length} reasons`}>
              <textarea style={{ minHeight: 200 }} value={f.reasons.join('\n')} onChange={(e) => setF({ ...f, reasons: e.target.value.split('\n').slice(0, 50) })} />
            </Field>
          )}
        </div>
        <div className="card">
          <label className="check">
            <input type="checkbox" checked={f.giftReveal.enabled} onChange={(e) => setF({ ...f, giftReveal: { ...f.giftReveal, enabled: e.target.checked } })} /> Reveal a real-world gift
          </label>
          {f.giftReveal.enabled && (
            <>
              <Field label="Gift title">
                <Text value={f.giftReveal.title} onChange={(v) => setF({ ...f, giftReveal: { ...f.giftReveal, title: v } })} />
              </Field>
              <Field label="Gift message">
                <Text multiline value={f.giftReveal.text} onChange={(v) => setF({ ...f, giftReveal: { ...f.giftReveal, text: v } })} />
              </Field>
              <Field label="Photo / video">
                <AssetPicker project={project} kind="any" value={f.giftReveal.assetId} onChange={(v) => setF({ ...f, giftReveal: { ...f.giftReveal, assetId: v } })} upload={(file) => ctx.upload(file)} />
              </Field>
            </>
          )}
        </div>
      </div>
      <div className="row end" style={{ margin: '16px 0 26px' }}>
        <button className="btn ghost" disabled={!dirty} onClick={() => setF(project.finale)}>
          Undo
        </button>
        <button className="btn gold" disabled={!dirty} onClick={() => ctx.save((p) => api.saveFinale(p, { ...f, reasons: f.reasons.map((r) => r.trim()).filter(Boolean) }))}>
          Save finale
        </button>
      </div>

      <h2>Family greetings</h2>
      <p className="muted">
        Messages from real people appear in the finale once approved. <span className="pill warn">Sample</span> greetings are placeholder text written for testing — they show only in Test play. Replace the text with the real message, untick “sample”, and approve.
      </p>
      {greetings.map((g) => (
        <GreetingEditor key={g.id} ctx={ctx} g={g} />
      ))}
      <button
        className="btn"
        onClick={() => {
          const id = uniqueId(`greeting-${greetings.length + 1}`, project.greetings.map((x) => x.id));
          ctx.save((p) => api.saveEntity(p, 'greetings', { id, fromCharacterId: null, fromName: 'Family member', text: '', mediaAssetId: null, approved: false, isSample: false, sortOrder: greetings.length + 1 } satisfies Greeting));
        }}
      >
        + Add greeting
      </button>
    </>
  );
}

function GreetingEditor({ ctx, g }: { ctx: WorkspaceCtx; g: Greeting }) {
  const [d, setD] = useDraft(g, String(ctx.project.revision));
  const dirty = JSON.stringify(d) !== JSON.stringify(g);
  return (
    <div className="card" style={d.isSample ? { borderLeft: '6px solid #F2B84B' } : undefined}>
      {d.isSample && (
        <div className="notice warn">
          <b>SAMPLE GREETING</b> — placeholder text written for testing, <b>not</b> a message from the family. Shown only in Test play.
        </div>
      )}
      <div className="grid cols-2">
        <div>
          <div className="grid cols-2">
            <Field label="From (character)">
              <CharacterSelect project={ctx.project} value={d.fromCharacterId} onChange={(v) => setD({ ...d, fromCharacterId: v, fromName: v ? ctx.project.characters.find((c) => c.id === v)?.name ?? d.fromName : d.fromName })} allowNone="— not a character —" />
            </Field>
            <Field label="Signed as">
              <Text value={d.fromName} onChange={(v) => setD({ ...d, fromName: v })} maxLength={80} />
            </Field>
          </div>
          <Field label="Message (as supplied — do not rewrite without permission)">
            <Text multiline value={d.text} onChange={(v) => setD({ ...d, text: v })} maxLength={4000} />
          </Field>
          <label className="check">
            <input type="checkbox" checked={d.approved} onChange={(e) => setD({ ...d, approved: e.target.checked })} /> Real message: the sender wrote or approved it (show it to the birthday person)
          </label>
          <label className="check" style={{ marginLeft: 16 }}>
            <input type="checkbox" checked={d.isSample} onChange={(e) => setD({ ...d, isSample: e.target.checked })} /> Sample text (placeholder written for testing, not from the family)
          </label>
          {d.isSample && d.approved && (
            <div className="notice err" style={{ marginTop: 8 }}>
              This sample is approved: the player will see this placeholder text as written. Only keep this if you have explicitly decided to.
            </div>
          )}
          {!d.approved && <div className="notice warn" style={{ marginTop: 8 }}>Not shown in the real game yet{d.isSample ? ' (only in Test play)' : ''}. To use it: type the real message, untick “Sample text”, tick “Real message”, then Save greeting.</div>}
          {d.approved && !d.isSample && <div className="notice ok" style={{ marginTop: 8 }}>✅ This greeting will appear in the finale.</div>}
        </div>
        <Field label="Photo, voice or video (optional)">
          <AssetPicker project={ctx.project} kind="any" value={d.mediaAssetId} onChange={(v) => setD({ ...d, mediaAssetId: v })} upload={(f) => ctx.upload(f)} />
        </Field>
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn small ghost" onClick={() => ctx.save((p) => api.deleteEntity(p, 'greetings', g.id))}>
          Delete
        </button>
        <div className="row">
          <button className="btn ghost" disabled={!dirty} onClick={() => setD(g)}>
            Undo
          </button>
          <button className="btn gold" disabled={!dirty} onClick={() => ctx.save((p) => api.saveEntity(p, 'greetings', d))}>
            Save greeting
          </button>
        </div>
      </div>
    </div>
  );
}
