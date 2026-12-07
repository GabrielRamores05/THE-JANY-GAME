import { useRef, useState } from 'react';
import { CHARACTER_SLOTS, PERMISSIONS, SPECIES, type Character, type CharacterSlot } from '../../../../shared/schema.ts';
import { newCharacter } from '../../../../shared/templates.ts';
import { api } from '../../api/client.ts';
import { portraitUrl } from '../../lib/art.ts';
import { AssetPreview, Field, Modal, Text, slug, uniqueId, useDraft } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

const SLOT_INFO: Record<CharacterSlot, { label: string; hint: string; accept: string }> = {
  photo: { label: 'Photo', hint: 'Real photo (private). Used as the face if no portrait.', accept: 'image/png,image/jpeg,image/webp' },
  portrait: { label: 'Cartoon portrait', hint: 'Shown in dialogue, map and finale.', accept: 'image/png,image/jpeg,image/webp,image/gif' },
  sprite: { label: 'In-game sprite', hint: 'Full-body image used in worlds (transparent PNG best).', accept: 'image/png,image/webp,image/gif' },
  voice: { label: 'Voice (optional)', hint: 'Short audio clip.', accept: 'audio/*' },
  video: { label: 'Video (optional)', hint: 'MP4 / WebM message.', accept: 'video/mp4,video/webm' },
};
const PERMISSION_LABEL: Record<string, string> = { pending: 'Permission pending', granted: 'Permission granted', declined: 'Declined — do not use likeness', not_required: 'Not required' };

/** Character roster (FR-005..FR-008, DEV-014 amended: independently replaceable asset slots). */
export function CharactersSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [filter, setFilter] = useState<string>('all');
  const [selId, setSelId] = useState<string | null>(project.characters[0]?.id ?? null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const sel = project.characters.find((c) => c.id === selId) ?? null;
  const [d, setD] = useDraft<Character | null>(sel, `${selId}:${project.revision}`);
  const list = [...project.characters].sort((a, b) => a.sortOrder - b.sortOrder).filter((c) => filter === 'all' || c.species === filter);
  const dirty = d && sel && JSON.stringify(d) !== JSON.stringify(sel);
  const countBy = (s: string) => project.characters.filter((c) => c.species === s).length;

  return (
    <>
      <h2 className="page-title">Characters</h2>
      <p className="page-sub">
        {project.characters.length} characters · {countBy('human')} people · {countBy('dog')} dogs · {countBy('cat')} cats. Every image, voice and video can be replaced here at any time — no code changes.
      </p>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {['all', ...SPECIES].map((s) => (
            <button key={s} className={`tab ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
              {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1) + 's'}
            </button>
          ))}
        </div>
        <button className="btn gold" onClick={() => setAdding(true)}>
          + Add character
        </button>
      </div>
      <div className="roster" style={{ marginBottom: 20 }}>
        {list.map((c) => (
          <button key={c.id} className={`roster-item ${c.id === selId ? 'active' : ''}`} onClick={() => {
              setSelId(c.id);
              setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
            }}>
            <img src={portraitUrl(project, c)} alt="" />
            <div className="nm">
              {c.isHero && '👑 '}
              {c.name}
            </div>
            <div className="id">{c.relationship || c.species}</div>
            {c.permission === 'pending' && (
              <span className="pill warn" title="You have not yet recorded whether this person agreed to appear. Set it under 'Permission' below.">
                permission?
              </span>
            )}
            {c.permission === 'declined' && <span className="pill err">declined</span>}
          </button>
        ))}
      </div>

      {d && sel && (
        <div className="grid cols-2" ref={editorRef} style={{ scrollMarginTop: 70 }}>
          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>
                ✏️ Editing: {sel.name}
              </h3>
              {sel.isHero && <span className="pill gold">Hero</span>}
            </div>
            <div className="grid cols-2" style={{ marginTop: 14 }}>
              <Field label="Display name">
                <Text value={d.name} onChange={(v) => setD({ ...d, name: v })} maxLength={80} />
              </Field>
              <Field label="Type">
                <select value={d.species} onChange={(e) => setD({ ...d, species: e.target.value as Character['species'] })}>
                  {SPECIES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Relationship">
                <Text value={d.relationship} onChange={(v) => setD({ ...d, relationship: v })} placeholder="e.g. Sister, Best friend, Family dog" />
              </Field>
              <Field label="Clothes colour">
                <input type="color" value={d.color ?? '#B49BE0'} onChange={(e) => setD({ ...d, color: e.target.value })} style={{ height: 40, width: '100%' }} />
              </Field>
            </div>
            {/* FIX-10: appearance of the drawn figure, so it can resemble the real person (until a photo/sprite is uploaded) */}
            <div className="card" style={{ marginBottom: 12 }}>
              <b>🎨 Appearance of the drawn character</b>
              <p className="small muted">Make the figure look like the real person or pet. Empty = picked automatically. An uploaded photo or portrait becomes the face.</p>
              <div className="grid cols-2">
                {(['skin', 'hair', 'eyes'] as const).map((k) => (
                  <Field key={k} label={{ skin: d.species === 'human' ? 'Skin tone' : 'Fur colour', hair: d.species === 'human' ? 'Hair colour' : 'Ears / markings', eyes: 'Eye colour' }[k]}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input type="color" aria-label={k} value={d.look[k] ?? '#888888'} onChange={(e) => setD({ ...d, look: { ...d.look, [k]: e.target.value.toUpperCase() } })} style={{ height: 36, width: 64 }} />
                      {d.look[k] ? (
                        <button className="btn small" onClick={() => setD({ ...d, look: { ...d.look, [k]: null } })}>
                          Auto
                        </button>
                      ) : (
                        <span className="small muted">auto</span>
                      )}
                    </div>
                  </Field>
                ))}
                <Field label="Size in the worlds">
                  <select value={String(d.look.size)} onChange={(e) => setD({ ...d, look: { ...d.look, size: Number(e.target.value) } })}>
                    <option value="0.8">Small</option>
                    <option value="1">Normal</option>
                    <option value="1.15">Big</option>
                    <option value="1.3">Biggest</option>
                  </select>
                </Field>
                {d.species === 'dog' && (
                  <Field label="Ears">
                    <select value={d.look.hairStyle === 'short' ? 'short' : 'auto'} onChange={(e) => setD({ ...d, look: { ...d.look, hairStyle: e.target.value as Character['look']['hairStyle'] } })}>
                      <option value="auto">Floppy</option>
                      <option value="short">Pointy (upright)</option>
                    </select>
                  </Field>
                )}
                {d.species === 'cat' && (
                  <Field label="Pattern" hint="Ears / markings colour = chest and paws (white for a tuxedo), or the patches for 'Calico'.">
                    <select value={d.look.hairStyle} onChange={(e) => setD({ ...d, look: { ...d.look, hairStyle: e.target.value as Character['look']['hairStyle'] } })}>
                      <option value="auto">Auto</option>
                      <option value="long">Tabby stripes</option>
                      <option value="short">Plain</option>
                      <option value="curly">Calico patches (markings colour + grey)</option>
                    </select>
                  </Field>
                )}
                {d.species === 'human' && (
                  <Field label="Hair style">
                    <select value={d.look.hairStyle} onChange={(e) => setD({ ...d, look: { ...d.look, hairStyle: e.target.value as Character['look']['hairStyle'] } })}>
                      <option value="auto">Auto</option>
                      <option value="long">Long</option>
                      <option value="short">Short</option>
                      <option value="curly">Big curly</option>
                      <option value="longCurly">Long curly</option>
                    </select>
                  </Field>
                )}
              </div>
              {d.species === 'human' && (
                <label className="check">
                  <input type="checkbox" checked={d.look.earrings} onChange={(e) => setD({ ...d, look: { ...d.look, earrings: e.target.checked } })} /> Earrings
                </label>
              )}
              {d.species === 'human' && (
                <label className="check">
                  <input type="checkbox" checked={d.look.hairClip} onChange={(e) => setD({ ...d, look: { ...d.look, hairClip: e.target.checked } })} /> Hair clip
                </label>
              )}
              {d.species === 'human' && (
                <label className="check">
                  <input type="checkbox" checked={d.look.pearls} onChange={(e) => setD({ ...d, look: { ...d.look, pearls: e.target.checked } })} /> Pearl earrings &amp; necklace
                </label>
              )}
              {d.species === 'human' && (
                <label className="check">
                  <input type="checkbox" checked={d.look.facialHair} onChange={(e) => setD({ ...d, look: { ...d.look, facialHair: e.target.checked } })} /> Moustache &amp; goatee
                </label>
              )}
              {d.species === 'human' && (
                <label className="check">
                  <input type="checkbox" checked={d.look.glasses} onChange={(e) => setD({ ...d, look: { ...d.look, glasses: e.target.checked } })} /> Glasses
                </label>
              )}
            </div>
            <Field label="Story role">
              <Text value={d.role} onChange={(v) => setD({ ...d, role: v })} placeholder="e.g. Kingdom guide, Chef" />
            </Field>
            <Field label="Description / notes">
              <Text multiline value={d.description} onChange={(v) => setD({ ...d, description: v })} />
            </Field>
            <Field label="Permission to use likeness / photos" hint="Required for real people. Declined characters should use the generic placeholder only.">
              <select value={d.permission} onChange={(e) => setD({ ...d, permission: e.target.value as Character['permission'] })}>
                {PERMISSIONS.map((p) => (
                  <option key={p} value={p}>
                    {PERMISSION_LABEL[p]}
                  </option>
                ))}
              </select>
            </Field>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <button className="btn small ghost" onClick={() => setConfirmDel(true)} disabled={sel.isHero} title={sel.isHero ? 'Choose another hero first' : ''}>
                Delete…
              </button>
              <div className="row">
                <button className="btn ghost" disabled={!dirty} onClick={() => setD(sel)}>
                  Undo
                </button>
                <button className="btn gold" disabled={!dirty || !d.name.trim()} onClick={() => ctx.save((p) => api.saveEntity(p, 'characters', d))}>
                  Save character
                </button>
              </div>
            </div>
          </div>
          <div className="card">
            <h3>Images, voice & video</h3>
            <p className="small muted">Empty slots use the cute generated cartoon placeholder. Upload to replace; files are checked and stored locally.</p>
            <div className="slots">
              {CHARACTER_SLOTS.map((slot) => {
                const aid = sel.assets[slot];
                const asset = project.assets.find((a) => a.id === aid);
                return (
                  <div className="slot" key={slot}>
                    <div className="nm">{SLOT_INFO[slot].label}</div>
                    <div className="preview">{asset ? <AssetPreview project={project} asset={asset} height={110} /> : slot === 'portrait' || slot === 'sprite' ? <img src={portraitUrl(project, { ...sel, assets: {} })} alt="placeholder" style={{ opacity: 0.6 }} /> : <span className="muted small">empty</span>}</div>
                    <div className="small muted" style={{ minHeight: 32 }}>
                      {SLOT_INFO[slot].hint}
                    </div>
                    <SlotUpload accept={SLOT_INFO[slot].accept} label={asset ? 'Replace' : 'Upload'} onFile={(f) => ctx.upload(f, { characterId: sel.id, slot })} />
                    {asset && (
                      <button className="btn small ghost" style={{ marginTop: 4 }} onClick={() => ctx.save((p) => api.saveEntity(p, 'characters', { ...sel, assets: { ...sel.assets, [slot]: null } } as Character))}>
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {adding && (
        <AddCharacter
          taken={project.characters.map((c) => c.id)}
          nextOrder={Math.max(0, ...project.characters.map((c) => c.sortOrder)) + 1}
          onClose={() => setAdding(false)}
          onAdd={async (c) => {
            if (await ctx.save((p) => api.saveEntity(p, 'characters', c))) {
              setAdding(false);
              setSelId(c.id);
            }
          }}
        />
      )}
      {confirmDel && sel && (
        <Modal title={`Delete ${sel.name}?`} onClose={() => setConfirmDel(false)}>
          <p>If this character is used in a world, dialogue or greeting, remove it there first — the app will stop you otherwise, so nothing breaks.</p>
          <div className="row end">
            <button className="btn ghost" onClick={() => setConfirmDel(false)}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                setConfirmDel(false);
                if (await ctx.save((p) => api.deleteEntity(p, 'characters', sel.id))) setSelId(null);
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function SlotUpload({ accept, label, onFile }: { accept: string; label: string; onFile: (f: File) => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="btn small" style={{ cursor: 'pointer' }}>
      {busy ? 'Uploading…' : label}
      <input
        type="file"
        accept={accept}
        hidden
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try {
            await onFile(f);
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

function AddCharacter({ taken, nextOrder, onClose, onAdd }: { taken: string[]; nextOrder: number; onClose: () => void; onAdd: (c: Character) => void }) {
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<Character['species']>('human');
  const [id, setId] = useState('');
  const autoId = uniqueId(slug(name, 'character'), taken);
  const finalId = id.trim() || autoId;
  const idTaken = taken.includes(finalId);
  return (
    <Modal title="Add a character" onClose={onClose}>
      <Field label="Name">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Type">
        <select value={species} onChange={(e) => setSpecies(e.target.value as Character['species'])}>
          {SPECIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Permanent ID (optional)" hint={`Leave blank to use “${autoId}”. IDs never change once created.`}>
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder={autoId} />
      </Field>
      {idTaken && <div className="notice err">That ID is already used.</div>}
      <div className="row end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn gold" disabled={!name.trim() || idTaken} onClick={() => onAdd(newCharacter(finalId, name.trim(), species, nextOrder))}>
          Add
        </button>
      </div>
    </Modal>
  );
}
