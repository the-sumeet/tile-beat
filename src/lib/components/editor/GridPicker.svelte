<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import Grid3x3 from '@lucide/svelte/icons/grid-3x3';
	import {
		clampGrid,
		DEFAULT_GRID,
		isSameGrid,
		isSquareGrid,
		MAX_COLS,
		MAX_ROWS,
		MAX_SIDE,
		MIN_SIDE,
		squareGrid
	} from '../../project/grid';
	import type { Grid } from '../../project/types';
	import { Button } from '../ui/button';
	import * as Dialog from '../ui/dialog';
	import { getEditor } from './context';
	import CheckField from './CheckField.svelte';
	import SizeField from './SizeField.svelte';
	import Stepper from './Stepper.svelte';

	const editor = getEditor();
	const grid = $derived(editor.project.grid);

	let isOpen = $state(false);
	let isSquare = $state(true);
	let draft = $state.raw<Grid>(DEFAULT_GRID);
	const isChanged = $derived(!isSameGrid(draft, grid));

	function open() {
		draft = grid;
		isSquare = isSquareGrid(grid);
		isOpen = true;
	}

	function change(patch: Partial<Grid>) {
		const next = clampGrid({ ...draft, ...patch });
		draft = isSquare ? squareGrid(next) : next;
	}

	function setSquare(checked: boolean) {
		isSquare = checked;
		change({});
	}

	function apply() {
		if (isChanged) editor.setGrid(draft);
		isOpen = false;
	}
</script>

<Button variant="outline" class="h-10" aria-label="Grid, {grid.cols} by {grid.rows}" onclick={open}>
	<Grid3x3 />
	{grid.cols} × {grid.rows}
</Button>

<Dialog.Root bind:open={isOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Video size and grid</Dialog.Title>
			<Dialog.Description>
				Images and clips are re-cut to fit, never stretched. You can undo it.
			</Dialog.Description>
		</Dialog.Header>
		<div class="flex flex-col gap-2 text-sm">
			<div class="flex items-end gap-2">
				<SizeField
					label="Width"
					value={draft.width}
					onchange={(width: number) => change({ width })}
				/>
				<span class="pb-3 text-muted-foreground" aria-hidden="true">×</span>
				<SizeField
					label="Height"
					value={draft.height}
					onchange={(height: number) => change({ height })}
				/>
			</div>
			<p class="text-muted-foreground">
				{MIN_SIDE} to {MAX_SIDE} pixels. Reels use 1080 × 1920.
			</p>
		</div>
		<div class="flex items-center gap-4 text-sm sm:gap-6">
			<!-- A fixed box, so the buttons below never move while someone is typing. -->
			<div class="flex h-40 w-20 shrink-0 items-center justify-center sm:w-28">
				<div
					class="grid gap-px overflow-hidden rounded border bg-border"
					style:aspect-ratio="{draft.width} / {draft.height}"
					style:width="min(100%, calc(10rem * {draft.width / draft.height}))"
					style:grid-template-columns="repeat({draft.cols}, 1fr)"
					style:grid-template-rows="repeat({draft.rows}, 1fr)"
					aria-hidden="true"
				>
					{#each { length: draft.cols * draft.rows }, i (i)}
						<span class="bg-muted-foreground/40"></span>
					{/each}
				</div>
			</div>
			<div class="flex min-w-0 flex-1 flex-col gap-3">
				<Stepper
					label="Columns"
					value={draft.cols}
					max={MAX_COLS}
					onchange={(cols: number) => change({ cols })}
				/>
				<Stepper
					label="Rows"
					value={draft.rows}
					max={MAX_ROWS}
					disabled={isSquare}
					onchange={(rows: number) => change({ rows })}
				/>
				<CheckField label="Square tiles" bind:checked={() => isSquare, setSquare} />
			</div>
		</div>
		<p class="truncate text-sm text-muted-foreground" aria-live="polite">
			{draft.cols * draft.rows} tiles, about {Math.round(draft.width / draft.cols)} × {Math.round(
				draft.height / draft.rows
			)} px each
		</p>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (isOpen = false)}><X /> Cancel</Button>
			<Button onclick={apply}><Check /> Apply</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
