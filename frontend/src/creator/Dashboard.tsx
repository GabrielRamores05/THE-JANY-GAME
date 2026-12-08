import { useEffect, useRef, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { BRAND } from '../../../shared/brand.ts';
import type { ProjectSummary } from '../../../shared/schema.ts';
import { api, ApiError, assetUrl } from '../api/client.ts';
import { Field, Modal } from '../components/ui.tsx';
import '../styles/creator.css';

/** Creator Dashboard (FR-001, FR-002, VIS-01): Create New Game / Continue Existing Game. */
export function Dashboard() {
  const [list, setList] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ProjectSummary | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [startId, setStartId] = useState<string | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = () =>
    api
      .list()
      .then(async (l) => {
        setList(l);
        setError(null);
        setStartId((await api.startGame()).projectId);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
    document.title = `${BRAND.productName} — Creator`;
  }, []);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="creator">
      <aside className="sidebar">
        <div className="brand">
          <BrandLogo />
          <div className="tag">{BRAND.subtitle}</div>
        </div>
        <a className="nav-item active" href="#/editor">
          <span className="ico">🏠</span> Dashboard
        </a>
        <button className="nav-item" onClick={() => setCreating(true)}>
          <span className="ico">➕</span> Create New Game
        </button>
        <button className="nav-item" onClick={() => importInput.current?.click()}>
          <span className="ico">📦</span> Import Project
        </button>
        <a className="nav-item" href="#/project/_/backup" onClick={(e) => (e.preventDefault(), (location.hash = list?.[0] ? `#/project/${list[0].id}/backup` : '#/editor'))}>
          <span className="ico">🛟</span> Backups
        </a>
        <div style={{ flex: 1 }} />
        <div className="small" style={{ opacity: 0.6, padding: 8 }}>
          Runs privately on this computer. No internet needed.
        </div>
      </aside>
      <main className="main">
        <div className="page">
          <section className="hero-banner">
            <h1>
              {BRAND.tagline.lead} <em>{BRAND.tagline.emphasis}</em>
            </h1>
            <p style={{ margin: 0, opacity: 0.9 }}>Turn the story of someone you love into a personalized video game.</p>
            <div className="castle" aria-hidden>
              🏰
            </div>
          </section>
          <div className="big-actions">
            <button className="big-action new" onClick={() => setCreating(true)}>
              <span className="ico">✨</span>
              <span>
                <b>Create New Game</b>Start a personalized adventure
              </span>
            </button>
            <button className="big-action cont" onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth' })} disabled={!list?.length}>
              <span className="ico">📂</span>
              <span>
                <b>Edit a Game</b>Change characters, worlds, photos and greetings
              </span>
            </button>
          </div>
          {error && (
            <div className="notice err" role="alert">
              {error}
            </div>
          )}
          {busy && <div className="notice info">{busy}…</div>}
          <h2 ref={listRef}>My Games</h2>
          {list === null && !error && <div className="empty">Loading…</div>}
          {list?.length === 0 && <div className="card empty">No games yet. Create your first adventure, or import a project package.</div>}
          {list?.map((p) => (
            <div className="card project-card" key={p.id}>
              <img src={p.heroPortraitAssetId ? assetUrl(p.id)(p.heroPortraitAssetId)! : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text y="8" font-size="8">🎮</text></svg>')} alt="" />
              <div>
                <h3>
                  {p.title} <span className={`pill ${p.status === 'approved' ? 'ok' : ''}`}>{p.status === 'approved' ? 'Approved' : 'In progress'}</span>
                </h3>
                <div className="muted">{p.subtitle}</div>
                <div className="meta">
                  {p.celebrantName && <span>🎂 {p.celebrantName}</span>}
                  {p.deliveryDate && <span>📅 Delivery: {p.deliveryDate}</span>}
                  {p.birthday && <span>🎁 {p.occasion}: {p.birthday}</span>}
                  <span>👥 {p.counts.characters} characters</span>
                  <span>🗺️ {p.counts.worlds} worlds</span>
                  <span>🕒 Saved {new Date(p.updatedAt).toLocaleString()}</span>
                </div>
                <div className="row">
                  {p.issues.errors > 0 ? <span className="pill err">{p.issues.errors} to fix</span> : <span className="pill ok" title="The game can be played from start to finish">✓ Ready to play</span>}
                  {p.id === startId && (
                    <span className="pill ok" title="START_JANY_GAME opens this game directly, without the editor">
                      ⭐ Opens at start
                    </span>
                  )}
                  {p.issues.warnings > 0 && <span className="pill warn" title="Optional things worth checking. Open ✏️ Edit → Start here to see them.">{p.issues.warnings} suggestion{p.issues.warnings > 1 ? 's' : ''}</span>}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <a className="btn gold" href={`#/play/${p.id}`} title="Play the finished game, exactly as the birthday person will see it">
                  ▶ Play the game
                </a>
                <a className="btn" href={`#/project/${p.id}/overview`} title="Change characters, worlds, photos, greetings and settings">
                  ✏️ Edit
                </a>
                <a className="btn small ghost" href={`#/preview/${p.id}`} title="Try the game with a separate practice save and test tools; the real save is not touched">
                  🧪 Test play
                </a>
                {p.id !== startId && (
                  <button className="btn small ghost" onClick={() => run('Saving', () => api.setStartGame(p.id))} title="START_JANY_GAME will open this game directly, without the editor">
                    ⭐ Open this one at start
                  </button>
                )}
                <div className="row">
                  <button className="btn small ghost" onClick={() => run('Duplicating', () => api.duplicate(p.id))} title="Make a separate copy">
                    Duplicate
                  </button>
                  <a className="btn small ghost" href={api.exportUrl(p.id)} title="Download a portable project package">
                    Export
                  </a>
                  <button className="btn small ghost" onClick={() => setConfirmDelete(p)} title="Delete">
                    🗑
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      <input
        ref={importInput}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) run('Importing project (a new copy is created)', () => api.importPackage(f));
        }}
      />
      {creating && <NewGameModal onClose={() => setCreating(false)} />}
      {confirmDelete && (
        <Modal title="Delete this game?" onClose={() => setConfirmDelete(null)}>
          <p>
            <b>{confirmDelete.title}</b> and its uploaded media will be removed from this computer. Consider exporting it or making a backup first.
          </p>
          <div className="row end">
            <button className="btn ghost" onClick={() => setConfirmDelete(null)}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={() => {
                const id = confirmDelete.id;
                setConfirmDelete(null);
                run('Deleting', () => api.remove(id));
              }}
            >
              Delete permanently
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function NewGameModal({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ title: '', celebrantName: '', occasion: 'Birthday', birthday: '', deliveryDate: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!f.title.trim()) return setErr('Give your game a name.');
    setBusy(true);
    try {
      const p = await api.create({ ...f, birthday: f.birthday || null, deliveryDate: f.deliveryDate || null });
      location.hash = `#/project/${p.id}/overview`;
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <Modal title="Create a new game" onClose={onClose}>
      {err && <div className="notice err">{err}</div>}
      <Field label="Game name">
        <input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Grandpa's Great Fishing Quest" />
      </Field>
      <Field label="Who is the adventure for?" hint="The celebrant becomes the hero of the game.">
        <input value={f.celebrantName} onChange={(e) => setF({ ...f, celebrantName: e.target.value })} placeholder="Name or nickname" />
      </Field>
      <div className="grid cols-2">
        <Field label="Occasion">
          <input value={f.occasion} onChange={(e) => setF({ ...f, occasion: e.target.value })} />
        </Field>
        <Field label="Occasion date">
          <input type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} />
        </Field>
      </div>
      <Field label="Private delivery date" hint="When you plan to present the game (can differ from the occasion).">
        <input type="date" value={f.deliveryDate} onChange={(e) => setF({ ...f, deliveryDate: e.target.value })} />
      </Field>
      <div className="row end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn gold" onClick={submit} disabled={busy}>
          Create game
        </button>
      </div>
    </Modal>
  );
}
