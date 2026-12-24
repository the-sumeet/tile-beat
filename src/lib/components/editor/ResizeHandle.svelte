<script lang="ts">
	import { fromVideoFrame } from '../../project/time';

	interface Props {
		label: string;
		timeMs: number;
		maxMs: number;
		leftPx: number;
		/** Converts a pointer position to a time on the timeline. */
		timeAt: (clientX: number) => number;
		/** Called while dragging, with the raw time under the pointer. */
		ondrag: (timeMs: number, clientX: number) => void;
		/** Called for keyboard steps. */
		onstep: (timeMs: number) => void;
		onrelease: () => void;
	}
	let { label, timeMs, maxMs, leftPx, timeAt, ondrag, onstep, onrelease }: Props = $props();

	const STEPS_MS: Readonly<Record<string, number>> = {
		ArrowLeft: -fromVideoFrame(1),
		ArrowRight: fromVideoFrame(1),
		PageDown: -1000,
		PageUp: 1000
	};
	/** Distance between the pointer and the edge, so the edge does not jump when grabbed. */
	let grabMs: number | null = null;

	function start(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.button !== 0) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		grabMs = timeAt(event.clientX) - timeMs;
	}

	function move(event: PointerEvent) {
		if (grabMs !== null) ondrag(timeAt(event.clientX) - grabMs, event.clientX);
	}

	function release() {
		if (grabMs !== null) onrelease();
		grabMs = null;
	}

	function step(event: KeyboardEvent) {
		const change = STEPS_MS[event.key] as number | undefined;
		if (change === undefined) return;
		event.preventDefault();
		onstep(timeMs + change);
	}
</script>

<div
	class="group absolute top-20 z-10 flex h-14 w-4 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center outline-none pointer-coarse:w-6"
	style:left="{leftPx}px"
	role="slider"
	tabindex="0"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={maxMs / 1000}
	aria-valuenow={timeMs / 1000}
	aria-valuetext="{(timeMs / 1000).toFixed(2)} seconds"
	onpointerdown={start}
	onpointermove={move}
	onpointerup={release}
	onpointercancel={release}
	onkeydown={step}
>
	<span
		class="flex h-full w-2 items-center justify-center rounded-sm bg-sky-400 ring-white group-focus-visible:ring-2"
	>
		<span class="h-4 w-0.5 rounded-full bg-black/60"></span>
	</span>
</div>
