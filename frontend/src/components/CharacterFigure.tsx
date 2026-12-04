import type { Character, Project } from '../../../shared/schema.ts';
import { fullBody } from '../lib/art.ts';

/** Whole-body character (used for the celebrant in the finale). Height is set by the caller via `style`/class. */
export function CharacterFigure({ project, c, className = '', style }: { project: Pick<Project, 'id'>; c: Character; className?: string; style?: React.CSSProperties }) {
  const f = fullBody(project, c);
  if ('sprite' in f) return <img className={`figure ${className}`} src={f.sprite} alt="" style={style} />;
  // head circle sits at (128,120) r=72 of the 256×320 body (same as the engine's headCircle for humans)
  const head = c.species === 'dog' ? { x: 50, y: 40, d: 54.7 } : c.species === 'cat' ? { x: 50, y: 38.75, d: 51.6 } : { x: 50, y: 37.5, d: 56.25 };
  return (
    <span className={`figure ${className}`} style={{ position: 'relative', display: 'inline-block', aspectRatio: '256 / 320', ...style }}>
      <img src={f.body} alt="" style={{ width: '100%', height: '100%', display: 'block' }} />
      {f.head && (
        <img
          src={f.head}
          alt=""
          style={{ position: 'absolute', left: `${head.x - head.d / 2}%`, top: `calc(${head.y}% - ${head.d / 2}% * 0.8)`, width: `${head.d}%`, aspectRatio: '1', borderRadius: '50%', objectFit: 'cover', border: '0.4cqw solid #FFDC96', boxSizing: 'border-box' }}
        />
      )}
    </span>
  );
}
