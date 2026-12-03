// The last few seconds of the wave, a row for each moment, as the picture's texture holds them
import { WAVE_POINTS } from './wave.ts';

export const HISTORY_ROWS = 64;
const ROWS_PER_SECOND = 20;

// A height and a brightness for each point
export const ROW_LENGTH = WAVE_POINTS * 2;

export function wakeHistory(drawRow: (row: Float32Array) => void) {
  const data = new Float32Array(ROW_LENGTH * HISTORY_ROWS);
  const now = new Float32Array(ROW_LENGTH);
  const rowAt = (index: number) => data.subarray(index * ROW_LENGTH, (index + 1) * ROW_LENGTH);
  let head = 0;
  let part = 0;
  let rowsSinceChange = HISTORY_ROWS;

  drawRow(now);
  for (let i = 0; i < HISTORY_ROWS; i++) rowAt(i).set(now);

  return {
    data,
    // The newest row, which follows the sound until the next begins
    head: () => head,
    // How much of its time has passed
    part: () => part,
    // False when nothing moved: every row is already the sound as it is
    advance: (seconds: number) => {
      drawRow(now);
      const newest = rowAt(head);
      if (now.some((value, i) => value !== newest[i])) rowsSinceChange = 0;
      if (rowsSinceChange >= HISTORY_ROWS) return false;

      for (part += seconds * ROWS_PER_SECOND; part >= 1; part--) {
        head = (head + 1) % HISTORY_ROWS;
        rowAt(head).set(now);
        rowsSinceChange++;
      }
      rowAt(head).set(now);
      return true;
    },
  };
}
