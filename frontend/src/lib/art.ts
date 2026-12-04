import { placeholderPortraitSvg, placeholderSpriteSvg, svgToDataUrl } from '../../../shared/placeholder.ts';
import type { Character, Project } from '../../../shared/schema.ts';
import { assetUrl } from '../api/client.ts';

/** Portrait for UI: cartoon portrait → photo → generated placeholder. */
export function portraitUrl(project: Pick<Project, 'id'>, c: Character): string {
  const url = assetUrl(project.id);
  return url(c.assets.portrait) ?? url(c.assets.photo) ?? svgToDataUrl(placeholderPortraitSvg(c));
}

/** Full-body figure (VIS-HERO): uploaded in-game sprite, else the cartoon body with the portrait/photo as the head. */
export function fullBody(project: Pick<Project, 'id'>, c: Character): { sprite: string } | { body: string; head: string | null } {
  const url = assetUrl(project.id);
  const sprite = url(c.assets.sprite);
  if (sprite) return { sprite };
  return { body: svgToDataUrl(placeholderSpriteSvg(c)), head: url(c.assets.portrait) ?? url(c.assets.photo) };
}

export function placeholderPortrait(c: Character): string {
  return svgToDataUrl(placeholderPortraitSvg(c));
}

export function charById(p: Project, id: string | null | undefined) {
  return id ? p.characters.find((c) => c.id === id) : undefined;
}
