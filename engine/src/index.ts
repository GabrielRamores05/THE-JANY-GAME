/** Public engine API: start one world/challenge inside a DOM container. */
import Phaser from 'phaser';
import { WorldScene } from './WorldScene.ts';
import { setSfxMuted } from './sfx.ts';
import { RENDER_SCALE, VIEW, type EngineHandle, type WorldRunConfig } from './types.ts';

export type { EngineHandle, WorldRunConfig, EngineCallbacks } from './types.ts';
export { sfx, setSfxMuted } from './sfx.ts';

export function startWorld(container: HTMLElement, cfg: WorldRunConfig): EngineHandle {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    width: VIEW.width * RENDER_SCALE,
    height: VIEW.height * RENDER_SCALE,
    backgroundColor: '#BDE3FF',
    transparent: false,
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true },
    banner: false,
    scene: [],
  });
  game.scene.add('world', WorldScene, true, cfg);
  const scene = () => game.scene.getScene('world') as WorldScene | null;
  let destroyed = false;
  return {
    pause() {
      if (!destroyed) game.scene.pause('world');
    },
    resume() {
      if (!destroyed) game.scene.resume('world');
    },
    retry() {
      if (destroyed) return;
      // every retry is a NEW arrangement (different random layout / selection), never the same puzzle again
      cfg.attempt = (cfg.attempt ?? 1) + 1;
      game.scene.getScene('world')?.scene.restart(cfg);
    },
    destroy() {
      destroyed = true;
      game.destroy(true);
    },
    setMuted(m) {
      cfg.muted = m;
      setSfxMuted(m);
    },
    setVirtualInput(v) {
      const s = scene();
      if (s) s.virtual = { x: v.x, y: v.y, action: !!v.action, dash: !!v.dash };
    },
  };
}
