/** ARC-00 Arcade: every bonus game with its best score, today's challenge (DAY-02), trophies (DAY-04) and the sticker album (DAY-03). */
import { useState } from 'react';
import { ARCADE_GAMES, type ArcadeGame, type Progress, type Project } from '../../../shared/schema.ts';
import { DAILY_TARGET, dailyGame, localDate, stickerOrder, trophies, unlockedStickers } from '../../../shared/daily.ts';
import { portraitUrl } from '../lib/art.ts';

export const ARCADE_INFO: Record<ArcadeGame, { icon: string; title: string; how: string }> = {
  'dog-dash': { icon: '🐶', title: 'Dog Dash', how: 'Tap or press Space to float up through the gaps. Collect pups on the way.' },
  'yarn-grid': { icon: '🧶', title: 'Yarn Grid', how: 'Drag yarn shapes onto the loom. Fill a row or column to clear it.' },
  'food-rush': { icon: '🍕', title: 'Food Rush', how: 'Slide the tray to catch the dishes. Dodge the germs!' },
  'garden-merge': { icon: '🌱', title: 'Garden Merge', how: 'Slide with the arrows. Two of the same plant grow into the next.' },
  'bug-squash': { icon: '🐛', title: 'Bug Squash', how: 'Squash the bugs on the screens. Leave the ✅ working code alone.' },
  'tidy-up': { icon: '🧺', title: 'Tidy Up', how: 'Send clothes, dishes and toys to the right place before they land.' },
  'shop-stack': { icon: '📦', title: 'Shop Stack', how: 'Drop the sliding box on the tower. Perfect drops score more.' },
};

export function ArcadeHub({ project, progress, onPlay, onExit }: { project: Project; progress: Progress; onPlay: (g: ArcadeGame) => void; onExit: () => void }) {
  const [panel, setPanel] = useState<null | 'trophies' | 'album'>(null);
  const today = localDate();
  const daily = dailyGame(today);
  const todayState = progress.daily.date === today ? progress.daily : { best: 0, done: false };
  const tro = trophies(project, progress);
  const got = new Set(unlockedStickers(project, progress).map((c) => c.id));
  return (
    <div className="fill arcade-hub">
      <div className="hud">
        <button className="icon-btn" title="Back to the map" aria-label="Back to the map" onClick={onExit}>
          🗺️
        </button>
        <div className="spacer" />
        <button className="p-btn small" onClick={() => setPanel('trophies')}>
          🏆 Trophies {tro.filter((t) => t.got).length}/{tro.length}
        </button>
        <button className="p-btn small" onClick={() => setPanel('album')}>
          📒 Album {got.size}/{project.characters.length}
        </button>
      </div>
      <h1 className="arcade-title">🕹️ Arcade</h1>
      <button className={`daily-banner ${todayState.done ? 'done' : ''}`} onClick={() => onPlay(daily)} data-testid="daily-banner">
        ⭐ Today's challenge: <b>{ARCADE_INFO[daily].title}</b> — score {DAILY_TARGET[daily]}
        {todayState.done ? ' · ✓ Done! A bonus sticker is yours.' : ` · today's best ${todayState.best}`}
      </button>
      <div className="arcade-cards">
        {ARCADE_GAMES.map((g) => (
          <button key={g} className="arcade-card" onClick={() => onPlay(g)}>
            {g === daily && <span className="ac-today">⭐ Today</span>}
            <span className="ac-icon">{ARCADE_INFO[g].icon}</span>
            <b>{ARCADE_INFO[g].title}</b>
            <span className="ac-how">{ARCADE_INFO[g].how}</span>
            <span className="ac-best">🏆 Best: {progress.arcadeBest[g] ?? 0}</span>
            <span className="p-btn gold small">Play</span>
          </button>
        ))}
      </div>
      <p className="arcade-sub">Every round you finish unlocks a sticker for the album.</p>
      {panel && (
        <div className="overlay" onClick={() => setPanel(null)}>
          <div className="panel arcade-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={panel === 'trophies' ? 'Trophies' : 'Album'}>
            {panel === 'trophies' ? (
              <>
                <h2>🏆 Trophies</h2>
                <div className="trophy-grid">
                  {tro.map((t) => (
                    <div key={t.id} className={`trophy ${t.got ? 'got' : ''}`} title={t.how}>
                      <span className="tr-icon">{t.got ? t.icon : '🔒'}</span>
                      <b>{t.title}</b>
                      <small>{t.how}</small>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2>📒 Sticker album</h2>
                <p className="small">One new sticker for every finished round, plus one for each daily challenge.</p>
                <div className="album-grid">
                  {stickerOrder(project).map((c) => (
                    <div key={c.id} className={`sticker ${got.has(c.id) ? 'got' : ''}`}>
                      {got.has(c.id) ? <img src={portraitUrl(project, c)} alt="" /> : <span className="st-q">?</span>}
                      <small>{got.has(c.id) ? c.name : '???'}</small>
                    </div>
                  ))}
                </div>
              </>
            )}
            <button className="p-btn" onClick={() => setPanel(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
