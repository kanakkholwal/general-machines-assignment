import ClipperLib from 'clipper-lib';

export type Vec2 = [number, number];
type Pair = Vec2;
/** Open ring (first point not repeated), local metres, x east / y north. */
export type Ring = Vec2[];
/** GeoJSON-style polygon: closed outer ring first, then closed holes. */
export type Polygon = Pair[][];
export type MultiPolygon = Polygon[];

/** Clipper works on integers; 1 unit = 1 mm. */
const SCALE = 1000;

function toPaths(polys: Polygon[]): ClipperLib.Paths {
	const out: ClipperLib.Paths = [];
	for (const poly of polys) {
		for (const ring of poly) {
			const n = ring.length > 1 && ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1] ? ring.length - 1 : ring.length;
			const path: ClipperLib.Path = [];
			for (let i = 0; i < n; i++) path.push({ X: Math.round(ring[i][0] * SCALE), Y: Math.round(ring[i][1] * SCALE) });
			out.push(path);
		}
	}
	return out;
}

function closeRing(path: ClipperLib.Path): Pair[] {
	const ring: Pair[] = path.map((p) => [p.X / SCALE, p.Y / SCALE]);
	if (ring.length) ring.push(ring[0]);
	return ring;
}

function fromTree(tree: ClipperLib.PolyTree): MultiPolygon {
	const out: MultiPolygon = [];
	const visit = (node: ClipperLib.PolyNode) => {
		for (const outer of node.Childs()) {
			const poly: Polygon = [closeRing(outer.Contour())];
			for (const hole of outer.Childs()) {
				poly.push(closeRing(hole.Contour()));
				visit(hole);
			}
			out.push(poly);
		}
	};
	visit(tree);
	return out;
}

function clip(type: ClipperLib.ClipType, subject: Polygon[], clipPolys: Polygon[]): MultiPolygon {
	const c = new ClipperLib.Clipper();
	c.AddPaths(toPaths(subject), ClipperLib.PolyType.ptSubject, true);
	c.AddPaths(toPaths(clipPolys), ClipperLib.PolyType.ptClip, true);
	const tree = new ClipperLib.PolyTree();
	c.Execute(type, tree, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
	return fromTree(tree);
}

export function signedArea(ring: Ring): number {
	let a = 0;
	for (let i = 0; i < ring.length; i++) {
		const [x1, y1] = ring[i];
		const [x2, y2] = ring[(i + 1) % ring.length];
		a += x1 * y2 - x2 * y1;
	}
	return a / 2;
}

export const ringArea = (ring: Ring) => Math.abs(signedArea(ring));

export function ensureCCW(ring: Ring): Ring {
	return signedArea(ring) < 0 ? [...ring].reverse() : ring;
}

export function perimeter(ring: Ring): number {
	let p = 0;
	for (let i = 0; i < ring.length; i++) p += dist(ring[i], ring[(i + 1) % ring.length]);
	return p;
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const len2 = dx * dx + dy * dy;
	const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
	return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
	const o = (p: Vec2, q: Vec2, r: Vec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
	const d1 = o(c, d, a);
	const d2 = o(c, d, b);
	const d3 = o(a, b, c);
	const d4 = o(a, b, d);
	return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Index of the first edge that crosses a non-adjacent edge, or -1. */
export function firstSelfIntersection(ring: Ring): number {
	const n = ring.length;
	for (let i = 0; i < n; i++) {
		for (let j = i + 2; j < n; j++) {
			if (i === 0 && j === n - 1) continue;
			if (segmentsCross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return i;
		}
	}
	return -1;
}

const ARC_STEPS = 10;

/** Polygon covering every point within `r` of segment ab (a stadium). */
export function capsule(a: Vec2, b: Vec2, r: number): Polygon | null {
	if (r <= 0) return null;
	const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
	const pts: Pair[] = [];
	for (let i = 0; i <= ARC_STEPS; i++) {
		const t = ang + Math.PI / 2 + (Math.PI * i) / ARC_STEPS;
		pts.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]);
	}
	for (let i = 0; i <= ARC_STEPS; i++) {
		const t = ang - Math.PI / 2 + (Math.PI * i) / ARC_STEPS;
		pts.push([b[0] + r * Math.cos(t), b[1] + r * Math.sin(t)]);
	}
	pts.push(pts[0]);
	return [pts];
}

export const toPolygon = (ring: Ring): Polygon => [[...ring, ring[0]] as Pair[]];

/** Subtract a list of cutter polygons from a base region. */
export function subtract(base: MultiPolygon, cutters: (Polygon | null)[]): MultiPolygon {
	const cs = cutters.filter((c): c is Polygon => c !== null);
	if (cs.length === 0 || base.length === 0) return base;
	return clip(ClipperLib.ClipType.ctDifference, base, cs);
}

export function intersect(a: MultiPolygon, b: MultiPolygon): MultiPolygon {
	if (a.length === 0 || b.length === 0) return [];
	return clip(ClipperLib.ClipType.ctIntersection, a, b);
}

export function multiArea(mp: MultiPolygon): number {
	let a = 0;
	for (const poly of mp) {
		poly.forEach((ring, i) => {
			const r = ring.slice(0, -1) as Ring;
			a += i === 0 ? ringArea(r) : -ringArea(r);
		});
	}
	return a;
}

/** Drops slivers: pieces whose area is below `minArea` or that are thinner than `minWidth`. */
export function dropSlivers(mp: MultiPolygon, minArea: number, minWidth: number): MultiPolygon {
	return mp.filter((poly) => {
		const outer = poly[0].slice(0, -1) as Ring;
		const area = multiArea([poly]);
		if (area < minArea) return false;
		// Area / half-perimeter approximates the narrow dimension of an elongated piece.
		return (2 * area) / perimeter(outer) >= minWidth / 2;
	});
}

export function bbox(points: Vec2[]): [number, number, number, number] {
	let minX = Infinity,
		minY = Infinity,
		maxX = -Infinity,
		maxY = -Infinity;
	for (const [x, y] of points) {
		if (x < minX) minX = x;
		if (y < minY) minY = y;
		if (x > maxX) maxX = x;
		if (y > maxY) maxY = y;
	}
	return [minX, minY, maxX, maxY];
}

export function centroid(ring: Ring): Vec2 {
	let cx = 0,
		cy = 0,
		a = 0;
	for (let i = 0; i < ring.length; i++) {
		const [x1, y1] = ring[i];
		const [x2, y2] = ring[(i + 1) % ring.length];
		const f = x1 * y2 - x2 * y1;
		cx += (x1 + x2) * f;
		cy += (y1 + y2) * f;
		a += f;
	}
	if (Math.abs(a) < 1e-9) return ring[0];
	return [cx / (3 * a), cy / (3 * a)];
}
