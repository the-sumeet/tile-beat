import type { BeatRequest } from './beats.worker';
import type { Onsets } from './detect-beats';

/** Runs onset analysis off the main thread, so the editor stays responsive. */
export function analyseInWorker(request: BeatRequest): Promise<Onsets> {
	const worker = new Worker(new URL('./beats.worker.ts', import.meta.url), { type: 'module' });
	return new Promise<Onsets>((resolve, reject) => {
		worker.onmessage = ({ data }: MessageEvent<Onsets>) => resolve(data);
		worker.onerror = (event) => reject(new Error(`Beat detection failed: ${event.message}`));
		worker.postMessage(request);
	}).finally(() => worker.terminate());
}
