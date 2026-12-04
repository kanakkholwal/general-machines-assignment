import { dist, ringArea, type Vec2 } from '#lib/geo/geometry.js';
import { BUILDING_TYPES } from '#lib/rules/building-types.js';
import { SRC } from '#lib/rules/sources.js';
import { STATION_RADIUS_M } from '#lib/rules/zone.js';
import { fmtArea, fmtM } from '#lib/format.js';
import { designChecks } from './checks';
import { generateDesign, type DesignContext } from './designs';
import { buildEnvelope, edgeSetback, heightPlaneRoads, roadGroups, HIGH_RISE_HEIGHT } from './envelope';
import type { Design, DesignId, Envelope, Inputs, Regime, Result, RuleRow } from './types';

export * from './types';

const DESIGN_IDS: DesignId[] = ['max', 'tower', 'slab', 'courtyard'];
const REGIMES: Regime[] = ['low', 'mid', 'high'];

function longestEdgeDir(ring: Vec2[]): Vec2 {
	let best: Vec2 = [1, 0];
	let len = 0;
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i];
		const b = ring[(i + 1) % ring.length];
		const d = dist(a, b);
		if (d > len) {
			len = d;
			best = [b[0] - a[0], b[1] - a[1]];
		}
	}
	return best;
}

export function compute(inputs: Inputs): Result {
	const t0 = performance.now();
	const { plot, zone, type, assumptions: a } = inputs;
	const bt = BUILDING_TYPES[type];
	const plotArea = ringArea(plot.ring);
	const warnings: string[] = [];

	const groups = roadGroups(plot);
	const widestRoad = Math.max(0, ...groups.map((g) => g.width));
	const nearStation = inputs.stationDistance <= STATION_RADIUS_M;
	if (groups.length === 0) warnings.push('No edge is marked as a road. A landlocked plot cannot get a building permit.');
	const plane = heightPlaneRoads(plot, groups);

	const envelopes = Object.fromEntries(REGIMES.map((r) => [r, buildEnvelope(plot, r, a, plane.roads)])) as Record<Regime, Envelope>;
	const highFrontage = groups.some((g) => g.width >= 10 && g.length >= 12);
	if (!highFrontage) {
		envelopes.high.blocked = 'High-rise needs ≥ 12 m of frontage on a road ≥ 10 m (MR 33 ข้อ 2)';
		envelopes.high.plates = [];
	}

	const maxGfaFar = zone.far * plotArea * (1 + Math.min(0.2, a.farBonus));
	let gfaCap = maxGfaFar;
	let gfaCapReason = `FAR ${zone.far}${a.farBonus > 0 ? ` + ${Math.round(a.farBonus * 100)}% bonus` : ''}`;
	let maxUnits = Infinity;
	const cap = zone.caps[type];
	if (cap) {
		const exception = widestRoad >= cap.exceptRoadWidth || nearStation;
		const limit = exception ? (cap.hardLimit ?? Infinity) : cap.limit;
		if (cap.unit === 'gfa' && limit < gfaCap) {
			gfaCap = limit;
			gfaCapReason = `${zone.code} ${bt.label.toLowerCase()} limit`;
		}
		if (cap.unit === 'rooms' && Number.isFinite(limit)) maxUnits = limit;
	}
	if (widestRoad < 18) {
		const extraLargeCap = 30_000;
		if (gfaCap > extraLargeCap) {
			gfaCap = extraLargeCap;
			gfaCapReason = 'over 30,000 m² needs an 18 m road (MR 33 ข้อ 2)';
		}
	}

	const ctx: DesignContext = {
		inputs,
		plotArea,
		gfaCap,
		maxUnits,
		envelopes,
		roadDir: groups[0]?.dir ?? longestEdgeDir(plot.ring),
		longEdgeDir: longestEdgeDir(plot.ring)
	};
	const checkCtx = {
		inputs,
		plotArea,
		maxGfaFar,
		nearStation,
		widestRoad,
		groups,
		setbacks: Object.fromEntries(REGIMES.map((r) => [r, plot.edges.map((e) => edgeSetback(e, r))])) as Record<Regime, number[]>
	};
	const designs: Design[] = DESIGN_IDS.map((id) => {
		const d = generateDesign(id, ctx);
		return { ...d, checks: designChecks(d, checkCtx) };
	});

	const max = designs[0];
	const highEnv = envelopes.high;
	const planeBinds = REGIMES.some((r) => {
		const e = envelopes[r];
		const top = e.plates.at(-1);
		return top !== undefined && top.area < e.footprintArea - 1;
	});
	const rules: RuleRow[] = [
		{
			id: 'far',
			label: 'Floor area ratio',
			labelTh: 'FAR',
			value: `${zone.far} : 1 → ${fmtArea(maxGfaFar)}`,
			binding: gfaCapReason.startsWith('FAR') && max.gfa >= 0.97 * gfaCap,
			source: SRC.far
		},
		{
			id: 'osr',
			label: 'Open space ratio',
			labelTh: 'OSR',
			value: `≥ ${(zone.osr * 100).toFixed(1)}% of floor area, half planted`,
			binding: false,
			source: SRC.osr
		},
		...(cap
			? [
					{
						id: 'zone-cap',
						label: cap.unit === 'rooms' ? 'Hotel rooms' : `${bt.label} floor area`,
						labelTh: 'ข้อห้ามใน ย.7',
						value:
							cap.unit === 'rooms'
								? `≤ 50 rooms unless road ≥ ${cap.exceptRoadWidth} m or station ≤ 500 m`
								: `≤ ${cap.limit.toLocaleString()} m² unless road ≥ ${cap.exceptRoadWidth} m or station ≤ 500 m${cap.hardLimit ? `; never > ${cap.hardLimit.toLocaleString()} m²` : ''}`,
						binding: !gfaCapReason.startsWith('FAR') || Number.isFinite(maxUnits),
						source: cap.unit === 'rooms' ? SRC.hotel50 : type === 'office' ? SRC.office1k : SRC.residential10k,
						note: nearStation
							? `Station ${Math.round(inputs.stationDistance)} m in a straight line: exception met.`
							: `Station ${Math.round(inputs.stationDistance)} m in a straight line; the 500 m radius is not walking distance.`
					}
				]
			: []),
		{
			id: 'road-setback',
			label: 'Road setback',
			labelTh: 'ระยะร่นจากถนน',
			value: groups.length ? groups.map((g) => `${fmtM(g.width)} road → ${fmtM(edgeSetback({ kind: 'road', width: g.width }, 'mid'))}`).join('; ') : 'no road',
			binding: true,
			source: SRC.roadSetback
		},
		{
			id: 'neighbour-setback',
			label: 'Neighbour setback (walls with windows)',
			labelTh: 'ระยะห่างเขตที่ดิน',
			value: '2 m up to 9 m tall, 3 m up to 23 m, 6 m for high-rise',
			binding: plot.edges.some((e) => e.kind === 'neighbour'),
			source: SRC.neighbourSetback
		},
		{
			id: 'height-plane',
			label: 'Height vs road width',
			labelTh: 'ความสูงอาคาร',
			value: `2 × distance to far side of road; ${plane.rule}`,
			binding: planeBinds,
			source: SRC.heightPlane
		},
		{
			id: 'high-rise',
			label: 'High-rise (≥ 23 m) or extra-large (≥ 10,000 m²)',
			labelTh: 'อาคารสูง / อาคารขนาดใหญ่พิเศษ',
			value: highEnv.blocked ? `Not allowed: ${highEnv.blocked}` : `Allowed: 6 m setback all round, max ${fmtM(highEnv.maxHeight)} under the height plane`,
			binding: true,
			source: SRC.highRiseFrontage
		},
		{
			id: 'parking',
			label: 'Parking',
			labelTh: 'ที่จอดรถ',
			value:
				type === 'hotel'
					? '10 for first 30 rooms, then 1 per 5 rooms (1 per 10 above 100); large building 1 per 120 m²'
					: type === 'office'
						? '1 per 60 m²; large building 1 per 120 m², whichever is more'
						: '1 per unit if units ≥ 60 m²; large building 1 per 120 m², whichever is more',
			binding: true,
			source: SRC.parking
		}
	];

	if (plotArea < 100) warnings.push('Plot under 100 m² is too small for a multi-unit building.');
	if (plotArea > 50_000) warnings.push('Plot over 50,000 m² usually needs a master plan; results are indicative.');
	if (max.height > 0 && max.height < HIGH_RISE_HEIGHT && !highEnv.blocked && highEnv.plates.length === 0)
		warnings.push('The height plane keeps every option under 23 m on this road.');

	return {
		plotArea,
		maxGfaFar,
		gfaCap,
		gfaCapReason,
		nearStation,
		widestRoad,
		envelopes,
		designs,
		rules,
		warnings,
		millis: performance.now() - t0
	};
}
