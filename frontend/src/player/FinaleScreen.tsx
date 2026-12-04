import { useEffect, useMemo, useState } from 'react';
import { BRAND, brandText } from '../../../shared/brand.ts';
import type { Greeting, Project } from '../../../shared/schema.ts';
import { assetUrl } from '../api/client.ts';
import { charById, portraitUrl } from '../lib/art.ts';
import { DialogueScene } from './DialogueScene.tsx';
import { CharacterFigure } from '../components/CharacterFigure.tsx';

type Props = { project: Project; muted: boolean; reducedMotion: boolean; preview: boolean; onReplay: () => void; onExit: () => void };
type Step = { kind: 'scenes' } | { kind: 'reunion' } | { kind: 'keys' } | { kind: 'narrator' } | { kind: 'greeting'; g: Greeting } | { kind: 'reasons' } | { kind: 'gift' } | { kind: 'birthday' } | { kind: 'credits' };

/** Finale (FR-020, VIS-13): reunion → keys revealed → narrator → authentic greetings → reasons → gift → birthday message. */
export function FinaleScreen({ project, muted, reducedMotion, preview, onReplay, onExit }: Props) {
  const f = project.finale;
  const url = assetUrl(project.id);
  const steps = useMemo<Step[]>(() => {
    const s: Step[] = [];
    if (project.scenes.some((x) => x.placement === 'finale' && x.lines.length)) s.push({ kind: 'scenes' });
    s.push({ kind: 'reunion' });
    if (project.rewards.some((r) => r.isKey)) s.push({ kind: 'keys' });
    if (f.narratorLine.trim()) s.push({ kind: 'narrator' });
    [...project.greetings].sort((a, b) => a.sortOrder - b.sortOrder).forEach((g) => s.push({ kind: 'greeting', g }));
    if (f.reasonsEnabled && f.reasons.length) s.push({ kind: 'reasons' });
    if (f.giftReveal.enabled) s.push({ kind: 'gift' });
    s.push({ kind: 'birthday' }, { kind: 'credits' });
    return s;
  }, [project, f]);
  const [i, setI] = useState(0);
  const step = steps[i];
  const next = () => setI((x) => Math.min(steps.length - 1, x + 1));
  const prev = () => setI((x) => Math.max(0, x - 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (step.kind === 'scenes') return;
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        next();
      }
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // background music for the finale (only when sound is on; never autoplays muted content)
  useEffect(() => {
    const m = url(f.musicAssetId);
    if (!m || muted) return;
    const a = new Audio(m);
    a.loop = true;
    a.volume = 0.5;
    a.play().catch(() => {});
    return () => a.pause();
  }, [f.musicAssetId, muted]);

  const bg = url(f.backgroundAssetId);
  const style = bg ? { backgroundImage: `linear-gradient(rgba(41,33,63,.35), rgba(41,33,63,.55)), url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined;
  const reunion = (f.reunionCharacterIds.length ? f.reunionCharacterIds.map((id) => charById(project, id)).filter(Boolean) : project.characters) as Project['characters'];
  const keys = project.rewards.filter((r) => r.isKey).sort((a, b) => a.sortOrder - b.sortOrder);

  if (step.kind === 'scenes') {
    return (
      <DialogueScene
        project={project}
        scenes={project.scenes.filter((s) => s.placement === 'finale').sort((a, b) => a.sortOrder - b.sortOrder)}
        muted={muted}
        reducedMotion={reducedMotion}
        preview={preview}
        background="radial-gradient(circle at 50% 20%, #ffe8b0, #c9a0e6 55%, #3b2f5c)"
        onDone={next}
      />
    );
  }

  return (
    <div className="fill finale" style={style}>
      {(step.kind === 'birthday' || step.kind === 'keys') && !reducedMotion && <Confetti />}
      <div className="step" key={i}>
        {step.kind === 'reunion' && (
          <>
            <h2 className="big-msg" style={{ fontSize: '4cqw', marginBottom: '2cqw' }}>
              {f.title}
            </h2>
            {(() => {
              // VIS-HERO: the celebrant stands big in the middle, full body; everyone gathers around her
              const hero = charById(project, project.settings.heroCharacterId);
              const others = reunion.filter((c) => c.id !== hero?.id);
              const half = Math.ceil(others.length / 2);
              const side = (list: typeof others, off: number) => (
                <div className="reunion side">
                  {list.map((c, k) => (
                    <div className="m" key={c.id} style={{ animationDelay: reducedMotion ? '0s' : `${0.4 + (k + off) * 0.06}s` }}>
                      <img src={portraitUrl(project, c)} alt="" />
                      <div className="n">{c.name}</div>
                    </div>
                  ))}
                </div>
              );
              return (
                <div className="reunion-stage">
                  {side(others.slice(0, half), 0)}
                  {hero && (
                    <div className="reunion-hero">
                      <div className="crown emoji">👑</div>
                      <CharacterFigure project={project} c={hero} className="hero-figure" />
                      <div className="hero-name">⭐ {hero.name} ⭐</div>
                    </div>
                  )}
                  {side(others.slice(half), half)}
                </div>
              );
            })()}
          </>
        )}
        {step.kind === 'keys' && (
          <>
            <h2 className="big-msg" style={{ fontSize: '3.6cqw', marginBottom: '2.4cqw' }}>
              The keys were never hidden treasures…
            </h2>
            <div className="keys-reveal">
              {keys.map((r, k) => (
                <div className="k" key={r.id} style={{ animationDelay: reducedMotion ? '0s' : `${k * 0.25}s`, borderColor: r.color }}>
                  <div className="e">🔑</div>
                  <b>{r.quality || r.label}</b>
                </div>
              ))}
            </div>
            <p className="narr-line" style={{ marginTop: '2.4cqw' }}>
              …they were qualities you already have.
            </p>
          </>
        )}
        {step.kind === 'narrator' && <p className="narr-line" style={{ fontSize: '3.6cqw' }}>“{f.narratorLine}”</p>}
        {step.kind === 'greeting' && <GreetingCard project={project} g={step.g} muted={muted} preview={preview} />}
        {step.kind === 'reasons' && <Reasons reasons={f.reasons} reducedMotion={reducedMotion} />}
        {step.kind === 'gift' && (
          <>
            <div style={{ fontSize: '9cqw' }} className="emoji">
              🎁
            </div>
            <h2 className="big-msg" style={{ fontSize: '4.4cqw' }}>
              {f.giftReveal.title}
            </h2>
            <p className="narr-line" style={{ fontStyle: 'normal' }}>
              {f.giftReveal.text}
            </p>
            {url(f.giftReveal.assetId) && <MediaView url={url(f.giftReveal.assetId)!} kind={project.assets.find((a) => a.id === f.giftReveal.assetId)?.kind} />}
          </>
        )}
        {step.kind === 'birthday' && (
          <>
            {charById(project, project.settings.heroCharacterId) && (
              <CharacterFigure project={project} c={charById(project, project.settings.heroCharacterId)!} className="hero-figure birthday" />
            )}
            <h1 className="big-msg">{f.birthdayMessage || project.title}</h1>
          </>
        )}
        {step.kind === 'credits' && (
          <>
            <h2 className="big-msg" style={{ fontSize: '4cqw' }}>
              {project.title}
            </h2>
            <p className="narr-line" style={{ fontStyle: 'normal', fontSize: '2cqw' }}>
              Starring {project.characters.map((c) => c.name).join(' · ')}
            </p>
            <p style={{ fontSize: '1.6cqw', opacity: 0.85 }}>{brandText(BRAND.creditLine)}</p>
            <div>
              <button className="p-btn small gold" onClick={onReplay}>
                Replay finale
              </button>
              <button className="p-btn small" onClick={onExit}>
                Back to map
              </button>
            </div>
          </>
        )}
      </div>
      <div className="finale-nav">
        {i > 0 && (
          <button className="p-btn small" onClick={prev}>
            ◀ Back
          </button>
        )}
        {i < steps.length - 1 && (
          <button className="p-btn small gold" onClick={next} autoFocus>
            Next ▶
          </button>
        )}
      </div>
    </div>
  );
}

function GreetingCard({ project, g, muted, preview }: { project: Project; g: Greeting; muted: boolean; preview: boolean }) {
  const from = charById(project, g.fromCharacterId);
  const media = project.assets.find((a) => a.id === g.mediaAssetId);
  const mUrl = assetUrl(project.id)(g.mediaAssetId);
  return (
    <div className="greeting-card">
      {preview && g.isSample && <div className="preview-badge unapproved">SAMPLE GREETING — placeholder, not from the family</div>}
      {preview && !g.isSample && !g.approved && <div className="preview-badge unapproved">UNAPPROVED — hidden from player</div>}
      {from ? <img className="from" src={portraitUrl(project, from)} alt="" /> : <div style={{ fontSize: '8cqw' }} className="emoji">💌</div>}
      <div>
        {mUrl && media && <MediaView url={mUrl} kind={media.kind} muted={muted} />}
        {g.text && <div className="txt">{g.text}</div>}
        <div className="by">— {g.fromName || from?.name}</div>
      </div>
    </div>
  );
}

function MediaView({ url, kind, muted }: { url: string; kind?: string; muted?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="small">(This media file could not be played on this device. The message continues below.)</div>;
  if (kind === 'video') return <video src={url} controls playsInline muted={muted} onError={() => setFailed(true)} />;
  if (kind === 'audio') return <audio src={url} controls onError={() => setFailed(true)} />;
  return (
    <div className="media">
      <img src={url} alt="" onError={() => setFailed(true)} />
    </div>
  );
}

function Reasons({ reasons, reducedMotion }: { reasons: string[]; reducedMotion: boolean }) {
  const [shown, setShown] = useState(reducedMotion ? reasons.length : 1);
  useEffect(() => {
    if (shown >= reasons.length) return;
    const t = setTimeout(() => setShown((s) => s + 1), 1400);
    return () => clearTimeout(t);
  }, [shown, reasons.length]);
  const cols = reasons.length > 11 ? 2 : 1;
  return (
    <>
      <h2 className="big-msg" style={{ fontSize: '3.4cqw', marginBottom: '1.6cqw' }}>
        {reasons.length} reasons we love you
      </h2>
      <ol style={{ columns: cols, textAlign: 'left', fontSize: cols === 2 ? '1.55cqw' : '2cqw', maxWidth: '84cqw', lineHeight: 1.45, margin: 0 }}>
        {reasons.slice(0, shown).map((r, k) => (
          <li key={k} style={{ breakInside: 'avoid', animation: 'pop-in .4s both' }}>
            {r}
          </li>
        ))}
      </ol>
      {shown < reasons.length && (
        <button className="p-btn small" onClick={() => setShown(reasons.length)}>
          Show all
        </button>
      )}
    </>
  );
}

function Confetti() {
  const items = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 9) * 0.45,
        dur: 4 + (i % 5),
        e: ['🎉', '✨', '🎈', '💛', '🎊', '⭐'][i % 6],
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden>
      {items.map((c, i) => (
        <span key={i} style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }}>
          {c.e}
        </span>
      ))}
    </div>
  );
}
