import type { AudioTrack } from '../project/types';

const SAME_BEAT_MS = 60;

/** The beats in use, with those the user added or removed by hand. */
export type Beats = Pick<AudioTrack, 'beatsMs' | 'addedBeatsMs' | 'removedBeatsMs'>;

const isNear = (beats: readonly number[], timeMs: number): boolean =>
	beats.some((beat) => Math.abs(beat - timeMs) <= SAME_BEAT_MS);

const without = (beats: readonly number[], timeMs: number): readonly number[] =>
	beats.filter((beat) => Math.abs(beat - timeMs) > SAME_BEAT_MS);

const inOrder = (beats: readonly number[]): readonly number[] => beats.toSorted((a, b) => a - b);

/** Removes the beat at this time if there is one, otherwise adds it. */
export function toggleBeat(
	{ beatsMs, addedBeatsMs = [], removedBeatsMs = [] }: Beats,
	timeMs: number
): Beats {
	const added = without(addedBeatsMs, timeMs);
	const removed = without(removedBeatsMs, timeMs);
	return isNear(beatsMs, timeMs)
		? {
				beatsMs: without(beatsMs, timeMs),
				addedBeatsMs: added,
				removedBeatsMs: [...removed, timeMs]
			}
		: {
				beatsMs: inOrder([...beatsMs, timeMs]),
				addedBeatsMs: [...added, timeMs],
				removedBeatsMs: removed
			};
}

/** Newly detected beats, keeping what the user added and removed by hand. */
export function mergeBeats(
	detectedMs: readonly number[],
	{ addedBeatsMs = [], removedBeatsMs = [] }: Beats
): readonly number[] {
	const kept = detectedMs.filter(
		(beat) => !isNear(removedBeatsMs, beat) && !isNear(addedBeatsMs, beat)
	);
	return inOrder([...kept, ...addedBeatsMs]);
}
