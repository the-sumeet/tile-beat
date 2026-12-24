<script lang="ts">
	import { flushSync } from 'svelte';
	import { tilesBetween } from '../../project/grid';
	import { cn } from '../../utils';
	import { getEditor, getStudio } from './context';
	import FrameCanvas from './FrameCanvas.svelte';
	import { pinchZoom, type Point } from './pinch';
	import TilePalette from './TilePalette.svelte';

	let { showChanges = false }: { showChanges?: boolean } = $props();

	const editor = getEditor();
	const studio = getStudio();
	const grid = $derived(editor.project.grid);
	let isPainting = false;
	/** The last tile painted, or null when the pointer is outside the picture. */
	let lastTile: number | null = null;
	/** The selection to go back to when a drag turns out to be a pinch. */
	let selectionBefore: readonly number[] = [];

	const MAX_ZOOM = 8;
	const ZOOM_STEP = 1.5;
	/** 1 fits the whole picture in view. */
	let zoom = $state(1);
	let scroller: HTMLElement;
	let picture: HTMLElement;

	/** Zooms, then scrolls so that whatever was at `from` ends up at `to`. */
	function zoomTo(next: number, from: Point, to: Point) {
		const before = picture.getBoundingClientRect();
		const across = (from.x - before.left) / before.width;
		const down = (from.y - before.top) / before.height;
		flushSync(() => (zoom = Math.min(MAX_ZOOM, Math.max(1, next))));
		const after = picture.getBoundingClientRect();
		scroller.scrollLeft += after.left + across * after.width - to.x;
		scroller.scrollTop += after.top + down * after.height - to.y;
	}

	function zoomBy(factor: number) {
		const { left, top, width, height } = scroller.getBoundingClientRect();
		const middle = { x: left + width / 2, y: top + height / 2 };
		zoomTo(zoom * factor, middle, middle);
	}

	function cancelPaint() {
		if (isPainting) editor.selection = selectionBefore;
		stopPaint();
	}

	const zoomWithPinch = pinchZoom({
		getZoom: () => zoom,
		onzoom: zoomTo,
		onstart: cancelPaint
	});

	const isSelecting = $derived(editor.tool === 'brush');

	function tileAt(event: PointerEvent & { currentTarget: HTMLElement }): number | null {
		const box = event.currentTarget.getBoundingClientRect();
		const col = Math.floor(((event.clientX - box.left) / box.width) * grid.cols);
		const row = Math.floor(((event.clientY - box.top) / box.height) * grid.rows);
		const isInside = col >= 0 && col < grid.cols && row >= 0 && row < grid.rows;
		return isInside ? row * grid.cols + col : null;
	}

	function startPaint(event: PointerEvent & { currentTarget: HTMLElement }) {
		const index = tileAt(event);
		if (index === null || event.button !== 0 || !event.isPrimary) return;
		selectionBefore = editor.selection;
		event.currentTarget.setPointerCapture(event.pointerId);
		isPainting = true;
		lastTile = index;
		editor.setSelected([index], isSelecting);
	}

	function continuePaint(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!isPainting || !event.isPrimary) return;
		const index = tileAt(event);
		if (index !== null) {
			editor.setSelected(tilesBetween(lastTile ?? index, index, grid.cols), isSelecting);
		}
		lastTile = index;
	}

	function stopPaint() {
		isPainting = false;
		lastTile = null;
	}

	/** Pointer input is handled above; a click with no detail comes from the keyboard. */
	function selectFromKeyboard(event: MouseEvent, index: number) {
		if (event.detail === 0) editor.setSelected([index], isSelecting);
	}
</script>

<div class="flex h-full w-full gap-2">
	<div class="[container-type:size] relative min-w-0 flex-1">
		<div
			bind:this={scroller}
			data-testid="stage"
			class={cn(
				'absolute inset-0 touch-none [scrollbar-width:thin]',
				zoom > 1 ? 'overflow-auto' : 'overflow-hidden'
			)}
			{@attach zoomWithPinch}
		>
			<div class="flex min-h-full w-max min-w-full">
				<div
					bind:this={picture}
					class="relative m-auto shrink-0"
					style:aspect-ratio="{grid.width} / {grid.height}"
					style:width="calc(min(100cqw, 100cqh * {grid.width / grid.height}) * {zoom})"
				>
					<!-- Plays on black, as the exported video does. -->
					<FrameCanvas
						frame={editor.currentFrame}
						label="Current frame"
						class={cn('h-full w-full', studio.isPlaying && 'bg-black bg-none')}
					/>
					<div
						class={cn(
							'absolute inset-0 grid touch-none select-none',
							studio.isPlaying && 'invisible'
						)}
						style:grid-template-columns="repeat({grid.cols}, 1fr)"
						style:grid-template-rows="repeat({grid.rows}, 1fr)"
						role="group"
						aria-label="Tiles"
						onpointerdown={startPaint}
						onpointermove={continuePaint}
						onpointerup={stopPaint}
						onpointercancel={stopPaint}
					>
						{#each editor.currentFrame.tiles, i (i)}
							<button
								type="button"
								class={cn(
									'border border-white/10 outline-none focus-visible:bg-white/20',
									showChanges &&
										editor.changedTiles.includes(i) &&
										'border-2 border-dashed border-amber-300',
									'aria-pressed:border-2 aria-pressed:border-solid aria-pressed:border-sky-400 aria-pressed:bg-sky-400/15'
								)}
								aria-pressed={editor.selection.includes(i)}
								aria-label="Row {Math.floor(i / grid.cols) + 1}, column {(i % grid.cols) + 1}"
								onclick={(event) => selectFromKeyboard(event, i)}
							></button>
						{/each}
					</div>
				</div>
			</div>
		</div>
	</div>
	<!-- Beside the picture, so it never covers a tile. -->
	<TilePalette
		canZoomIn={zoom < MAX_ZOOM}
		canZoomOut={zoom > 1}
		onzoomin={() => zoomBy(ZOOM_STEP)}
		onzoomout={() => zoomBy(1 / ZOOM_STEP)}
		onfit={() => (zoom = 1)}
	/>
</div>
