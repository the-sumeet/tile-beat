import { FRAME_RATE } from './types';

export const toVideoFrame = (timeMs: number): number => Math.round((timeMs * FRAME_RATE) / 1000);

export const fromVideoFrame = (index: number): number => (index * 1000) / FRAME_RATE;
