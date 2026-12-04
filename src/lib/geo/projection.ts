import type { Vec2 } from './geometry';

export type LngLat = [number, number];

const M_PER_DEG_LAT = 110_574;
const M_PER_DEG_LNG_EQ = 111_320;

/**
 * Local tangent-plane projection around an origin. Error stays under 0.1% within a few km,
 * which is far below the plot-survey tolerance this tool works at.
 */
export class LocalProjection {
	readonly kx: number;
	readonly ky = M_PER_DEG_LAT;

	constructor(readonly origin: LngLat) {
		this.kx = M_PER_DEG_LNG_EQ * Math.cos((origin[1] * Math.PI) / 180);
	}

	toLocal([lng, lat]: LngLat): Vec2 {
		return [(lng - this.origin[0]) * this.kx, (lat - this.origin[1]) * this.ky];
	}

	toLngLat([x, y]: Vec2): LngLat {
		return [this.origin[0] + x / this.kx, this.origin[1] + y / this.ky];
	}
}

export function haversine(a: LngLat, b: LngLat): number {
	const R = 6_371_008;
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(b[1] - a[1]);
	const dLng = toRad(b[0] - a[0]);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(h));
}
