import { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Scene } from '../../../shared/schema.ts';
import { assetUrl } from '../api/client.ts';
import { charById, portraitUrl } from '../lib/art.ts';

type Props = {
  project: Project;
  scenes: Scene[];
  reducedMotion: boolean;
  muted: boolean;
  preview: boolean;
  background?: string;
  onDone: () => void;
};

/** Plays a sequence of dialogue scenes. Space/Enter/click advances; "Skip" ends the sequence. */
export function DialogueScene({ project, scenes, reducedMotion, muted, preview, background, onDone }: Props) {
  const lines = useMemo(() => scenes.flatMap((s) => s.lines), [scenes]);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const line = lines[i];
  const full = line?.text ?? '';

  useEffect(() => {
    if (lines.length === 0) onDone();
  }, [lines.length, onDone]);

  useEffect(() => {
    setShown(reducedMotion ? full.length : 0);
    if (reducedMotion) return;
    const t = setInterval(() => setShown((n) => (n >= full.length ? (clearInterval(t), n) : n + 2)), 22);
    return () => clearInterval(t);
  }, [i, full, reducedMotion]);

  useEffect(() => {
    audio.current?.pause();
    const url = assetUrl(project.id)(line?.audioAssetId);
    if (url && !muted) {
      audio.current = new Audio(url);
      audio.current.play().catch(() => {});
    }
    return () => audio.current?.pause();
  }, [i, line?.audioAssetId, muted, project.id]);

  const next = () => {
    if (shown < full.length) return setShown(full.length);
    if (i + 1 >= lines.length) onDone();
    else setI(i + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        next();
      }
      if (e.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!line) return null;
  const speaker = charById(project, line.speakerId);
  const speakerIds = [...new Set(lines.map((l) => l.speakerId).filter(Boolean))] as string[];

  return (
    <div className="fill scene-bg" style={background ? { background } : undefined}>
      <div className="cast-row" aria-hidden>
        {speakerIds.slice(0, 6).map((id) => {
          const c = charById(project, id);
          return c ? <img key={id} src={portraitUrl(project, c)} alt="" className={id === line.speakerId ? '' : 'dim'} /> : null;
        })}
      </div>
      {preview && line.kind === 'authentic' && !line.approved && <div className="preview-badge unapproved">UNAPPROVED — hidden from player</div>}
      <div className="dialogue" onClick={next} role="dialog" aria-live="polite">
        <div className="who">{speaker ? <img src={portraitUrl(project, speaker)} alt="" /> : <div className="narr">📜</div>}</div>
        <div>
          <div className="name">{speaker ? speaker.name : 'Narrator'}</div>
          <div className="text">{full.slice(0, shown)}</div>
        </div>
        <div className="controls">
          <span>
            {i + 1}/{lines.length}
          </span>
          <button
            className="p-btn small gold"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            title="Next (Space or Enter)"
          >
            Next ▶
          </button>
          <button
            className="p-btn small"
            onClick={(e) => {
              e.stopPropagation();
              onDone();
            }}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
