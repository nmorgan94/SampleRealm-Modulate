// One cycle of the oscillators together, after the filter: the shape the wake is made of
import { filterGain } from '../filterResponse.ts';
import { generateWavetable, perWaveform } from '../waveforms.ts';

export const WAVE_POINTS = 256;

// Few enough that a saw's edge doesn't ring
const HARMONICS = 36;
// The note the filter is heard on
const NOTE_HZ = 110;
const SAMPLE_RATE = 48000;
// A resonant peak would leave the picture
const MAX_FILTER_GAIN = 1.5;
const MAX_HEIGHT = 1.3;
// Oscillators quieter than this together look it
const FULL_GAIN = 0.8;

export interface WaveSound {
  // Only those switched on
  oscillators: { a: number; b: number; morph: number; gain: number }[];
  // Null while it's off
  filter: { mode: number; slope: number; cutoff: number; resonance: number } | null;
}

const COS = Float64Array.from({ length: WAVE_POINTS }, (_, i) => Math.cos((2 * Math.PI * i) / WAVE_POINTS));
const sinAt = (i: number) => COS[(i + (WAVE_POINTS * 3) / 4) % WAVE_POINTS]!;

// A cosine then a sine part for each harmonic
const harmonics = perWaveform((waveform) => {
  const samples = generateWavetable(waveform, WAVE_POINTS);
  const parts = new Float64Array(HARMONICS * 2);
  for (let h = 0; h < HARMONICS; h++)
    for (let i = 0; i < WAVE_POINTS; i++) {
      const turn = ((h + 1) * i) % WAVE_POINTS;
      parts[h * 2]! += (samples[i]! * COS[turn]! * 2) / WAVE_POINTS;
      parts[h * 2 + 1]! += (samples[i]! * sinAt(turn) * 2) / WAVE_POINTS;
    }
  return parts;
});

// About -1 to 1
export function waveOf({ oscillators, filter }: WaveSound): Float64Array {
  const total = Math.max(
    FULL_GAIN,
    oscillators.reduce((sum, { gain }) => sum + gain, 0)
  );
  const mixed = new Float64Array(HARMONICS * 2);

  for (const { a, b, morph, gain } of oscillators) {
    const [from, to] = [harmonics(a), harmonics(b)];
    for (let n = 0; n < mixed.length; n++) mixed[n]! += (gain / total) * (from[n]! + morph * (to[n]! - from[n]!));
  }

  if (filter) {
    const gainAt = filterGain(filter.mode, filter.slope, filter.cutoff, filter.resonance, SAMPLE_RATE);
    for (let h = 0; h < HARMONICS; h++) {
      const gain = Math.min(MAX_FILTER_GAIN, gainAt((h + 1) * NOTE_HZ));
      mixed[h * 2]! *= gain;
      mixed[h * 2 + 1]! *= gain;
    }
  }

  return Float64Array.from({ length: WAVE_POINTS }, (_, i) => {
    let height = 0;
    for (let h = 0; h < HARMONICS; h++) {
      const turn = ((h + 1) * i) % WAVE_POINTS;
      height += mixed[h * 2]! * COS[turn]! + mixed[h * 2 + 1]! * sinAt(turn);
    }
    return Math.min(MAX_HEIGHT, Math.max(-MAX_HEIGHT, height));
  });
}
