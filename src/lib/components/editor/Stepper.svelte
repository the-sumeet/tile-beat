<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '../ui/button';
	import { Input } from '../ui/input';
	import { Label } from '../ui/label';

	interface Props {
		label: string;
		value: number;
		max: number;
		disabled?: boolean;
		onchange: (value: number) => void;
	}
	let { label, value, max, disabled = false, onchange }: Props = $props();
	const id = $props.id();

	function commit(input: HTMLInputElement) {
		onchange(input.valueAsNumber);
		input.value = String(value);
	}
</script>

<div class="flex items-center justify-between gap-3">
	<Label for={id}>{label}</Label>
	<div class="flex items-center gap-1">
		<Button
			variant="outline"
			size="icon"
			class="size-11"
			aria-label="Fewer {label.toLowerCase()}"
			disabled={disabled || value <= 1}
			onclick={() => onchange(value - 1)}
		>
			<Minus />
		</Button>
		<Input
			{id}
			type="number"
			class="h-11 w-14 text-center tabular-nums"
			min="1"
			{max}
			{value}
			{disabled}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => commit(event.currentTarget)}
		/>
		<Button
			variant="outline"
			size="icon"
			class="size-11"
			aria-label="More {label.toLowerCase()}"
			disabled={disabled || value >= max}
			onclick={() => onchange(value + 1)}
		>
			<Plus />
		</Button>
	</div>
</div>
