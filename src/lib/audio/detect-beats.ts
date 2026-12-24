import { createSpectrum } from './fft';

const WINDOW = 1024;
const HOP = 512;
const COMPRESSION = 10;
const LOCAL_AVERAGE_MS = 400;
const MIN_GAP_MS = 200;
const PEAK_RADIUS = 3;

export interface Onsets {
	/** How strongly new sound appears in each analysis step. */
	readonly strength: Float32Array;
	readonly stepMs: number;
	/** Time of the first step's centre. */
	readonly offsetMs: number;
}

/** Spectral flux: the summed rise in loudness across all frequencies. */
export function analyseOnsets(samples: Float32Array, sampleRate: number): Onsets {
	const steps = Math.max(0, Math.floor((samples.length - WINDOW) / HOP) + 1);
	const spectrum = createSpectrum(WINDOW);
	let previous: Float32Array | null = null;
	const strength = Float32Array.from({ length: steps }, (_, step) => {
		const current = spectrum(samples, step * HOP).map((m) => Math.log1p(COMPRESSION * m));
		const before = previous ?? current;
		previous = current;
		return current.reduce((sum, value, bin) => sum + Math.max(0, value - before[bin]), 0);
	});
	return {
		strength,
		stepMs: (HOP * 1000) / sampleRate,
		offsetMs: (WINDOW * 500) / sampleRate
	};
}

const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;

/** Picks peaks that stand out from their surroundings. Sensitivity runs from 0 to 1. */
export function pickBeats({ strength, stepMs, offsetMs }: Onsets, sensitivity: number): number[] {
	const loudest = strength.reduce((max, value) => Math.max(max, value), 0);
	if (loudest === 0) return [];

	const ratio = mix(3, 1.2, sensitivity);
	const floor = loudest * mix(0.4, 0.05, sensitivity);
	const radius = Math.round(LOCAL_AVERAGE_MS / stepMs);
	const isPeak = (value: number, i: number): boolean => {
		if (value < floor) return false;
		const near = strength.subarray(Math.max(0, i - PEAK_RADIUS), i + PEAK_RADIUS + 1);
		if (near.some((other) => other > value)) return false;
		const around = strength.subarray(Math.max(0, i - radius), i + radius + 1);
		return value > (ratio * around.reduce((sum, v) => sum + v, 0)) / around.length;
	};

	let lastMs = -Infinity;
	return Array.from(strength).flatMap((value, i) => {
		const timeMs = offsetMs + i * stepMs;
		if (timeMs - lastMs < MIN_GAP_MS || !isPeak(value, i)) return [];
		lastMs = timeMs;
		return [timeMs];
	});
}
