/* eslint-disable @typescript-eslint/unbound-method -- Browser methods are wrapped and then called with `this`. */
import { expect, test, type Page } from '@playwright/test';
import { BLUE, clickTrack, expectPixel, makeImage, openPanel, RED } from './helpers';

/** Longer than the autosave delay. */
const SAVED_MS = 1000;
const TRACK_SECONDS = 10;

const fills = (page: Page) => page.getByRole('button', { name: /^Fill with / });

async function addSplitImage(page: Page) {
	const split = await makeImage(page, 'split.png', '#ff0000', '#0000ff');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(split);
	await page.getByRole('button', { name: 'Fill with split.png' }).click();
	await expectPixel(page, 100, 100, RED);
}

async function addTrack(page: Page) {
	await openPanel(page, 'Timeline');
	const buffer = clickTrack(TRACK_SECONDS);
	const file = { name: 'clicks.wav', mimeType: 'audio/wav', buffer };
	await page.getByLabel('Choose audio').setInputFiles(file);
	await expect(page.getByRole('status')).toContainText('beats found');
}

/** Changes what is stored on the device: each file is replaced, or removed when `bytes` is null. */
const spoilFiles = (page: Page, bytes: number[] | null) =>
	page.evaluate(
		(replacement) =>
			new Promise<void>((resolve, reject) => {
				const opening = indexedDB.open('tile-beat');
				opening.onerror = () => reject(new Error(opening.error?.message));
				opening.onsuccess = () => {
					const change = opening.result.transaction('files', 'readwrite');
					const files = change.objectStore('files');
					const keys = files.getAllKeys();
					keys.onsuccess = () => {
						for (const key of keys.result) {
							if (!replacement) files.delete(key);
							else {
								const { buffer } = new Uint8Array(replacement);
								files.put({ name: 'x', type: 'image/png', bytes: buffer }, key);
							}
						}
					};
					change.oncomplete = () => {
						opening.result.close();
						resolve();
					};
				};
			}),
		bytes
	);

/** Reads the saved project, or replaces it first when `next` is given. */
const savedProject = (page: Page, next?: unknown) =>
	page.evaluate(
		(value) =>
			new Promise<unknown>((resolve, reject) => {
				const opening = indexedDB.open('tile-beat');
				opening.onerror = () => reject(new Error(opening.error?.message));
				opening.onsuccess = () => {
					const change = opening.result.transaction('projects', 'readwrite');
					const projects = change.objectStore('projects');
					if (value !== undefined) projects.put(value, 'current');
					const reading = projects.get('current');
					change.oncomplete = () => {
						opening.result.close();
						resolve(reading.result);
					};
				};
			}),
		next
	);

test('a stored image that no longer opens does not wipe the project', async ({ page }) => {
	await page.goto('/');
	await addSplitImage(page);
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Duplicate' }).click();
	await page.waitForTimeout(SAVED_MS);
	await spoilFiles(page, [1, 2, 3]);

	for (let visit = 0; visit < 2; visit++) {
		await page.reload();
		await expect(page.getByRole('alert')).toContainText('split.png');
		await openPanel(page, 'Timeline');
		await expect(page.getByRole('list', { name: 'Placed frames' }).getByRole('button')).toHaveCount(
			2
		);
		await page.waitForTimeout(SAVED_MS);
	}
});

test('a project that cannot be read is kept until the user makes a change', async ({ page }) => {
	await page.goto('/');
	await addSplitImage(page);
	await page.waitForTimeout(SAVED_MS);
	await savedProject(page, { broken: true });
	await page.reload();
	await expect(page.getByRole('alert')).toContainText('couldn’t be restored');
	await page.waitForTimeout(SAVED_MS);
	expect(await savedProject(page)).toEqual({ broken: true });

	await addSplitImage(page);
	await page.waitForTimeout(SAVED_MS);
	expect(await savedProject(page)).toHaveProperty('assets.length', 1);
});

test('a second tab waits, then carries on with the latest work', async ({ page, context }) => {
	await page.goto('/');
	await addSplitImage(page);
	const second = await context.newPage();
	await second.goto('/');
	await expect(second.getByRole('alert')).toContainText('open in another tab');
	await expect(fills(second)).toHaveCount(0);
	await page.waitForTimeout(SAVED_MS);

	await page.close();

	await expectPixel(second, 1000, 1800, BLUE);
	await expect(second.getByRole('alert')).toHaveCount(0);
});

test('lengthening a video keeps the start of its song, and undo still works', async ({ page }) => {
	await page.goto('/');
	await addTrack(page);
	const end = page.getByRole('slider', { name: 'Video end' });
	const undo = page.getByRole('button', { name: 'Undo' });
	for (let i = 0; i < 5; i++) await end.press('PageDown');
	await page.getByRole('slider', { name: 'Start at' }).press('End');
	await expect(page.getByText('Start at 5.0 s')).toBeVisible();

	for (let i = 0; i < 2; i++) await end.press('PageUp');
	await expect(page.getByText('/ 7.0 s')).toBeVisible();
	await expect(page.getByText('Start at 5.0 s')).toBeVisible();

	for (let i = 0; i < 2; i++) await undo.click();
	await expect(page.getByText('/ 5.0 s')).toBeVisible();
	await expect(page.getByText('Start at 5.0 s')).toBeVisible();
	await undo.click();
	await expect(page.getByText('Start at 0.0 s')).toBeVisible();
});

test('beats marked by hand survive a sensitivity change, which is saved', async ({ page }) => {
	await page.goto('/');
	await addTrack(page);
	const status = page.getByRole('status');
	const before = Number.parseInt((await status.textContent())!);
	await page.getByRole('button', { name: 'Mark beat' }).click();
	await expect(status).toContainText(`${before + 1} beats`);

	const sensitivity = page.getByRole('slider', { name: 'Sensitivity' });
	await sensitivity.press('ArrowRight');
	await expect(sensitivity).toHaveAttribute('aria-valuenow', '0.55');
	await expect(status).toContainText(`${before + 1} beats`);

	await page.waitForTimeout(SAVED_MS);
	await page.reload();
	await openPanel(page, 'Timeline');
	await expect(sensitivity).toHaveAttribute('aria-valuenow', '0.55');
});

test('asks before exporting without the missing song', async ({ page }) => {
	await page.goto('/');
	await addTrack(page);
	const end = page.getByRole('slider', { name: 'Video end' });
	for (let i = 1; i < TRACK_SECONDS; i++) await end.press('PageDown');
	await page.waitForTimeout(SAVED_MS);
	await spoilFiles(page, null);
	await page.reload();
	await expect(page.getByRole('alert')).toContainText('clicks.wav is missing');

	await page.getByRole('button', { name: 'Export', exact: true }).click();
	await expect(page.getByRole('dialog').getByRole('alert')).toContainText('clicks.wav');
	await page.getByRole('button', { name: 'Export without sound' }).click();
	await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 30_000 });
});

test('a cancelled export never shows up later', async ({ page }) => {
	const FLUSH_MS = 1500;
	await page.addInitScript((delay) => {
		const flush = VideoEncoder.prototype.flush;
		VideoEncoder.prototype.flush = async function () {
			await flush.call(this);
			await new Promise((resolve) => setTimeout(resolve, delay));
		};
		const create = URL.createObjectURL.bind(URL);
		const made: string[] = [];
		Object.assign(window, { made });
		URL.createObjectURL = (blob: Blob) => {
			made.push(blob.type);
			return create(blob);
		};
	}, FLUSH_MS);
	await page.goto('/');
	await openPanel(page, 'Timeline');
	const end = page.getByRole('slider', { name: 'Video end' });
	for (let i = 1; i < 15; i++) await end.press('PageDown');
	await page.getByRole('button', { name: 'Export', exact: true }).click();
	await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
	await page.getByRole('button', { name: 'Cancel' }).click();
	await page.waitForTimeout(FLUSH_MS * 2);

	const made = await page.evaluate(() => (window as unknown as { made: string[] }).made);
	expect(made.filter((type) => type.startsWith('video/'))).toEqual([]);
});

test('the undo shortcut leaves the project alone while typing a size', async ({ page }) => {
	await page.goto('/');
	await addSplitImage(page);
	await page.getByRole('button', { name: /^Grid, / }).click();
	await page.getByLabel('Width', { exact: true }).fill('700');
	await page.getByLabel('Width', { exact: true }).press('ControlOrMeta+z');
	await page.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expectPixel(page, 100, 100, RED);

	await page.locator('body').press('ControlOrMeta+z');
	await expectPixel(page, 100, 100, [0, 0, 0, 0]);
});

test.describe('playback', () => {
	interface Started {
		readonly offset: number;
		readonly duration: number | undefined;
		isPlaying: boolean;
	}
	const started = (page: Page) =>
		page.evaluate(() => (window as unknown as { started: Started[] }).started);

	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			const list: Started[] = [];
			Object.assign(window, { started: list });
			const resume = AudioContext.prototype.resume;
			AudioContext.prototype.resume = async function () {
				await new Promise((resolve) => setTimeout(resolve, 500));
				await resume.call(this);
			};
			const { start, stop } = AudioBufferSourceNode.prototype;
			const entries = new WeakMap<AudioScheduledSourceNode, Started>();
			AudioBufferSourceNode.prototype.start = function (when, offset = 0, duration) {
				const entry = { offset, duration, isPlaying: true };
				entries.set(this, entry);
				list.push(entry);
				start.call(this, when, offset, duration);
			};
			AudioBufferSourceNode.prototype.stop = function (when) {
				entries.get(this)!.isPlaying = false;
				stop.call(this, when);
			};
		});
		await page.goto('/');
		await addTrack(page);
	});

	test('pressing play twice quickly starts the song once', async ({ page }) => {
		await page.getByRole('button', { name: 'Play', exact: true }).click();
		await page.getByRole('button', { name: 'Pause' }).click();
		await page.getByRole('button', { name: 'Play', exact: true }).click();
		await page.waitForTimeout(1000);
		await page.getByRole('button', { name: 'Pause' }).click();

		expect((await started(page)).filter(({ isPlaying }) => isPlaying)).toEqual([]);
	});

	test('the song stops with the video, even in a hidden tab', async ({ page }) => {
		await page.getByRole('slider', { name: 'Video end' }).press('PageDown');
		await page.getByRole('button', { name: 'Play', exact: true }).click();
		await expect.poll(async () => (await started(page)).length).toBe(1);

		const [{ duration }] = await started(page);
		expect(duration).toBeCloseTo(TRACK_SECONDS - 1, 1);
	});
});

test('two files with the same problem and name show one message', async ({ page }) => {
	await page.goto('/');
	const file = { name: 'same.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') };
	await openPanel(page, 'Images');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles([file, file]);

	await expect(page.getByRole('alert')).toHaveCount(1);
	await expect(page.getByRole('alert')).toContainText('same.heic');
	await expect(page.getByRole('button', { name: 'Add images' })).toBeEnabled();
});
