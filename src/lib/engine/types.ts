import type { MultiPolygon, Ring } from '#lib/geo/geometry.js';
import type { BuildingTypeId } from '#lib/rules/building-types.js';
import type { Source } from '#lib/rules/sources.js';
import type { ZoneRules } from '#lib/rules/zone.js';

export type EdgeKind = 'road' | 'neighbour' | 'water';

export interface PlotEdge {
	kind: EdgeKind;
	/** Road right-of-way (เขตทาง) or water body width, metres. Ignored for neighbours. */
	width: number;
	name?: string;
}

/** `edges[i]` runs from `ring[i]` to `ring[i + 1]`. Ring is CCW in local metres. */
export interface Plot {
	ring: Ring;
	edges: PlotEdge[];
}

export interface Assumptions {
	groundFloorHeight: number;
	floorToFloor: number;
	efficiency: number;
	unitSize: number;
	parkingGrossPerSpace: number;
	/** FAR bonus claimed under Plan 2556 ข้อ 55 to 57, as a fraction (max 0.2). */
	farBonus: number;
	/** Narrowest buildable piece kept, metres. */
	minBuildingWidth: number;
}

export interface Inputs {
	plot: Plot;
	zone: ZoneRules;
	type: BuildingTypeId;
	/** Distance from the plot to the nearest mass-transit station, metres. */
	stationDistance: number;
	assumptions: Assumptions;
}

/**
 * Height classes change which setbacks apply.
 * low: up to 9 m. mid: over 9 m and under 23 m, under 10,000 m².
 * high: 23 m or more, or 10,000 m² or more (MR 33 high-rise / extra-large rules).
 */
export type Regime = 'low' | 'mid' | 'high';

export interface FloorPlate {
	index: number;
	/** Elevation of the floor slab and of the top of the floor, metres. */
	base: number;
	top: number;
	shape: MultiPolygon;
	area: number;
}

export interface Envelope {
	regime: Regime;
	/** Ground-level buildable area after setbacks. */
	footprint: MultiPolygon;
	footprintArea: number;
	setbacks: number[];
	plates: FloorPlate[];
	maxHeight: number;
	/** Why this regime is unavailable, if it is. */
	blocked?: string;
}

export type CheckStatus = 'pass' | 'fail' | 'info';

export interface Check {
	id: string;
	label: string;
	labelTh?: string;
	required: string;
	actual: string;
	status: CheckStatus;
	source: Source;
	note?: string;
}

export type FloorUse = 'parking' | 'lobby' | 'main';

export interface DesignFloor extends FloorPlate {
	use: FloorUse;
}

export type DesignId = 'max' | 'tower' | 'slab' | 'courtyard';

export interface Design {
	id: DesignId;
	name: string;
	summary: string;
	regime: Regime;
	floors: DesignFloor[];
	gfa: number;
	mainArea: number;
	parkingArea: number;
	height: number;
	groundCoverage: number;
	openSpace: number;
	units: number;
	netArea: number;
	parkingRequired: number;
	parkingProvided: number;
	checks: Check[];
	/** Set when the design cannot be produced on this plot. */
	unavailable?: string;
}

export interface RuleRow {
	id: string;
	label: string;
	labelTh: string;
	value: string;
	binding: boolean;
	source: Source;
	note?: string;
}

export interface Result {
	plotArea: number;
	maxGfaFar: number;
	gfaCap: number;
	gfaCapReason: string;
	nearStation: boolean;
	widestRoad: number;
	envelopes: Record<Regime, Envelope>;
	designs: Design[];
	rules: RuleRow[];
	warnings: string[];
	millis: number;
}
