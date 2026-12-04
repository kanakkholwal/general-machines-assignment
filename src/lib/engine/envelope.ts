import { capsule, distToSegment, dist, dropSlivers, multiArea, subtract, toPolygon, type MultiPolygon, type Polygon, type Vec2 } from '#lib/geo/geometry.js';
import type { Assumptions, Envelope, Plot, PlotEdge, Regime } from './types';

export const HIGH_RISE_HEIGHT = 23;
export const LOW_RISE_HEIGHT = 9;
export const EXTRA_LARGE_GFA = 10_000;
const MIN_PLATE_AREA = 60;
const MAX_FLOORS = 80;

/** Setback from the plot line along one edge, metres. MR 55 ข้อ 41, 42, 50 and MR 33 ข้อ 4. */
export function edgeSetback(edge: PlotEdge, regime: Regime): number {
	let s: number;
	switch (edge.kind) {
		case 'road': {
			const w = edge.width;
			// ข้อ 41 (1) measures from the road centreline; the plot line sits w/2 from it.
			if (w < 10) s = Math.max(0, 6 - w / 2);
			else if (w <= 20) s = w / 10;
			else s = 2;
			break;
		}
		case 'water':
			s = edge.width < 10 ? 3 : 6;
			break;
		case 'neighbour':
			s = regime === 'low' ? 2 : 3;
			break;
	}
	return regime === 'high' ? Math.max(s, 6) : s;
}

export interface RoadGroup {
	edges: number[];
	width: number;
	length: number;
	dir: Vec2;
}

/** Consecutive road edges of equal width are treated as one road. */
export function roadGroups(plot: Plot): RoadGroup[] {
	const n = plot.edges.length;
	const isRoad = (i: number) => plot.edges[i].kind === 'road';
	const groups: RoadGroup[] = [];
	const seen = new Set<number>();
	// Start each walk at an edge whose predecessor is not part of the same road.
	for (let k = 0; k < n; k++) {
		if (!isRoad(k) || seen.has(k)) continue;
		let start = k;
		for (let step = 0; step < n; step++) {
			const prev = (start - 1 + n) % n;
			if (prev === k || !isRoad(prev) || plot.edges[prev].width !== plot.edges[k].width) break;
			start = prev;
		}
		const g: RoadGroup = { edges: [], width: plot.edges[k].width, length: 0, dir: [0, 0] };
		for (let i = start, c = 0; c < n; i = (i + 1) % n, c++) {
			if (!isRoad(i) || plot.edges[i].width !== g.width || seen.has(i)) break;
			seen.add(i);
			g.edges.push(i);
			const a = plot.ring[i];
			const b = plot.ring[(i + 1) % n];
			g.length += dist(a, b);
			g.dir = [g.dir[0] + (b[0] - a[0]), g.dir[1] + (b[1] - a[1])];
		}
		groups.push(g);
	}
	return groups;
}

export interface HeightPlaneRoad {
	edges: number[];
	width: number;
}

/**
 * Roads capping height (MR 55 ข้อ 44 to 46). Unequal roads at a corner or parallel within 60 m: the wider applies.
 * Decision (customer: General Machines): other multi-road cases apply every road's plane, the conservative reading of
 * "the road nearest the building", since which road is nearest depends on the final design.
 */
export function heightPlaneRoads(plot: Plot, groups: RoadGroup[]): { roads: HeightPlaneRoad[]; rule: string } {
	if (groups.length <= 1) return { roads: groups, rule: 'single road (ข้อ 44)' };
	const widths = new Set(groups.map((g) => g.width));
	if (widths.size === 1) return { roads: groups, rule: 'equal-width roads, all planes applied (ข้อ 44)' };
	const widest = groups.reduce((a, b) => (b.width > a.width ? b : a));
	const others = groups.filter((g) => g !== widest);
	const angle = (a: Vec2, b: Vec2) => {
		const d = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
		return Math.acos(Math.min(1, Math.abs(d)));
	};
	const parallel = others.every((g) => angle(g.dir, widest.dir) < Math.PI / 6);
	if (parallel) {
		const gap = Math.max(...others.map((g) => separation(plot, g, widest)));
		if (gap <= 60) return { roads: [widest], rule: 'two parallel roads within 60 m, wider road governs (ข้อ 45)' };
		return { roads: groups, rule: 'parallel roads over 60 m apart, all planes applied (ข้อ 44)' };
	}
	return { roads: [widest], rule: 'corner of unequal roads, wider road governs (ข้อ 46)' };
}

function separation(plot: Plot, a: RoadGroup, b: RoadGroup): number {
	const n = plot.ring.length;
	let best = 0;
	for (const i of a.edges) {
		const p = plot.ring[i];
		let d = Infinity;
		for (const j of b.edges) d = Math.min(d, distToSegment(p, plot.ring[j], plot.ring[(j + 1) % n]));
		best = Math.max(best, d);
	}
	return best;
}

function edgeCapsules(plot: Plot, edgeIdx: number[], radius: (i: number) => number): Polygon[] {
	const n = plot.ring.length;
	const out: Polygon[] = [];
	for (const i of edgeIdx) {
		const c = capsule(plot.ring[i], plot.ring[(i + 1) % n], radius(i));
		if (c) out.push(c);
	}
	return out;
}

export function regimeMaxHeight(regime: Regime): number {
	if (regime === 'low') return LOW_RISE_HEIGHT;
	if (regime === 'mid') return HIGH_RISE_HEIGHT - 0.01;
	return Infinity;
}

/**
 * Stepped envelope: floor k's plate is the ground footprint minus, for every governing road,
 * the band where 2 x (distance to the plot line + road width) is below the floor's top height.
 */
export function buildEnvelope(plot: Plot, regime: Regime, a: Assumptions, planeRoads: HeightPlaneRoad[]): Envelope {
	const n = plot.ring.length;
	const setbacks = plot.edges.map((e) => edgeSetback(e, regime));
	const all = plot.edges.map((_, i) => i);
	let footprint: MultiPolygon = subtract(
		[toPolygon(plot.ring)],
		edgeCapsules(plot, all, (i) => setbacks[i])
	);
	footprint = dropSlivers(footprint, MIN_PLATE_AREA, a.minBuildingWidth);
	const footprintArea = multiArea(footprint);

	const env: Envelope = { regime, footprint, footprintArea, setbacks, plates: [], maxHeight: 0 };
	if (footprintArea < MIN_PLATE_AREA) {
		env.blocked = 'No buildable area left after setbacks';
		return env;
	}

	const cap = regimeMaxHeight(regime);
	let plate = footprint;
	let base = 0;
	for (let k = 0; k < MAX_FLOORS; k++) {
		const h = k === 0 ? a.groundFloorHeight : a.floorToFloor;
		const top = base + h;
		if (top > cap) break;
		const cutters: Polygon[] = [];
		for (const road of planeRoads) {
			const r = top / 2 - road.width;
			if (r > 0) cutters.push(...edgeCapsules(plot, road.edges, () => r));
		}
		plate = dropSlivers(subtract(plate, cutters), MIN_PLATE_AREA, a.minBuildingWidth);
		const area = multiArea(plate);
		if (area < MIN_PLATE_AREA) break;
		env.plates.push({ index: k, base, top, shape: plate, area });
		env.maxHeight = top;
		base = top;
	}
	if (n < 3) env.blocked = 'Plot needs at least three corners';
	return env;
}
