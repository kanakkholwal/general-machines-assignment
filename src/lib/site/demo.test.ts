import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { compute } from '#lib/engine/index.js';
import { LocalProjection } from '#lib/geo/projection.js';
import { Y7 } from '#lib/rules/zone.js';
import { DEMO_PLOT, guessEdges, nearestStation, walkingDistance, type SiteData } from './site.js';

const site = JSON.parse(readFileSync('static/data/site-onnut.json', 'utf8')) as SiteData;

test('demo plot fronts Soi Sukhumvit 50 and sits just outside 500 m of BTS On Nut', () => {
	const edges = guessEdges(site, DEMO_PLOT);
	const roads = edges.filter((e) => e.kind === 'road');
	expect(roads.map((e) => e.name)).toEqual(['Soi Sukhumvit 50', 'Soi Seang Uthai']);
	const st = nearestStation(site, DEMO_PLOT)!;
	expect(st.distance).toBeGreaterThan(500);

	const walk = walkingDistance(site, DEMO_PLOT);
	expect(walk).not.toBeNull();
	expect(walk as number).toBeGreaterThanOrEqual(st.distance);
	console.log('walk', walk);

	const proj = new LocalProjection(DEMO_PLOT[0]);
	const t0 = performance.now();
	const r = compute({
		plot: { ring: DEMO_PLOT.map((p) => proj.toLocal(p)).reverse(), edges: [...edges].reverse() },
		zone: Y7,
		type: 'condo',
		stationDistance: st.distance,
		assumptions: { groundFloorHeight: 4.5, floorToFloor: 3.1, efficiency: 0.72, unitSize: 35, parkingGrossPerSpace: 30, farBonus: 0, minBuildingWidth: 6 }
	});
	console.log(
		JSON.stringify(
			{
				ms: performance.now() - t0,
				area: r.plotArea,
				cap: r.gfaCap,
				why: r.gfaCapReason,
				station: st,
				designs: r.designs.map((d) => ({
					id: d.id,
					gfa: Math.round(d.gfa),
					h: d.height,
					floors: d.floors.length,
					regime: d.regime,
					fail: d.checks.filter((c) => c.status === 'fail').map((c) => c.id),
					un: d.unavailable
				}))
			},
			null,
			1
		)
	);
});
