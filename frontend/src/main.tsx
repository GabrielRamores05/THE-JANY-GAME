import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import { applyBrand } from './components/BrandLogo.tsx';
import { Dashboard } from './creator/Dashboard.tsx';
import { Workspace } from './creator/Workspace.tsx';
import { PlayerApp } from './player/PlayerApp.tsx';
import { api } from './api/client.ts';
import { DEMO_MODE } from './api/demo.ts';

/** Minimal hash router: #/ and #/game (the game)  ·  #/editor  ·  #/project/:id/:section  ·  #/play/:id  ·  #/preview/:id */
function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

/** PLAY-01: the launcher opens #/game — straight into the chosen game, never the editor. */
function StartGame() {
  const [msg, setMsg] = useState('Loading the game…');
  useEffect(() => {
    api
      .startGame()
      .then((r) => {
        if (r.projectId) location.replace(`#/play/${r.projectId}`);
        else setMsg(DEMO_MODE ? 'This deployment does not include the demo game.' : 'No game has been made yet. Double-click OPEN_EDITOR to create one.');
      })
      .catch(() => setMsg(DEMO_MODE ? 'The demo game could not be loaded.' : 'The game service is not running. Close this window and start the game again.'));
  }, []);
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', font: '600 22px system-ui', color: '#2b2d42', background: '#bfe3ff' }}>
      {msg}
    </div>
  );
}

function App() {
  const [a, b, c, d] = useRoute();
  // PLAY-01: the plain address is the game; the editor lives at #/editor (OPEN_EDITOR).
  if (!a || a === 'game') return <StartGame />;
  if (a === 'editor') return <Dashboard />;
  if (a === 'play' && b) return <PlayerApp key={'play' + b} projectId={b} mode="play" />;
  if (a === 'preview' && b) return <PlayerApp key={'prev' + b + (c ?? '') + (d ?? '')} projectId={b} mode="preview" jump={[c, d].filter(Boolean) as string[]} />;
  if (a === 'project' && b) return <Workspace key={b} projectId={b} section={c ?? 'overview'} />;
  return <StartGame />;
}

applyBrand();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
