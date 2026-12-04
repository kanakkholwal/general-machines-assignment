<script lang="ts">
import { Badge } from '#lib/components/ui/badge/index.js';
import { Button } from '#lib/components/ui/button/index.js';
import { NativeSelect, NativeSelectOption } from '#lib/components/ui/native-select/index.js';
import { NumberInput } from '#lib/components/ui/number-input/index.js';
import { Separator } from '#lib/components/ui/separator/index.js';
import { ToggleGroup, ToggleGroupItem } from '#lib/components/ui/toggle-group/index.js';
import type { EdgeKind } from '#lib/engine/index.js';
import { dist } from '#lib/geo/geometry.js';
import { fmtArea, fmtM, fmtRai } from '#lib/format.js';
import { BUILDING_TYPES, type BuildingTypeId } from '#lib/rules/building-types.js';
import { DEMO_PLOT } from '#lib/site/site.js';
import type { AppState } from '#lib/state/app.svelte.js';

let { app, onFocusPlot }: { app: AppState; onFocusPlot: () => void } = $props();

const types = Object.values(BUILDING_TYPES);
const edgeLengths = $derived(app.localRing.map((p, i) => dist(p, app.localRing[(i + 1) % app.localRing.length])));

function setKind(i: number, kind: EdgeKind) {
	const e = app.edges[i];
	e.kind = kind;
	if (kind === 'road' && e.width <= 0) e.width = 8;
	if (kind === 'water' && e.width <= 0) e.width = 6;
	e.estimated = false;
}
</script>

<div class="flex flex-col gap-5 p-4 text-sm">
	<section class="flex flex-col gap-2">
		<div class="flex items-baseline justify-between">
			<h2 class="font-semibold">Plot</h2>
			<span class="text-xs text-muted-foreground">Zone ย.7 (Plan 2556)</span>
		</div>
		{#if app.result}
			<div class="flex items-baseline gap-2">
				<span class="text-2xl font-semibold tabular-nums">{fmtArea(app.result.plotArea)}</span>
				<span class="text-muted-foreground tabular-nums">{fmtRai(app.result.plotArea)}</span>
			</div>
		{:else if app.selfIntersection >= 0}
			<p class="text-destructive-strong">The boundary crosses itself at edge {app.selfIntersection + 1}. Drag a corner to untangle it.</p>
		{/if}
		<p class="text-muted-foreground">
			{#if app.station}
				{app.station.name}: {Math.round(app.station.distance)} m straight{app.station.distance <= 500 ? ' (within 500 m)' : ''},
				{app.walkDistance === null ? 'no walking route found' : `${Math.round(app.walkDistance)} m walk`}
			{:else}
				No rail station in the loaded area.
			{/if}
		</p>
		<div class="flex flex-wrap gap-2">
			{#if app.mode === 'draw'}
				<Button size="sm" onclick={() => app.finishDraw()} disabled={app.draft.length < 3}>Finish ({app.draft.length})</Button>
				<Button size="sm" variant="ghost" onclick={() => app.cancelDraw()}>Cancel</Button>
			{:else}
				<Button size="sm" variant="default_soft" onclick={() => app.startDraw()}>Draw new plot</Button>
				<Button size="sm" variant="ghost" onclick={() => app.setRing(DEMO_PLOT)}>Demo plot</Button>
				<Button size="sm" variant="ghost" onclick={onFocusPlot}>Zoom to plot</Button>
			{/if}
		</div>
		{#if app.mode === 'draw'}
			<p class="text-xs text-muted-foreground">Click corners on the map. Click the first corner or double-click to close.</p>
		{:else}
			<p class="text-xs text-muted-foreground">Drag corners to reshape. Click a midpoint to add a corner, double-click a corner to remove it.</p>
		{/if}
	</section>

	<Separator />

	<section class="flex flex-col gap-2">
		<div class="flex items-baseline justify-between">
			<h2 class="font-semibold">Boundary edges</h2>
			<Button size="xs" variant="ghost" onclick={() => app.retagEdges()}>Re-detect roads</Button>
		</div>
		<ul class="flex flex-col gap-1">
			{#each app.edges as edge, i (i)}
				<li
					class={[
						'grid grid-cols-[1.5rem_1fr_6.5rem] items-center gap-2 rounded-lg px-1.5 py-1 transition-colors',
						app.selectedEdge === i ? 'bg-primary/8' : 'hover:bg-accent'
					]}
				>
					<button type="button" class="text-left text-xs text-muted-foreground tabular-nums" onclick={() => (app.selectedEdge = i)}>{i + 1}</button>
					<div class="flex min-w-0 flex-col">
						<NativeSelect size="sm" value={edge.kind} onchange={(e) => setKind(i, e.currentTarget.value as EdgeKind)} aria-label="Edge {i + 1} type">
							<NativeSelectOption value="road">Road</NativeSelectOption>
							<NativeSelectOption value="neighbour">Neighbour</NativeSelectOption>
							<NativeSelectOption value="water">Canal / water</NativeSelectOption>
						</NativeSelect>
						<span class="truncate pt-0.5 text-xs text-muted-foreground">
							{fmtM(edgeLengths[i] ?? 0)}{edge.kind === 'road' && edge.name ? ` · ${edge.name}` : ''}
						</span>
					</div>
					{#if edge.kind !== 'neighbour'}
						<div class="flex flex-col items-end gap-0.5">
							<NumberInput
								size="sm"
								bind:value={
									() => edge.width,
									(v) => {
										edge.width = v ?? 0;
										edge.estimated = false;
									}
								}
								min={1}
								max={80}
								step={0.5}
								suffix=" m"
								aria-label="Edge {i + 1} width"
							/>
							{#if edge.estimated}
								<Badge size="sm" variant="warning">width estimated</Badge>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		<p class="text-xs text-muted-foreground">
			Road width is the legal right-of-way (เขตทาง). OSM rarely records it; confirm on site or from the BMA road register.
		</p>
	</section>

	<Separator />

	<section class="flex flex-col gap-2">
		<h2 class="font-semibold">Building type</h2>
		<ToggleGroup
			variant="segmented"
			size="sm"
			value={app.type}
			onValueChange={(v) => typeof v === 'string' && v && app.setType(v as BuildingTypeId)}
			label="Building type"
			class="w-full"
		>
			{#each types as t (t.id)}
				<ToggleGroupItem value={t.id} class="flex-1">{t.id === 'apartment' ? 'Apartment' : t.label.split(' ')[0]}</ToggleGroupItem>
			{/each}
		</ToggleGroup>
		<p class="text-xs text-muted-foreground">{BUILDING_TYPES[app.type].label} · {BUILDING_TYPES[app.type].labelTh}</p>
	</section>

	<Separator />

	<section class="flex flex-col gap-2">
		<div class="flex items-baseline justify-between">
			<h2 class="font-semibold">Assumptions</h2>
			<Button size="xs" variant="ghost" onclick={() => app.resetAssumptions()}>Reset</Button>
		</div>
		<div class="grid grid-cols-2 gap-x-3 gap-y-2">
			<NumberInput
				size="sm"
				label="Ground floor"
				bind:value={() => app.assumptions.groundFloorHeight, (v) => (app.assumptions.groundFloorHeight = v ?? 4.5)}
				min={3}
				max={8}
				step={0.1}
				suffix=" m"
			/>
			<NumberInput
				size="sm"
				label="Floor to floor"
				bind:value={() => app.assumptions.floorToFloor, (v) => (app.assumptions.floorToFloor = v ?? 3.1)}
				min={2.6}
				max={6}
				step={0.1}
				suffix=" m"
			/>
			<NumberInput
				size="sm"
				label="Efficiency"
				bind:value={() => Math.round(app.assumptions.efficiency * 100), (v) => (app.assumptions.efficiency = (v ?? 70) / 100)}
				min={40}
				max={95}
				suffix="%"
			/>
			{#if app.type !== 'office'}
				<NumberInput
					size="sm"
					label={app.type === 'hotel' ? 'Key size' : 'Unit size'}
					bind:value={() => app.assumptions.unitSize, (v) => (app.assumptions.unitSize = v ?? 35)}
					min={20}
					max={300}
					suffix=" m²"
				/>
			{/if}
			<NumberInput
				size="sm"
				label="Parking per space"
				bind:value={() => app.assumptions.parkingGrossPerSpace, (v) => (app.assumptions.parkingGrossPerSpace = v ?? 30)}
				min={20}
				max={45}
				suffix=" m²"
			/>
			<NumberInput
				size="sm"
				label="FAR bonus"
				bind:value={() => Math.round(app.assumptions.farBonus * 100), (v) => (app.assumptions.farBonus = Math.min(20, v ?? 0) / 100)}
				min={0}
				max={20}
				suffix="%"
			/>
			<NumberInput
				size="sm"
				label="Station (straight)"
				bind:value={() => (Number.isFinite(app.stationDistance) ? Math.round(app.stationDistance) : null), (v) => (app.stationOverride = v)}
				min={0}
				max={5000}
				step={10}
				suffix=" m"
			/>
		</div>
		<p class="text-xs text-muted-foreground">
			Parking per space includes aisles and ramps (stall 2.4 × 5 m, aisle 6 m). FAR bonus needs a qualifying public benefit (ข้อ 51 to 57).
		</p>
	</section>
</div>
