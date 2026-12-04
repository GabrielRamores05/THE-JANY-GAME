import { useEffect, useState } from 'react';
import type { Project } from '../../../../shared/schema.ts';
import { api } from '../../api/client.ts';
import { AssetPicker, CharacterSelect, Field, Text } from '../../components/ui.tsx';
import type { WorkspaceCtx } from '../Workspace.tsx';

/** Project title/edition and game-wide settings: hero, messenger, abilities, prologue, title media. */
export function GameSettings({ ctx }: { ctx: WorkspaceCtx }) {
  const { project } = ctx;
  const [d, setD] = useState<Project>(project);
  useEffect(() => setD(project), [project.revision]);
  const set = (patch: Partial<Project>) => setD({ ...d, ...patch });
  const setS = (patch: Partial<Project['settings']>) => setD({ ...d, settings: { ...d.settings, ...patch } });
  const dirty = JSON.stringify([d.title, d.subtitle, d.edition, d.tagline, d.status, d.settings]) !== JSON.stringify([project.title, project.subtitle, project.edition, project.tagline, project.status, project.settings]);

  return (
    <>
      <h2 className="page-title">Game Settings</h2>
      <p className="page-sub">The name on the title screen, the hero, and game-wide options.</p>
      <div className="grid cols-2">
        <div className="card">
          <Field label="Game title">
            <Text value={d.title} onChange={(v) => set({ title: v })} maxLength={120} />
          </Field>
          <Field label="Edition badge" hint="Shown as a gold badge, e.g. “LEVEL 22”.">
            <Text value={d.edition} onChange={(v) => set({ edition: v })} maxLength={60} />
          </Field>
          <Field label="Subtitle">
            <Text value={d.subtitle} onChange={(v) => set({ subtitle: v })} maxLength={160} />
          </Field>
          <Field label="Tagline">
            <Text value={d.tagline} onChange={(v) => set({ tagline: v })} maxLength={200} />
          </Field>
          <Field label="Status" hint="Mark as approved once the owner has reviewed the content.">
            <select value={d.status} onChange={(e) => set({ status: e.target.value as Project['status'] })}>
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
            </select>
          </Field>
        </div>
        <div className="card">
          <Field label="Hero (main character)" hint="The character the player controls.">
            <CharacterSelect project={project} value={d.settings.heroCharacterId} onChange={(v) => setS({ heroCharacterId: v })} allowNone={false} />
          </Field>
          <Field label="Prologue messenger" hint="Delivers the opening message and appears in the practice area. Choose any existing character.">
            <CharacterSelect project={project} value={d.settings.messengerCharacterId} onChange={(v) => setS({ messengerCharacterId: v })} allowNone="— none —" />
          </Field>
          <label className="check">
            <input type="checkbox" checked={d.settings.prologue.enabled} onChange={(e) => setS({ prologue: { ...d.settings.prologue, enabled: e.target.checked } })} /> Play the prologue & practice area first
          </label>
          <div className="grid cols-2" style={{ marginTop: 10 }}>
            <Field label="Practice item name">
              <Text value={d.settings.prologue.practiceItem.label} onChange={(v) => setS({ prologue: { ...d.settings.prologue, practiceItem: { ...d.settings.prologue.practiceItem, label: v } } })} />
            </Field>
            <Field label="Practice item icon (emoji)">
              <Text value={d.settings.prologue.practiceItem.icon} onChange={(v) => setS({ prologue: { ...d.settings.prologue, practiceItem: { ...d.settings.prologue.practiceItem, icon: v } } })} maxLength={16} />
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={d.settings.abilities.dash} onChange={(e) => setS({ abilities: { dash: e.target.checked } })} /> Dash ability (optional; never required to finish)
          </label>
        </div>
      </div>
      <div className="card">
        <h3>Title screen media</h3>
        <div className="grid cols-2">
          <Field label="Background image (also used in the practice area)">
            <AssetPicker project={project} kind="image" value={d.settings.titleBackgroundAssetId} onChange={(v) => setS({ titleBackgroundAssetId: v })} upload={(f) => ctx.upload(f)} label="image" />
          </Field>
          <Field label="Title / map music (plays only when sound is on)">
            <AssetPicker project={project} kind="audio" value={d.settings.titleMusicAssetId} onChange={(v) => setS({ titleMusicAssetId: v })} upload={(f) => ctx.upload(f)} label="audio" />
          </Field>
        </div>
      </div>
      <div className="row end" style={{ marginTop: 16 }}>
        <button className="btn ghost" disabled={!dirty} onClick={() => setD(project)}>
          Undo changes
        </button>
        <button className="btn gold" disabled={!dirty} onClick={() => ctx.save((p) => api.saveMeta(p, { title: d.title, subtitle: d.subtitle, edition: d.edition, tagline: d.tagline, status: d.status, settings: d.settings }))}>
          Save settings
        </button>
      </div>
    </>
  );
}
