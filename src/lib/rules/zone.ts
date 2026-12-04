import type { BuildingTypeId } from './building-types';

export interface ZoneRules {
	code: string;
	nameTh: string;
	nameEn: string;
	far: number;
	/** Minimum unroofed open space as a share of total floor area. */
	osr: number;
	/** Share of the open space that must be permeable planting. */
	permeableShare: number;
	/** Max total floor area per type before the road/station exception is needed, and the exception. */
	caps: Partial<Record<BuildingTypeId, ZoneCap>>;
}

export interface ZoneCap {
	/** Measured in total floor area (m²) or hotel rooms. */
	unit: 'gfa' | 'rooms';
	limit: number;
	/** Exception: road right-of-way at least this wide, or a station within 500 m. */
	exceptRoadWidth: number;
	/** Absolute limit even with the exception, if any. */
	hardLimit?: number;
}

export const STATION_RADIUS_M = 500;

/** Bangkok Comprehensive Plan B.E. 2556, ข้อ 14. Values read from the Royal Gazette text. */
export const Y7: ZoneRules = {
	code: 'ย.7',
	nameTh: 'ที่อยู่อาศัยหนาแน่นปานกลาง',
	nameEn: 'Medium-density residential',
	far: 5,
	osr: 0.06,
	permeableShare: 0.5,
	caps: {
		condo: { unit: 'gfa', limit: 10_000, exceptRoadWidth: 30 },
		apartment: { unit: 'gfa', limit: 10_000, exceptRoadWidth: 30 },
		hotel: { unit: 'rooms', limit: 50, exceptRoadWidth: 16 },
		office: { unit: 'gfa', limit: 1_000, exceptRoadWidth: 16, hardLimit: 10_000 }
	}
};
