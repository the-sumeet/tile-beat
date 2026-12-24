/**
 * Creates a magnitude spectrum function for a power-of-two window size.
 * Buffers are reused between calls because this runs tens of thousands of times per track.
 */
export function createSpectrum(
	size: number
): (samples: Float32Array, offset: number) => Float32Array {
	const bits = Math.log2(size);
	if (!Number.isInteger(bits)) throw new RangeError('FFT size must be a power of two');

	const real = new Float32Array(size);
	const imag = new Float32Array(size);
	const hann = Float32Array.from(
		{ length: size },
		(_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)
	);
	const cos = Float32Array.from({ length: size / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / size));
	const sin = Float32Array.from({ length: size / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / size));
	const reversed = Uint32Array.from({ length: size }, (_, i) => {
		let result = 0;
		for (let bit = 0; bit < bits; bit++) result |= ((i >> bit) & 1) << (bits - 1 - bit);
		return result;
	});

	function butterflies(span: number): void {
		const half = span / 2;
		const step = size / span;
		for (let start = 0; start < size; start += span) {
			for (let k = 0; k < half; k++) {
				const a = start + k;
				const b = a + half;
				const re = real[b] * cos[k * step] + imag[b] * sin[k * step];
				const im = imag[b] * cos[k * step] - real[b] * sin[k * step];
				real[b] = real[a] - re;
				imag[b] = imag[a] - im;
				real[a] += re;
				imag[a] += im;
			}
		}
	}

	return (samples, offset) => {
		for (let i = 0; i < size; i++) {
			real[i] = samples[offset + reversed[i]] * hann[reversed[i]];
		}
		imag.fill(0);
		for (let span = 2; span <= size; span *= 2) butterflies(span);
		return Float32Array.from({ length: size / 2 }, (_, i) => Math.hypot(real[i], imag[i]));
	};
}
