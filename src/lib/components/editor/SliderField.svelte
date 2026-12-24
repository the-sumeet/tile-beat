<script lang="ts">
	import { Slider } from '../ui/slider';

	interface Props {
		label: string;
		/** Shown instead of the label, for example with the current value. */
		text?: string;
		value: number;
		max: number;
		step: number;
		disabled?: boolean;
		onchange: (value: number) => void;
		onrelease: () => void;
	}
	let { label, text = label, value, max, step, disabled, onchange, onrelease }: Props = $props();

	function change(next: number) {
		if (next !== value) onchange(next);
	}
</script>

<div class="flex min-h-10 items-center gap-3">
	<span class="shrink-0 tabular-nums" aria-hidden="true">{text}</span>
	<Slider
		type="single"
		class="min-w-32 flex-1"
		aria-label={label}
		min={0}
		{max}
		{step}
		{value}
		{disabled}
		onValueChange={change}
		onValueCommit={onrelease}
	/>
</div>
