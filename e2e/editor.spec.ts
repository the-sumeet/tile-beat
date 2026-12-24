import { expect, test, type Page } from '@playwright/test';
import { BLACK, BLUE, expectPixel, GREEN, makeImage, openPanel, RED, TOLERANCE } from './helpers';

/** Adds a plain green image and fills the current selection with it. */
async function fillGreen(page: Page) {
	const green = await makeImage(page, 'green.png', '#00ff00', '#00ff00');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(green);
	await page.getByRole('button', { name: 'Fill with green.png' }).click();
	await expectPixel(page, 100, 100, GREEN);
}

async function addBlankFrame(page: Page) {
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Add to timeline' }).click();
	await page.getByRole('menuitem', { name: 'Blank frame' }).click();
}

const clips = (page: Page) => page.getByRole('list', { name: 'Placed frames' }).getByRole('button');

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	const split = await makeImage(page, 'split.png', '#ff0000', '#0000ff');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(split);
	await page.getByRole('button', { name: 'Fill with split.png' }).click();
	await expectPixel(page, 100, 100, RED);
});

test('spreads one image across the grid', async ({ page }) => {
	await expectPixel(page, 100, 100, RED);
	await expectPixel(page, 1000, 1800, BLUE);
});

test('dims only the selected tile, then undoes', async ({ page }) => {
	await page.getByRole('button', { name: 'Row 1, column 1' }).click();
	await openPanel(page, 'Tiles');
	await page.getByRole('slider', { name: 'Dim' }).press('End');
	await expectPixel(page, 100, 100, BLACK);
	await expectPixel(page, 100, 600, RED);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expectPixel(page, 100, 100, RED);
});

test('selects tiles by dragging', async ({ page }) => {
	const box = (await page.getByRole('group', { name: 'Tiles', exact: true }).boundingBox())!;
	const y = box.y + box.height / 8;
	await page.mouse.move(box.x + box.width / 6, y);
	await page.mouse.down();
	await page.mouse.move(box.x + (box.width * 5) / 6, y, { steps: 10 });
	await page.mouse.up();

	await openPanel(page, 'Tiles');
	await expect(page.getByText('Editing 3 tiles')).toBeVisible();
});

test('images join the collection without changing the timeline', async ({ page }) => {
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Add to timeline' }).click();
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('menuitem', { name: 'Images' }).click();
	await (
		await chooser
	).setFiles([
		await makeImage(page, 'green.png', '#00ff00', '#00ff00'),
		await makeImage(page, 'blue.png', '#0000ff', '#0000ff')
	]);

	await expect(page.getByRole('button', { name: /^Fill with / })).toHaveCount(3);
	await expectPixel(page, 100, 100, RED);
	await openPanel(page, 'Timeline');
	await expect(clips(page)).toHaveCount(1);
});

test('adds a blank frame to the timeline', async ({ page }) => {
	await addBlankFrame(page);

	await expect(clips(page)).toHaveCount(2);
	await expectPixel(page, 100, 100, [0, 0, 0, 0]);
});

test('the preview follows the playhead while it is being dragged', async ({ page }) => {
	await addBlankFrame(page);
	await openPanel(page, 'Images');
	await fillGreen(page);
	await openPanel(page, 'Timeline');
	await clips(page)
		.nth(0)
		.click({ position: { x: 5, y: 40 } });
	await expectPixel(page, 100, 100, RED);

	const handle = (await page.getByRole('slider', { name: 'Playhead' }).boundingBox())!;
	const second = (await clips(page).nth(1).boundingBox())!;
	const y = handle.y + handle.height / 2;
	await page.mouse.move(handle.x + handle.width / 2, y);
	await page.mouse.down();
	await page.mouse.move(second.x + 20, y, { steps: 5 });
	await expectPixel(page, 100, 100, GREEN);
	await page.mouse.move(second.x - 20, y, { steps: 5 });
	await expectPixel(page, 100, 100, RED);
	await page.mouse.up();
});

test('editing a duplicate leaves the original clip alone', async ({ page }) => {
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Duplicate' }).click();
	await expect(clips(page)).toHaveCount(2);
	await openPanel(page, 'Tiles');
	await page.getByRole('slider', { name: 'Dim' }).press('End');
	await expectPixel(page, 100, 100, BLACK);

	await openPanel(page, 'Timeline');
	await clips(page)
		.nth(0)
		.click({ position: { x: 5, y: 40 } });
	await expectPixel(page, 100, 100, RED);
});

test('deletes a clip, and undo brings it back', async ({ page }) => {
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Duplicate' }).click();
	await page.getByRole('button', { name: 'Delete clip' }).click();
	await expect(clips(page)).toHaveCount(1);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(clips(page)).toHaveCount(2);
});

test('fills only the selected tiles with an image', async ({ page }) => {
	await page.getByRole('button', { name: 'Row 1, column 1', exact: true }).click();
	await fillGreen(page);

	await expectPixel(page, 100, 600, RED);
});

const gridButton = (page: Page) => page.getByRole('button', { name: /^Grid, / });
const tiles = (page: Page) =>
	page.getByRole('group', { name: 'Tiles', exact: true }).getByRole('button');

async function setNumber(page: Page, label: string, value: number) {
	await page.getByLabel(label, { exact: true }).fill(String(value));
	await page.getByLabel(label, { exact: true }).press('Tab');
}

test('sets square tiles from a column count, and undo restores the old grid', async ({ page }) => {
	await gridButton(page).click();
	await setNumber(page, 'Columns', 5);
	await expect(page.getByLabel('Rows', { exact: true })).toHaveValue('9');
	await page.getByRole('button', { name: 'Apply' }).click();
	await expect(tiles(page)).toHaveCount(45);
	await expectPixel(page, 100, 100, RED);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(tiles(page)).toHaveCount(15);
	await expectPixel(page, 100, 100, RED);
});

test('allows any row count once square tiles is off', async ({ page }) => {
	await gridButton(page).click();
	await page.getByLabel('Square tiles').uncheck();
	await setNumber(page, 'Columns', 5);
	await setNumber(page, 'Rows', 6);
	await page.getByRole('button', { name: 'Apply' }).click();

	await expect(tiles(page)).toHaveCount(30);
});

test('limits oversized grids, and cancelling changes nothing', async ({ page }) => {
	await gridButton(page).click();
	await setNumber(page, 'Columns', 500);
	await expect(page.getByLabel('Columns', { exact: true })).toHaveValue('30');
	await page.getByRole('button', { name: 'Cancel' }).click();

	await expect(tiles(page)).toHaveCount(15);
	await expectPixel(page, 100, 100, RED);
});

test('shows no seams when tiles do not divide the canvas evenly', async ({ page }) => {
	await gridButton(page).click();
	await setNumber(page, 'Columns', 7);
	await page.getByRole('button', { name: 'Apply' }).click();
	await expectPixel(page, 100, 100, RED);

	// The left of the picture is plain red, so every pixel there should match.
	const worst = await page.getByRole('img', { name: 'Current frame' }).evaluate((canvas) => {
		const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
		const { data } = ctx.getImageData(0, 0, 500, 1920);
		return data.reduce(
			(max, v, i) => Math.max(max, Math.abs(v - (i % 4 === 0 || i % 4 === 3 ? 255 : 0))),
			0
		);
	});
	expect(worst).toBeLessThanOrEqual(TOLERANCE);
});

test('explains when a file is not an image', async ({ page }) => {
	const file = { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') };
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(file);

	await expect(page.getByRole('alert')).toContainText('broken.jpg');
});

test('brings the project back after a reload', async ({ page }) => {
	await openPanel(page, 'Tiles');
	await page.getByRole('slider', { name: 'Dim' }).press('End');
	await expectPixel(page, 100, 100, BLACK);
	await page.waitForTimeout(1000); // Longer than the autosave delay.
	await page.reload();

	await expectPixel(page, 100, 100, BLACK);
});

test('starts over, and undo brings the work back', async ({ page }) => {
	await openPanel(page, 'Timeline');
	await page.getByRole('button', { name: 'Add to timeline' }).click();
	await page.getByRole('menuitem', { name: 'Start over' }).click();
	await expectPixel(page, 100, 100, [0, 0, 0, 0]);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expectPixel(page, 100, 100, RED);
});

test('random fill uses checked images, and only in selected tiles', async ({ page }) => {
	const green = await makeImage(page, 'green.png', '#00ff00', '#00ff00');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(green);
	await page.getByRole('button', { name: 'Row 1, column 1' }).click();
	await openPanel(page, 'Images');
	await expect(page.getByText('Dice uses all 2 images')).toBeVisible();

	await page.getByRole('checkbox', { name: 'Pick green.png' }).click();
	await expect(page.getByText('Dice uses 1 checked image')).toBeVisible();
	await expectPixel(page, 100, 100, RED);
	await page.getByRole('button', { name: 'Fill randomly' }).click();

	await expectPixel(page, 100, 100, GREEN);
	await expectPixel(page, 100, 600, RED);
	await page.getByRole('button', { name: 'Undo' }).click();
	await expectPixel(page, 100, 100, RED);
});

test('image controls stay put while the images scroll', async ({ page }) => {
	const image = await makeImage(page, 'many.png', '#00ff00', '#00ff00');
	const files = Array.from({ length: 40 }, (_, i) => ({ ...image, name: `many-${i}.png` }));
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(files);
	const controls = [
		page.getByRole('button', { name: 'Add images' }),
		page.getByRole('button', { name: 'Uncheck all images' }),
		page.getByRole('radio', { name: 'Spread across tiles' }),
		page.getByRole('radio', { name: 'Repeat in each' })
	];
	const last = page.getByRole('button', { name: 'Fill with many-39.png' });
	await expect(last).not.toBeInViewport();
	const before = await Promise.all(controls.map((control) => control.boundingBox()));

	await last.scrollIntoViewIfNeeded();

	await expect(last).toBeInViewport({ ratio: 0.9 });
	for (const control of controls) await expect(control).toBeInViewport({ ratio: 1 });
	expect(await Promise.all(controls.map((control) => control.boundingBox()))).toEqual(before);
});

test('unchecks all images at once', async ({ page }) => {
	await openPanel(page, 'Images');
	const box = page.getByRole('checkbox', { name: 'Pick split.png' });
	const uncheck = page.getByRole('button', { name: 'Uncheck all images' });
	await expect(uncheck).toBeDisabled();
	await box.click();
	await expect(box).toBeChecked();

	await uncheck.click();

	await expect(box).not.toBeChecked();
	await expect(uncheck).toBeDisabled();
});

test('every tile tool sits in one palette beside the picture', async ({ page }) => {
	const palette = page.getByRole('toolbar', { name: 'Tile tools' });
	const names = [
		...['Brush', 'Eraser', 'Select all tiles', 'Clear selection'],
		...['Fill randomly', 'Shuffle', 'Swap', 'Remove image'],
		...['Zoom in', 'Zoom out', 'Fit canvas']
	];
	const picture = (await page.getByRole('img', { name: 'Current frame' }).boundingBox())!;

	for (const panel of ['Timeline', 'Tiles', 'Images']) {
		await openPanel(page, panel);
		for (const name of names) {
			// Counted on the whole page, so a copy left in a panel would fail.
			const button = page.getByRole('button', { name, exact: true });
			await expect(button).toHaveCount(1);
			await expect(palette.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
		}
	}
	expect((await palette.boundingBox())!.x).toBeGreaterThanOrEqual(picture.x + picture.width);
});

test('the tool in use is highlighted', async ({ page }) => {
	const background = (el: Element) => getComputedStyle(el).backgroundColor;
	const eraser = page.getByRole('button', { name: 'Eraser' });
	const idle = await eraser.evaluate(background);

	await eraser.click();
	await page.mouse.move(0, 0);

	await expect(eraser).toHaveAttribute('aria-pressed', 'true');
	await expect(eraser).not.toHaveCSS('background-color', idle);
});

test.describe('tile selection', () => {
	const tile = (page: Page, row: number, col: number) =>
		page.getByRole('button', { name: `Row ${row}, column ${col}`, exact: true });
	const selected = (page: Page) =>
		page.getByRole('group', { name: 'Tiles', exact: true }).getByRole('button', { pressed: true });

	test('the brush is on by default and keeps earlier tiles', async ({ page }) => {
		await expect(page.getByRole('button', { name: 'Brush' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await tile(page, 1, 1).click();
		await tile(page, 2, 2).click();
		await tile(page, 1, 1).click();

		await expect(selected(page)).toHaveCount(2);
	});

	test('the eraser deselects tiles without touching the picture', async ({ page }) => {
		await tile(page, 1, 1).click();
		await tile(page, 1, 2).click();
		await tile(page, 1, 3).click();
		await page.getByRole('button', { name: 'Eraser' }).click();
		await tile(page, 1, 1).hover();
		await page.mouse.down();
		await tile(page, 1, 2).hover();
		await page.mouse.up();

		await expect(selected(page)).toHaveCount(1);
		await expect(tile(page, 1, 3)).toHaveAttribute('aria-pressed', 'true');
		await expectPixel(page, 100, 100, RED);
	});

	test('clearing deselects everything and goes back to the brush', async ({ page }) => {
		await tile(page, 1, 1).click();
		await page.getByRole('button', { name: 'Eraser' }).click();
		await page.getByRole('button', { name: 'Clear selection' }).click();
		await expect(selected(page)).toHaveCount(0);

		await tile(page, 2, 2).click();
		await expect(selected(page)).toHaveCount(1);
	});

	test('a fast drag leaves no gaps', async ({ page }) => {
		await tile(page, 1, 1).hover();
		await page.mouse.down();
		await tile(page, 5, 1).hover();
		await page.mouse.up();

		await expect(selected(page)).toHaveCount(5);
	});

	test('the keyboard uses the chosen tool', async ({ page }) => {
		await tile(page, 1, 1).press('Enter');
		await tile(page, 2, 2).press('Enter');
		await expect(selected(page)).toHaveCount(2);

		await page.getByRole('button', { name: 'Eraser' }).press('Enter');
		await tile(page, 1, 1).press('Enter');
		await expect(selected(page)).toHaveCount(1);
	});
});

test('the timeline fills its row without running off the screen', async ({ page }) => {
	await openPanel(page, 'Timeline');
	const row = (await page.getByRole('region', { name: 'Timeline' }).boundingBox())!;
	const track = (await page.getByTestId('timeline').boundingBox())!;

	expect(track.x + track.width).toBeCloseTo(row.x + row.width, 0);
	expect(row.x + row.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('small screens list Timeline, Tiles, then Images, and open on Timeline', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Wide screens show every panel at once');
	await page.evaluate(() => indexedDB.deleteDatabase('tile-beat'));
	await page.reload();
	const tabs = page.getByRole('tablist', { name: 'Panels' }).getByRole('tab');

	await expect(tabs).toHaveText(['Timeline', 'Tiles', 'Images']);
	await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
});

test('a long image list scrolls inside its panel, not the page', async ({ page }) => {
	const image = await makeImage(page, 'many.png', '#00ff00', '#00ff00');
	const files = Array.from({ length: 24 }, (_, i) => ({ ...image, name: `many-${i}.png` }));
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(files);
	await expect(page.getByRole('button', { name: /^Fill with / })).toHaveCount(25);

	const overflow = await page.evaluate(
		() => document.documentElement.scrollHeight - window.innerHeight
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

test('tiles start transparent, and a colour shows behind the image', async ({ page }) => {
	const cutout = await makeImage(page, 'cutout.png', '#00ff00', 'transparent');
	await page.getByLabel('Choose images', { exact: true }).setInputFiles(cutout);
	await page.getByRole('button', { name: 'Fill with cutout.png' }).click();
	await expectPixel(page, 100, 100, GREEN);
	await expectPixel(page, 1000, 100, [0, 0, 0, 0]);

	await openPanel(page, 'Tiles');
	await page.getByLabel('Colour', { exact: true }).fill('#0000ff');
	await expectPixel(page, 100, 100, GREEN);
	await expectPixel(page, 1000, 100, [0, 0, 255, 255]);

	await page.getByRole('button', { name: 'Clear colour' }).click();
	await expectPixel(page, 100, 100, GREEN);
	await expectPixel(page, 1000, 100, [0, 0, 0, 0]);
});

test('icon buttons explain themselves on hover', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Touch screens have no hover');
	await page.getByRole('button', { name: 'Shuffle' }).hover();
	await expect(page.locator('[data-slot=tooltip-content]')).toHaveText('Shuffle');
});

test('clip actions are all visible without scrolling the panel', async ({ page }) => {
	await openPanel(page, 'Timeline');
	for (const name of ['Fill beats', 'Duplicate', 'Delete clip', 'Nudge earlier', 'Nudge later']) {
		await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
	}
});

test('typing a size reshapes the video and keeps tiles close to square', async ({ page }) => {
	const picture = page.getByRole('img', { name: 'Current frame' });
	await gridButton(page).click();
	await setNumber(page, 'Columns', 4);
	await setNumber(page, 'Width', 1920);
	await setNumber(page, 'Height', 1080);
	await expect(page.getByLabel('Rows', { exact: true })).toHaveValue('2');
	await page.getByRole('button', { name: 'Apply' }).click();

	await expect(tiles(page)).toHaveCount(8);
	await expectPixel(page, 1800, 1000, BLUE);
	const box = (await picture.boundingBox())!;
	expect(box.width / box.height).toBeCloseTo(16 / 9, 1);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(tiles(page)).toHaveCount(15);
	await expect(picture).toHaveJSProperty('height', 1920);
});

test('the size dialog fits the screen, and Apply stays put while typing', async ({ page }) => {
	await gridButton(page).click();
	const dialog = page.getByRole('dialog');
	const applyButton = page.getByRole('button', { name: 'Apply' });
	await expect(applyButton).toBeVisible();
	await page.waitForTimeout(300); // Lets the opening animation finish.
	const before = (await applyButton.boundingBox())!;
	await setNumber(page, 'Width', 3840);

	expect((await applyButton.boundingBox())!.y).toBeCloseTo(before.y, 0);
	expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});
