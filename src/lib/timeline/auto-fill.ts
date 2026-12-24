import { addCue } from '../project/cues';
import { toVideoFrame } from '../project/time';
import type { Cue } from '../project/types';

/** Cycles the frames over every `every`-th beat, opening with the first frame. */
export function autoFill(
	frameIds: readonly string[],
	beatsMs: readonly number[],
	every: number,
	durationMs: number
): readonly Cue[] {
	if (frameIds.length === 0) throw new Error('Auto-fill needs at least one frame');

	const end = toVideoFrame(durationMs);
	return beatsMs
		.filter((beat) => toVideoFrame(beat) > 0 && toVideoFrame(beat) < end)
		.filter((_, i) => i % every === 0)
		.reduce<readonly Cue[]>(
			(cues, beat, i) => addCue(cues, frameIds[(i + 1) % frameIds.length], beat),
			addCue([], frameIds[0], 0)
		);
}
