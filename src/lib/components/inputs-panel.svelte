<script lang="ts">
import { Button } from '#lib/components/ui/button/index.js';
import { NativeSelect, NativeSelectOption } from '#lib/components/ui/native-select/index.js';
import { NumberInput } from '#lib/components/ui/number-input/index.js';
import { ToggleGroup, ToggleGroupItem } from '#lib/components/ui/toggle-group/index.js';
import type { EdgeKind } from '#lib/engine/index.js';
import { dist, ringArea } from '#lib/geo/geometry.js';
import { fmtArea, fmtM, fmtRai } from '#lib/format.js';
import { BUILDING_TYPES, type BuildingTypeId } from '#lib/rules/building-types.js';
import { DEMO_PLOT } from '#lib/site/site.js';
import type { AppState } from '#lib/state/app.svelte.js';

let { app }: { app: AppState } = $props();

const TYPE_LABEL: Record<BuildingTypeId, string> = { condo: 'Condo', apartment: 'Apartment', hotel: 'Hotel', office: 'Office' };
const KIND_LABEL: Record<EdgeKind, string> = { road: 'Road', neighbour: 'Neighbour', water: 'Canal' };

const area = $derived(app.localRing.length >= 3 ? ringArea(app.localRing) : 0);
const edgeLengths = $derived(app.localRing.map((p, i) => dist(p, app.localRing[(i + 1) % app.localRing.length])));
const toConfirm = $derived(app.edges.filter((e) => e.kind === 'road' && e.estimated).length);
const edgeSummary = $derived.by(() => {
	const n = (k: EdgeKind) => app.edges.filter((e) => e.kind === k).length;
	const parts = [`${n('road')} road${n('road') === 1 ? '' : 's'}`, `${n('neighbour')} neighbour${n('neighbour') === 1 ? '' : 's'}`];
	if (n('water')) parts.push(`${n('water')} canal`);
	return parts.join(' · ');
});

function setKind(i: number, kind: EdgeKind) {
	const e = app.edges[i];
	e.kind = kind;
	if (kind === 'road' && e.width <= 0) e.width = 8;
	if (kind === 'water' && e.width <= 0) e.width = 6;
	e.estimated = false;
}
</script>

<div class="flex flex-col gap-6 px-4 pb-5 text-sm">
	<section aria-labelledby="plot-h" class="flex flex-col gap-3">
		<h2 id="plot-h" class="sr-only">Plot</h2>
		<div>
			<div class="flex items-baseline gap-2">
				<span class="text-2xl font-semibold tracking-tight tabular-nums">{fmtArea(area)}</span>
				<span class="text-muted-foreground tabular-nums">{fmtRai(area)}</span>
			</div>
			{#if app.station}
				<p class="text-muted-foreground tabular-nums">
					{app.station.name} station {Math.round(app.station.distance)} m away{app.walkDistance === null ? '' : `, ${Math.round(app.walkDistance)} m walk`}
				</p>
			{/if}
		</div>

		{#if app.selfIntersection >= 0}
			<p role="alert" class="text-destructive-strong">Edge {app.selfIntersection + 1} crosses another edge. Drag a corner to fix the outline.</p>
		{/if}

		{#if app.mode === 'draw'}
			<div class="flex gap-2">
				<Button size="sm" onclick={() => app.finishDraw()} disabled={app.draft.length < 3}>Finish plot</Button>
				<Button size="sm" variant="ghost" onclick={() => app.cancelDraw()}>Cancel</Button>
			</div>
			<p class="text-xs text-muted-foreground" aria-live="polite">
				{app.draft.length === 0
					? 'Click the first corner on the map.'
					: `${app.draft.length} corner${app.draft.length === 1 ? '' : 's'}. Click the first corner or press Enter to close. Esc cancels.`}
			</p>
		{:else}
			<div class="flex gap-2">
				<Button size="sm" onclick={() => app.startDraw()}>Draw a plot</Button>
				<Button size="sm" variant="ghost" onclick={() => app.setRing(DEMO_PLOT)}>Use demo plot</Button>
			</div>
		{/if}
	</section>

	<section aria-labelledby="type-h" class="flex flex-col gap-2">
		<h2 id="type-h" class="font-semibold">Building type</h2>
		<ToggleGroup
			variant="segmented"
			size="sm"
			value={app.type}
			onValueChange={(v) => typeof v === 'string' && v && app.setType(v as BuildingTypeId)}
			label="Building type"
			class="w-full"
		>
			{#each Object.values(BUILDING_TYPES) as t (t.id)}
				<ToggleGroupItem value={t.id} class="flex-1">{TYPE_LABEL[t.id]}</ToggleGroupItem>
			{/each}
		</ToggleGroup>
	</section>

	<details class="disclosure">
		<summary>
			<span class="flex flex-col">
				<span class="font-semibold">Roads and boundaries</span>
				<span class="text-xs text-muted-foreground">
					{edgeSummary}{#if toConfirm}
						<span class="text-warning-strong">{' · '}{toConfirm} road width{toConfirm === 1 ? '' : 's'} to confirm</span>
					{/if}
				</span>
			</span>
		</summary>
		<div class="flex flex-col gap-3 pt-3">
			{#if toConfirm}
				<p class="rounded-lg bg-[color-mix(in_oklch,var(--warning)_14%,transparent)] px-3 py-2 text-xs text-warning-strong">
					Road widths are estimated from map data. Check them: they set the setbacks and the height limit.
				</p>
			{/if}
			<ul class="flex flex-col gap-1">
				{#each app.edges as edge, i (i)}
					<li class={['flex items-center gap-2 rounded-lg px-1.5 py-1', app.selectedEdge === i && 'bg-primary/8']}>
						<button
							type="button"
							class="flex min-h-9 min-w-0 flex-1 flex-col justify-center text-left"
							aria-label="Edge {i + 1}, {KIND_LABEL[edge.kind]}, {fmtM(edgeLengths[i] ?? 0)}. Highlight on map"
							aria-pressed={app.selectedEdge === i}
							onclick={() => (app.selectedEdge = app.selectedEdge === i ? null : i)}
						>
							<span class="truncate">{edge.kind === 'road' && edge.name ? edge.name : `Edge ${i + 1}`}</span>
							<span class="text-xs text-muted-foreground tabular-nums">{fmtM(edgeLengths[i] ?? 0)} long</span>
						</button>
						<NativeSelect
							size="sm"
							class="w-28 shrink-0"
							value={edge.kind}
							onchange={(e) => setKind(i, e.currentTarget.value as EdgeKind)}
							aria-label="Edge {i + 1} type"
						>
							<NativeSelectOption value="road">Road</NativeSelectOption>
							<NativeSelectOption value="neighbour">Neighbour</NativeSelectOption>
							<NativeSelectOption value="water">Canal</NativeSelectOption>
						</NativeSelect>
						{#if edge.kind === 'neighbour'}
							<span class="w-24 shrink-0"></span>
						{:else}
							<NumberInput
								size="sm"
								class="w-24 shrink-0"
								invalid={edge.estimated}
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
								aria-label="Edge {i + 1} width{edge.estimated ? ', estimated' : ''}"
							/>
						{/if}
					</li>
				{/each}
			</ul>
			<div class="flex items-center justify-between gap-2">
				<p class="text-xs text-muted-foreground">Width is the legal right-of-way (เขตทาง).</p>
				<Button size="xs" variant="ghost" onclick={() => app.retagEdges()}>Detect roads again</Button>
			</div>
		</div>
	</details>

	<details class="disclosure">
		<summary>
			<span class="flex flex-col">
				<span class="font-semibold">Assumptions</span>
				<span class="text-xs text-muted-foreground">{app.changedAssumptions === 0 ? 'Standard values' : `${app.changedAssumptions} changed`}</span>
			</span>
		</summary>
		<div class="flex flex-col gap-3 pt-3">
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
						label={app.type === 'hotel' ? 'Room size' : 'Unit size'}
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
					label="Station distance, straight line"
					class="col-span-2"
					bind:value={() => (Number.isFinite(app.stationDistance) ? Math.round(app.stationDistance) : null), (v) => (app.stationOverride = v)}
					min={0}
					max={5000}
					step={10}
					suffix=" m"
				/>
			</div>
			<p class="text-xs text-muted-foreground">
				Parking per space covers the stall, aisle and ramps. A FAR bonus needs a qualifying public benefit (Plan 2556 ข้อ 51 to 57).
			</p>
			{#if app.changedAssumptions > 0}
				<Button size="xs" variant="ghost" class="self-start" onclick={() => app.resetAssumptions()}>Restore standard values</Button>
			{/if}
		</div>
	</details>
</div>
