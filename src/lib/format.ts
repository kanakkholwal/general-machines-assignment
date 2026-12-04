const SQM_PER_RAI = 1_600;
const SQM_PER_NGAN = 400;
const SQM_PER_WAH = 4;

export const fmtM = (m: number) => `${m.toFixed(m < 10 ? 1 : 0)} m`;

export const fmtArea = (m2: number) => `${Math.round(m2).toLocaleString('en-US')} m²`;

/** Thai land measure: rai-ngan-square wah, e.g. "1-2-35 rai". */
export function fmtRai(m2: number): string {
	const rai = Math.floor(m2 / SQM_PER_RAI);
	const ngan = Math.floor((m2 - rai * SQM_PER_RAI) / SQM_PER_NGAN);
	const wah = (m2 - rai * SQM_PER_RAI - ngan * SQM_PER_NGAN) / SQM_PER_WAH;
	return `${rai}-${ngan}-${wah.toFixed(1)} rai`;
}

export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');
