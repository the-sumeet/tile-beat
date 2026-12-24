<script lang="ts">
	import type { Frame } from '../../project/types';
	import { cn } from '../../utils';
	import { renderFrame } from '../../render/render-frame';
	import { getEditor } from './context';

	interface Props {
		frame: Frame;
		/** Defaults to the full video size. */
		width?: number;
		label: string;
		class?: string;
	}
	let { frame, width, label, class: className }: Props = $props();

	const editor = getEditor();
	/** Marks transparent areas, as image editors do. */
	const checks =
		'bg-[repeating-conic-gradient(var(--color-zinc-800)_0_25%,var(--color-zinc-900)_0_50%)] bg-size-[12px_12px]';
	const target = $derived.by(() => {
		const { grid } = editor.project;
		if (width === undefined) return grid;
		return { ...grid, width, height: Math.round((width * grid.height) / grid.width) };
	});

	function draw(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		canvas.width = target.width;
		canvas.height = target.height;
		renderFrame(ctx, frame, target, editor.images);
	}
</script>

<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role (this canvas is a picture) -->
<canvas {@attach draw} class={cn(checks, className)} role="img" aria-label={label}></canvas>
