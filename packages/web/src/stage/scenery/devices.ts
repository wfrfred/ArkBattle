import * as THREE from "three";
import type { UnitView } from "../../scene/index.js";
import { unitOpacity } from "../unit-renderer.js";

const GROUP = "mesh/trap_110";
const models = {
    CRATE: "trap_1105_accrate",
    PLATFORM: "trap_1106_achplat",
};

type Kind = keyof typeof models;
type DeviceUrl = (group: string, key: string) => string | undefined;
type Materials = Record<string, { floats?: Record<string, number> }>;
type Body = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

interface Model {
    create(): Body;
    dispose(): void;
}

async function read(url: string, signal: AbortSignal): Promise<Response> {
    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Device asset returned ${response.status}`);
    }
    return response;
}

export class DeviceBodies {
    private readonly controller = new AbortController();
    private readonly cache = new Map<Kind, Model | null>();
    private readonly bodies = new Map<string, { kind: Kind; mesh: Body }>();
    private materials?: Promise<Materials | null>;

    constructor(private readonly url: DeviceUrl) {}

    body(key: string): Body | undefined {
        return this.bodies.get(key)?.mesh;
    }

    sync(units: readonly UnitView[]): void {
        const active = new Set<string>();
        for (const unit of units) {
            const kind = unit.visualKind;
            if (!unit.present || unit.bodyEffect || (kind !== "CRATE" && kind !== "PLATFORM")) {
                continue;
            }
            if (!this.cache.has(kind)) {
                // A pending or failed load keeps the tactical fallback for this renderer.
                this.cache.set(kind, null);
                void this.load(kind).catch(() => undefined);
            }
            const model = this.cache.get(kind);
            if (!model) {
                continue;
            }
            active.add(unit.key);
            let entry = this.bodies.get(unit.key);
            if (entry?.kind !== kind) {
                this.remove(unit.key);
                entry = { kind, mesh: model.create() };
                this.bodies.set(unit.key, entry);
            }
            const opacity = unitOpacity(unit);
            const material = entry.mesh.material;
            material.uniforms.uOpacity!.value = opacity;
            material.transparent = opacity < 1;
            material.depthWrite = opacity === 1;
        }
        for (const key of this.bodies.keys()) {
            if (!active.has(key)) {
                this.remove(key);
            }
        }
    }

    private async load(kind: Kind): Promise<void> {
        const name = models[kind];
        const obj = this.url(GROUP, name);
        const image = this.url(GROUP, `TX_${name}`);
        if (!obj || !image) {
            return;
        }
        const { signal } = this.controller;
        const metadata = this.url(GROUP, "materials");
        if (metadata) {
            this.materials ??= read(metadata, signal)
                .then((response) => response.json())
                .catch(() => null);
        }
        const [{ parseObj }, { objToBoard }, shaders, text, bitmap, materials] = await Promise.all([
            import("@stronghold/board3d/obj"),
            import("@stronghold/board3d/layout"),
            import("@stronghold/board3d/materials"),
            read(obj, signal).then((response) => response.text()),
            new THREE.ImageLoader().loadAsync(image),
            this.materials,
        ]);
        if (signal.aborted) {
            return;
        }
        const parsed = parseObj(text);
        if (!parsed) {
            return;
        }
        const data = objToBoard(parsed, 0.01);
        if (!data.normal || !data.uv) {
            return;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(data.position, 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(data.normal, 3));
        geometry.setAttribute("uv", new THREE.BufferAttribute(data.uv, 2));
        geometry.setIndex(new THREE.BufferAttribute(data.index, 1));
        const texture = shaders.makeTexture(THREE, bitmap, { srgb: true, repeat: false, aniso: 4 });
        const focus = shaders.focusUniforms(THREE);
        focus.uFocusDim.value = 1;
        const info = materials?.[`MT_${name}`] ?? null;
        this.cache.set(kind, {
            create() {
                // Rotate both the Z-up board and its key light into the stage's Y-up frame.
                const material = shaders.trapMaterial(THREE, texture, focus, info, [-5.2, 10, 3.4]);
                const mesh = new THREE.Mesh(geometry, material);
                mesh.rotation.x = -Math.PI / 2;
                mesh.position.y = -0.02; // Cancel SHELL_LIFT_Y so the platform meets SUPPORT_LIFT_Y.
                return mesh;
            },
            dispose() {
                geometry.dispose();
                texture.dispose();
            },
        });
    }

    private remove(key: string): void {
        const entry = this.bodies.get(key);
        if (entry) {
            entry.mesh.removeFromParent();
            entry.mesh.material.dispose();
            this.bodies.delete(key);
        }
    }

    dispose(): void {
        this.controller.abort();
        for (const key of this.bodies.keys()) {
            this.remove(key);
        }
        for (const model of this.cache.values()) {
            model?.dispose();
        }
        this.cache.clear();
    }
}
