import { DNA_CATEGORIES } from '../../../../shared/schema.ts';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Overview, completion indicators and release checklist (FR-001, FR-023, FR-026, FR-036). */
export function Overview({ ctx }: { ctx: WorkspaceCtx }) {
  const { project: p, issues } = ctx;
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const filledDna = DNA_CATEGORIES.filter((c) => p.profile.dna[c.key]?.text.trim()).length;
  const withArt = p.characters.filter((c) => c.assets.portrait || c.assets.photo || c.assets.sprite).length;
  const withPermission = p.characters.filter((c) => c.permission === 'granted' || c.permission === 'not_required').length;
  const approvedGreetings = p.greetings.filter((g) => g.approved).length;
  const keyRewards = p.rewards.filter((r) => r.isKey).length;
  const checks: { label: string; done: number; total: number; href: string }[] = [
    { label: 'About the birthday person: topics filled in', done: filledDna, total: DNA_CATEGORIES.length, href: 'dna' },
    { label: 'Characters with a real photo or picture (optional)', done: withArt, total: p.characters.length, href: 'characters' },
    { label: 'People who agreed to appear (permission recorded)', done: withPermission, total: p.characters.length, href: 'characters' },
    { label: 'Worlds with a reward', done: p.worlds.filter((w) => w.challenge.rewardId).length, total: p.worlds.length, href: 'worlds' },
    { label: 'Real greetings ready for the finale', done: approvedGreetings, total: p.greetings.length, href: 'finale' },
  ];
  const link = (path: string) => {
    const s = path.split(/[.[]/)[0];
    return { characters: 'characters', worlds: 'worlds', scenes: 'story', greetings: 'finale', finale: 'finale', rewards: 'rewards', settings: 'settings', assets: 'assets' }[s] ?? 'overview';
  };

  return (
    <>
      <h2 className="page-title">{p.title}</h2>
      <p className="page-sub">
        {p.edition && <b>{p.edition} · </b>}
        {p.subtitle}
      </p>
      <div className="grid cols-3">
        <div className="card">
          <div className="label">Playable?</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{errors.length === 0 ? '✅ Yes' : `⚠ ${errors.length} to fix`}</div>
          <div className="small muted">
            {p.worlds.length} worlds · {keyRewards} keys · {p.characters.length} characters
          </div>
        </div>
        <div className="card">
          <div className="label">Celebrant</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{p.profile.celebrantName || '—'}</div>
          <div className="small muted">
            {p.profile.occasion} {p.profile.birthday ? `· ${p.profile.birthday}` : ''} {p.profile.deliveryDate ? `· delivery ${p.profile.deliveryDate}` : ''}
          </div>
        </div>
        <div className="card">
          <div className="label">Test & play</div>
          <div className="row" style={{ marginTop: 8 }}>
            <a className="btn gold" href={`#/preview/${p.id}`}>
              🧪 Test play
            </a>
            <a className="btn" href={`#/play/${p.id}`}>
              ▶ Play
            </a>
          </div>
          <div className="small muted" style={{ marginTop: 6 }}>
            Test play has its own save and also shows sample or unapproved content (with a label). Play is exactly what the birthday person sees.
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Completion</h3>
        {checks.map((c) => (
          <div key={c.label} style={{ marginBottom: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <a href={`#/project/${p.id}/${c.href}`}>{c.label}</a>
              <span className="small">
                {c.done}/{c.total}
              </span>
            </div>
            <div className="progress-bar">
              <div style={{ width: `${c.total ? (100 * c.done) / c.total : 0}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Release checklist</h3>
        {errors.length === 0 && warnings.length === 0 && <div className="notice ok">Everything checks out. Do a full playthrough in Test play before the presentation.</div>}
        {errors.length > 0 && <div className="notice err">These must be fixed before the game can be played reliably.</div>}
        {[...errors, ...warnings].map((i, k) => (
          <div className="issue" key={k}>
            <span className={`pill ${i.severity === 'error' ? 'err' : 'warn'}`}>{i.severity === 'error' ? 'Fix' : 'Review'}</span>
            <div>
              <a href={`#/project/${p.id}/${link(i.path)}`}>{i.message}</a>
            </div>
          </div>
        ))}
        <p className="small muted" style={{ marginTop: 12 }}>
          Unapproved authentic dialogue and greetings are automatically hidden from the player. Fictional dialogue is always labelled as fiction in the editor.
        </p>
      </div>
    </>
  );
}
