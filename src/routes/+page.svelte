<script lang="ts">
import { onMount } from 'svelte';
import InputsPanel from '#lib/components/inputs-panel.svelte';
import MapView from '#lib/components/map-view.svelte';
import ResultsPanel from '#lib/components/results-panel.svelte';
import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';
import { loadSite } from '#lib/site/site.js';
import { AppState } from '#lib/state/app.svelte.js';

const app = new AppState();
let mapView = $state<MapView>();
let error = $state<string | null>(null);

onMount(() => {
	loadSite('/data/site-onnut.json')
		.then((s) => app.setSite(s))
		.catch((e: Error) => (error = e.message));
});
</script>

<svelte:head>
	<title>Plot feasibility · Bangkok ย.7</title>
</svelte:head>

<main class="relative h-dvh w-full overflow-hidden bg-muted">
	{#if app.site}
		<MapView bind:this={mapView} {app} />
	{:else}
		<div class="grid h-full place-items-center text-sm text-muted-foreground">{error ?? 'Loading site data…'}</div>
	{/if}

	<aside class="panel left-3 w-[22rem]">
		<header class="px-4 pt-4">
			<h1 class="text-base font-semibold">Plot feasibility</h1>
			<p class="text-xs text-muted-foreground">Bangkok Comprehensive Plan 2556 · Building Control Act</p>
		</header>
		<ScrollArea class="min-h-0 flex-1" maxHeight="100%">
			<InputsPanel {app} onFocusPlot={() => mapView?.flyToPlot()} />
		</ScrollArea>
	</aside>

	<aside class="panel right-3 w-[24rem]">
		<ScrollArea class="min-h-0 flex-1" maxHeight="100%">
			<ResultsPanel {app} />
		</ScrollArea>
	</aside>
</main>

<style>
.panel {
	position: absolute;
	top: 0.75rem;
	bottom: 0.75rem;
	display: flex;
	flex-direction: column;
	border-radius: 1rem;
	background: var(--popover);
	box-shadow: var(--overlay-shadow);
	z-index: 10;
}
</style>
