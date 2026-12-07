import { describe, expect, it } from 'vitest';
import { SHAPES, emptyBoard, fits, fitsAnywhere, place, pointsFor } from '../../frontend/src/player/YarnGrid.tsx';

describe('ARC-02 Yarn Grid rules', () => {
  it('places shapes, rejects overlaps and out-of-bounds', () => {
    const b = emptyBoard();
    const bar5 = SHAPES[7];
    expect(fits(b, bar5, 0, 3)).toBe(true);
    expect(fits(b, bar5, 0, 4)).toBe(false);
    const { board } = place(b, bar5, 0, 0, 'red');
    expect(fits(board, [[0, 0]], 0, 2)).toBe(false);
  });
  it('clears full rows and columns together and scores combos', () => {
    let b = emptyBoard();
    for (let j = 0; j < 7; j++) b = place(b, [[0, 0]], 0, j, 'x').board;
    for (let i = 1; i < 8; i++) b = place(b, [[0, 0]], i, 7, 'x').board;
    const r = place(b, [[0, 0]], 0, 7, 'x');
    expect(r.lines).toBe(2);
    expect(r.cleared).toHaveLength(15);
    expect(r.board.flat().every((c) => c === null)).toBe(true);
    expect(pointsFor(1, 2, 3)).toBe(1 + 10 * 2 * 2 * 3);
    expect(pointsFor(4, 0, 5)).toBe(4);
  });
  it('detects when a shape fits nowhere', () => {
    const full: (string | null)[][] = emptyBoard().map((row) => row.map(() => 'x'));
    full[0][0] = null;
    expect(fitsAnywhere(full, [[0, 0]])).toBe(true);
    expect(fitsAnywhere(full, SHAPES[1])).toBe(false);
  });
});
