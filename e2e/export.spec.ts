import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const SECONDS = 10;

test('exports an Instagram-ready MP4', async ({ page }, testInfo) => {
	await page.goto('/spike');
	await page.getByLabel('Seconds').fill(String(SECONDS));
	await page.getByRole('button', { name: 'Export' }).click();
	await expect(page.getByRole('status')).toHaveText(/Done|Failed/, { timeout: 150_000 });
	await expect(page.getByRole('status')).toHaveText(/Done/);
	console.log(testInfo.project.name, await page.getByRole('status').textContent());

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download' }).click();
	const path = testInfo.outputPath('export.mp4');
	await (await downloadPromise).saveAs(path);

	const probe = JSON.parse(
		execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], {
			encoding: 'utf8'
		})
	);
	const byType = (type: string) =>
		probe.streams.find((s: { codec_type: string }) => s.codec_type === type);
	expect(byType('video')).toMatchObject({
		codec_name: 'h264',
		width: 1080,
		height: 1920,
		avg_frame_rate: '30/1',
		nb_frames: String(SECONDS * 30)
	});
	expect(byType('audio')).toMatchObject({ codec_name: 'aac' });
	expect(Number(probe.format.duration)).toBeCloseTo(SECONDS, 0);
});
