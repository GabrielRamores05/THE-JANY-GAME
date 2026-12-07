import { describe, expect, it } from 'vitest';
import { slide, slideRow, canMove, emptyGrid } from '../../frontend/src/player/arcade/GardenMerge.tsx';
import { dropOnto } from '../../frontend/src/player/arcade/ShopStack.tsx';
import { fallSpeed, spawnEvery } from '../../frontend/src/player/arcade/FoodRush.tsx';
import { BINS } from '../../frontend/src/player/arcade/TidyUp.tsx';

describe('ARC-04 Garden Merge rules', () => {
  it('merges pairs once per move, left to right', () => {
    expect(slideRow([1, 1, 1, 1])).toMatchObject({ row: [2, 2, 0, 0], gained: 8 });
    expect(slideRow([0, 2, 0, 2])).toMatchObject({ row: [3, 0, 0, 0], gained: 8 });
    expect(slideRow([1, 2, 3, 4])).toMatchObject({ row: [1, 2, 3, 4], gained: 0 });
  });
  it('slides in all four directions and detects the end', () => {
    const g = emptyGrid();
    g[0][0] = 1;
    g[3][0] = 1;
    expect(slide(g, 'down').grid[3][0]).toBe(2);
    expect(slide(g, 'left').moved).toBe(false);
    const full = emptyGrid().map((row, i) => row.map((_, j) => ((i + j) % 2) + 1));
    expect(canMove(full)).toBe(false);
  });
});

describe('ARC-07 Shop Stack rules', () => {
  it('keeps the overlap, rewards perfect drops and detects a miss', () => {
    expect(dropOnto({ x: 100, w: 200 }, { x: 150, w: 200 })).toMatchObject({ x: 150, w: 150, perfect: false, cut: { x: 300, w: 50 } });
    expect(dropOnto({ x: 100, w: 200 }, { x: 104, w: 200 })).toMatchObject({ x: 100, w: 200, perfect: true });
    expect(dropOnto({ x: 100, w: 200 }, { x: 320, w: 200 })).toBeNull();
  });
});

describe('ARC-03/06 difficulty curves', () => {
  it('speed up with score but stay within limits', () => {
    expect(fallSpeed(0)).toBeLessThan(fallSpeed(50));
    expect(fallSpeed(1000)).toBe(640);
    expect(spawnEvery(1000)).toBe(0.36);
    expect(BINS.every((b) => b.items.length >= 3)).toBe(true);
  });
});
