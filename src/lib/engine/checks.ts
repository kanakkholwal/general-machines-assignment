import { BUILDING_TYPES } from '#lib/rules/building-types.js';
import { SRC } from '#lib/rules/sources.js';
import type { Check, Design, Inputs, PlotEdge } from './types';
import type { RoadGroup } from './envelope';
import { fmtArea, fmtM } from '#lib/format.js';

export interface CheckContext {
	inputs: Inputs;
	plotArea: number;
	maxGfaFar: number;
	nearStation: boolean;
	widestRoad: number;
	groups: RoadGroup[];
	setbacks: Record<Design['regime'], number[]>;
}

const pf = (ok: boolean): Check['status'] => (ok ? 'pass' : 'fail');

function edgeSummary(edges: PlotEdge[], setbacks: number[]): string {
	const byKind = new Map<string, number[]>();
	edges.forEach((e, i) => {
		const list = byKind.get(e.kind) ?? [];
		list.push(setbacks[i]);
		byKind.set(e.kind, list);
	});
	return [...byKind.entries()]
		.map(([k, v]) => `${k} ${fmtM(Math.min(...v))}${Math.max(...v) !== Math.min(...v) ? ` to ${fmtM(Math.max(...v))}` : ''}`)
		.join(', ');
}

export function designChecks(d: Omit<Design, 'checks'>, c: CheckContext): Check[] {
	const { inputs, plotArea } = c;
	const zone = inputs.zone;
	const bt = BUILDING_TYPES[inputs.type];
	const checks: Check[] = [];
	if (d.unavailable) return checks;

	checks.push({
		id: 'far',
		label: 'Floor area ratio',
		labelTh: 'อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน (FAR)',
		required: `≤ ${fmtArea(c.maxGfaFar)}`,
		actual: `${fmtArea(d.gfa)} (FAR ${(d.gfa / plotArea).toFixed(2)})`,
		status: pf(d.gfa <= c.maxGfaFar + 1),
		source: SRC.far,
		note: 'Parking floors count toward FAR.'
	});

	const cap = zone.caps[inputs.type];
	if (cap) {
		const exception = c.widestRoad >= cap.exceptRoadWidth || c.nearStation;
		const limit = exception ? (cap.hardLimit ?? Infinity) : cap.limit;
		const value = cap.unit === 'rooms' ? d.units : d.gfa;
		const unit = cap.unit === 'rooms' ? 'rooms' : 'm²';
		checks.push({
			id: 'zone-cap',
			label: cap.unit === 'rooms' ? 'Hotel size in ย.7' : `${bt.label} size in ย.7`,
			labelTh: 'ข้อห้ามการใช้ประโยชน์ที่ดิน',
			required: Number.isFinite(limit) ? `≤ ${limit.toLocaleString()} ${unit}` : 'no limit (exception met)',
			actual: `${Math.round(value).toLocaleString()} ${unit}`,
			status: pf(value <= limit + 0.5),
			source: cap.unit === 'rooms' ? SRC.hotel50 : inputs.type === 'office' ? SRC.office1k : SRC.residential10k,
			note: exception
				? `Exception met: ${c.nearStation ? 'station within 500 m' : `road ≥ ${cap.exceptRoadWidth} m`}.`
				: `Needs a road ≥ ${cap.exceptRoadWidth} m or a station within 500 m to go above ${cap.limit.toLocaleString()} ${unit}.`
		});
	}

	const osrNeed = zone.osr * d.gfa;
	checks.push({
		id: 'osr',
		label: 'Open space ratio',
		labelTh: 'อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม (OSR)',
		required: `≥ ${fmtArea(osrNeed)} (${(zone.osr * 100).toFixed(1)}% of floor area)`,
		actual: fmtArea(d.openSpace),
		status: pf(d.openSpace + 0.5 >= osrNeed),
		source: SRC.osr
	});

	checks.push({
		id: 'permeable',
		label: 'Permeable planted area',
		labelTh: 'พื้นที่น้ำซึมผ่านได้',
		required: `≥ ${fmtArea(zone.permeableShare * Math.max(osrNeed, 0))}`,
		actual: `${fmtArea(d.openSpace)} open space available`,
		status: d.openSpace >= zone.permeableShare * osrNeed ? 'pass' : 'fail',
		source: SRC.osr,
		note: 'Half the required open space must be planted on soil. Landscape design must deliver it.'
	});

	const high = d.regime === 'high';
	const residential = bt.residential;
	if (high) {
		const need = (residential ? 0.3 : 0.1) * plotArea;
		checks.push({
			id: 'open-space-bca',
			label: 'Open space, high-rise',
			labelTh: 'ที่ว่าง อาคารสูง/อาคารขนาดใหญ่พิเศษ',
			required: `≥ ${fmtArea(need)} (${residential ? 30 : 10}% of plot)`,
			actual: fmtArea(d.openSpace),
			status: pf(d.openSpace + 0.5 >= need),
			source: SRC.highRiseOpenSpace
		});
	} else {
		const largest = Math.max(0, ...d.floors.map((f) => f.area));
		const need = (residential ? 0.3 : 0.1) * largest;
		checks.push({
			id: 'open-space-bca',
			label: 'Open space, building',
			labelTh: 'ที่ว่างตามกฎกระทรวง 55',
			required: `≥ ${fmtArea(need)} (${residential ? 30 : 10}% of largest floor)`,
			actual: fmtArea(d.openSpace),
			status: pf(d.openSpace + 0.5 >= need),
			source: SRC.openSpace33
		});
	}

	checks.push({
		id: 'setbacks',
		label: high ? 'Setbacks (6 m all round, high-rise)' : 'Setbacks',
		labelTh: 'ระยะร่น',
		required: edgeSummary(inputs.plot.edges, c.setbacks[d.regime]),
		actual: 'Every floor inside the setback line',
		status: 'pass',
		source: high ? SRC.highRiseSetback : SRC.roadSetback
	});

	checks.push({
		id: 'height-plane',
		label: 'Height vs road width',
		labelTh: 'ความสูงไม่เกิน 2 เท่าของระยะราบ',
		required: 'Height ≤ 2 × distance to far side of road',
		actual: `${fmtM(d.height)} tall, every floor inside the plane`,
		status: 'pass',
		source: SRC.heightPlane
	});

	if (high) {
		const minW = d.gfa > 30_000 ? 18 : 10;
		const ok = c.groups.some((g) => g.width >= minW && g.length >= 12);
		checks.push({
			id: 'high-rise-frontage',
			label: 'High-rise road frontage',
			labelTh: 'ที่ดินติดถนนสาธารณะ อาคารสูง',
			required: `≥ 12 m of frontage on a road ≥ ${minW} m`,
			actual: c.groups.length ? c.groups.map((g) => `${fmtM(g.length)} on ${fmtM(g.width)} road`).join(', ') : 'no road frontage',
			status: pf(ok),
			source: SRC.highRiseFrontage
		});
	}

	checks.push({
		id: 'parking',
		label: 'Parking spaces',
		labelTh: 'ที่จอดรถยนต์',
		required: `≥ ${d.parkingRequired}`,
		actual: `${d.parkingProvided}`,
		status: pf(d.parkingProvided >= d.parkingRequired),
		source: SRC.parking
	});

	if (d.parkingProvided >= 15) {
		checks.push({
			id: 'parking-access',
			label: 'Car park access road',
			labelTh: 'ทางเข้าออกรถ',
			required: 'Public road ≥ 6 m for 15+ spaces',
			actual: c.widestRoad > 0 ? `widest road ${fmtM(c.widestRoad)}` : 'no road',
			status: pf(c.widestRoad >= 6),
			source: SRC.parkingAccess
		});
	}

	return checks;
}
