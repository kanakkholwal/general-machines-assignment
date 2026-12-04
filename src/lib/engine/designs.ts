import { bbox, capsule, intersect, multiArea, subtract, type MultiPolygon, type Polygon, type Vec2 } from '#lib/geo/geometry.js';
import { BUILDING_TYPES, requiredParking } from '#lib/rules/building-types.js';
import type { Assumptions, Design, DesignFloor, DesignId, Envelope, FloorPlate, Inputs, Regime } from './types';

const TOWER_MAX_LENGTH = 45;
const TOWER_MAX_DEPTH = 22;
const SLAB_DEPTH = 16;
const COURTYARD_WING = 10;
const PLACEMENT_SAMPLES = 9;

type Frame = { u: Vec2; v: Vec2 };

function frameFrom(dir: Vec2): Frame {
	const len = Math.hypot(dir[0], dir[1]) || 1;
	const u: Vec2 = [dir[0] / len, dir[1] / len];
	return { u, v: [-u[1], u[0]] };
}

function orientedRect(c: Vec2, f: Frame, len: number, depth: number): Polygon {
	const hl = len / 2;
	const hd = depth / 2;
	const p = (a: number, b: number): Vec2 => [c[0] + f.u[0] * a + f.v[0] * b, c[1] + f.u[1] * a + f.v[1] * b];
	const ring = [p(-hl, -hd), p(hl, -hd), p(hl, hd), p(-hl, hd)];
	return [[...ring, ring[0]]];
}

function toFrame(p: Vec2, f: Frame): Vec2 {
	return [p[0] * f.u[0] + p[1] * f.u[1], p[0] * f.v[0] + p[1] * f.v[1]];
}

function fromFrame(a: number, b: number, f: Frame): Vec2 {
	return [f.u[0] * a + f.v[0] * b, f.u[1] * a + f.v[1] * b];
}

function shapePoints(mp: MultiPolygon): Vec2[] {
	return mp.flatMap((poly) => poly[0] as Vec2[]);
}

/** Grid-search the rectangle position (in frame `f`) that keeps the most of `ref`. */
function bestRect(ref: MultiPolygon, f: Frame, maxLen: number, maxDepth: number): Polygon | null {
	const pts = shapePoints(ref).map((p) => toFrame(p, f));
	if (pts.length === 0) return null;
	const [minA, minB, maxA, maxB] = bbox(pts);
	const len = Math.min(maxLen, maxA - minA);
	const depth = Math.min(maxDepth, maxB - minB);
	if (len <= 0 || depth <= 0) return null;
	let best: Polygon | null = null;
	let bestArea = -1;
	for (let i = 0; i < PLACEMENT_SAMPLES; i++) {
		for (let j = 0; j < PLACEMENT_SAMPLES; j++) {
			const a = minA + len / 2 + ((maxA - minA - len) * i) / (PLACEMENT_SAMPLES - 1);
			const b = minB + depth / 2 + ((maxB - minB - depth) * j) / (PLACEMENT_SAMPLES - 1);
			const rect = orientedRect(fromFrame(a, b, f), f, len, depth);
			const area = multiArea(intersect(ref, [rect]));
			if (area > bestArea + 1e-6) {
				bestArea = area;
				best = rect;
			}
		}
	}
	return best;
}

/** Keeps the part of `shape` within a band along u, sized to reach `target` m². */
function trimToArea(shape: MultiPolygon, target: number, f: Frame): MultiPolygon {
	const full = multiArea(shape);
	if (full <= target) return shape;
	const pts = shapePoints(shape).map((p) => toFrame(p, f));
	const [minA, minB, maxA, maxB] = bbox(pts);
	const midB = (minB + maxB) / 2;
	const depth = maxB - minB + 2;
	let lo = 0;
	let hi = maxA - minA;
	let out = shape;
	for (let it = 0; it < 18; it++) {
		const len = (lo + hi) / 2;
		const c = fromFrame(minA + len / 2, midB, f);
		const cut = intersect(shape, [orientedRect(c, f, len, depth)]);
		const a = multiArea(cut);
		if (a > target) hi = len;
		else {
			lo = len;
			out = cut;
		}
	}
	return out;
}

function erode(shape: MultiPolygon, d: number): MultiPolygon {
	const cutters: Polygon[] = [];
	for (const poly of shape) {
		for (const ring of poly) {
			for (let i = 0; i + 1 < ring.length; i++) {
				const c = capsule(ring[i] as Vec2, ring[i + 1] as Vec2, d);
				if (c) cutters.push(c);
			}
		}
	}
	return subtract(shape, cutters);
}

interface Program {
	units: (main: number) => number;
	parkingSpaces: (main: number) => number;
}

function programFor(inputs: Inputs): Program {
	const { type, assumptions: a } = inputs;
	const bt = BUILDING_TYPES[type];
	const units = (main: number) => (bt.defaultUnitSize === null ? 0 : Math.floor((main * a.efficiency) / a.unitSize));
	return {
		units,
		parkingSpaces: (main) => requiredParking(type, main, units(main), a.unitSize)
	};
}

/**
 * Largest main (non-parking) area whose total with its parking area stays within `capacity`.
 * Decision (customer: General Machines): parking floors count toward FAR; podium parking, no basement.
 */
export function solveMainArea(capacity: number, prog: Program, a: Assumptions, maxUnits = Infinity): number {
	let lo = 0;
	let hi = capacity;
	for (let it = 0; it < 40; it++) {
		const m = (lo + hi) / 2;
		const total = m + prog.parkingSpaces(m) * a.parkingGrossPerSpace;
		if (total <= capacity && prog.units(m) <= maxUnits) lo = m;
		else hi = m;
	}
	return lo;
}

interface StackSpec {
	/** Shape available at each level for parking/lobby (podium) and for main floors. */
	podium: (p: FloorPlate) => MultiPolygon;
	main: (p: FloorPlate) => MultiPolygon;
	frame: Frame;
}

/** Lobby at grade, parking above it, then main floors until the main-area target is met. */
function stack(plates: FloorPlate[], spec: StackSpec, mainTarget: number, parkingArea: number): DesignFloor[] {
	const floors: DesignFloor[] = [];
	let main = 0;
	let parking = 0;
	for (const p of plates) {
		const isLobby = p.index === 0;
		const needParking = !isLobby && parking < parkingArea - 1e-6;
		let shape = isLobby || needParking ? spec.podium(p) : spec.main(p);
		let area = multiArea(shape);
		if (area < 1) continue;
		if (needParking) {
			floors.push({ ...p, shape, area, use: 'parking' });
			parking += area;
			continue;
		}
		const remaining = mainTarget - main;
		if (remaining <= 1) break;
		if (area > remaining) {
			shape = trimToArea(shape, remaining, spec.frame);
			area = multiArea(shape);
		}
		floors.push({ ...p, shape, area, use: isLobby ? 'lobby' : 'main' });
		main += area;
	}
	return floors;
}

export interface DesignContext {
	inputs: Inputs;
	plotArea: number;
	gfaCap: number;
	maxUnits: number;
	envelopes: Record<Regime, Envelope>;
	roadDir: Vec2;
	longEdgeDir: Vec2;
}

const META: Record<DesignId, { name: string; summary: string }> = {
	max: { name: 'Max envelope', summary: 'Fills the stepped envelope up to the floor-area cap. The theoretical maximum.' },
	tower: { name: 'Podium + tower', summary: 'Parking podium on the full plate, slim tower above it, stepped back for the height plane.' },
	slab: { name: 'Slab block', summary: `A ${SLAB_DEPTH} m deep bar along the plot's longest edge, double-loaded corridor.` },
	courtyard: { name: 'Courtyard block', summary: `${COURTYARD_WING} m deep wings around a central court, kept under 23 m.` }
};

function regimesFor(id: DesignId): Regime[] {
	return id === 'courtyard' ? ['mid', 'low'] : ['high', 'mid', 'low'];
}

function specFor(id: DesignId, env: Envelope, ctx: DesignContext): StackSpec | null {
	const roadFrame = frameFrom(ctx.roadDir);
	const plates = env.plates;
	switch (id) {
		case 'max':
			return { podium: (p) => p.shape, main: (p) => p.shape, frame: roadFrame };
		case 'tower': {
			const ref = plates[Math.min(plates.length - 1, 3)]?.shape ?? env.footprint;
			const rect = bestRect(ref, roadFrame, TOWER_MAX_LENGTH, TOWER_MAX_DEPTH);
			if (!rect) return null;
			return { podium: (p) => p.shape, main: (p) => intersect(p.shape, [rect]), frame: roadFrame };
		}
		case 'slab': {
			const f = frameFrom(ctx.longEdgeDir);
			const bar = bestRect(env.footprint, f, 1e4, SLAB_DEPTH);
			if (!bar) return null;
			const clip = (p: FloorPlate) => intersect(p.shape, [bar]);
			return { podium: clip, main: clip, frame: f };
		}
		case 'courtyard': {
			const ring = (p: FloorPlate) => {
				const core = erode(p.shape, COURTYARD_WING);
				return multiArea(core) < 36 ? p.shape : subtract(p.shape, core);
			};
			return { podium: ring, main: ring, frame: roadFrame };
		}
	}
}

export function generateDesign(id: DesignId, ctx: DesignContext): Omit<Design, 'checks'> {
	const { inputs, plotArea } = ctx;
	const a = inputs.assumptions;
	const prog = programFor(inputs);
	let best: Omit<Design, 'checks'> | null = null;

	for (const regime of regimesFor(id)) {
		const env = ctx.envelopes[regime];
		if (env.blocked || env.plates.length === 0) continue;
		const spec = specFor(id, env, ctx);
		if (!spec) continue;
		const regimeCap = regime === 'high' ? Infinity : 9_999;
		let cap = Math.min(ctx.gfaCap, regimeCap);
		const capacity = env.plates.reduce((s, p) => s + multiArea(p.index === 0 ? spec.podium(p) : spec.main(p)), 0);
		cap = Math.min(cap, capacity);

		let floors: DesignFloor[] = [];
		let mainTarget = solveMainArea(cap, prog, a, ctx.maxUnits);
		for (let it = 0; it < 6; it++) {
			const spaces = prog.parkingSpaces(mainTarget);
			floors = stack(env.plates, spec, mainTarget, spaces * a.parkingGrossPerSpace);
			const gfa = floors.reduce((s, f) => s + f.area, 0);
			const provided = Math.floor(floors.filter((f) => f.use === 'parking').reduce((s, f) => s + f.area, 0) / a.parkingGrossPerSpace);
			const over = gfa - cap;
			if (over <= 1 && provided >= spaces) break;
			mainTarget = Math.max(0, mainTarget - Math.max(over, a.parkingGrossPerSpace * Math.max(0, spaces - provided)) - 1);
		}

		const design = summarise(id, regime, floors, plotArea, prog, a);
		if (!best || design.gfa > best.gfa) best = design;
	}

	return (
		best ?? {
			...emptyDesign(id),
			unavailable: 'No buildable envelope for this design on this plot'
		}
	);
}

function emptyDesign(id: DesignId): Omit<Design, 'checks'> {
	return {
		id,
		...META[id],
		regime: 'low',
		floors: [],
		gfa: 0,
		mainArea: 0,
		parkingArea: 0,
		height: 0,
		groundCoverage: 0,
		openSpace: 0,
		units: 0,
		netArea: 0,
		parkingRequired: 0,
		parkingProvided: 0
	};
}

function summarise(id: DesignId, regime: Regime, floors: DesignFloor[], plotArea: number, prog: Program, a: Assumptions): Omit<Design, 'checks'> {
	const sum = (pred: (f: DesignFloor) => boolean) => floors.filter(pred).reduce((s, f) => s + f.area, 0);
	const mainArea = sum((f) => f.use !== 'parking');
	const parkingArea = sum((f) => f.use === 'parking');
	const groundCoverage = floors[0]?.area ?? 0;
	const units = prog.units(mainArea);
	return {
		id,
		...META[id],
		regime,
		floors,
		gfa: mainArea + parkingArea,
		mainArea,
		parkingArea,
		height: floors.at(-1)?.top ?? 0,
		groundCoverage,
		openSpace: Math.max(0, plotArea - groundCoverage),
		units,
		netArea: units > 0 ? units * a.unitSize : mainArea * a.efficiency,
		parkingRequired: prog.parkingSpaces(mainArea),
		parkingProvided: Math.floor(parkingArea / a.parkingGrossPerSpace)
	};
}
