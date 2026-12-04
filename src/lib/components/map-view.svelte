<script lang="ts">
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// Vite pre-bundling breaks MapLibre's relative worker URL; the worker file is self-contained.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, LineString, Polygon as GeoPolygon } from 'geojson';
import { onDestroy, onMount, untrack } from 'svelte';
import type { MultiPolygon } from '#lib/geo/geometry.js';
import type { LngLat, LocalProjection } from '#lib/geo/projection.js';
import type { AppState } from '#lib/state/app.svelte.js';
import { MassingLayer } from '#lib/three/massing-layer.js';

let { app }: { app: AppState } = $props();

const STYLE = 'https://tiles.openfreemap.org/styles/positron';
/** Keeps the plot clear of the floating side panels. */
const PLOT_PADDING = { top: 120, bottom: 160, left: 420, right: 460 };
const EDGE_COLOR = { road: '#2a78d6', neighbour: '#8a8f98', water: '#1baf7a' };

let container: HTMLDivElement;
let map: MlMap | null = null;
let massing: MassingLayer | null = null;
let loaded = $state(false);
let vertexMarkers: maplibregl.Marker[] = [];
let midMarkers: maplibregl.Marker[] = [];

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
		canvasContextAttributes: { antialias: true }
	});
	if (import.meta.env.DEV) Object.assign(window, { __map: map });
	map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
	map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

	map.on('load', () => {
		const m = map!;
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
		m.addLayer({
			id: 'edges-hit',
			type: 'line',
			source: 'edges',
			paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 }
		});
		m.addLayer({
			id: 'edges-line',
			type: 'line',
			source: 'edges',
			layout: { 'line-cap': 'round' },
			paint: {
				'line-color': ['get', 'color'],
				'line-width': ['case', ['get', 'selected'], 6, 3.5]
			}
		});
		m.addLayer({
			id: 'draft-line',
			type: 'line',
			source: 'draft',
			paint: { 'line-color': '#2a78d6', 'line-width': 2, 'line-dasharray': [2, 1.5] }
		});
		m.addLayer({
			id: 'draft-pts',
			type: 'circle',
			source: 'draft',
			filter: ['==', ['geometry-type'], 'Point'],
			paint: { 'circle-radius': 4, 'circle-color': '#2a78d6' }
		});

		massing = new MassingLayer(app.ring[0] ?? center);
		m.addLayer(massing);

		m.on('click', 'edges-hit', (e) => {
			if (app.mode !== 'edit') return;
			const i = e.features?.[0]?.properties?.i;
			if (typeof i === 'number') app.selectedEdge = i;
		});
		m.on('mouseenter', 'edges-hit', () => {
			if (app.mode === 'edit') m.getCanvas().style.cursor = 'pointer';
		});
		m.on('mouseleave', 'edges-hit', () => {
			m.getCanvas().style.cursor = '';
		});
		m.on('click', (e) => {
			if (app.mode !== 'draw') return;
			const p: LngLat = [e.lngLat.lng, e.lngLat.lat];
			const first = app.draft[0];
			if (first && app.draft.length >= 3) {
				const a = m.project(first);
				if (Math.hypot(a.x - e.point.x, a.y - e.point.y) < 12) return app.finishDraw();
			}
			app.addDraftPoint(p);
		});
		m.on('dblclick', (e) => {
			if (app.mode !== 'draw') return;
			e.preventDefault();
			app.finishDraw();
		});
		loaded = true;
		flyToPlot(0);
	});
});

onDestroy(() => {
	map?.remove();
	map = null;
});

// --- Reactive sync ---

$effect(() => {
	if (loaded && app.site) source('site')?.setData(app.site);
});

$effect(() => {
	if (!loaded || !map) return;
	const ring = app.ring;
	const ids: number[] = [];
	app.site?.features.forEach((f, i) => {
		if (f.properties.kind !== 'building' || f.geometry.type !== 'Polygon') return;
		if (pointInRing(f.geometry.coordinates[0][0] as LngLat, ring)) ids.push(i);
	});
	// The plot is cleared for development, so existing buildings on it are hidden.
	map.setFilter('context-buildings', ['all', ['==', ['get', 'kind'], 'building'], ['!', ['in', ['id'], ['literal', ids]]]]);
});

$effect(() => {
	if (!loaded) return;
	const ring = app.ring;
	const closed = ring.length ? [...ring, ring[0]] : [];
	source('plot')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [closed] } });
	const edgeFeatures: Feature<LineString>[] = ring.map((a, i) => ({
		type: 'Feature',
		properties: { i, color: EDGE_COLOR[app.edges[i]?.kind ?? 'neighbour'], selected: app.selectedEdge === i },
		geometry: { type: 'LineString', coordinates: [a, ring[(i + 1) % ring.length]] }
	}));
	source('edges')?.setData({ type: 'FeatureCollection', features: edgeFeatures });
});

$effect(() => {
	if (!loaded) return;
	const proj = app.proj;
	const fp = app.envelope?.footprint;
	source('footprint')?.setData(
		proj && fp ? { type: 'FeatureCollection', features: toLngLatRings(fp, proj).map((g) => ({ type: 'Feature', properties: {}, geometry: g })) } : empty
	);
});

$effect(() => {
	if (!loaded) return;
	const d = app.draft;
	const features: Feature[] = d.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: p } }));
	if (d.length > 1) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: d } });
	source('draft')?.setData({ type: 'FeatureCollection', features });
	map!.doubleClickZoom[app.mode === 'draw' ? 'disable' : 'enable']();
	map!.getCanvas().style.cursor = app.mode === 'draw' ? 'crosshair' : '';
});

$effect(() => {
	if (!loaded || !massing) return;
	if (app.ring[0]) massing.setOrigin(app.ring[0]);
	massing.update({ design: app.design, envelope: app.envelope, showEnvelope: app.showEnvelope });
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

function addMarkers(n: number) {
	if (!map) return;
	for (let i = 0; i < n; i++) {
		const el = document.createElement('button');
		el.className = 'vertex-handle';
		el.title = 'Drag to move. Double-click to delete.';
		el.addEventListener('dblclick', (ev) => {
			ev.stopPropagation();
			app.removeVertex(i);
		});
		const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(app.ring[i]).addTo(map);
		mk.on('drag', () => {
			const ll = mk.getLngLat();
			app.moveVertex(i, [ll.lng, ll.lat]);
		});
		vertexMarkers.push(mk);

		const mid = document.createElement('button');
		mid.className = 'mid-handle';
		mid.title = 'Add a corner here';
		mid.addEventListener('click', (ev) => {
			ev.stopPropagation();
			app.insertVertex(i);
		});
		midMarkers.push(new maplibregl.Marker({ element: mid }).setLngLat(app.ring[i]).addTo(map));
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
	map.fitBounds(b, { padding: PLOT_PADDING, pitch: 58, bearing: map.getBearing(), duration, maxZoom: 18 });
}
</script>

<div class="absolute inset-0">
	<div bind:this={container} class="h-full w-full"></div>
</div>

<style>
:global(.vertex-handle) {
	width: 14px;
	height: 14px;
	border-radius: 999px;
	background: white;
	border: 2.5px solid #2a78d6;
	box-shadow: 0 1px 4px rgb(0 0 0 / 0.25);
	cursor: grab;
}
:global(.vertex-handle:active) {
	cursor: grabbing;
}
:global(.mid-handle) {
	width: 10px;
	height: 10px;
	border-radius: 999px;
	background: rgb(42 120 214 / 0.35);
	border: 1.5px solid white;
	cursor: copy;
	opacity: 0.7;
}
:global(.mid-handle:hover) {
	opacity: 1;
	background: #2a78d6;
}
</style>
