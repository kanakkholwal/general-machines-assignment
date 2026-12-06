<script lang="ts">
import { Tabs, TabsList, TabsTrigger } from '#lib/components/ui/tabs/index.js';
import type { Check, DesignId } from '#lib/engine/index.js';
import { fmtArea, fmtInt, fmtM } from '#lib/format.js';
import type { AppState } from '#lib/state/app.svelte.js';

let { app }: { app: AppState } = $props();

const TAB_LABEL: Record<DesignId, string> = { max: 'Max', tower: 'Tower', slab: 'Slab', courtyard: 'Courtyard' };
const REGIME_NOTE = { low: 'low-rise rules', mid: 'mid-rise rules', high: 'high-rise rules' };

const r = $derived(app.shown);
const d = $derived(app.design);
const failing = $derived(d?.checks.filter((c) => c.status === 'fail') ?? []);
const passing = $derived(d?.checks.filter((c) => c.status !== 'fail') ?? []);
const rules = $derived(r ? [...r.rules].sort((a, b) => Number(b.binding) - Number(a.binding)) : []);
const unitWord = $derived(app.type === 'hotel' ? 'rooms' : 'units');
</script>

{#snippet checkRow(c: Check)}
	<li class="flex gap-2.5 py-2">
		{#if c.status === 'fail'}
			<svg class="mt-0.5 size-4 shrink-0 text-destructive" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M4.5 4.5l7 7m0-7l-7 7" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
			</svg>
		{:else}
			<svg class="mt-0.5 size-4 shrink-0 text-success-strong" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M3.5 8.5l3 3 6-7" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		{/if}
		<div class="min-w-0 flex-1">
			<div class="flex items-baseline justify-between gap-3">
				<span class="font-medium">
					<span class="sr-only">{c.status === 'fail' ? 'Fails:' : 'Passes:'}</span>
					{c.label}
				</span>
				<a
					href={c.source.url}
					target="_blank"
					rel="noreferrer"
					class="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline"
				>
					{c.source.cite}
				</a>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">{c.actual}; limit {c.required}</p>
			{#if c.note && c.status === 'fail'}
				<p class="text-xs text-muted-foreground">{c.note}</p>
			{/if}
		</div>
	</li>
{/snippet}

{#if r && d}
	<div class={['flex flex-col gap-6 px-4 pb-5 text-sm', app.stale && 'opacity-60']}>
		<Tabs value={app.designId} onValueChange={(v) => (app.designId = v as DesignId)} variant="underline" size="sm">
			<TabsList class="w-full" aria-label="Design option">
				{#each r.designs as option (option.id)}
					<TabsTrigger value={option.id} class="flex-1">
						{TAB_LABEL[option.id]}
						{#if !option.unavailable && option.checks.some((c) => c.status === 'fail')}
							<span class="size-1.5 rounded-full bg-destructive" aria-hidden="true"></span>
							<span class="sr-only">(fails checks)</span>
						{/if}
					</TabsTrigger>
				{/each}
			</TabsList>
		</Tabs>

		<section aria-labelledby="design-h" class="flex flex-col gap-4">
			<div>
				<h2 id="design-h" class="text-base font-semibold text-balance">{d.name}</h2>
				<p class="text-muted-foreground text-pretty">{d.unavailable ?? d.summary}</p>
			</div>

			{#if !d.unavailable}
				<div>
					<div class="text-3xl font-semibold tracking-tight tabular-nums">{fmtArea(d.gfa)}</div>
					<div class="text-muted-foreground tabular-nums">
						floor area{app.type === 'office' ? `, ${fmtArea(d.netArea)} lettable` : `, ${fmtInt(d.units)} ${unitWord} (${fmtArea(d.netArea)} saleable)`}
					</div>
				</div>

				<dl class="grid grid-cols-3 gap-3 border-y border-border py-3">
					<div>
						<dt class="text-xs text-muted-foreground">Height</dt>
						<dd class="font-medium tabular-nums">{fmtM(d.height)}</dd>
						<dd class="text-xs text-muted-foreground tabular-nums">{d.floors.length} floors</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Parking</dt>
						<dd class="font-medium tabular-nums">{fmtInt(d.parkingProvided)} spaces</dd>
						<dd class="text-xs text-muted-foreground tabular-nums">{fmtInt(d.parkingRequired)} required</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Site coverage</dt>
						<dd class="font-medium tabular-nums">{Math.round((d.groundCoverage / r.plotArea) * 100)}%</dd>
						<dd class="text-xs text-muted-foreground">{REGIME_NOTE[d.regime]}</dd>
					</div>
				</dl>

				<p role="status" class={['font-medium', failing.length ? 'text-destructive-strong' : 'text-success-strong']}>
					{failing.length ? `${failing.length} of ${d.checks.length} checks fail` : `Passes all ${d.checks.length} checks`}
				</p>
				{#if failing.length}
					<ul class="-mt-2 divide-y divide-border">
						{#each failing as c (c.id)}
							{@render checkRow(c)}
						{/each}
					</ul>
				{/if}
			{/if}
		</section>

		{#if r.warnings.length}
			<section aria-label="Warnings" class="flex flex-col gap-1 rounded-lg bg-[color-mix(in_oklch,var(--warning)_14%,transparent)] px-3 py-2">
				{#each r.warnings as w (w)}
					<p class="text-xs text-warning-strong">{w}</p>
				{/each}
			</section>
		{/if}

		{#if !d.unavailable && passing.length}
			<details class="disclosure">
				<summary>
					<span class="font-semibold">{failing.length ? 'Passing checks' : 'All checks'}</span>
					<span class="ml-auto text-xs text-muted-foreground tabular-nums">{passing.length}</span>
				</summary>
				<ul class="divide-y divide-border pt-1">
					{#each passing as c (c.id)}
						{@render checkRow(c)}
					{/each}
				</ul>
			</details>
		{/if}

		<details class="disclosure">
			<summary>
				<span class="font-semibold">Rules for this plot</span>
				<span class="ml-auto text-xs text-muted-foreground tabular-nums">{rules.length}</span>
			</summary>
			<p class="pt-2 text-xs text-muted-foreground">Floor area cap: {fmtArea(r.gfaCap)} ({r.gfaCapReason}).</p>
			<ul class="divide-y divide-border">
				{#each rules as rule (rule.id)}
					<li class="py-2">
						<div class="flex items-baseline justify-between gap-3">
							<span class="font-medium">{rule.label}</span>
							{#if rule.binding}
								<span class="shrink-0 text-xs font-medium text-warning-strong">Limits this plot</span>
							{/if}
						</div>
						<p class="text-xs tabular-nums">{rule.value}</p>
						<p class="text-xs text-muted-foreground">
							{rule.labelTh} ·
							<a href={rule.source.url} target="_blank" rel="noreferrer" class="underline-offset-2 hover:text-primary hover:underline">{rule.source.cite}</a>
						</p>
						{#if rule.note}
							<p class="text-xs text-muted-foreground">{rule.note}</p>
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	</div>
{:else if app.site}
	<div class="px-4 pb-5 text-sm text-muted-foreground">Draw a plot on the map to see what can be built.</div>
{/if}
