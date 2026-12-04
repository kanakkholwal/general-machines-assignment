import { writeFileSync } from 'node:fs';

const [s, w, n, e, out] = process.argv.slice(2);
if (!out) {
	console.error('usage: bake-site.mjs south west north east out.json');
	process.exit(1);
}
const bb = `${s},${w},${n},${e}`;
const query = `[out:json][timeout:180];
(
  way["building"](${bb});
  relation["building"](${bb});
  way["highway"](${bb});
  way["waterway"](${bb});
  way["natural"="water"](${bb});
  node["railway"="station"](${bb});
  node["public_transport"="station"](${bb});
);
out geom tags;`;

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

async function fetchOverpass() {
	for (const url of ENDPOINTS) {
		try {
			const res = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'plot-feasibility-baker/0.1' },
				body: new URLSearchParams({ data: query })
			});
			if (res.ok) return await res.json();
			console.error(url, res.status);
		} catch (err) {
			console.error(url, err.message);
		}
	}
	throw new Error('all Overpass endpoints failed');
}

const round = (v) => Math.round(v * 1e6) / 1e6;
const coords = (geom) => geom.map((p) => [round(p.lon), round(p.lat)]);

function heightOf(tags) {
	const h = parseFloat(tags.height);
	if (Number.isFinite(h)) return { height: h, heightSource: 'height' };
	const lv = parseFloat(tags['building:levels']);
	if (Number.isFinite(lv)) return { height: lv * 3.2, heightSource: 'levels' };
	return { height: null, heightSource: 'none' };
}

const data = await fetchOverpass();
const features = [];
for (const el of data.elements) {
	const t = el.tags ?? {};
	if (el.type === 'node') {
		features.push({
			type: 'Feature',
			properties: { kind: 'station', name: t['name:en'] ?? t.name ?? '', railway: t.railway ?? '' },
			geometry: { type: 'Point', coordinates: [round(el.lon), round(el.lat)] }
		});
		continue;
	}
	if (t.building && el.type === 'way' && el.geometry?.length > 3) {
		features.push({
			type: 'Feature',
			properties: { kind: 'building', ...heightOf(t), name: t.name ?? '' },
			geometry: { type: 'Polygon', coordinates: [coords(el.geometry)] }
		});
	} else if (t.building && el.type === 'relation') {
		const outers = (el.members ?? []).filter((m) => m.role === 'outer' && m.geometry?.length > 3);
		for (const m of outers)
			features.push({
				type: 'Feature',
				properties: { kind: 'building', ...heightOf(t), name: t.name ?? '' },
				geometry: { type: 'Polygon', coordinates: [coords(m.geometry)] }
			});
	} else if (t.highway && el.geometry) {
		const width = parseFloat(t.width ?? t.est_width);
		features.push({
			type: 'Feature',
			properties: { kind: 'road', highway: t.highway, name: t['name:en'] ?? t.name ?? '', nameTh: t.name ?? '', width: Number.isFinite(width) ? width : null },
			geometry: { type: 'LineString', coordinates: coords(el.geometry) }
		});
	} else if ((t.waterway || t.natural === 'water') && el.geometry) {
		const closed = t.natural === 'water';
		features.push({
			type: 'Feature',
			properties: { kind: 'water', name: t.name ?? '' },
			geometry: closed ? { type: 'Polygon', coordinates: [coords(el.geometry)] } : { type: 'LineString', coordinates: coords(el.geometry) }
		});
	}
}

const b = features.filter((f) => f.properties.kind === 'building');
const stats = {
	buildings: b.length,
	withHeight: b.filter((f) => f.properties.heightSource === 'height').length,
	withLevels: b.filter((f) => f.properties.heightSource === 'levels').length,
	roads: features.filter((f) => f.properties.kind === 'road').length,
	roadsWithWidth: features.filter((f) => f.properties.kind === 'road' && f.properties.width !== null).length,
	stations: features.filter((f) => f.properties.kind === 'station').length
};
writeFileSync(
	out,
	JSON.stringify({
		type: 'FeatureCollection',
		bbox: [+w, +s, +e, +n],
		fetched: new Date().toISOString(),
		attribution: '© OpenStreetMap contributors, ODbL',
		stats,
		features
	})
);
console.log(JSON.stringify(stats));
