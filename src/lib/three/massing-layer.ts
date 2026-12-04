import * as THREE from 'three';
import { MercatorCoordinate, type CustomLayerInterface, type Map as MlMap } from 'maplibre-gl';
import type { LngLat } from '#lib/geo/projection.js';
import type { MultiPolygon } from '#lib/geo/geometry.js';
import type { Design, Envelope, FloorPlate, FloorUse } from '#lib/engine/index.js';

const FLOOR_GAP = 0.18;
const OUTLINE_STEP = 0.08;

const COLORS: Record<FloorUse, number> = {
	lobby: 0x4b5563,
	parking: 0x8b95a3,
	main: 0xf3a25b
};

function shapesOf(mp: MultiPolygon): THREE.Shape[] {
	return mp.map((poly) => {
		const [outer, ...holes] = poly;
		const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
		for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
		return s;
	});
}

/** Extrudes shapes in the local x/y plane to `depth` and stands them up (three.js y = up, z = south). */
function extrude(mp: MultiPolygon, base: number, depth: number): THREE.BufferGeometry | null {
	const shapes = shapesOf(mp);
	if (shapes.length === 0 || depth <= 0) return null;
	const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 1 });
	g.rotateX(-Math.PI / 2);
	g.translate(0, base, 0);
	return g;
}

/** Joins consecutive floors with the same plate so the envelope reads as a few setback steps. */
function mergePlates(plates: FloorPlate[]): FloorPlate[] {
	const out: FloorPlate[] = [];
	for (const p of plates) {
		const last = out.at(-1);
		if (last && Math.abs(last.area - p.area) < 0.5 && Math.abs(last.top - p.base) < 1e-6) out[out.length - 1] = { ...last, top: p.top };
		else out.push({ ...p });
	}
	return out;
}

export interface MassingState {
	design: Design | null;
	envelope: Envelope | null;
	showEnvelope: boolean;
}

/**
 * MapLibre custom layer drawing the stepped envelope and the selected design with three.js.
 * Geometry lives in local metres around `origin`; the layer maps it into Mercator space each frame.
 */
export class MassingLayer implements CustomLayerInterface {
	readonly id = 'massing';
	readonly type = 'custom' as const;
	readonly renderingMode = '3d' as const;

	private map!: MlMap;
	private renderer!: THREE.WebGLRenderer;
	private scene = new THREE.Scene();
	private camera = new THREE.Camera();
	private root = new THREE.Group();
	private modelMatrix = new THREE.Matrix4();
	private materials = {
		envelope: new THREE.MeshLambertMaterial({ color: 0x4f7cff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
		envelopeEdge: new THREE.LineBasicMaterial({ color: 0x2a78d6, transparent: true, opacity: 0.7 }),
		floor: Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, new THREE.MeshLambertMaterial({ color: c })])) as Record<
			FloorUse,
			THREE.MeshLambertMaterial
		>,
		edge: new THREE.LineBasicMaterial({ color: 0x7a3e12, transparent: true, opacity: 0.3 })
	};

	constructor(private origin: LngLat) {
		this.scene.add(this.root);
		const sun = new THREE.DirectionalLight(0xffffff, 1.6);
		sun.position.set(-60, 120, 80);
		this.scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8b2a6, 1.3));
		this.updateModelMatrix();
	}

	setOrigin(origin: LngLat) {
		this.origin = origin;
		this.updateModelMatrix();
	}

	private updateModelMatrix() {
		const mc = MercatorCoordinate.fromLngLat(this.origin, 0);
		const s = mc.meterInMercatorCoordinateUnits();
		this.modelMatrix = new THREE.Matrix4()
			.makeTranslation(mc.x, mc.y, mc.z)
			.scale(new THREE.Vector3(s, -s, s))
			.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
	}

	onAdd(map: MlMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
		this.map = map;
		this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
		this.renderer.autoClear = false;
	}

	onRemove() {
		this.clear();
		this.renderer?.dispose();
	}

	private clear() {
		for (const child of [...this.root.children]) {
			this.root.remove(child);
			child.traverse((o) => {
				if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose();
			});
		}
	}

	update(state: MassingState) {
		this.clear();
		const { design, envelope, showEnvelope } = state;

		if (design) {
			for (const f of design.floors) {
				const g = extrude(f.shape, f.base, f.top - f.base - FLOOR_GAP);
				if (!g) continue;
				const mesh = new THREE.Mesh(g, this.materials.floor[f.use]);
				this.root.add(mesh, new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), this.materials.edge));
			}
		}

		if (envelope && showEnvelope) {
			const plates = mergePlates(envelope.plates);
			let outlined = Infinity;
			plates.forEach((p, i) => {
				const g = extrude(p.shape, p.base, p.top - p.base);
				if (!g) return;
				this.root.add(new THREE.Mesh(g, this.materials.envelope));
				// Outline only visible steps; the height plane trims a sliver every floor.
				if (i === plates.length - 1 || Math.abs(p.area - outlined) > OUTLINE_STEP * outlined || i === 0) {
					outlined = p.area;
					this.root.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), this.materials.envelopeEdge));
				}
			});
		}
		this.map?.triggerRepaint();
	}

	render(_gl: WebGLRenderingContext | WebGL2RenderingContext, args: { defaultProjectionData: { mainMatrix: ArrayLike<number> } }) {
		const m = new THREE.Matrix4().fromArray(Array.from(args.defaultProjectionData.mainMatrix));
		this.camera.projectionMatrix = m.multiply(this.modelMatrix);
		this.renderer.resetState();
		this.renderer.render(this.scene, this.camera);
	}
}
