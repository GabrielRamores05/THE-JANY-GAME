/** ARC-00 Arcade: one screen listing every bonus game with its best score. */
import type { ArcadeGame, Progress } from '../../../shared/schema.ts';

export const ARCADE_INFO: Record<ArcadeGame, { icon: string; title: string; how: string }> = {
  'dog-dash': { icon: '🐶', title: 'Dog Dash', how: 'Tap or press Space to float up through the gaps. Collect pups on the way.' },
  'yarn-grid': { icon: '🧶', title: 'Yarn Grid', how: 'Drag yarn shapes onto the loom. Fill a row or column to clear it.' },
  'food-rush': { icon: '🍕', title: 'Food Rush', how: 'Slide the tray to catch the dishes. Dodge the germs!' },
  'garden-merge': { icon: '🌱', title: 'Garden Merge', how: 'Slide with the arrows. Two of the same plant grow into the next.' },
  'bug-squash': { icon: '🐛', title: 'Bug Squash', how: 'Squash the bugs on the screens. Leave the ✅ working code alone.' },
  'tidy-up': { icon: '🧺', title: 'Tidy Up', how: 'Send clothes, dishes and toys to the right place before they land.' },
  'shop-stack': { icon: '📦', title: 'Shop Stack', how: 'Drop the sliding box on the tower. Perfect drops score more.' },
};

export function ArcadeHub({ progress, onPlay, onExit }: { progress: Progress; onPlay: (g: ArcadeGame) => void; onExit: () => void }) {
  return (
    <div className="fill arcade-hub">
      <div className="hud">
        <button className="icon-btn" title="Back to the map" aria-label="Back to the map" onClick={onExit}>
          🗺️
        </button>
      </div>
      <h1 className="arcade-title">🕹️ Arcade</h1>
      <p className="arcade-sub">Pick a game. Beat your best score!</p>
      <div className="arcade-cards">
        {(Object.keys(ARCADE_INFO) as ArcadeGame[]).map((g) => (
          <button key={g} className="arcade-card" onClick={() => onPlay(g)}>
            <span className="ac-icon">{ARCADE_INFO[g].icon}</span>
            <b>{ARCADE_INFO[g].title}</b>
            <span className="ac-how">{ARCADE_INFO[g].how}</span>
            <span className="ac-best">🏆 Best: {progress.arcadeBest[g] ?? 0}</span>
            <span className="p-btn gold small">Play</span>
          </button>
        ))}
      </div>
    </div>
  );
}
