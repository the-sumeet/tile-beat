import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { clickTrack, FIRST_CLICK_S, openPanel, PERIOD_S } from './helpers';

// Set EXPORT_SECONDS=90 to measure the longest allowed export.
const SECONDS = Number(process.env.EXPORT_SECONDS ?? 10);
const DEFAULT_SECONDS = 15;
const VIDEO_FRAME_S = 1 / 30;
const DETECTION_TOLERANCE_S = 0.03;

interface Probe {
	readonly streams: readonly { readonly codec_type: string; readonly [key: string]: unknown }[];
	readonly format: { readonly duration: string };
}

function probeFile(path: string): Probe {
	const args = ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path];
	return JSON.parse(execFileSync('ffprobe', args, { encoding: 'utf8' })) as Probe;
}

/** The average brightness of every video frame, from 0 to 255. */
function readBrightness(path: string): number[] {
	const filters = ['-vf', 'scale=1:1:flags=area,format=gray', '-f', 'rawvideo', '-'];
	return [...execFileSync('ffmpeg', ['-v', 'error', '-i', path, ...filters])];
}

/** Times, in seconds, at which the brightness jumps. */
function findCuts(luma: readonly number[]): number[] {
	return luma.flatMap((value, i) =>
		i > 0 && Math.abs(value - luma[i - 1]) > 40 ? [i * VIDEO_FRAME_S] : []
	);
}

async function buildBlinkingProject(page: Page) {
	await page.goto('/');
	// Seven columns do not divide the output evenly, which is the harder case.
	await page.getByRole('button', { name: /^Grid, / }).click();
	await page.getByLabel('Columns', { exact: true }).fill('7');
	await page.getByRole('button', { name: 'Apply' }).click();
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Duplicate' }).click();
	await openPanel(page, 'Tiles');
	await page.getByLabel('Colour', { exact: true }).fill('#ffffff');

	await openPanel(page, 'Timeline');
	// The video follows a shorter track by itself, but has to be lengthened for a longer one.
	const end = page.getByRole('slider', { name: 'Video end' });
	for (let length = DEFAULT_SECONDS; length < SECONDS; length++) await end.press('PageUp');
	const file = { name: 'clicks.wav', mimeType: 'audio/wav', buffer: clickTrack(SECONDS) };
	await page.getByLabel('Choose audio').setInputFiles(file);
	await expect(page.getByRole('status')).toContainText('beats found');
	await page.getByRole('button', { name: 'Fill beats' }).click();
}

test('exports an MP4 whose cuts land on the beats', async ({ page }, testInfo) => {
	await buildBlinkingProject(page);
	const startedAt = Date.now();
	await page.getByRole('button', { name: 'Export' }).click();
	await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 150_000 });
	console.log(testInfo.project.name, `export took ${(Date.now() - startedAt) / 1000} s`);

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download' }).click();
	const path = testInfo.outputPath('export.mp4');
	await (await downloadPromise).saveAs(path);

	const { streams, format } = probeFile(path);
	expect(streams.find((s) => s.codec_type === 'video')).toMatchObject({
		codec_name: 'h264',
		width: 1080,
		height: 1920,
		avg_frame_rate: '30/1',
		nb_frames: String(SECONDS * 30)
	});
	expect(streams.find((s) => s.codec_type === 'audio')).toMatchObject({ codec_name: 'aac' });
	expect(Number(format.duration)).toBeCloseTo(SECONDS, 0);

	const brightness = readBrightness(path);
	// The first clip has only empty tiles, which are transparent in the editor.
	expect(brightness[0]).toBeLessThanOrEqual(2);
	const cuts = findCuts(brightness);
	expect(cuts).toHaveLength(SECONDS / PERIOD_S);
	for (const [i, cut] of cuts.entries()) {
		const drift = Math.abs(cut - (FIRST_CLICK_S + i * PERIOD_S));
		expect(drift).toBeLessThanOrEqual(VIDEO_FRAME_S + DETECTION_TOLERANCE_S);
	}
});

test('exports at the size the user typed', async ({ page }, testInfo) => {
	await page.goto('/');
	await page.getByRole('button', { name: /^Grid, / }).click();
	await page.getByLabel('Width', { exact: true }).fill('1280');
	await page.getByLabel('Height', { exact: true }).fill('720');
	await page.getByRole('button', { name: 'Apply' }).click();
	await openPanel(page, 'Timeline');
	const end = page.getByRole('slider', { name: 'Video end' });
	for (let length = DEFAULT_SECONDS; length > 1; length--) await end.press('PageDown');
	await page.getByRole('button', { name: 'Export' }).click();
	await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 30_000 });

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download' }).click();
	const path = testInfo.outputPath('small.mp4');
	await (await downloadPromise).saveAs(path);
	expect(probeFile(path).streams[0]).toMatchObject({ width: 1280, height: 720 });
});

test('Download does not move when the preview loads', async ({ page }) => {
	await page.goto('/');
	await openPanel(page, 'Timeline');
	const end = page.getByRole('slider', { name: 'Video end' });
	for (let length = DEFAULT_SECONDS; length > 1; length--) await end.press('PageDown');
	await page.getByRole('button', { name: 'Export' }).click();
	const download = page.getByRole('link', { name: 'Download' });
	await expect(download).toBeVisible({ timeout: 30_000 });
	const video = page.locator('video');
	const isLoaded = () => video.evaluate((v: HTMLVideoElement) => v.videoWidth > 0);
	await expect.poll(isLoaded).toBe(true);
	await page.waitForTimeout(300); // Longer than the dialog's opening animation.
	const loaded = await download.boundingBox();

	// Back to how the preview is before its size is known.
	await video.evaluate((v: HTMLVideoElement) => {
		v.removeAttribute('src');
		v.load();
	});
	await expect.poll(isLoaded).toBe(false);

	expect(await download.boundingBox()).toEqual(loaded);
});

test('plays, pauses and nudges a placed frame', async ({ page }) => {
	await buildBlinkingProject(page);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	await page.getByRole('button', { name: 'Pause' }).click();

	const placed = page.getByRole('list', { name: 'Placed frames' }).getByRole('button').nth(1);
	const before = await placed.getAttribute('aria-label');
	await placed.click();
	await page.getByRole('button', { name: 'Nudge later' }).click();
	await expect(placed).not.toHaveAttribute('aria-label', before!);
});

test('explains when an audio file cannot be read', async ({ page }) => {
	await page.goto('/');
	await openPanel(page, 'Timeline');
	const file = { name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nope') };
	await page.getByLabel('Choose audio').setInputFiles(file);

	await expect(page.getByRole('alert')).toContainText('broken.mp3');
});

test('restores audio and placed frames after a reload', async ({ page }) => {
	await buildBlinkingProject(page);
	const placed = page.getByRole('list', { name: 'Placed frames' }).getByRole('button');
	const count = await placed.count();
	await page.waitForTimeout(1000); // Longer than the autosave delay.
	await page.reload();
	await openPanel(page, 'Timeline');

	await expect(page.getByText('clicks.wav')).toBeVisible();
	await expect(placed).toHaveCount(count);
});

async function dragBy(page: Page, name: string, distance: number) {
	const handle = page.getByRole('slider', { name });
	await handle.scrollIntoViewIfNeeded();
	const box = (await handle.boundingBox())!;
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + distance, y, { steps: 8 });
	await page.mouse.up();
}

test('dragging a clip edge snaps to a beat and leaves other cuts alone', async ({ page }) => {
	await buildBlinkingProject(page);
	await page.getByLabel('Fill', { exact: true }).click();
	await page.getByRole('option', { name: 'every 2 beats' }).click();
	await page.getByRole('button', { name: 'Fill beats' }).click();
	const placed = page.getByRole('list', { name: 'Placed frames' }).getByRole('button');
	const count = await placed.count();
	const fourth = await placed.nth(3).getAttribute('aria-label');
	await placed.nth(1).click();
	const secondLength = (await placed.nth(1).boundingBox())!.width;

	// The clip lasts two beats, so this ends just short of the one in the middle.
	await dragBy(page, 'Clip end', -secondLength * 0.45);

	await expect(placed.nth(2)).toHaveAttribute('aria-label', /at 0\.7\d seconds/);
	await expect(placed.nth(3)).toHaveAttribute('aria-label', fourth!);
	await expect(placed).toHaveCount(count);
});

test('dragging the end shortens the video, and undo restores it in one step', async ({ page }) => {
	await buildBlinkingProject(page);
	const placed = page.getByRole('list', { name: 'Placed frames' }).getByRole('button');
	const count = await placed.count();
	await dragBy(page, 'Video end', -120);
	await expect.poll(() => placed.count()).toBeLessThan(count);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(placed).toHaveCount(count);
});
