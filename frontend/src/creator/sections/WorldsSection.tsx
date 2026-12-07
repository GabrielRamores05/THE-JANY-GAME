import { useState } from 'react';
import { MECHANICS, type MechanicConfig, type MechanicId, type Token, type World } from '../../../../shared/schema.ts';
import { MECHANIC_INFO, defaultMechanicConfig, newWorld } from '../../../../shared/templates.ts';
import { orderedWorlds } from '../../../../shared/validate.ts';
import { api, assetUrl } from '../../api/client.ts';
import { AssetPicker, CharacterChips, Field, Modal, Text, uniqueId, useDraft } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Worlds & challenges (FR-011..FR-016, UI-07 GDevelop pattern): world cards, mechanic picker, config editors. */
export function WorldsSection({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const worlds = orderedWorlds(project);
  const [selId, setSelId] = useState<string | null>(worlds[0]?.id ?? null);
  const sel = project.worlds.find((w) => w.id === selId) ?? null;
  const [d, setD] = useDraft<World | null>(sel, `${selId}:${project.revision}`);
  const [confirmDel, setConfirmDel] = useState(false);
  const dirty = d && sel && JSON.stringify(d) !== JSON.stringify(sel);
  const cfg = d?.challenge.config;
  const setCfg = (c: MechanicConfig) => d && setD({ ...d, challenge: { ...d.challenge, config: c } });
  const url = assetUrl(project.id);

  const move = (id: string, dir: -1 | 1) => {
    const ids = worlds.map((w) => w.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    ctx.save((p) => api.reorderWorlds(p, ids));
  };
  const add = async () => {
    const id = uniqueId(`world-${worlds.length + 1}`, project.worlds.map((w) => w.id));
    const w = newWorld(id, worlds.length + 1);
    if (await ctx.save((p) => api.saveEntity(p, 'worlds', w))) setSelId(id);
  };

  return (
    <>
      <h2 className="page-title">Worlds & challenges</h2>
      <p className="page-sub">Each world is a chapter with its own look, cast and challenge. Order matters: worlds unlock one after another.</p>
      <div className="world-cards">
        {worlds.map((w, i) => (
          <div key={w.id} className={`world-card ${w.id === selId ? 'active' : ''}`} onClick={() => setSelId(w.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSelId(w.id)}>
            <div className="thumb" style={w.backgroundAssetId ? { backgroundImage: `url(${url(w.backgroundAssetId)})` } : { background: `linear-gradient(${w.theme.sky}, ${w.theme.ground})` }}>
              {!w.backgroundAssetId && (w.theme.decor.slice(0, 3).join(' ') || MECHANIC_INFO[w.challenge.config.mechanic].icon)}
            </div>
            <div className="body">
              <div className="num">
                World {i + 1} · {MECHANIC_INFO[w.challenge.config.mechanic].label}
              </div>
              <b>{w.title}</b>
              <div className="row" style={{ marginTop: 6 }}>
                <button className="btn small ghost" onClick={(e) => (e.stopPropagation(), move(w.id, -1))} disabled={i === 0} aria-label="Move earlier" title="Move this world one place earlier">
                  ← Earlier
                </button>
                <button className="btn small ghost" onClick={(e) => (e.stopPropagation(), move(w.id, 1))} disabled={i === worlds.length - 1} aria-label="Move later" title="Move this world one place later">
                  Later →
                </button>
                {w.challenge.rewardId ? <span className="pill ok" title="Finishing this world gives a key">🔑 key</span> : <span className="pill warn">no reward</span>}
              </div>
            </div>
          </div>
        ))}
        <button className="world-card" onClick={add} style={{ display: 'grid', placeItems: 'center', minHeight: 160, fontWeight: 700 }}>
          + Add world
        </button>
      </div>

      {d && sel && cfg && (
        <>
          <div className="grid cols-2">
            <div className="card">
              <h3>World</h3>
              <Field label="Title">
                <Text value={d.title} onChange={(v) => setD({ ...d, title: v })} maxLength={80} />
              </Field>
              <Field label="Subtitle / theme">
                <Text value={d.subtitle} onChange={(v) => setD({ ...d, subtitle: v })} maxLength={120} />
              </Field>
              <Field label="Inspired by (from About the birthday person)" hint="Which part of the birthday person's story inspired this world.">
                <Text value={d.dnaLink} onChange={(v) => setD({ ...d, dnaLink: v })} maxLength={200} />
              </Field>
              <div className="grid cols-3">
                <Field label="Sky">
                  <input type="color" value={d.theme.sky} onChange={(e) => setD({ ...d, theme: { ...d.theme, sky: e.target.value.toUpperCase() } })} style={{ height: 40, width: '100%' }} />
                </Field>
                <Field label="Ground">
                  <input type="color" value={d.theme.ground} onChange={(e) => setD({ ...d, theme: { ...d.theme, ground: e.target.value.toUpperCase() } })} style={{ height: 40, width: '100%' }} />
                </Field>
                <Field label="Accent">
                  <input type="color" value={d.theme.accent} onChange={(e) => setD({ ...d, theme: { ...d.theme, accent: e.target.value.toUpperCase() } })} style={{ height: 40, width: '100%' }} />
                </Field>
              </div>
              <Field label="Scenery (drawn behind the play area; an uploaded background replaces it)">
                <select value={d.theme.scene} onChange={(e) => setD({ ...d, theme: { ...d.theme, scene: e.target.value as typeof d.theme.scene } })}>
                  <option value="meadow">🌳 Meadow / park</option>
                  <option value="house">🏠 Inside a house</option>
                  <option value="village">🏘️ Village</option>
                  <option value="farm">🚜 Farm</option>
                  <option value="market">🎪 Market / festival</option>
                  <option value="city">🏙️ City</option>
                </select>
              </Field>
              <Field label="Scenery (emoji, separated by spaces)" hint="Placeholder decorations drawn when there is no background image.">
                <input value={d.theme.decor.join(' ')} onChange={(e) => setD({ ...d, theme: { ...d.theme, decor: e.target.value.split(/\s+/).filter(Boolean).slice(0, 12) } })} />
              </Field>
            </div>
            <div className="card">
              <h3>Look & sound</h3>
              <Field label="Background image (optional)">
                <AssetPicker project={project} kind="image" value={d.backgroundAssetId} onChange={(v) => setD({ ...d, backgroundAssetId: v })} upload={(f) => ctx.upload(f)} label="image" />
              </Field>
              <Field label="Music (optional; plays only when sound is on)">
                <AssetPicker project={project} kind="audio" value={d.musicAssetId} onChange={(v) => setD({ ...d, musicAssetId: v })} upload={(f) => ctx.upload(f)} label="audio" />
              </Field>
            </div>
          </div>

          <div className="card">
            <h3>Cast in this world</h3>
            <p className="small muted">Characters standing in the world. The hero can walk up and press Space to hear their line (fiction).</p>
            <CharacterChips
              project={project}
              selected={d.cast.map((c) => c.characterId)}
              filter={(c) => !c.isHero}
              onToggle={(id) => setD({ ...d, cast: d.cast.some((c) => c.characterId === id) ? d.cast.filter((c) => c.characterId !== id) : [...d.cast, { characterId: id, line: '' }] })}
            />
            {d.cast.map((m, i) => (
              <div className="row" key={m.characterId} style={{ marginTop: 8 }}>
                <b style={{ width: 140 }}>{project.characters.find((c) => c.id === m.characterId)?.name ?? m.characterId}</b>
                <input style={{ flex: 1 }} value={m.line} maxLength={300} placeholder="What they say when the hero talks to them" onChange={(e) => setD({ ...d, cast: d.cast.map((x, k) => (k === i ? { ...x, line: e.target.value } : x)) })} />
              </div>
            ))}
          </div>

          <div className="card">
            <h3>Challenge</h3>
            <div className="grid cols-2">
              <Field label="Challenge title">
                <Text value={d.challenge.title} onChange={(v) => setD({ ...d, challenge: { ...d.challenge, title: v } })} maxLength={80} />
              </Field>
              <Field label="Reward earned">
                <select value={d.challenge.rewardId ?? ''} onChange={(e) => setD({ ...d, challenge: { ...d.challenge, rewardId: e.target.value || null } })}>
                  <option value="">— none —</option>
                  {project.rewards.map((r) => (
                    <option key={r.id} value={r.id}>
                      🔑 {r.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Objective shown to the player">
              <Text value={d.challenge.objective} onChange={(v) => setD({ ...d, challenge: { ...d.challenge, objective: v } })} maxLength={300} />
            </Field>
            <div className="label" style={{ marginBottom: 6 }}>
              Gameplay type
            </div>
            <div className="mech-picker">
              {MECHANICS.filter((m) => m !== 'dialogue').map((m) => (
                <button
                  key={m}
                  className={`mech ${cfg.mechanic === m ? 'active' : ''}`}
                  title={MECHANIC_INFO[m].description}
                  onClick={() => cfg.mechanic !== m && setCfg(defaultMechanicConfig(m as MechanicId))}
                >
                  <span className="emoji">{MECHANIC_INFO[m].icon}</span>
                  {MECHANIC_INFO[m].label}
                </button>
              ))}
            </div>
            <p className="small muted">{MECHANIC_INFO[cfg.mechanic].description}</p>
            <MechanicEditor ctx={ctx} cfg={cfg} onChange={setCfg} />
            <RiskEditor value={d.challenge.risk} mechanic={cfg.mechanic} onChange={(risk) => setD({ ...d, challenge: { ...d.challenge, risk } })} />
          </div>

          <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
            <div className="row">
              <button className="btn small ghost" onClick={() => setConfirmDel(true)}>
                Delete world…
              </button>
              <a className="btn small" href={`#/preview/${project.id}/world/${sel.id}`} title={dirty ? 'Save first — the test uses the saved version' : 'Play this world now in Preview (test progress only)'}>
                ▶ Test this world{dirty ? ' (save first)' : ''}
              </a>
            </div>
            <div className="row">
              <button className="btn ghost" disabled={!dirty} onClick={() => setD(sel)}>
                Undo
              </button>
              <button className="btn gold" disabled={!dirty} onClick={() => ctx.save((p) => api.saveEntity(p, 'worlds', d))}>
                Save world
              </button>
            </div>
          </div>
        </>
      )}
      {confirmDel && sel && (
        <Modal title={`Delete “${sel.title}”?`} onClose={() => setConfirmDel(false)}>
          <p>Its challenge is deleted too. Scenes that play in this world must be moved or deleted first.</p>
          <div className="row end">
            <button className="btn ghost" onClick={() => setConfirmDel(false)}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                setConfirmDel(false);
                if (await ctx.save((p) => api.deleteEntity(p, 'worlds', sel.id))) setSelId(null);
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function TokenList<T extends Token>({ items, onChange, make, min = 1, max = 40, extra }: { items: T[]; onChange: (t: T[]) => void; make: (i: number) => T; min?: number; max?: number; extra?: (t: T, set: (p: Partial<T>) => void) => React.ReactNode }) {
  const set = (i: number, p: Partial<T>) => onChange(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <div>
      {items.map((t, i) => (
        <div key={i}>
          <div className="token-row">
            <input value={t.icon} maxLength={16} onChange={(e) => set(i, { icon: e.target.value } as Partial<T>)} aria-label="Icon" style={{ textAlign: 'center', fontSize: 20 }} />
            <input value={t.label} maxLength={60} onChange={(e) => set(i, { label: e.target.value } as Partial<T>)} aria-label="Label" />
            <code className="small muted">{t.id}</code>
            <button className="btn small ghost" disabled={items.length <= min} onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove">
              🗑
            </button>
          </div>
          {extra && extra(t, (p) => set(i, p))}
        </div>
      ))}
      <button className="btn small ghost" disabled={items.length >= max} onClick={() => onChange([...items, make(items.length)])}>
        + Add
      </button>
    </div>
  );
}

const freshId = (prefix: string, taken: string[]) => uniqueId(`${prefix}-${taken.length + 1}`, taken);

function MechanicEditor({ ctx, cfg, onChange }: { ctx: WorkspaceCtx; cfg: MechanicConfig; onChange: (c: MechanicConfig) => void }) {
  const { project } = ctx;
  switch (cfg.mechanic) {
    case 'collect': {
      const useZones = cfg.dropZones.length > 0;
      return (
        <div className="grid cols-2">
          <div>
            <div className="label">Items to collect</div>
            <TokenList
              items={cfg.items}
              onChange={(items) => onChange({ ...cfg, items, dropZones: useZones ? items.map((it, i) => cfg.dropZones[i] ?? { id: `${it.id}-spot`, label: `${it.label} spot`, icon: '⭕', assetId: null }) : [] })}
              make={() => ({ id: freshId('item', cfg.items.map((x) => x.id)), label: 'New item', icon: '⭐', assetId: null })}
            />
          </div>
          <div>
            <label className="check">
              <input
                type="checkbox"
                checked={useZones}
                onChange={(e) => onChange({ ...cfg, dropZones: e.target.checked ? cfg.items.map((it) => ({ id: `${it.id}-spot`, label: `${it.label} spot`, icon: '⭕', assetId: null })) : [] })}
              />
              Each item must be returned to its marked spot
            </label>
            {useZones && (
              <div style={{ marginTop: 8 }}>
                {cfg.dropZones.map((z, i) => (
                  <div className="token-row" key={z.id}>
                    <input value={z.icon} maxLength={16} onChange={(e) => onChange({ ...cfg, dropZones: cfg.dropZones.map((x, k) => (k === i ? { ...x, icon: e.target.value } : x)) })} style={{ textAlign: 'center', fontSize: 20 }} />
                    <input value={z.label} maxLength={60} onChange={(e) => onChange({ ...cfg, dropZones: cfg.dropZones.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
                    <span className="small muted">for {cfg.items[i]?.label}</span>
                    <span />
                  </div>
                ))}
              </div>
            )}
            <Wanderers ctx={ctx} value={cfg.wanderers} onChange={(w) => onChange({ ...cfg, wanderers: w })} />
            <Field label={`Items per try (empty = all ${cfg.items.length}). More items than this = new things each try.`}>
              <input
                type="number"
                min={1}
                max={cfg.items.length}
                value={cfg.itemsPerRound ?? ''}
                aria-label="Items per try"
                onChange={(e) => onChange({ ...cfg, itemsPerRound: e.target.value ? Math.max(1, Math.min(cfg.items.length, Math.round(Number(e.target.value)))) : null })}
              />
            </Field>
            {cfg.dropZones.length > 0 && (
              <label className="check">
                <input type="checkbox" checked={cfg.solidSpots} onChange={(e) => onChange({ ...cfg, solidSpots: e.target.checked })} /> Spots are solid furniture (walk up to them; can't walk over them)
              </label>
            )}
          </div>
        </div>
      );
    }
    case 'rescue':
      return (
        <>
          <div className="label">Characters to rescue (each counts once)</div>
          <CharacterChips project={project} selected={cfg.characterIds} filter={(c) => !c.isHero} onToggle={(id) => onChange({ ...cfg, characterIds: cfg.characterIds.includes(id) ? cfg.characterIds.filter((x) => x !== id) : [...cfg.characterIds, id] })} />
          <p className="small muted">{cfg.characterIds.length} selected.</p>
          <label className="check" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={!!cfg.hazard} onChange={(e) => onChange({ ...cfg, hazard: e.target.checked ? { kind: 'river', drift: 1 } : null })} /> In danger: they drift toward a river or cliff (rescue the closest ones first!)
          </label>
          {cfg.hazard && (
            <div className="grid cols-2" style={{ marginTop: 8 }}>
              <Field label="Danger">
                <select value={cfg.hazard.kind} onChange={(e) => onChange({ ...cfg, hazard: { ...cfg.hazard!, kind: e.target.value as 'river' | 'cliff' } })}>
                  <option value="river">🌊 River</option>
                  <option value="cliff">⛰️ Cliff edge</option>
                </select>
              </Field>
              <Field label={`Drift speed: ${cfg.hazard.drift.toFixed(1)}× (higher = harder)`}>
                <input type="range" min={0.2} max={3} step={0.1} value={cfg.hazard.drift} onChange={(e) => onChange({ ...cfg, hazard: { ...cfg.hazard!, drift: Number(e.target.value) } })} />
              </Field>
            </div>
          )}
        </>
      );
    case 'catch':
      return (
        <div className="grid cols-2">
          <div>
            <div className="label">Falling items (any of these count)</div>
            <TokenList items={cfg.items} max={20} onChange={(items) => onChange({ ...cfg, items })} make={() => ({ id: freshId('treat', cfg.items.map((x) => x.id)), label: 'Treat', icon: '🍪', assetId: null })} />
          </div>
          <div>
            <Field label="How many to catch">
              <input type="number" min={1} max={50} value={cfg.target} onChange={(e) => onChange({ ...cfg, target: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })} />
            </Field>
            <Field label="Fall speed" hint="1 = gentle. Missed items simply fall again — no failure.">
              <input type="range" min={0.3} max={3} step={0.1} value={cfg.speed} onChange={(e) => onChange({ ...cfg, speed: Number(e.target.value) })} />
              <span className="small">{cfg.speed.toFixed(1)}×</span>
            </Field>
          </div>
        </div>
      );
    case 'match':
      return (
        <>
          <div className="grid cols-2">
            <Field label="Left column title">
              <input value={cfg.leftTitle} maxLength={40} onChange={(e) => onChange({ ...cfg, leftTitle: e.target.value })} />
            </Field>
            <Field label="Right column title">
              <input value={cfg.rightTitle} maxLength={40} onChange={(e) => onChange({ ...cfg, rightTitle: e.target.value })} />
            </Field>
          </div>
          {cfg.pairs.map((pr, i) => {
            const setPair = (p: Partial<typeof pr>) => onChange({ ...cfg, pairs: cfg.pairs.map((x, k) => (k === i ? { ...x, ...p } : x)) });
            return (
              <div className="row" key={pr.id} style={{ marginBottom: 6 }}>
                <input value={pr.left.icon} maxLength={16} style={{ width: 60, textAlign: 'center' }} onChange={(e) => setPair({ left: { ...pr.left, icon: e.target.value } })} />
                <input value={pr.left.label} maxLength={60} style={{ flex: 1 }} onChange={(e) => setPair({ left: { ...pr.left, label: e.target.value } })} />
                <span>↔</span>
                <input value={pr.right.icon} maxLength={16} style={{ width: 60, textAlign: 'center' }} onChange={(e) => setPair({ right: { ...pr.right, icon: e.target.value } })} />
                <input value={pr.right.label} maxLength={60} style={{ flex: 1 }} onChange={(e) => setPair({ right: { ...pr.right, label: e.target.value } })} />
                <button className="btn small ghost" disabled={cfg.pairs.length <= 1} onClick={() => onChange({ ...cfg, pairs: cfg.pairs.filter((_, k) => k !== i) })}>
                  🗑
                </button>
              </div>
            );
          })}
          <button
            className="btn small ghost"
            disabled={cfg.pairs.length >= 8}
            onClick={() => {
              const id = freshId('pair', cfg.pairs.map((p) => p.id));
              onChange({ ...cfg, pairs: [...cfg.pairs, { id, left: { id: `${id}-l`, label: 'Card', icon: '🔷', assetId: null }, right: { id: `${id}-r`, label: 'Match', icon: '🔶', assetId: null } }] });
            }}
          >
            + Add pair
          </button>
        </>
      );
    case 'order':
      return (
        <>
          <div className="label">Steps, in the correct order (shuffled for the player)</div>
          <TokenList
            items={cfg.steps}
            min={2}
            max={8}
            onChange={(steps) => onChange({ ...cfg, steps })}
            make={(i) => ({ id: freshId('step', cfg.steps.map((x) => x.id)), label: `Step ${i + 1}`, icon: '⭐', assetId: null, description: '' })}
            extra={(t, set) => <input style={{ margin: '0 0 10px 78px', width: 'calc(100% - 78px)' }} placeholder="Short description (optional)" value={t.description} maxLength={200} onChange={(e) => set({ description: e.target.value })} />}
          />
        </>
      );
    case 'dialogue':
      return <p className="muted">This world completes when its intro scene finishes.</p>;
  }
}

type WanderersValue = { characterIds: string[]; mischief: boolean; hide: boolean };
function Wanderers({ ctx, value, onChange }: { ctx: WorkspaceCtx; value: WanderersValue | null; onChange: (v: WanderersValue | null) => void }) {
  return (
    <div style={{ marginTop: 14 }}>
      <label className="check">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked ? { characterIds: [], mischief: false, hide: false } : null)} /> Characters wander around this world
      </label>
      {value && (
        <div style={{ marginTop: 8 }}>
          <CharacterChips project={ctx.project} selected={value.characterIds} filter={(c) => !c.isHero} onToggle={(id) => onChange({ ...value, characterIds: value.characterIds.includes(id) ? value.characterIds.filter((x) => x !== id) : [...value.characterIds, id] })} />
          <label className="check" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={value.mischief} onChange={(e) => onChange({ ...value, mischief: e.target.checked })} /> Mischief: they kick items away
          </label>
          <label className="check" style={{ marginTop: 4 }}>
            <input type="checkbox" checked={value.hide} onChange={(e) => onChange({ ...value, hide: e.target.checked })} /> Hide-and-seek: they hide items (nearly invisible until you get close)
          </label>
        </div>
      )}
    </div>
  );
}

/** FIX-04: risk for any challenge — a clock and/or hearts. Failing restarts the stage with a new arrangement. */
function RiskEditor({ value, mechanic, onChange }: { value: { timeLimitSec: number | null; lives: number | null }; mechanic: MechanicId; onChange: (v: { timeLimitSec: number | null; lives: number | null }) => void }) {
  const loses: Record<MechanicId, string> = {
    collect: 'no heart rule (use the clock)',
    rescue: 'a heart when someone falls into the river/cliff',
    catch: 'a heart for every missed item',
    match: 'a heart for every wrong pair',
    order: 'a heart for every wrong step',
    dialogue: 'no heart rule (use the clock)',
  };
  return (
    <div className="card" style={{ marginTop: 14, borderLeft: '6px solid #b3261e' }}>
      <b>⚠️ Risk — if the player fails, this stage starts over with a new arrangement</b>
      <div className="grid cols-2" style={{ marginTop: 8 }}>
        <Field label="⏱ Time limit in seconds (empty = no clock)">
          <input
            type="number"
            min={5}
            max={900}
            value={value.timeLimitSec ?? ''}
            aria-label="Time limit in seconds"
            onChange={(e) => onChange({ ...value, timeLimitSec: e.target.value ? Math.max(5, Math.min(900, Math.round(Number(e.target.value)))) : null })}
          />
        </Field>
        <Field label={`❤️ Hearts (empty = none) — loses ${loses[mechanic]}`}>
          <input
            type="number"
            min={1}
            max={9}
            value={value.lives ?? ''}
            aria-label="Hearts"
            onChange={(e) => onChange({ ...value, lives: e.target.value ? Math.max(1, Math.min(9, Math.round(Number(e.target.value)))) : null })}
          />
        </Field>
      </div>
    </div>
  );
}
