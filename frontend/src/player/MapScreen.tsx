import type { Progress, Project } from '../../../shared/schema.ts';
import { isFinaleUnlocked, isWorldUnlocked, nextWorldId } from '../../../shared/progress.ts';
import { orderedWorlds } from '../../../shared/validate.ts';
import { MECHANIC_INFO } from '../../../shared/templates.ts';
import { charById, portraitUrl } from '../lib/art.ts';

type Props = {
  project: Project;
  progress: Progress;
  onWorld: (worldId: string) => void;
  onFinale: () => void;
  /** ARC-01: present once the finale has been seen (always in preview). */
  onArcade?: () => void;
  /** DAY-01: present when a daily surprise is available. */
  onSurprise?: () => void;
  surpriseNew?: boolean;
  onMenu: () => void;
  onToggleMute: () => void;
};

/** World map (VIS-11): seven worlds along a winding path, locked/unlocked/completed, collected keys. */
export function MapScreen({ project, progress, onWorld, onFinale, onArcade, onSurprise, surpriseNew, onMenu, onToggleMute }: Props) {
  const worlds = orderedWorlds(project);
  const n = worlds.length + 1;
  const pos = (i: number) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { x: 8 + t * 84, y: 56 + Math.sin(t * Math.PI * 2.2) * 20 };
  };
  const finaleOpen = isFinaleUnlocked(progress, project);
  const current = nextWorldId(progress, project);
  const curIndex = current ? worlds.findIndex((w) => w.id === current) : worlds.length;
  const heroPos = pos(Math.max(0, curIndex));
  const hero = charById(project, project.settings.heroCharacterId);
  const keyRewards = project.rewards.filter((r) => r.isKey).sort((a, b) => a.sortOrder - b.sortOrder);
  const pts = Array.from({ length: n }, (_, i) => pos(i));

  return (
    <div className="fill map">
      <svg className="path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#fff8e6" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#e0b96a" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
      </svg>
      <div className="keybar" aria-label="Keys collected">
        {keyRewards.map((r) => (
          <div key={r.id} className={`keyslot ${progress.rewardIds.includes(r.id) ? 'got' : ''}`} title={`${r.label}${progress.rewardIds.includes(r.id) ? ' ✓' : ''}`}>
            🔑
          </div>
        ))}
      </div>
      <div className="hud" style={{ justifyContent: 'space-between' }}>
        <button className="icon-btn" title="Menu" onClick={onMenu}>
          🏠
        </button>
        <button className="icon-btn" title={progress.muted ? 'Sound on' : 'Mute'} onClick={onToggleMute}>
          {progress.muted ? '🔇' : '🔊'}
        </button>
      </div>
      {worlds.map((w, i) => {
        const p = pos(i);
        const done = progress.completedWorldIds.includes(w.id);
        const open = isWorldUnlocked(progress, project, w.id);
        const icon = w.theme.decor[0] ?? MECHANIC_INFO[w.challenge.config.mechanic].icon;
        return (
          <button
            key={w.id}
            className={`map-node ${done ? 'done' : ''} ${open ? '' : 'locked'} ${w.id === current ? 'current' : ''}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            onClick={() => open && onWorld(w.id)}
            aria-disabled={!open}
            title={open ? w.title : i === 0 ? 'Locked — play the story start first (Menu → Continue Adventure)' : 'Locked — finish the previous world first'}
          >
            <div className="disc">{open ? icon : '🔒'}</div>
            <div className="lbl">
              {i + 1}. {w.title} {done ? '✓' : ''}
            </div>
          </button>
        );
      })}
      {(() => {
        const p = pos(worlds.length);
        return (
          <button
            className={`map-node ${finaleOpen ? (progress.finaleSeen ? 'done' : 'current') : 'locked'}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            onClick={() => finaleOpen && onFinale()}
            title={finaleOpen ? project.finale.title : 'Collect every key to open'}
          >
            <div className="disc" style={{ width: '9.5cqw', height: '9.5cqw', fontSize: '4.6cqw' }}>
              {finaleOpen ? '🏰' : '🔒'}
            </div>
            <div className="lbl">{project.finale.title}</div>
          </button>
        );
      })()}
      {onSurprise && (
        <button className="p-btn surprise-btn" onClick={onSurprise} title="A new message every day">
          🎁 Today's surprise{surpriseNew && <span className="new-dot">NEW</span>}
        </button>
      )}
      {onArcade && (
        <button className="p-btn gold arcade-btn" onClick={onArcade} title="Bonus games — beat your best score">
          🕹️ Arcade
        </button>
      )}
      {hero && curIndex < worlds.length && <img className="map-hero" src={portraitUrl(project, hero)} alt="" style={{ left: `${heroPos.x}%`, top: `${heroPos.y}%` }} />}
    </div>
  );
}
