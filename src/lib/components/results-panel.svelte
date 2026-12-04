<script lang="ts">
import { Badge } from '#lib/components/ui/badge/index.js';
import { Separator } from '#lib/components/ui/separator/index.js';
import { Switch } from '#lib/components/ui/switch/index.js';
import { Tabs, TabsList, TabsTrigger } from '#lib/components/ui/tabs/index.js';
import type { CheckStatus, DesignId } from '#lib/engine/index.js';
import { fmtArea, fmtInt, fmtM } from '#lib/format.js';
import type { AppState } from '#lib/state/app.svelte.js';

let { app }: { app: AppState } = $props();

const r = $derived(app.result);
const d = $derived(app.design);
const failures = $derived(d?.checks.filter((c) => c.status === 'fail').length ?? 0);

const STATUS: Record<CheckStatus, { label: string; variant: 'success' | 'destructive' | 'secondary' }> = {
	pass: { label: 'Pass', variant: 'success' },
	fail: { label: 'Fail', variant: 'destructive' },
	info: { label: 'Info', variant: 'secondary' }
};
const REGIME_LABEL = { low: 'Low-rise ≤ 9 m', mid: 'Mid-rise < 23 m', high: 'High-rise' };
const shortName = (n: string) => n.split(' ')[0];
</script>

{#if r && d}
	<div class="flex flex-col gap-5 p-4 text-sm">
		<section class="flex flex-col gap-3">
			<Tabs value={app.designId} onValueChange={(v) => (app.designId = v as DesignId)} variant="segment" size="sm">
				<TabsList class="w-full">
					{#each r.designs as option (option.id)}
						<TabsTrigger value={option.id} class="flex-1">
							<span
								class={[
									'size-1.5 rounded-full',
									option.unavailable ? 'bg-muted-foreground/40' : option.checks.some((c) => c.status === 'fail') ? 'bg-destructive' : 'bg-success'
								]}
							></span>
							{shortName(option.name)}
						</TabsTrigger>
					{/each}
				</TabsList>
			</Tabs>
			<div>
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-base font-semibold">{d.name}</h2>
					{#if !d.unavailable}
						<Badge variant={failures ? 'destructive' : 'success'}>{failures ? `${failures} failing` : 'All rules pass'}</Badge>
					{/if}
				</div>
				<p class="text-muted-foreground">{d.unavailable ?? d.summary}</p>
			</div>
		</section>

		{#if !d.unavailable}
			<section class="grid grid-cols-3 gap-2">
				{#each [
					{ k: 'GFA', v: fmtArea(d.gfa), sub: `${Math.round((d.gfa / r.gfaCap) * 100)}% of cap` },
					{ k: 'Height', v: fmtM(d.height), sub: `${d.floors.length} floors` },
					{
						k: app.type === 'office' ? 'Lettable' : 'Saleable',
						v: fmtArea(d.netArea),
						sub: app.type === 'office' ? 'net' : `${fmtInt(d.units)} ${app.type === 'hotel' ? 'keys' : 'units'}`
					},
					{ k: 'Parking', v: `${fmtInt(d.parkingProvided)}`, sub: `need ${fmtInt(d.parkingRequired)}` },
					{ k: 'Coverage', v: `${Math.round((d.groundCoverage / r.plotArea) * 100)}%`, sub: fmtArea(d.groundCoverage) },
					{ k: 'Regime', v: REGIME_LABEL[d.regime].split(' ')[0], sub: REGIME_LABEL[d.regime].split(' ').slice(1).join(' ') || '≥ 23 m' }
				] as m (m.k)}
					<div class="rounded-lg bg-muted px-2.5 py-2">
						<div class="text-xs text-muted-foreground">{m.k}</div>
						<div class="font-semibold tabular-nums">{m.v}</div>
						<div class="text-xs text-muted-foreground tabular-nums">{m.sub}</div>
					</div>
				{/each}
			</section>

			<section class="flex flex-col gap-1">
				<h3 class="font-semibold">Checklist</h3>
				<ul class="flex flex-col">
					{#each d.checks as c (c.id)}
						<li class="grid grid-cols-[3.25rem_1fr] gap-2 border-b border-border py-2 last:border-0">
							<Badge size="sm" variant={STATUS[c.status].variant} class="justify-center">{STATUS[c.status].label}</Badge>
							<div class="min-w-0">
								<div class="flex items-baseline justify-between gap-2">
									<span class="font-medium">{c.label}</span>
									<a href={c.source.url} target="_blank" rel="noreferrer" class="shrink-0 text-xs text-muted-foreground hover:text-primary">{c.source.cite}</a>
								</div>
								<div class="text-xs text-muted-foreground tabular-nums">
									{c.actual} <span class="opacity-60">· need</span> {c.required}
								</div>
								{#if c.note}
									<div class="text-xs text-muted-foreground">{c.note}</div>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<Separator />

		<section class="flex flex-col gap-1">
			<div class="flex items-baseline justify-between">
				<h3 class="font-semibold">Rules on this plot</h3>
				<span class="text-xs text-muted-foreground tabular-nums">cap {fmtArea(r.gfaCap)}</span>
			</div>
			<p class="text-xs text-muted-foreground">GFA cap set by {r.gfaCapReason}.</p>
			<ul class="flex flex-col">
				{#each r.rules as rule (rule.id)}
					<li class="border-b border-border py-2 last:border-0">
						<div class="flex items-baseline justify-between gap-2">
							<span class="font-medium">
								{rule.label}
								<span class="font-normal text-muted-foreground">{rule.labelTh}</span>
							</span>
							{#if rule.binding}
								<Badge size="sm" variant="warning">binding</Badge>
							{/if}
						</div>
						<div class="text-xs tabular-nums">{rule.value}</div>
						<a href={rule.source.url} target="_blank" rel="noreferrer" class="text-xs text-muted-foreground hover:text-primary">{rule.source.cite}</a>
						{#if rule.note}
							<div class="text-xs text-muted-foreground">{rule.note}</div>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		{#if r.warnings.length}
			<section class="flex flex-col gap-1 rounded-lg bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] p-3">
				{#each r.warnings as w (w)}
					<p class="text-xs text-warning-strong">{w}</p>
				{/each}
			</section>
		{/if}

		<div class="flex items-center justify-between text-xs text-muted-foreground">
			<Switch size="sm" label="Show allowed envelope" bind:checked={app.showEnvelope} />
			<span class="tabular-nums">computed in {r.millis.toFixed(0)} ms</span>
		</div>
	</div>
{:else}
	<div class="p-4 text-sm text-muted-foreground">Draw a plot to see what can be built.</div>
{/if}
