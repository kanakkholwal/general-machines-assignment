import type { FeatureCollection, LineString, Point, Polygon as GeoPolygon } from 'geojson';
import { distToSegment, type Vec2 } from '#lib/geo/geometry.js';
import { haversine, LocalProjection, type LngLat } from '#lib/geo/projection.js';
import type { PlotEdge } from '#lib/engine/index.js';

export interface SiteProps {
	kind: 'building' | 'road' | 'water' | 'station';
	height?: number | null;
	heightSource?: 'height' | 'levels' | 'none' | 'default';
	highway?: string;
	name?: string;
	nameTh?: string;
	width?: number | null;
}

export type SiteData = FeatureCollection<GeoPolygon | LineString | Point, SiteProps> & {
	bbox: [number, number, number, number];
	attribution: string;
};

/** Untagged buildings render at this height so the street wall still reads. */
const DEFAULT_BUILDING_HEIGHT = 8;

/**
 * Decision (product): OSM rarely tags road width in Bangkok (2 of 849 ways here), so edges get a
 * right-of-way guessed from the highway class and the UI marks it as an estimate to confirm.
 */
const WIDTH_BY_CLASS: Record<string, number> = {
	trunk: 40,
	primary: 30,
	secondary: 20,
	tertiary: 12,
	unclassified: 8,
	residential: 8,
	living_street: 6,
	service: 6
};

/** `onProgress` gets 0..1 against `expectedBytes` (decompressed), capped below 1 until parsed. */
export async function loadSite(url: string, onProgress?: (p: number) => void, expectedBytes = 0): Promise<SiteData> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`site data ${res.status}`);
	const data = (await readJson(res, onProgress, expectedBytes)) as SiteData;
	for (const f of data.features) {
		const p = f.properties;
		if (p.kind === 'building' && p.heightSource === 'none') {
			p.height = DEFAULT_BUILDING_HEIGHT;
			p.heightSource = 'default';
		}
	}
	return data;
}

async function readJson(res: Response, onProgress: ((p: number) => void) | undefined, expected: number): Promise<unknown> {
	if (!onProgress || !res.body || expected <= 0) return res.json();
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let received = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		received += value.length;
		onProgress(Math.min(received / expected, 0.99));
	}
	const text = await new Blob(chunks as BlobPart[]).text();
	onProgress(1);
	return JSON.parse(text);
}

export function nearestStation(site: SiteData, ring: LngLat[]): { name: string; distance: number } | null {
	let best: { name: string; distance: number } | null = null;
	for (const f of site.features) {
		if (f.properties.kind !== 'station' || f.geometry.type !== 'Point') continue;
		const s = f.geometry.coordinates as LngLat;
		const d = Math.min(...ring.map((p) => haversine(p, s)));
		if (!best || d < best.distance) best = { name: f.properties.name || 'Station', distance: d };
	}
	return best;
}

const NOT_WALKABLE = new Set(['motorway', 'motorway_link', 'trunk_link', 'construction', 'proposed', 'raceway', 'bus_guideway']);
/** Plot corners farther than this from any path count as unreachable on foot. */
const MAX_SNAP_M = 80;

interface WalkGraph {
	nodes: LngLat[];
	/** Walking metres from the nearest station to each node. */
	toStation: Float64Array;
}

const walkGraphs = new WeakMap<SiteData, WalkGraph>();

/** Planar metres; under 0.1% off at plot scale and much cheaper than haversine. */
function fastDist(a: LngLat, b: LngLat): number {
	const kx = 111_320 * Math.cos((a[1] * Math.PI) / 180);
	return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_574);
}

/** Multi-source Dijkstra over the OSM path network, from every station at once. */
function walkGraph(site: SiteData): WalkGraph {
	const cached = walkGraphs.get(site);
	if (cached) return cached;
	const index = new Map<string, number>();
	const nodes: LngLat[] = [];
	const adj: [number, number][][] = [];
	const id = (c: LngLat) => {
		const k = `${c[0]},${c[1]}`;
		let i = index.get(k);
		if (i === undefined) {
			i = nodes.push(c) - 1;
			index.set(k, i);
			adj.push([]);
		}
		return i;
	};
	for (const f of site.features) {
		if (f.properties.kind !== 'road' || f.geometry.type !== 'LineString' || NOT_WALKABLE.has(f.properties.highway ?? '')) continue;
		const cs = f.geometry.coordinates as LngLat[];
		for (let k = 0; k + 1 < cs.length; k++) {
			const a = id(cs[k]);
			const b = id(cs[k + 1]);
			const w = fastDist(cs[k], cs[k + 1]);
			adj[a].push([b, w]);
			adj[b].push([a, w]);
		}
	}

	const toStation = new Float64Array(nodes.length).fill(Infinity);
	const heap: [number, number][] = [];
	const push = (d: number, n: number) => {
		heap.push([d, n]);
		for (let i = heap.length - 1; i > 0; ) {
			const p = (i - 1) >> 1;
			if (heap[p][0] <= heap[i][0]) break;
			[heap[p], heap[i]] = [heap[i], heap[p]];
			i = p;
		}
	};
	const pop = () => {
		const top = heap[0];
		const last = heap.pop() as [number, number];
		if (heap.length) {
			heap[0] = last;
			for (let i = 0; ; ) {
				const l = 2 * i + 1;
				const r = l + 1;
				let m = i;
				if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
				if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
				if (m === i) break;
				[heap[m], heap[i]] = [heap[i], heap[m]];
				i = m;
			}
		}
		return top;
	};

	for (const f of site.features) {
		if (f.properties.kind !== 'station' || f.geometry.type !== 'Point') continue;
		const s = f.geometry.coordinates as LngLat;
		let best = -1;
		let bestD = Infinity;
		nodes.forEach((n, i) => {
			const d = fastDist(s, n);
			if (d < bestD) [best, bestD] = [i, d];
		});
		if (best >= 0 && bestD < toStation[best]) {
			toStation[best] = bestD;
			push(bestD, best);
		}
	}
	while (heap.length) {
		const [d, n] = pop();
		if (d > toStation[n]) continue;
		for (const [m, w] of adj[n]) {
			if (d + w < toStation[m]) {
				toStation[m] = d + w;
				push(d + w, m);
			}
		}
	}

	const g = { nodes, toStation };
	walkGraphs.set(site, g);
	return g;
}

/**
 * Walking metres from the plot to the nearest station along OSM paths, or null if unreachable.
 * Decision (customer: General Machines): shown beside the straight line; the 500 m exception
 * still uses the straight line, as Plan 2556 states a radius.
 */
export function walkingDistance(site: SiteData, ring: LngLat[]): number | null {
	const { nodes, toStation } = walkGraph(site);
	let best = Infinity;
	for (let i = 0; i < nodes.length; i++) {
		if (!Number.isFinite(toStation[i])) continue;
		for (const p of ring) {
			const snap = fastDist(p, nodes[i]);
			if (snap <= MAX_SNAP_M && snap + toStation[i] < best) best = snap + toStation[i];
		}
	}
	return Number.isFinite(best) ? best : null;
}

export interface EdgeGuess extends PlotEdge {
	estimated: boolean;
}

/**
 * Tags each plot edge as a road when an OSM road centreline runs roughly parallel within
 * half its guessed width plus 6 m; everything else becomes a neighbour boundary.
 */
export function guessEdges(site: SiteData, ring: LngLat[]): EdgeGuess[] {
	const proj = new LocalProjection(ring[0]);
	const local = ring.map((p) => proj.toLocal(p));
	const roads = site.features
		.filter((f) => f.properties.kind === 'road' && f.geometry.type === 'LineString' && f.properties.highway! in WIDTH_BY_CLASS)
		.map((f) => ({ props: f.properties, pts: (f.geometry as LineString).coordinates.map((c) => proj.toLocal(c as LngLat)) }));

	return local.map((a, i) => {
		const b = local[(i + 1) % local.length];
		const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
		const dir = norm([b[0] - a[0], b[1] - a[1]]);
		let best: EdgeGuess | null = null;
		let bestD = Infinity;
		for (const r of roads) {
			const w = r.props.width ?? WIDTH_BY_CLASS[r.props.highway!];
			for (let k = 0; k + 1 < r.pts.length; k++) {
				const d = distToSegment(mid, r.pts[k], r.pts[k + 1]);
				if (d > w / 2 + 6 || d >= bestD) continue;
				const rd = norm([r.pts[k + 1][0] - r.pts[k][0], r.pts[k + 1][1] - r.pts[k][1]]);
				if (Math.abs(dir[0] * rd[0] + dir[1] * rd[1]) < 0.85) continue;
				bestD = d;
				best = { kind: 'road', width: w, name: r.props.name || r.props.nameTh || r.props.highway, estimated: r.props.width == null };
			}
		}
		return best ?? { kind: 'neighbour', width: 0, estimated: false };
	});
}

function norm([x, y]: Vec2): Vec2 {
	const l = Math.hypot(x, y) || 1;
	return [x / l, y / l];
}

/**
 * Demo corner plot at Soi Sukhumvit 50 and Soi Seang Uthai, about 520 m from BTS On Nut (just outside the 500 m exception), zone ย.7-20.
 * Built in a frame along Soi 50 (u east-north-east, n south), clear of both guessed road widths.
 */
export const DEMO_PLOT: LngLat[] = (() => {
	const proj = new LocalProjection([100.596, 13.704847]);
	const ang = (17 * Math.PI) / 180;
	const u: Vec2 = [Math.cos(ang), Math.sin(ang)];
	const n: Vec2 = [Math.sin(ang), -Math.cos(ang)];
	const pts: Vec2[] = [
		[-38, 6.5],
		[7.4, 6.5],
		[19.8, 58],
		[-8, 64],
		[-36, 56]
	];
	return pts
		.map(([s, t]) => proj.toLngLat([s * u[0] + t * n[0], s * u[1] + t * n[1]]))
		.map(([x, y]) => [Math.round(x * 1e7) / 1e7, Math.round(y * 1e7) / 1e7] as LngLat);
})();
