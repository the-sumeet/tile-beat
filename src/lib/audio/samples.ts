export function mixToMono(channels: readonly Float32Array[]): Float32Array {
	const [first = new Float32Array(), ...others] = channels;
	if (others.length === 0) return first;
	return first.map(
		(value, i) => others.reduce((sum, channel) => sum + channel[i], value) / channels.length
	);
}

/** Loudest absolute sample in each of `count` equal buckets, for drawing a waveform. */
export function computePeaks(
	samples: Float32Array,
	start: number,
	end: number,
	count: number
): number[] {
	const size = (end - start) / count;
	return Array.from({ length: count }, (_, bucket) => {
		const from = Math.max(0, Math.floor(start + bucket * size));
		const to = Math.min(samples.length, Math.floor(start + (bucket + 1) * size));
		let peak = 0;
		for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(samples[i]));
		return peak;
	});
}

/** Copies `length` samples from `start`, padding with silence past the end. */
export function sliceSamples(
	samples: Float32Array,
	start: number,
	length: number
): Float32Array<ArrayBuffer> {
	const slice = new Float32Array(length);
	slice.set(samples.subarray(start, start + length));
	return slice;
}
