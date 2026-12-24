import { expect, test, type Page } from '@playwright/test';

const tiles = (page: Page) => page.getByRole('group', { name: 'Tiles', exact: true });
const view = (page: Page) => page.getByTestId('stage');
const selected = (page: Page) => tiles(page).getByRole('button', { pressed: true });

async function boxOf(page: Page, get: (page: Page) => ReturnType<Page['locator']>) {
	return (await get(page).boundingBox())!;
}

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await tiles(page).waitFor();
});

test('zoom buttons enlarge the canvas, and Fit restores it', async ({ page }) => {
	const before = await boxOf(page, tiles);
	await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
	await page.getByRole('button', { name: 'Zoom in' }).click();
	await page.getByRole('button', { name: 'Zoom in' }).click();
	expect((await boxOf(page, tiles)).width).toBeGreaterThan(before.width * 2);

	await page.getByRole('button', { name: 'Fit canvas' }).click();
	const after = await boxOf(page, tiles);
	expect(after.width).toBeCloseTo(before.width, 0);
	expect(after.x).toBeCloseTo(before.x, 0);
	expect(after.y).toBeCloseTo(before.y, 0);
});

test('taps select the tile under the pointer while zoomed and scrolled', async ({ page }) => {
	for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom in' }).click();
	const last = page.getByRole('button', { name: 'Row 5, column 3', exact: true });
	await last.scrollIntoViewIfNeeded();
	const [tile, stage] = [(await last.boundingBox())!, await boxOf(page, view)];
	const left = Math.max(tile.x, stage.x);
	const top = Math.max(tile.y, stage.y);
	await page.mouse.click(left + 15, top + 15);

	await expect(last).toHaveAttribute('aria-pressed', 'true');
	await expect(selected(page)).toHaveCount(1);
});

test('Ctrl and scroll zooms towards the pointer', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Phones pinch instead');
	const before = await boxOf(page, tiles);
	const at = { x: before.x + before.width / 2, y: before.y + before.height * 0.7 };
	await page.mouse.move(at.x, at.y);
	await page.keyboard.down('Control');
	await page.mouse.wheel(0, -300);
	await page.keyboard.up('Control');

	await expect.poll(async () => (await boxOf(page, tiles)).width).toBeGreaterThan(before.width * 2);
	const after = await boxOf(page, tiles);
	expect((at.y - after.y) / after.height).toBeCloseTo(0.7, 1);
});

test('pinching zooms and pans without changing the selection', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'android', 'Only Chrome can simulate two fingers');
	await page.getByRole('button', { name: 'Row 1, column 1', exact: true }).tap();
	const before = await boxOf(page, tiles);
	const centre = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
	const client = await page.context().newCDPSession(page);
	const fingers = (gap: number, shift = 0) => [
		{ x: centre.x - gap + shift, y: centre.y, id: 0 },
		{ x: centre.x + gap + shift, y: centre.y, id: 1 }
	];
	const send = (
		type: 'touchStart' | 'touchMove' | 'touchEnd',
		touchPoints: { x: number; y: number }[]
	) => client.send('Input.dispatchTouchEvent', { type, touchPoints });

	await send('touchStart', fingers(30).slice(0, 1));
	await send('touchStart', fingers(30));
	for (const gap of [40, 60, 90]) await send('touchMove', fingers(gap));
	await expect.poll(async () => (await boxOf(page, tiles)).width).toBeGreaterThan(before.width * 2);
	const zoomed = await boxOf(page, tiles);
	await send('touchMove', fingers(90, 30));
	await expect.poll(async () => (await boxOf(page, tiles)).x - zoomed.x).toBeCloseTo(30, 0);
	await send('touchEnd', []);

	await expect(selected(page)).toHaveCount(1);
	await expect(page.getByRole('button', { name: 'Row 1, column 1', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
});
