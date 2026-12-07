import { useRef, useState, type ReactNode } from 'react';
import type { Asset, Character, Project } from '../../../shared/schema.ts';
import { assetUrl } from '../api/client.ts';
import { portraitUrl } from '../lib/art.ts';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Text({ value, onChange, placeholder, multiline, maxLength }: { value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; maxLength?: number }) {
  return multiline ? (
    <textarea value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
  ) : (
    <input type="text" value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function AssetPreview({ project, asset, height = 100 }: { project: Project; asset?: Asset; height?: number }) {
  if (!asset) return <span className="muted small">None</span>;
  const url = assetUrl(project.id)(asset.id)!;
  if (asset.kind === 'image') return <img src={url} alt={asset.originalName} style={{ maxHeight: height, maxWidth: '100%', borderRadius: 8 }} />;
  if (asset.kind === 'audio') return <audio src={url} controls style={{ maxWidth: '100%' }} />;
  return <video src={url} controls style={{ maxHeight: height, maxWidth: '100%' }} />;
}

/**
 * Choose an existing asset of a kind, upload a new one, or clear. Calls onChange(assetId|null).
 * `upload` performs the upload and returns the new asset id.
 */
export function AssetPicker({
  project,
  kind,
  value,
  onChange,
  upload,
  label = 'file',
}: {
  project: Project;
  kind: 'image' | 'audio' | 'video' | 'any';
  value: string | null | undefined;
  onChange: (id: string | null) => void;
  upload: (file: File) => Promise<string | null>;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const options = project.assets.filter((a) => kind === 'any' || a.kind === kind);
  const current = project.assets.find((a) => a.id === value);
  const accept = kind === 'image' ? 'image/png,image/jpeg,image/webp,image/gif' : kind === 'audio' ? 'audio/*' : kind === 'video' ? 'video/mp4,video/webm' : 'image/*,audio/*,video/mp4,video/webm';
  return (
    <div>
      <div style={{ marginBottom: 6 }}>
        <AssetPreview project={project} asset={current} />
      </div>
      <div className="row">
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} style={{ maxWidth: 260 }} aria-label={`Choose ${label}`}>
          <option value="">— none (placeholder) —</option>
          {options.map((a) => (
            <option key={a.id} value={a.id}>
              {a.originalName || a.id.slice(0, 8)} · {a.kind}
            </option>
          ))}
        </select>
        <button className="btn small ghost" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Uploading…' : `Upload ${label}`}
        </button>
        <input
          ref={input}
          type="file"
          accept={accept}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setBusy(true);
            try {
              const id = await upload(f);
              if (id) onChange(id);
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    </div>
  );
}

export function CharacterChips({ project, selected, onToggle, filter }: { project: Project; selected: string[]; onToggle: (id: string) => void; filter?: (c: Character) => boolean }) {
  const list = project.characters.filter(filter ?? (() => true));
  return (
    <div className="chip-list">
      {list.map((c) => (
        <button key={c.id} type="button" className={`chip ${selected.includes(c.id) ? 'on' : ''}`} onClick={() => onToggle(c.id)} aria-pressed={selected.includes(c.id)}>
          <img src={portraitUrl(project, c)} alt="" />
          {c.name}
        </button>
      ))}
      {list.length === 0 && <span className="muted small">No matching characters yet — add them in Characters.</span>}
    </div>
  );
}

export function CharacterSelect({ project, value, onChange, allowNone = 'Narrator' }: { project: Project; value: string | null; onChange: (id: string | null) => void; allowNone?: string | false }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      {allowNone !== false && <option value="">{allowNone}</option>}
      {project.characters.map((c) => (
        <option key={c.id} value={c.id}>
          {c.species === 'dog' ? '🐶 ' : c.species === 'cat' ? '🐱 ' : ''}
          {c.name}
          {project.characters.some((o) => o !== c && o.name === c.name) ? ` (${c.relationship || c.species})` : ''}
        </option>
      ))}
    </select>
  );
}

export function slug(s: string, fallback = 'item') {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || fallback
  );
}

export function uniqueId(base: string, taken: string[]) {
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
}

/**
 * Editable draft of a saved value. Re-syncs from `source` during render whenever `key` changes
 * (selection or project revision), so an input event can never land on a stale draft.
 */
export function useDraft<T>(source: T, key: string): [T, (v: T) => void] {
  const [state, setState] = useState<{ key: string; value: T }>({ key, value: source });
  if (state.key !== key) {
    setState({ key, value: source });
    return [source, (v: T) => setState({ key, value: v })];
  }
  return [state.value, (v: T) => setState({ key, value: v })];
}
