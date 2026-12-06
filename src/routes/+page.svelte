<script lang="ts">
import { onMount } from 'svelte';
import InputsPanel from '#lib/components/inputs-panel.svelte';
import MapView from '#lib/components/map-view.svelte';
import ResultsPanel from '#lib/components/results-panel.svelte';
import { Button } from '#lib/components/ui/button/index.js';
import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
import { ToggleGroup, ToggleGroupItem } from '#lib/components/ui/toggle-group/index.js';
import { loadSite } from '#lib/site/site.js';
import { AppState } from '#lib/state/app.svelte.js';

const app = new AppState();
let error = $state<string | null>(null);
/** Which panel the bottom sheet shows below the desktop breakpoint. */
let sheet = $state<'inputs' | 'results'>('inputs');

function load() {
	error = null;
	loadSite('/data/site-onnut.json')
		.then((s) => app.setSite(s))
		.catch(() => (error = 'Couldn’t load the map data for this area.'));
}

onMount(load);
</script>

<svelte:head>
	<title>Plot feasibility · Bangkok ย.7</title>
</svelte:head>

{#snippet skeleton(rows: number)}
	<div class="flex flex-col gap-3 px-4 pb-5" aria-hidden="true">
		{#each Array.from({ length: rows }, (_, i) => i) as i (i)}
			<div class="h-4 rounded bg-muted" style:inline-size="{90 - ((i * 23) % 40)}%"></div>
		{/each}
	</div>
{/snippet}

<a href="#results" class="skip-link" onclick={() => (sheet = 'results')}>Skip to results</a>

<main class="relative flex h-dvh w-full flex-col overflow-hidden bg-muted lg:block">
	<div class="sheet">
		<div class="px-4 pt-3 pb-1 lg:hidden">
			<ToggleGroup
				variant="segmented"
				size="sm"
				value={sheet}
				onValueChange={(v) => {
					if (v === 'inputs' || v === 'results') sheet = v;
				}}
				label="Panel"
				class="w-full"
			>
				<ToggleGroupItem value="inputs" class="flex-1">Plot</ToggleGroupItem>
				<ToggleGroupItem value="results" class="flex-1">Results</ToggleGroupItem>
			</ToggleGroup>
		</div>

		<aside aria-label="Plot inputs" class={['panel left', sheet !== 'inputs' && 'inactive']}>
			<header class="px-4 pt-4 pb-4">
				<h1 class="text-base font-semibold">Plot feasibility</h1>
				<p class="text-xs text-muted-foreground">What you can build on a plot in Bangkok zone ย.7</p>
			</header>
			<ScrollArea class="min-h-0 flex-1" maxHeight="100%">
				{#if app.site}
					<InputsPanel {app} />
				{:else}
					{@render skeleton(8)}
				{/if}
			</ScrollArea>
		</aside>

		<aside id="results" tabindex="-1" aria-label="Results" class={['panel right', sheet !== 'results' && 'inactive']}>
			{#if app.stale}
				<p role="status" class="mx-4 mt-4 rounded-lg bg-[color-mix(in_oklch,var(--warning)_14%,transparent)] px-3 py-2 text-xs text-warning-strong">
					The outline crosses itself. Showing the last valid plot until it is fixed.
				</p>
			{/if}
			<ScrollArea class="min-h-0 flex-1 lg:pt-4" maxHeight="100%">
				{#if app.site}
					<ResultsPanel {app} />
				{:else}
					{@render skeleton(10)}
				{/if}
			</ScrollArea>
		</aside>
	</div>

	<div class="relative order-first h-[46dvh] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
		{#if app.site}
			<MapView {app} />
		{:else if error}
			<div role="alert" class="grid h-full place-items-center p-6 text-center text-sm">
				<div class="flex flex-col items-center gap-3">
					<p>{error} Check your connection and try again.</p>
					<Button size="sm" onclick={load}>Try again</Button>
				</div>
			</div>
		{:else}
			<div class="grid h-full place-items-center text-sm text-muted-foreground" role="status">Loading map data…</div>
		{/if}
	</div>
</main>

<style>
.panel {
	display: flex;
	flex: 1;
	min-height: 0;
	flex-direction: column;
	outline: none;
}
@media (max-width: 1023.98px) {
	.sheet {
		display: flex;
		flex: 1;
		min-height: 0;
		flex-direction: column;
		margin-top: -1rem;
		border-radius: 1rem 1rem 0 0;
		background: var(--popover);
		box-shadow: var(--overlay-shadow);
		z-index: 10;
	}
	.panel.inactive {
		display: none;
	}
}
@media (min-width: 1024px) {
	.sheet {
		display: contents;
	}
	.panel {
		position: absolute;
		top: 0.75rem;
		bottom: 0.75rem;
		border-radius: 1rem;
		background: var(--popover);
		box-shadow: var(--overlay-shadow);
		z-index: 10;
	}
	.panel.left {
		left: 0.75rem;
		width: 22rem;
	}
	.panel.right {
		right: 0.75rem;
		width: 24rem;
	}
}
.skip-link {
	position: fixed;
	top: 0.75rem;
	left: 50%;
	translate: -50% -200%;
	z-index: 50;
	padding: 0.5rem 0.875rem;
	border-radius: 0.5rem;
	background: var(--foreground);
	color: var(--background);
	font-size: 0.875rem;
}
.skip-link:focus-visible {
	translate: -50% 0;
}
</style>
