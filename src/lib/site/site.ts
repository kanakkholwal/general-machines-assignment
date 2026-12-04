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

export async function loadSite(url: string): Promise<SiteData> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`site data ${res.status}`);
	const data = (await res.json()) as SiteData;
	for (const f of data.features) {
		const p = f.properties;
		if (p.kind === 'building' && p.heightSource === 'none') {
			p.height = DEFAULT_BUILDING_HEIGHT;
			p.heightSource = 'default';
		}
	}
	return data;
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
