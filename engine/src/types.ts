import type { Character, Project, World } from '../../shared/schema.ts';

/** Everything the engine needs to run one challenge. The engine never fetches project data itself. */
export type WorldRunConfig = {
  project: Project;
  world: World;
  /** Resolve an asset ID to a URL the browser can load (or null if missing). */
  assetUrl: (assetId: string | null | undefined) => string | null;
  reducedMotion: boolean;
  muted: boolean;
  dashEnabled: boolean;
  /** Present the tutorial hints (prologue). */
  tutorial?: boolean;
  /** Automated QA only: steer through the real mechanic (enabled by the ?qa=1 URL flag). */
  qaAutopilot?: boolean;
  callbacks: EngineCallbacks;
};

export type EngineCallbacks = {
  onProgress: (done: number, target: number) => void;
  onComplete: () => void;
  onToast: (text: string) => void;
  onReady?: () => void;
};

export type EngineHandle = {
  pause(): void;
  resume(): void;
  retry(): void;
  destroy(): void;
  setMuted(m: boolean): void;
  /** Virtual (touch) input: direction in -1..1 and action/dash buttons. */
  setVirtualInput(input: { x: number; y: number; action?: boolean; dash?: boolean }): void;
};

export type CharacterRef = Pick<Character, 'id' | 'name' | 'species' | 'color' | 'isHero' | 'assets'>;

export const VIEW = { width: 960, height: 540, top: 150, bottom: 515, left: 30, right: 930 } as const;
