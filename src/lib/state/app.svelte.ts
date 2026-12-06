import { compute, type Assumptions, type Design, type DesignId, type Envelope, type Inputs, type Result } from '#lib/engine/index.js';
import { firstSelfIntersection, signedArea } from '#lib/geo/geometry.js';
import { LocalProjection, type LngLat } from '#lib/geo/projection.js';
import { BUILDING_TYPES, type BuildingTypeId } from '#lib/rules/building-types.js';
import { Y7 } from '#lib/rules/zone.js';
import { DEMO_PLOT, guessEdges, nearestStation, walkingDistance, type EdgeGuess, type SiteData } from '#lib/site/site.js';

export type Mode = 'edit' | 'draw';

const MIN_VERTICES = 3;

function defaultAssumptions(type: BuildingTypeId): Assumptions {
	const bt = BUILDING_TYPES[type];
	return {
		groundFloorHeight: 4.5,
		floorToFloor: type === 'office' ? 3.8 : 3.1,
		efficiency: bt.defaultEfficiency,
		unitSize: bt.defaultUnitSize ?? 0,
		parkingGrossPerSpace: 30,
		farBonus: 0,
		minBuildingWidth: 6
	};
}

/** Lng/lat ring made counter-clockwise in a local metric frame, as the engine expects. */
function toCCW(ring: LngLat[]): LngLat[] {
	const p = new LocalProjection(ring[0]);
	return signedArea(ring.map((c) => p.toLocal(c))) < 0 ? [...ring].reverse() : ring;
}

export class AppState {
	site = $state.raw<SiteData | null>(null);
	ring = $state<LngLat[]>([]);
	edges = $state<EdgeGuess[]>([]);
	type = $state<BuildingTypeId>('condo');
	assumptions = $state<Assumptions>(defaultAssumptions('condo'));
	stationOverride = $state<number | null>(null);
	designId = $state<DesignId>('max');
	showEnvelope = $state(true);
	mode = $state<Mode>('edit');
	draft = $state<LngLat[]>([]);
	selectedEdge = $state<number | null>(null);
	dragging = $state(false);

	proj = $derived(this.ring.length ? new LocalProjection(this.ring[0]) : null);
	localRing = $derived(this.proj ? this.ring.map((c) => this.proj!.toLocal(c)) : []);
	selfIntersection = $derived(this.localRing.length >= MIN_VERTICES ? firstSelfIntersection(this.localRing) : -1);
	station = $derived(this.site && this.ring.length ? nearestStation(this.site, this.ring) : null);
	walkDistance = $derived(this.site && this.ring.length ? walkingDistance(this.site, this.ring) : null);
	stationDistance = $derived(this.stationOverride ?? this.station?.distance ?? Infinity);

	inputs = $derived.by<Inputs | null>(() => {
		if (this.localRing.length < MIN_VERTICES || this.selfIntersection >= 0) return null;
		return {
			plot: { ring: this.localRing, edges: this.edges.map(({ kind, width, name }) => ({ kind, width, name })) },
			zone: Y7,
			type: this.type,
			stationDistance: this.stationDistance,
			assumptions: { ...this.assumptions }
		};
	});

	#lastValid: Result | null = null;
	result = $derived.by<Result | null>(() => {
		const r = this.inputs ? compute(this.inputs) : null;
		if (r) this.#lastValid = r;
		return r;
	});
	/** While the boundary is invalid, panels keep showing the last valid result, marked stale. */
	shown = $derived<Result | null>(this.result ?? this.#lastValid);
	stale = $derived(this.result === null && this.shown !== null);
	design = $derived<Design | null>(this.shown?.designs.find((d) => d.id === this.designId) ?? null);
	envelope = $derived<Envelope | null>(this.shown && this.design ? this.shown.envelopes[this.design.regime] : null);
	/** Count of assumptions changed from the building type's defaults. */
	changedAssumptions = $derived.by(() => {
		const d = defaultAssumptions(this.type);
		return (
			(Object.keys(d) as (keyof Assumptions)[]).filter((k) => Math.abs(d[k] - this.assumptions[k]) > 1e-9).length + (this.stationOverride === null ? 0 : 1)
		);
	});

	setSite(site: SiteData) {
		this.site = site;
		if (this.ring.length === 0) this.setRing(DEMO_PLOT);
	}

	setRing(ring: LngLat[]) {
		this.ring = toCCW(ring);
		this.edges = this.site ? guessEdges(this.site, this.ring) : this.ring.map(() => ({ kind: 'neighbour', width: 0, estimated: false }));
		this.selectedEdge = null;
	}

	setType(type: BuildingTypeId) {
		this.type = type;
		this.assumptions = { ...defaultAssumptions(type), farBonus: this.assumptions.farBonus };
	}

	resetAssumptions() {
		this.assumptions = defaultAssumptions(this.type);
		this.stationOverride = null;
	}

	moveVertex(i: number, to: LngLat) {
		this.ring[i] = to;
	}

	/** Splits edge `i` at its midpoint; both halves keep the edge's tag. */
	insertVertex(i: number) {
		const a = this.ring[i];
		const b = this.ring[(i + 1) % this.ring.length];
		this.ring.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
		this.edges.splice(i + 1, 0, { ...this.edges[i] });
	}

	removeVertex(i: number) {
		if (this.ring.length <= MIN_VERTICES) return;
		this.ring.splice(i, 1);
		this.edges.splice(i, 1);
		this.selectedEdge = null;
	}

	retagEdges() {
		if (this.site) this.edges = guessEdges(this.site, this.ring);
	}

	startDraw() {
		this.mode = 'draw';
		this.draft = [];
		this.selectedEdge = null;
	}

	addDraftPoint(p: LngLat) {
		this.draft.push(p);
	}

	finishDraw() {
		if (this.draft.length >= MIN_VERTICES) this.setRing(this.draft);
		this.draft = [];
		this.mode = 'edit';
	}

	cancelDraw() {
		this.draft = [];
		this.mode = 'edit';
	}
}
