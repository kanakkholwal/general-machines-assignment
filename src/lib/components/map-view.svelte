<script lang="ts">
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// Vite pre-bundling breaks MapLibre's relative worker URL; the worker file is self-contained.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, LineString, Polygon as GeoPolygon } from 'geojson';
import { onDestroy, onMount, tick, untrack } from 'svelte';
import type { MultiPolygon } from '#lib/geo/geometry.js';
import type { LngLat, LocalProjection } from '#lib/geo/projection.js';
import type { AppState } from '#lib/state/app.svelte.js';
import { MassingLayer } from '#lib/three/massing-layer.js';

/** `onready` fires once the style, site layers and first tiles have drawn. */
let { app, onready }: { app: AppState; onready?: () => void } = $props();

const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DESKTOP = '(min-width: 1024px)';
/** Desktop padding keeps the plot clear of the floating side panels. */
const PANEL_PADDING = { top: 120, bottom: 140, left: 420, right: 460 };
const EDGE_COLOR = { road: '#2a78d6', neighbour: '#8a8f98', water: '#1baf7a' };
const NUDGE_M = 1;
const NUDGE_FAST_M = 10;
const CLOSE_PX = 14;

let container: HTMLDivElement;
let map: MlMap | null = null;
let massing: MassingLayer | null = null;
let loaded = $state(false);
let hover = $state<LngLat | null>(null);
let vertexMarkers: maplibregl.Marker[] = [];
let midMarkers: maplibregl.Marker[] = [];
let focusAfterRebuild: number | null = null;

const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };

function toLngLatRings(mp: MultiPolygon, proj: LocalProjection): GeoPolygon[] {
	return mp.map((poly) => ({ type: 'Polygon', coordinates: poly.map((ring) => ring.map((p) => proj.toLngLat(p))) }));
}

function pointInRing([x, y]: LngLat, ring: LngLat[]): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

function source(id: string) {
	return map?.getSource(id) as GeoJSONSource | undefined;
}

function nearFirstDraftPoint(px: { x: number; y: number }): boolean {
	const first = app.draft[0];
	if (!map || !first || app.draft.length < 3) return false;
	const a = map.project(first);
	return Math.hypot(a.x - px.x, a.y - px.y) < CLOSE_PX;
}

const recentreControl: maplibregl.IControl = {
	onAdd() {
		const group = document.createElement('div');
		group.className = 'maplibregl-ctrl maplibregl-ctrl-group';
		const btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'recentre-btn';
		btn.setAttribute('aria-label', 'Recentre on plot');
		btn.title = 'Recentre on plot';
		btn.innerHTML =
			'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="5.5"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" stroke-linecap="round"/></svg>';
		btn.addEventListener('click', () => flyToPlot());
		group.append(btn);
		return group;
	},
	onRemove() {}
};

onMount(() => {
	maplibregl.setWorkerUrl(workerUrl);
	const center = app.ring[0] ?? [100.5975, 13.7052];
	map = new maplibregl.Map({
		container,
		style: STYLE,
		center,
		zoom: 17.4,
		pitch: 58,
		bearing: -28,
		maxPitch: 80,
		attributionControl: { compact: true },
		canvasContextAttributes: { antialias: true }
	});
	if (import.meta.env.DEV) Object.assign(window, { __map: map });
	map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
	map.addControl(recentreControl, 'bottom-right');

	map.on('load', () => {
		const m = map as MlMap;
		for (const layer of m.getStyle().layers) {
			if ('source-layer' in layer && layer['source-layer'] === 'building') m.removeLayer(layer.id);
		}
		m.addSource('site', { type: 'geojson', data: app.site ?? empty, generateId: true, attribution: app.site?.attribution });
		m.addLayer({
			id: 'context-buildings',
			type: 'fill-extrusion',
			source: 'site',
			filter: ['==', ['get', 'kind'], 'building'],
			paint: {
				'fill-extrusion-color': ['match', ['get', 'heightSource'], 'default', '#e4e2dd', '#d3d0c9'],
				'fill-extrusion-height': ['coalesce', ['get', 'height'], 8],
				'fill-extrusion-opacity': 0.88,
				'fill-extrusion-vertical-gradient': true
			}
		});
		m.addSource('plot', { type: 'geojson', data: empty });
		m.addSource('edges', { type: 'geojson', data: empty });
		m.addSource('footprint', { type: 'geojson', data: empty });
		m.addSource('draft', { type: 'geojson', data: empty });
		m.addLayer({ id: 'plot-fill', type: 'fill', source: 'plot', paint: { 'fill-color': '#2a78d6', 'fill-opacity': 0.08 } }, 'context-buildings');
		m.addLayer({
			id: 'footprint-line',
			type: 'line',
			source: 'footprint',
			paint: { 'line-color': '#eb6834', 'line-width': 1.5, 'line-dasharray': [3, 2] }
		});
		m.addLayer({ id: 'edges-hit', type: 'line', source: 'edges', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 } });
		m.addLayer({
			id: 'edges-line',
			type: 'line',
			source: 'edges',
			layout: { 'line-cap': 'round' },
			paint: { 'line-color': ['get', 'color'], 'line-width': ['case', ['get', 'selected'], 6, 3.5] }
		});
		m.addLayer({
			id: 'draft-line',
			type: 'line',
			source: 'draft',
			filter: ['==', ['geometry-type'], 'LineString'],
			paint: { 'line-color': '#2a78d6', 'line-width': 2, 'line-dasharray': [2, 1.5] }
		});
		m.addLayer({
			id: 'draft-pts',
			type: 'circle',
			source: 'draft',
			filter: ['==', ['geometry-type'], 'Point'],
			paint: {
				'circle-radius': ['case', ['get', 'closable'], 9, 4.5],
				'circle-color': ['case', ['get', 'closable'], '#ffffff', '#2a78d6'],
				'circle-stroke-color': '#2a78d6',
				'circle-stroke-width': ['case', ['get', 'closable'], 2.5, 0]
			}
		});

		massing = new MassingLayer(app.ring[0] ?? center);
		m.addLayer(massing);

		m.on('click', 'edges-hit', (e) => {
			if (app.mode !== 'edit') return;
			const i = e.features?.[0]?.properties?.i;
			if (typeof i === 'number') app.selectedEdge = app.selectedEdge === i ? null : i;
		});
		m.on('mouseenter', 'edges-hit', () => {
			if (app.mode === 'edit') m.getCanvas().style.cursor = 'pointer';
		});
		m.on('mouseleave', 'edges-hit', () => {
			if (app.mode === 'edit') m.getCanvas().style.cursor = '';
		});
		m.on('mousemove', (e) => {
			if (app.mode === 'draw') hover = [e.lngLat.lng, e.lngLat.lat];
		});
		m.on('click', (e) => {
			if (app.mode !== 'draw') return;
			if (nearFirstDraftPoint(e.point)) return app.finishDraw();
			app.addDraftPoint([e.lngLat.lng, e.lngLat.lat]);
		});
		m.on('dblclick', (e) => {
			if (app.mode !== 'draw') return;
			e.preventDefault();
			app.finishDraw();
		});
		loaded = true;
		flyToPlot(0);
		m.once('idle', () => onready?.());
	});
});

onDestroy(() => {
	map?.remove();
	map = null;
});

function onWindowKey(e: KeyboardEvent) {
	const t = e.target as HTMLElement;
	if (t.closest('input, select, textarea')) return;
	if (app.mode === 'draw') {
		if (e.key === 'Escape') app.cancelDraw();
		else if (e.key === 'Enter' && app.draft.length >= 3) app.finishDraw();
		else if (e.key === 'Backspace' && app.draft.length) app.draft.pop();
		else return;
		e.preventDefault();
	} else if (e.key === 'Escape' && app.selectedEdge !== null) {
		app.selectedEdge = null;
	}
}

// --- Reactive sync ---

$effect(() => {
	if (loaded && app.site) source('site')?.setData(app.site);
});

// Hiding buildings that stand on the plot scans every footprint, so it waits for the drag to end.
$effect(() => {
	if (!loaded || !map || app.dragging) return;
	const ring = app.ring;
	const ids: number[] = [];
	app.site?.features.forEach((f, i) => {
		if (f.properties.kind !== 'building' || f.geometry.type !== 'Polygon') return;
		if (pointInRing(f.geometry.coordinates[0][0] as LngLat, ring)) ids.push(i);
	});
	map.setFilter('context-buildings', ['all', ['==', ['get', 'kind'], 'building'], ['!', ['in', ['id'], ['literal', ids]]]]);
});

$effect(() => {
	if (!loaded) return;
	const ring = app.ring;
	const closed = ring.length ? [...ring, ring[0]] : [];
	source('plot')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [closed] } });
	const drawing = app.mode === 'draw';
	map?.setPaintProperty('plot-fill', 'fill-opacity', drawing ? 0.03 : 0.08);
	const edgeFeatures: Feature<LineString>[] = (drawing ? [] : ring).map((a, i) => ({
		type: 'Feature',
		properties: { i, color: EDGE_COLOR[app.edges[i]?.kind ?? 'neighbour'], selected: app.selectedEdge === i },
		geometry: { type: 'LineString', coordinates: [a, ring[(i + 1) % ring.length]] }
	}));
	source('edges')?.setData({ type: 'FeatureCollection', features: edgeFeatures });
});

$effect(() => {
	if (!loaded) return;
	const proj = app.proj;
	const fp = app.mode === 'edit' && !app.stale ? app.envelope?.footprint : undefined;
	source('footprint')?.setData(
		proj && fp ? { type: 'FeatureCollection', features: toLngLatRings(fp, proj).map((g) => ({ type: 'Feature', properties: {}, geometry: g })) } : empty
	);
});

$effect(() => {
	if (!loaded || !map) return;
	const d = app.draft;
	const drawing = app.mode === 'draw';
	const closable = hover !== null && nearFirstDraftPoint(map.project(hover));
	const features: Feature[] = d.map((p, i) => ({
		type: 'Feature',
		properties: { closable: i === 0 && closable },
		geometry: { type: 'Point', coordinates: p }
	}));
	const line = drawing && hover && d.length ? [...d, closable ? d[0] : hover] : d;
	if (line.length > 1) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } });
	source('draft')?.setData({ type: 'FeatureCollection', features });
	map.doubleClickZoom[drawing ? 'disable' : 'enable']();
	map.getCanvas().style.cursor = drawing ? (closable ? 'pointer' : 'crosshair') : '';
	if (!drawing) hover = null;
});

$effect(() => {
	if (!loaded || !massing) return;
	if (app.ring[0]) massing.setOrigin(app.ring[0]);
	// The old massing would mislead while a new outline is drafted or the outline is invalid.
	const hide = app.mode === 'draw' || app.stale;
	massing.update({ design: hide ? null : app.design, envelope: hide ? null : app.envelope, showEnvelope: app.showEnvelope });
});

// Markers are rebuilt only when the vertex count or mode changes; drags just move them.
$effect(() => {
	if (!loaded || !map) return;
	const n = app.ring.length;
	const editing = app.mode === 'edit';
	for (const mk of [...vertexMarkers, ...midMarkers]) mk.remove();
	vertexMarkers = [];
	midMarkers = [];
	if (!editing) return;
	untrack(() => addMarkers(n));
});

function nudge(i: number, dx: number, dy: number) {
	const proj = app.proj;
	if (!proj) return;
	const [x, y] = proj.toLocal(app.ring[i]);
	app.moveVertex(i, proj.toLngLat([x + dx, y + dy]));
}

function addMarkers(n: number) {
	if (!map) return;
	for (let i = 0; i < n; i++) {
		const el = document.createElement('button');
		el.type = 'button';
		el.className = 'vertex-handle';
		el.setAttribute('aria-label', `Corner ${i + 1} of ${n}. Drag, or use arrow keys to move 1 m (Shift for 10 m). Delete removes it.`);
		el.addEventListener('dblclick', (ev) => {
			ev.stopPropagation();
			app.removeVertex(i);
		});
		el.addEventListener('keydown', (ev) => {
			const step = ev.shiftKey ? NUDGE_FAST_M : NUDGE_M;
			const moves: Record<string, [number, number]> = { ArrowUp: [0, step], ArrowDown: [0, -step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] };
			if (moves[ev.key]) {
				nudge(i, ...moves[ev.key]);
			} else if ((ev.key === 'Delete' || ev.key === 'Backspace') && n > 3) {
				focusAfterRebuild = Math.max(0, i - 1);
				app.removeVertex(i);
			} else return;
			ev.preventDefault();
		});
		const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(app.ring[i]).addTo(map);
		// Pointer moves arrive faster than frames; apply at most one per frame.
		let pending: LngLat | null = null;
		mk.on('dragstart', () => {
			app.dragging = true;
		});
		mk.on('drag', () => {
			const ll = mk.getLngLat();
			const first = pending === null;
			pending = [ll.lng, ll.lat];
			if (!first) return;
			requestAnimationFrame(() => {
				if (pending) app.moveVertex(i, pending);
				pending = null;
			});
		});
		mk.on('dragend', () => {
			const ll = mk.getLngLat();
			app.moveVertex(i, [ll.lng, ll.lat]);
			app.dragging = false;
		});
		vertexMarkers.push(mk);

		const mid = document.createElement('button');
		mid.type = 'button';
		mid.className = 'mid-handle';
		mid.setAttribute('aria-label', `Add a corner between corners ${i + 1} and ${((i + 1) % n) + 1}`);
		mid.addEventListener('click', (ev) => {
			ev.stopPropagation();
			focusAfterRebuild = i + 1;
			app.insertVertex(i);
		});
		midMarkers.push(new maplibregl.Marker({ element: mid }).setLngLat(app.ring[i]).addTo(map));
	}
	if (focusAfterRebuild !== null) {
		const target = vertexMarkers[focusAfterRebuild]?.getElement();
		focusAfterRebuild = null;
		tick().then(() => target?.focus());
	}
}

$effect(() => {
	const ring = app.ring;
	ring.forEach((p, i) => {
		vertexMarkers[i]?.setLngLat(p);
		const q = ring[(i + 1) % ring.length];
		midMarkers[i]?.setLngLat([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
	});
});

export function flyToPlot(duration = 900) {
	if (!map || app.ring.length === 0) return;
	const b = new maplibregl.LngLatBounds();
	for (const p of app.ring) b.extend(p);
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const padding = matchMedia(DESKTOP).matches ? PANEL_PADDING : 48;
	map.fitBounds(b, { padding, pitch: 58, bearing: map.getBearing(), duration: reduce ? 0 : duration, maxZoom: 18 });
}
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="absolute inset-0">
	<div bind:this={container} class="h-full w-full"></div>
</div>

{#if loaded && app.mode === 'edit'}
	<ul class="legend" aria-label="Map legend">
		<li class="item"><span class="swatch" style:background="#f3a25b"></span>Design</li>
		<li class="item"><span class="swatch" style:background="#8b95a3"></span>Parking</li>
		<li class="item"><span class="line" style:border-color="#2a78d6"></span>Road</li>
		<li class="item"><span class="line dashed" style:border-color="#eb6834"></span>Setback</li>
		<li>
			<button type="button" class="item toggle" aria-pressed={app.showEnvelope} onclick={() => (app.showEnvelope = !app.showEnvelope)}>
				<span class="swatch envelope"></span>Allowed envelope
			</button>
		</li>
	</ul>
{/if}

<style>
.legend {
	list-style: none;
	margin-block: 0;
	position: absolute;
	inset-inline: 0;
	bottom: 2.25rem;
	margin-inline: auto;
	inline-size: fit-content;
	max-inline-size: calc(100% - 1.5rem);
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	align-items: center;
	gap: 0.25rem 0.75rem;
	padding: 0.375rem 0.5rem 0.375rem 0.875rem;
	border-radius: 999px;
	background: color-mix(in oklch, var(--popover) 92%, transparent);
	box-shadow: var(--overlay-shadow);
	font-size: 0.75rem;
	color: var(--foreground);
	z-index: 5;
}
@media (max-width: 639.98px) {
	/* Small maps keep only the controls; the swatches would cover the plot. */
	.legend {
		bottom: auto;
		top: 0.75rem;
		padding: 0.25rem;
		gap: 0.25rem;
	}
	.item:not(.toggle) {
		display: none;
	}
}
@media (min-width: 1024px) {
	.legend {
		bottom: 3.75rem;
		/* Centre the legend in the strip between the two panels. */
		inset-inline: calc(22rem + 1.5rem) calc(24rem + 4.5rem);
	}
	:global(.maplibregl-ctrl-bottom-left) {
		left: calc(22rem + 1.5rem);
	}
	:global(.maplibregl-ctrl-bottom-right) {
		right: calc(24rem + 1.5rem);
	}
	:global(.maplibregl-ctrl-attrib) {
		max-inline-size: calc(100vw - 46rem - 6.5rem);
	}
}
.item {
	display: inline-flex;
	align-items: center;
	gap: 0.375rem;
	white-space: nowrap;
}
.swatch {
	inline-size: 0.625rem;
	block-size: 0.625rem;
	border-radius: 2px;
}
.swatch.envelope {
	background: color-mix(in oklch, #2a78d6 18%, transparent);
	outline: 1.5px solid #2a78d6;
	outline-offset: -1.5px;
}
.line {
	inline-size: 0.875rem;
	border-top: 2.5px solid;
}
.line.dashed {
	border-top-style: dashed;
	border-top-width: 1.5px;
}
.toggle {
	min-block-size: 1.75rem;
	padding-inline: 0.625rem;
	border-radius: 999px;
	background: var(--muted);
	transition:
		background-color var(--duration-fast) var(--ease-ui-out),
		scale var(--duration-press) var(--ease-ui-out);
}
.toggle:hover {
	background: var(--accent);
}
.toggle:active {
	scale: 0.97;
}
.toggle[aria-pressed="false"] {
	color: var(--muted-foreground);
}
.toggle[aria-pressed="false"] .swatch.envelope {
	opacity: 0.35;
}
.toggle:focus-visible {
	outline: 2px solid var(--ring);
	outline-offset: 2px;
}
:global(.recentre-btn) {
	display: grid;
	place-items: center;
	color: var(--foreground);
}
:global(.vertex-handle),
:global(.mid-handle) {
	inline-size: 24px;
	block-size: 24px;
	display: grid;
	place-items: center;
	background: none;
	border: 0;
	padding: 0;
	border-radius: 999px;
}
:global(.vertex-handle) {
	cursor: grab;
}
:global(.vertex-handle:active) {
	cursor: grabbing;
}
:global(.vertex-handle)::before {
	content: "";
	inline-size: 14px;
	block-size: 14px;
	border-radius: 999px;
	background: var(--background);
	border: 2.5px solid var(--primary);
	box-shadow: 0 1px 4px oklch(0 0 0 / 0.25);
}
:global(.mid-handle) {
	cursor: copy;
}
:global(.mid-handle)::before {
	content: "";
	inline-size: 10px;
	block-size: 10px;
	border-radius: 999px;
	background: color-mix(in oklch, var(--primary) 40%, transparent);
	border: 1.5px solid var(--background);
	transition: background-color var(--duration-fast) var(--ease-ui-out);
}
:global(.mid-handle:hover)::before {
	background: var(--primary);
}
:global(.vertex-handle:focus-visible),
:global(.mid-handle:focus-visible) {
	outline: 2px solid var(--ring);
	outline-offset: 1px;
}
@media (prefers-reduced-motion: reduce) {
	.toggle,
	:global(.mid-handle)::before {
		transition: none;
	}
}
</style>
