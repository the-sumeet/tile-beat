const nearestBeat = (timeMs: number, beatsMs: readonly number[]): number | undefined =>
	beatsMs.reduce<number | undefined>(
		(best, beat) =>
			best === undefined || Math.abs(beat - timeMs) < Math.abs(best - timeMs) ? beat : best,
		undefined
	);

export function snapTime(timeMs: number, beatsMs: readonly number[], rangeMs: number): number {
	const beat = nearestBeat(timeMs, beatsMs);
	return beat !== undefined && Math.abs(beat - timeMs) <= rangeMs ? beat : timeMs;
}
