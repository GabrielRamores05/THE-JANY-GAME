import type { Character, Project } from '../../../shared/schema.ts';
import { fullBody } from '../lib/art.ts';
import { headCircle } from '../../../shared/placeholder.ts';

/** Whole-body character (used for the celebrant in the finale). Height is set by the caller via `style`/class. */
export function CharacterFigure({ project, c, className = '', style }: { project: Pick<Project, 'id'>; c: Character; className?: string; style?: React.CSSProperties }) {
  const f = fullBody(project, c);
  if ('sprite' in f) return <img className={`figure ${className}`} src={f.sprite} alt="" style={style} />;
  const hc = headCircle(c.species); // in the 128×160 figure
  return (
    <span className={`figure ${className}`} style={{ position: 'relative', display: 'inline-block', aspectRatio: '256 / 320', ...style }}>
      <img src={f.body} alt="" style={{ width: '100%', height: '100%', display: 'block' }} />
      {f.head && (
        <img
          src={f.head}
          alt=""
          style={{ position: 'absolute', left: `${((hc.x - hc.r) / 128) * 100}%`, top: `${((hc.y - hc.r) / 160) * 100}%`, width: `${((hc.r * 2) / 128) * 100}%`, aspectRatio: '1', borderRadius: '50%', objectFit: 'cover', border: '0.4cqw solid #FFDC96', boxSizing: 'border-box' }}
        />
      )}
    </span>
  );
}
