import { describe, expect, it } from 'vitest';
import { Y7 } from '#lib/rules/zone.js';
import { requiredParking } from '#lib/rules/building-types.js';
import { compute } from './index';
import { edgeSetback, heightPlaneRoads, roadGroups } from './envelope';
import type { Assumptions, Inputs, Plot } from './types';

const A: Assumptions = {
	groundFloorHeight: 4.5,
	floorToFloor: 3,
	efficiency: 0.72,
	unitSize: 35,
	parkingGrossPerSpace: 30,
	farBonus: 0,
	minBuildingWidth: 6
};

// 40 m frontage on a 12 m soi along y = 0, 50 m deep, neighbours elsewhere.
const rect: Plot = {
	ring: [
		[0, 0],
		[40, 0],
		[40, 50],
		[0, 50]
	],
	edges: [
		{ kind: 'road', width: 12 },
		{ kind: 'neighbour', width: 0 },
		{ kind: 'neighbour', width: 0 },
		{ kind: 'neighbour', width: 0 }
	]
};

const inputs = (over: Partial<Inputs> = {}): Inputs => ({
	plot: rect,
	zone: Y7,
	type: 'condo',
	stationDistance: 900,
	assumptions: A,
	...over
});

describe('edge setbacks (MR 55 ข้อ 41, 50; MR 33 ข้อ 4)', () => {
	it('measures narrow roads from the centreline', () => {
		expect(edgeSetback({ kind: 'road', width: 8 }, 'mid')).toBeCloseTo(2);
		expect(edgeSetback({ kind: 'road', width: 4 }, 'mid')).toBeCloseTo(4);
	});
	it('uses a tenth of the width for 10 to 20 m roads, 2 m above', () => {
		expect(edgeSetback({ kind: 'road', width: 16 }, 'mid')).toBeCloseTo(1.6);
		expect(edgeSetback({ kind: 'road', width: 30 }, 'mid')).toBeCloseTo(2);
	});
	it('applies 6 m everywhere for high-rise', () => {
		expect(edgeSetback({ kind: 'road', width: 30 }, 'high')).toBe(6);
		expect(edgeSetback({ kind: 'neighbour', width: 0 }, 'high')).toBe(6);
	});
});

describe('envelope on a 40 x 50 m plot, 12 m road', () => {
	const r = compute(inputs());

	it('cuts the mid-rise footprint by 1.2 m at the road and 3 m elsewhere', () => {
		expect(r.envelopes.mid.footprintArea).toBeCloseTo(34 * 45.8, 0);
	});

	it('cuts the high-rise footprint by 6 m all round', () => {
		expect(r.envelopes.high.footprintArea).toBeCloseTo(28 * 38, 0);
	});

	it('steps the high-rise plate back once 2 x (d + 12) < h', () => {
		const p = r.envelopes.high.plates.find((pl) => Math.abs(pl.top - 61.5) < 1e-6);
		expect(p).toBeDefined();
		// y >= 61.5 / 2 - 12 = 18.75 from the road line
		expect(p!.area).toBeCloseTo(28 * (44 - 18.75), 0);
	});

	it('caps condo floor area at 10,000 m² away from stations', () => {
		expect(r.gfaCap).toBe(10_000);
		for (const d of r.designs) expect(d.gfa).toBeLessThanOrEqual(10_001);
	});

	it('fills every design to within one floor of its cap and passes FAR', () => {
		const max = r.designs[0];
		expect(max.gfa).toBeGreaterThan(9_000);
		expect(max.checks.find((c) => c.id === 'far')?.status).toBe('pass');
	});

	it('provides the parking it requires', () => {
		for (const d of r.designs.filter((x) => !x.unavailable)) expect(d.parkingProvided).toBeGreaterThanOrEqual(d.parkingRequired);
	});

	it('floor areas add up to the reported total', () => {
		for (const d of r.designs) expect(d.floors.reduce((s, f) => s + f.area, 0)).toBeCloseTo(d.gfa, 3);
	});
});

describe('zone exceptions', () => {
	it('lifts the condo cap within 500 m of a station', () => {
		const r = compute(inputs({ stationDistance: 300 }));
		expect(r.gfaCap).toBeCloseTo(10_000, 0);
		expect(r.gfaCapReason.startsWith('FAR')).toBe(true);
	});
	it('limits offices to 1,000 m² without a 16 m road or station', () => {
		const r = compute(inputs({ type: 'office' }));
		expect(r.gfaCap).toBe(1_000);
	});
});

describe('parking (BKK 2544 ข้อ 84)', () => {
	it('follows the hotel ladder', () => {
		expect(requiredParking('hotel', 1_500, 30, 32)).toBe(10);
		expect(requiredParking('hotel', 1_500, 100, 32)).toBe(24);
		expect(requiredParking('hotel', 1_500, 120, 32)).toBe(26);
	});
	it('uses the large-building rate when it is higher', () => {
		expect(requiredParking('condo', 9_000, 185, 35)).toBe(75);
		expect(requiredParking('condo', 9_000, 100, 65)).toBe(100);
	});
});

describe('multi-road height plane (MR 55 ข้อ 45, 46)', () => {
	it('lets the wider road govern at a corner', () => {
		const corner: Plot = {
			ring: rect.ring,
			edges: [
				{ kind: 'road', width: 8 },
				{ kind: 'road', width: 20 },
				{ kind: 'neighbour', width: 0 },
				{ kind: 'neighbour', width: 0 }
			]
		};
		const p = heightPlaneRoads(corner, roadGroups(corner));
		expect(p.roads).toHaveLength(1);
		expect(p.roads[0].width).toBe(20);
	});
});
