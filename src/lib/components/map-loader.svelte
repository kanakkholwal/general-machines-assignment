<script lang="ts">
let {
	label,
	progress
}: {
	label: string;
	/** null when the current step has no measurable size. */
	progress: number | null;
} = $props();

const pct = $derived(progress === null ? null : Math.round(progress * 100));
</script>

<div class="loader">
	<div class="flex w-56 flex-col gap-2">
		<div class="flex items-baseline justify-between gap-3 text-sm">
			<p role="status" class="font-medium">{label}…</p>
			{#if pct !== null}
				<span class="text-xs text-muted-foreground tabular-nums" aria-hidden="true">{pct}%</span>
			{/if}
		</div>
		<div
			class="track"
			role="progressbar"
			aria-label={label}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={pct ?? undefined}
		>
			{#if pct === null}
				<div class="bar indeterminate"></div>
			{:else}
				<div class="bar" style:transform="scaleX({progress})"></div>
			{/if}
		</div>
		<p class="text-xs text-muted-foreground">3D buildings, roads and rail stations around the plot.</p>
	</div>
</div>

<style>
.loader {
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	background: var(--muted);
}
.track {
	block-size: 4px;
	border-radius: 999px;
	background: color-mix(in oklch, var(--foreground) 10%, transparent);
	overflow: hidden;
}
.bar {
	block-size: 100%;
	border-radius: inherit;
	background: var(--primary);
	transform-origin: left;
	transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.indeterminate {
	inline-size: 40%;
	animation: slide 1.2s cubic-bezier(0.77, 0, 0.175, 1) infinite;
}
@keyframes slide {
	from {
		translate: -100% 0;
	}
	to {
		translate: 250% 0;
	}
}
@media (prefers-reduced-motion: reduce) {
	.bar {
		transition: none;
	}
	.indeterminate {
		animation: none;
		inline-size: 100%;
		opacity: 0.35;
	}
}
</style>
