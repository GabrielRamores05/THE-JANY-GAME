/** DAY-01 Daily surprise: today's message (and earlier ones) from the people in the game. */
import { useState } from 'react';
import type { Project } from '../../../shared/schema.ts';
import { localDate, unlockedSurprises } from '../../../shared/daily.ts';
import { charById, portraitUrl } from '../lib/art.ts';

export function SurpriseModal({ project, preview, onClose }: { project: Project; preview: boolean; onClose: () => void }) {
  const list = unlockedSurprises(project, localDate(), preview);
  const [i, setI] = useState(list.length - 1);
  const s = list[i];
  if (!s) return null;
  const who = charById(project, s.fromCharacterId);
  const isToday = s.date === localDate();
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel surprise" role="dialog" aria-label="Daily surprise" onClick={(e) => e.stopPropagation()}>
        <div className="sp-head">🎁 {isToday ? "Today's surprise" : `Surprise of ${s.date}`}</div>
        {preview && !s.approved && <div className="preview-badge unapproved">NOT APPROVED: only visible in Test play</div>}
        {who && <img className="sp-portrait" src={portraitUrl(project, who)} alt="" />}
        <p className="sp-text">{s.text}</p>
        {(s.signedAs || who) && <p className="sp-sign">— {s.signedAs || who?.name}</p>}
        <div className="opts">
          <button className="p-btn small" disabled={i <= 0} onClick={() => setI(i - 1)}>
            ◀ Earlier
          </button>
          <span className="small">
            {i + 1} / {list.length}
          </span>
          <button className="p-btn small" disabled={i >= list.length - 1} onClick={() => setI(i + 1)}>
            Later ▶
          </button>
        </div>
        <button className="p-btn gold" autoFocus onClick={onClose}>
          Close
        </button>
        <p className="small">A new surprise opens every day.</p>
      </div>
    </div>
  );
}
