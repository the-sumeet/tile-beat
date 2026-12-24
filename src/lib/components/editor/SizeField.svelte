<script lang="ts">
	import { MAX_SIDE, MIN_SIDE } from '../../project/grid';
	import { Input } from '../ui/input';
	import { Label } from '../ui/label';

	interface Props {
		label: string;
		value: number;
		onchange: (value: number) => void;
	}
	let { label, value, onchange }: Props = $props();
	const id = $props.id();

	function commit(input: HTMLInputElement) {
		onchange(input.valueAsNumber);
		// Shows the value that was accepted, even when it did not change.
		input.value = String(value);
	}
</script>

<div class="flex flex-1 flex-col gap-2">
	<Label for={id}>{label}</Label>
	<Input
		{id}
		type="number"
		inputmode="numeric"
		class="h-11 tabular-nums"
		min={MIN_SIDE}
		max={MAX_SIDE}
		step="2"
		{value}
		onchange={(event: Event & { currentTarget: HTMLInputElement }) => commit(event.currentTarget)}
	/>
</div>
