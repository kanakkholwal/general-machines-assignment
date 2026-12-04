export type BuildingTypeId = 'condo' | 'apartment' | 'hotel' | 'office';

export interface BuildingType {
	id: BuildingTypeId;
	label: string;
	labelTh: string;
	residential: boolean;
	/** Default saleable or lettable size of one unit / key, m². Offices use none. */
	defaultUnitSize: number | null;
	defaultEfficiency: number;
}

export const BUILDING_TYPES: Record<BuildingTypeId, BuildingType> = {
	condo: { id: 'condo', label: 'Condominium', labelTh: 'อาคารชุด', residential: true, defaultUnitSize: 35, defaultEfficiency: 0.72 },
	apartment: { id: 'apartment', label: 'Rental apartment', labelTh: 'อาคารอยู่อาศัยรวม', residential: true, defaultUnitSize: 32, defaultEfficiency: 0.75 },
	hotel: { id: 'hotel', label: 'Hotel', labelTh: 'โรงแรม', residential: false, defaultUnitSize: 32, defaultEfficiency: 0.6 },
	office: { id: 'office', label: 'Office', labelTh: 'สำนักงาน', residential: false, defaultUnitSize: null, defaultEfficiency: 0.8 }
};

/**
 * Required parking under BKK ordinance 2544 ข้อ 83 to 85, plus the large-building rule ข้อ 84 (16).
 * Decision (customer: General Machines): `floorArea` excludes parking. Fractions round up.
 */
export function requiredParking(type: BuildingTypeId, floorArea: number, units: number, unitSize: number): number {
	const large = floorArea > 2_000;
	const largeCount = large ? Math.ceil(floorArea / 120) : 0;
	let own = 0;
	switch (type) {
		case 'condo':
		case 'apartment':
			// ข้อ 83 (3): only units of 60 m² or more trigger the 1-per-unit rule.
			own = unitSize >= 60 ? units : 0;
			break;
		case 'hotel': {
			const r = units;
			if (r <= 0) own = 0;
			else if (r <= 30) own = 10;
			else if (r <= 100) own = 10 + Math.ceil((r - 30) / 5);
			else own = 10 + 14 + Math.ceil((r - 100) / 10);
			break;
		}
		case 'office':
			// ข้อ 83 (6) applies from 300 m² of office space.
			own = floorArea >= 300 ? Math.ceil(floorArea / 60) : 0;
			break;
	}
	return Math.max(own, largeCount);
}
