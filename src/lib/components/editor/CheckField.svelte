<script lang="ts">
	import { Checkbox } from '../ui/checkbox';
	import { Label } from '../ui/label';

	interface Props {
		label: string;
		checked: boolean;
		title?: string;
	}
	let { label, checked = $bindable(), title }: Props = $props();
	const id = $props.id();
</script>

<div class="flex min-h-10 items-center gap-2" {title}>
	<Checkbox {id} bind:checked />
	<Label for={id}>{label}</Label>
</div>
