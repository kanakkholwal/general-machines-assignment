export interface Source {
	/** Short citation shown in the UI, e.g. "Plan 2556 ข้อ 14". */
	cite: string;
	url: string;
}

const PLAN_2556 = 'https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf';
const MR55 = 'https://infocenter.oic.go.th/FILEWEB/CABINFOCENTER71/DRAWER055/GENERAL/DATA0000/00000019.PDF';
const MR33 = 'https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf';
const BKK_2544 = 'https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf';

export const SRC = {
	far: { cite: 'Plan 2556 ข้อ 14 (1)', url: PLAN_2556 },
	osr: { cite: 'Plan 2556 ข้อ 14 (2)', url: PLAN_2556 },
	residential10k: { cite: 'Plan 2556 ข้อ 14 (11)', url: PLAN_2556 },
	hotel50: { cite: 'Plan 2556 ข้อ 14 (8)', url: PLAN_2556 },
	office1k: { cite: 'Plan 2556 ข้อ 14 (13)', url: PLAN_2556 },
	bonus: { cite: 'Plan 2556 ข้อ 55 to 57', url: PLAN_2556 },
	roadSetback: { cite: 'MR 55 ข้อ 41', url: MR55 },
	waterSetback: { cite: 'MR 55 ข้อ 42', url: MR55 },
	heightPlane: { cite: 'MR 55 ข้อ 44 to 46', url: MR55 },
	neighbourSetback: { cite: 'MR 55 ข้อ 50', url: 'https://law.yotathai.com/law/building-characteristics-2543/%E0%B8%82%E0%B9%89%E0%B8%AD-50' },
	openSpace33: { cite: 'MR 55 ข้อ 33', url: 'https://law.yotathai.com/law/building-characteristics-2543/%E0%B8%82%E0%B9%89%E0%B8%AD-33' },
	highRiseFrontage: { cite: 'MR 33 ข้อ 2', url: MR33 },
	highRiseSetback: { cite: 'MR 33 ข้อ 4', url: MR33 },
	highRiseOpenSpace: { cite: 'MR 33 ข้อ 6', url: MR33 },
	parking: { cite: 'BKK ordinance 2544 ข้อ 83 to 85', url: BKK_2544 },
	parkingAccess: { cite: 'BKK ordinance 2544 ข้อ 90', url: BKK_2544 }
} satisfies Record<string, Source>;
