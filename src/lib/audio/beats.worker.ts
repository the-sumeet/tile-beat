import { analyseOnsets } from './detect-beats';

export interface BeatRequest {
	readonly samples: Float32Array;
	readonly sampleRate: number;
}

self.onmessage = ({ data }: MessageEvent<BeatRequest>) => {
	self.postMessage(analyseOnsets(data.samples, data.sampleRate));
};
