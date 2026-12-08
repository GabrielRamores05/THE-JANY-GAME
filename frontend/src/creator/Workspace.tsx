import { useCallback, useEffect, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { BRAND } from '../../../shared/brand.ts';
import type { Issue, Project } from '../../../shared/schema.ts';
import { validateProject } from '../../../shared/validate.ts';
import { api, ApiError } from '../api/client.ts';
import { Overview } from './sections/Overview.tsx';
import { GameSettings } from './sections/GameSettings.tsx';
import { DailySection } from './sections/DailySection.tsx';
import { DnaSection } from './sections/DnaSection.tsx';
import { CharactersSection } from './sections/CharactersSection.tsx';
import { StorySection } from './sections/StorySection.tsx';
import { WorldsSection } from './sections/WorldsSection.tsx';
import { RewardsSection } from './sections/RewardsSection.tsx';
import { FinaleSection } from './sections/FinaleSection.tsx';
import { AssetsSection } from './sections/AssetsSection.tsx';
import { BackupPanel } from './BackupPanel.tsx';
import '../styles/creator.css';

export type WorkspaceCtx = {
  project: Project;
  issues: Issue[];
  /** Run a save against the latest project; updates state and save status. Returns true on success. */
  save: (fn: (p: Project) => Promise<Project>) => Promise<boolean>;
  /** Upload a file; returns the new asset ID (or null on failure). */
  upload: (file: File, opts?: { characterId?: string; slot?: string; status?: string }) => Promise<string | null>;
  reload: () => Promise<void>;
};

const NAV = [
  { key: 'overview', ico: '✅', label: 'Start here: checklist' },
  { key: 'settings', ico: '⚙️', label: 'Title & settings' },
  { key: 'dna', ico: '🧬', label: 'About the birthday person' },
  { key: 'characters', ico: '👨‍👩‍👧', label: 'Characters' },
  { key: 'story', ico: '📖', label: 'Story & dialogue' },
  { key: 'worlds', ico: '🗺️', label: 'Worlds & challenges' },
  { key: 'rewards', ico: '🔑', label: 'Keys (rewards)' },
  { key: 'finale', ico: '🏰', label: 'Finale & greetings' },
  { key: 'surprises', ico: '🎁', label: 'Daily surprises' },
  { key: 'assets', ico: '🖼️', label: 'Photos & media' },
  { key: 'backup', ico: '🛟', label: 'Backup & copy' },
] as const;

export function Workspace({ projectId, section }: { projectId: string; section: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'saved' | 'error'; msg?: string }>({ kind: 'idle' });
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const p = await api.get(projectId);
      setProject(p);
      setLoadError(null);
      document.title = `${p.title} — ${BRAND.productName} Creator`;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : String(e));
    }
  }, [projectId]);
  useEffect(() => {
    reload();
  }, [reload]);

  // Keep a ref-like latest project for chained saves.
  const save: WorkspaceCtx['save'] = async (fn) => {
    if (!project) return false;
    setStatus({ kind: 'saving' });
    try {
      const latest = await api.get(project.id).catch(() => project);
      if (latest.revision !== project.revision) {
        setProject(latest);
        setStatus({ kind: 'error', msg: 'This project was changed in another window. It has been reloaded — please re-apply your last change.' });
        return false;
      }
      const p = await fn(project);
      setProject(p);
      setStatus({ kind: 'saved', msg: `Saved ${new Date().toLocaleTimeString()}` });
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFLICT') await reload();
      const details = e instanceof ApiError && Array.isArray(e.details) ? ' ' + (e.details as { path: string; message: string }[]).map((d) => `${d.path}: ${d.message}`).join('; ') : '';
      setStatus({ kind: 'error', msg: (e instanceof ApiError ? e.message : String(e)) + details });
      return false;
    }
  };

  const upload: WorkspaceCtx['upload'] = async (file, opts = {}) => {
    if (!project) return null;
    setStatus({ kind: 'saving', msg: `Uploading ${file.name}…` });
    try {
      const r = await api.uploadAsset(project, file, opts);
      setProject(r.project);
      setStatus({ kind: 'saved', msg: `Uploaded ${file.name}` });
      return r.asset.id;
    } catch (e) {
      setStatus({ kind: 'error', msg: e instanceof ApiError ? e.message : String(e) });
      return null;
    }
  };

  if (loadError)
    return (
      <div className="page">
        <div className="notice err">{loadError}</div>
        <a className="btn" href="#/editor">
          Back to dashboard
        </a>
      </div>
    );
  if (!project) return <div className="empty">Loading project…</div>;

  const issues = validateProject(project);
  const ctx: WorkspaceCtx = { project, issues, save, upload, reload };
  const errors = issues.filter((i) => i.severity === 'error').length;
  const counts: Record<string, number> = {
    characters: project.characters.length,
    worlds: project.worlds.length,
    story: project.scenes.length,
    rewards: project.rewards.length,
    finale: project.greetings.length,
    surprises: project.settings.daily.surprises.length,
    assets: project.assets.length,
  };

  return (
    <div className="creator">
      <aside className="sidebar">
        <div className="brand">
          <BrandLogo />
          <div className="tag" style={{ marginTop: 6, color: '#FFDC96' }}>
            {project.title}
          </div>
        </div>
        <a className="nav-item" href="#/editor">
          <span className="ico">🏠</span> Dashboard
        </a>
        <div className="nav-sep">Play</div>
        <a className="nav-item" href={`#/play/${project.id}`}>
          <span className="ico">▶️</span> Play the real game
        </a>
        <a className="nav-item" href={`#/preview/${project.id}`} title="Test play has its own save and test tools, so you can jump anywhere without changing the real game.">
          <span className="ico">🧪</span> Test play (practice save)
        </a>
        <div className="nav-sep">Edit this game</div>
        {NAV.map((n) => (
          <a key={n.key} className={`nav-item ${section === n.key ? 'active' : ''}`} href={`#/project/${project.id}/${n.key}`}>
            <span className="ico">{n.ico}</span> {n.label}
            {n.key === 'overview' && errors > 0 ? <span className="count" style={{ background: '#B3261E' }}>{errors}</span> : counts[n.key] != null ? <span className="count">{counts[n.key]}</span> : null}
          </a>
        ))}

      </aside>
      <main className="main">
        <div className="topbar">
          <h1>{NAV.find((n) => n.key === section)?.label ?? 'Overview'}</h1>

          <div className="spacer" />
          <span className={`save-state ${status.kind}`} role="status" aria-live="polite">
            {status.kind === 'saving' ? status.msg ?? 'Saving…' : status.kind === 'saved' ? `✓ ${status.msg}` : status.kind === 'error' ? `⚠ ${status.msg}` : 'All changes saved'}
          </span>
          <a className="btn small gold" href={`#/preview/${project.id}`} title="Try the game with a practice save; the real save is not touched">
            🧪 Test play
          </a>
        </div>
        <div className="page">
          {section === 'overview' && <Overview ctx={ctx} />}
          {section === 'settings' && <GameSettings ctx={ctx} />}
          {section === 'surprises' && <DailySection ctx={ctx} />}
          {section === 'dna' && <DnaSection ctx={ctx} />}
          {section === 'characters' && <CharactersSection ctx={ctx} />}
          {section === 'story' && <StorySection ctx={ctx} />}
          {section === 'worlds' && <WorldsSection ctx={ctx} />}
          {section === 'rewards' && <RewardsSection ctx={ctx} />}
          {section === 'finale' && <FinaleSection ctx={ctx} />}
          {section === 'assets' && <AssetsSection ctx={ctx} />}
          {section === 'backup' && <BackupPanel project={project} onImported={(id) => (location.hash = `#/project/${id}/overview`)} />}
        </div>
      </main>
    </div>
  );
}
