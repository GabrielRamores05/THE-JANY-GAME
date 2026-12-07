import { useRef, useState } from 'react';
import { ASSET_STATUSES, type Asset } from '../../../../shared/schema.ts';
import { api } from '../../api/client.ts';
import { AssetPreview } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Asset library (FR-008, FR-018, FR-019): status, rights, where used, upload and delete. */
export function AssetsSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [kind, setKind] = useState<'all' | Asset['kind']>('all');
  const input = useRef<HTMLInputElement>(null);
  const usage = (aid: string) => {
    const u: string[] = [];
    for (const c of project.characters) for (const [slot, v] of Object.entries(c.assets)) if (v === aid) u.push(`${c.name} · ${slot}`);
    for (const w of project.worlds) {
      if (w.backgroundAssetId === aid) u.push(`${w.title} · background`);
      if (w.musicAssetId === aid) u.push(`${w.title} · music`);
    }
    for (const s of project.scenes) for (const l of s.lines) if (l.audioAssetId === aid) u.push(`${s.title || s.id} · voice`);
    for (const g of project.greetings) if (g.mediaAssetId === aid) u.push(`Greeting · ${g.fromName}`);
    const f = project.finale;
    if (f.backgroundAssetId === aid) u.push('Finale background');
    if (f.musicAssetId === aid) u.push('Finale music');
    if (f.giftReveal.assetId === aid) u.push('Gift reveal');
    if (project.settings.titleBackgroundAssetId === aid) u.push('Title background');
    if (project.settings.titleMusicAssetId === aid) u.push('Title music');
    return u;
  };
  const list = project.assets.filter((a) => kind === 'all' || a.kind === kind);

  return (
    <>
      <h2 className="page-title">Photos & media</h2>
      <p className="page-sub">All photos, audio and video for this game, stored privately on this computer. Files are checked by content, not by name.</p>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {(['all', 'image', 'audio', 'video'] as const).map((k) => (
            <button key={k} className={`tab ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)}>
              {k === 'all' ? 'All' : k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
        <button className="btn gold" onClick={() => input.current?.click()}>
          Upload files…
        </button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept="image/png,image/jpeg,image/webp,image/gif,audio/*,video/mp4,video/webm"
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            for (const f of files) await ctx.upload(f);
          }}
        />
      </div>
      <p className="small muted">Limits: images 10 MB · audio 15 MB · video 50 MB. Supported: PNG, JPEG, WebP, GIF, MP3, WAV, OGG, M4A, MP4, WebM.</p>
      {list.length === 0 && <div className="card empty">No files yet.</div>}
      <div className="grid cols-3">
        {list.map((a) => {
          const used = usage(a.id);
          return (
            <div className="card" key={a.id}>
              <div style={{ height: 130, display: 'grid', placeItems: 'center', marginBottom: 8 }}>
                <AssetPreview project={project} asset={a} height={130} />
              </div>
              <div style={{ fontWeight: 700, wordBreak: 'break-all' }}>{a.originalName || a.id}</div>
              <div className="small muted">
                {a.kind} · {a.mime} · {(a.bytes / 1024).toFixed(0)} KB
              </div>
              <div className="small" style={{ margin: '6px 0' }}>
                {used.length ? used.map((u) => <div key={u}>• {u}</div>) : <span className="pill warn">not used</span>}
              </div>
              <div className="row">
                <select value={a.status} onChange={(e) => ctx.save((p) => api.updateAsset(p, a.id, { status: e.target.value }))} style={{ flex: 1, minHeight: 32, padding: 4 }} aria-label="Status">
                  {ASSET_STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button className="btn small ghost" disabled={used.length > 0} title={used.length ? 'Remove it where it is used first' : 'Delete file'} onClick={() => ctx.save((p) => api.deleteAsset(p, a.id))}>
                  🗑
                </button>
              </div>
              <input
                style={{ marginTop: 6, minHeight: 32, padding: 4, fontSize: 13 }}
                defaultValue={a.rights}
                placeholder="Rights / source note"
                onBlur={(e) => e.target.value !== a.rights && ctx.save((p) => api.updateAsset(p, a.id, { rights: e.target.value }))}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}
