import { expect, type Page } from '@playwright/test';

export type Rgb = readonly [number, number, number, alpha?: number];
export const RED: Rgb = [255, 0, 0];
export const GREEN: Rgb = [0, 255, 0];
export const BLUE: Rgb = [0, 0, 255];
export const BLACK: Rgb = [0, 0, 0];
export const TOLERANCE = 6;

const RATE = 44_100;
export const FIRST_CLICK_S = 0.25;
export const PERIOD_S = 0.5;

/** A portrait PNG whose left and right halves have the given colours. */
export async function makeImage(page: Page, name: string, left: string, right: string) {
	const base64 = await page.evaluate(
		([leftColour, rightColour]) => {
			const canvas = document.createElement('canvas');
			canvas.width = 540;
			canvas.height = 960;
			const ctx = canvas.getContext('2d')!;
			ctx.fillStyle = leftColour;
			ctx.fillRect(0, 0, 270, 960);
			ctx.fillStyle = rightColour;
			ctx.fillRect(270, 0, 270, 960);
			return canvas.toDataURL('image/png').split(',')[1];
		},
		[left, right]
	);
	return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

/** On small screens the panels sit behind a tab bar. */
export async function openPanel(page: Page, name: string) {
	// `isVisible` does not wait, so make sure the app has rendered first.
	await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
	const tab = page.getByRole('tab', { name });
	if (await tab.isVisible()) await tab.click();
}

export async function expectPixel(page: Page, x: number, y: number, expected: Rgb) {
	const read = () =>
		page
			.getByRole('img', { name: 'Current frame' })
			.evaluate(
				(canvas, at) => [
					...(canvas as HTMLCanvasElement).getContext('2d')!.getImageData(at.x, at.y, 1, 1).data
				],
				{ x, y }
			);
	await expect(async () => {
		const actual = await read();
		for (const [i, channel] of expected.entries()) {
			expect(Math.abs(actual[i] - (channel ?? 255))).toBeLessThanOrEqual(TOLERANCE);
		}
	}).toPass({ timeout: 5000 });
}

/** A 120 BPM mono 16-bit WAV whose clicks start at 250 ms. */
export function clickTrack(seconds: number): Buffer {
	const count = RATE * seconds;
	const wav = Buffer.alloc(44 + count * 2);
	wav.write('RIFF', 0);
	wav.writeUInt32LE(36 + count * 2, 4);
	wav.write('WAVEfmt ', 8);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20);
	wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(RATE, 24);
	wav.writeUInt32LE(RATE * 2, 28);
	wav.writeUInt16LE(2, 32);
	wav.writeUInt16LE(16, 34);
	wav.write('data', 36);
	wav.writeUInt32LE(count * 2, 40);
	for (let i = 0; i < count; i++) {
		const sinceClick = (i / RATE - FIRST_CLICK_S + PERIOD_S) % PERIOD_S;
		const value = Math.exp(-sinceClick * 60) * Math.sin(2 * Math.PI * 900 * sinceClick);
		wav.writeInt16LE(Math.round(value * 24_000), 44 + i * 2);
	}
	return wav;
}
