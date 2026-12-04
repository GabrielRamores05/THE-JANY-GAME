import { useEffect, useRef, useState } from 'react';
import type { Project } from '../../../shared/schema.ts';
import { api, ApiError } from '../api/client.ts';
import { Modal } from '../components/ui.tsx';

type Backup = Awaited<ReturnType<typeof api.backups>>[number];

/** Export/import (portable project package) and whole-app backup/restore (DEV-009 amended). */
export function BackupPanel({ project, onImported }: { project?: Project; onImported?: (id: string) => void }) {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [label, setLabel] = useState('');
  const [confirm, setConfirm] = useState<Backup | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const load = () => api.backups().then(setBackups).catch((e) => setMsg({ kind: 'err', text: e.message }));
  useEffect(() => {
    load();
  }, []);
  const run = async (info: string, fn: () => Promise<string>) => {
    setMsg({ kind: 'info', text: info });
    try {
      setMsg({ kind: 'ok', text: await fn() });
      await load();
    } catch (e) {
      setMsg({ kind: 'err', text: e instanceof ApiError ? e.message : String(e) });
    }
  };

  return (
    <>
      <h2 className="page-title">Export & Backup</h2>
      <p className="page-sub">Keep your games safe. Project packages move one game; backups protect everything (database + all media).</p>
      {msg && <div className={`notice ${msg.kind}`}>{msg.text}</div>}
      <div className="grid cols-2">
        <div className="card">
          <h3>📦 Project package</h3>
          <p className="small muted">A single .giftquest.zip file containing this game's configuration, characters, DNA, story, worlds, greetings, progress and all its media. Importing always creates a separate copy.</p>
          {project && (
            <a className="btn gold" href={api.exportUrl(project.id)}>
              Export “{project.title}”
            </a>
          )}
          <button className="btn ghost" style={{ marginLeft: 8 }} onClick={() => importInput.current?.click()}>
            Import a package…
          </button>
          <input
            ref={importInput}
            type="file"
            accept=".zip,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f)
                run('Importing…', async () => {
                  const p = await api.importPackage(f);
                  onImported?.(p.id);
                  return `Imported as a new project: ${p.title}`;
                });
            }}
          />
          <p className="small muted">The exported file contains private photos and messages. Store it somewhere safe and do not upload it anywhere.</p>
        </div>
        <div className="card">
          <h3>🛟 Full backup</h3>
          <p className="small muted">Saves the whole database and every media file into the app's <code>data/backups</code> folder.</p>
          <div className="row">
            <input placeholder="Optional label, e.g. before-dec-9" value={label} onChange={(e) => setLabel(e.target.value)} style={{ maxWidth: 260 }} />
            <button className="btn" onClick={() => run('Creating backup…', async () => `Backup created: ${(await api.createBackup(label)).name}`)}>
              Create backup now
            </button>
          </div>
        </div>
      </div>
      <div className="card">
        <h3>Available backups</h3>
        {backups.length === 0 ? (
          <p className="muted">No backups yet.</p>
        ) : (
          <table className="list">
            <thead>
              <tr>
                <th>Name</th>
                <th>Created</th>
                <th>Projects</th>
                <th>Media files</th>
                <th>Size</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr key={b.name}>
                  <td>
                    <code>{b.name}</code>
                  </td>
                  <td>{new Date(b.createdAt).toLocaleString()}</td>
                  <td>{b.projects}</td>
                  <td>{b.mediaFiles}</td>
                  <td>{(b.bytes / 1048576).toFixed(1)} MB</td>
                  <td>
                    <button className="btn small ghost" onClick={() => setConfirm(b)}>
                      Restore…
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {confirm && (
        <Modal title="Restore this backup?" onClose={() => setConfirm(null)}>
          <p>
            Everything in the app will be replaced by <code>{confirm.name}</code>. A safety backup of the current state is made first, so this can be undone.
          </p>
          <div className="row end">
            <button className="btn ghost" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={() => {
                const b = confirm;
                setConfirm(null);
                run('Restoring…', async () => {
                  const r = await api.restoreBackup(b.name);
                  setTimeout(() => location.reload(), 1200);
                  return `Restored ${r.restored.name}. Safety backup: ${r.safetyBackup.name}. Reloading…`;
                });
              }}
            >
              Restore
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
