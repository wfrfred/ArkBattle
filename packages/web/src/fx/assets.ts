import * as THREE from "three";
import {
    abilityEffects,
    type ActionEffects,
    type BoundEffect,
    type UnitEffectBinding,
} from "../presentation/effects.js";
import { resourceBase, resourceUrl } from "../resource-url.js";
import type { EffectBurst, EffectMount, TerrainKind } from "../scene/index.js";
import { convertPrefab } from "./convert.js";
import { convertMesh, type Mesh } from "./mesh.js";

export interface FxPreload {
    readonly unitIds: readonly string[];
    readonly skillIds?: readonly string[];
    readonly equippedSkills?: ReadonlyMap<string, string>;
    readonly terrains: readonly TerrainKind[];
}

interface TextureEntry {
    readonly file: string;
    readonly wrapU: string;
    readonly wrapV: string;
    readonly filter: string;
}

interface ImageTextures {
    readonly color: THREE.Texture;
    mask?: THREE.Texture;
}

const projectileGroups = [
    "projectileStarts",
    "projectileTargetStarts",
    "projectileHits",
    "projectileArrivals",
    "projectileAreas",
    "projectileLoops",
    "projectileTargetLoops",
] as const;

type EffectGroups = Readonly<Record<string, readonly string[]>>;

interface Manifest extends Readonly<Record<(typeof projectileGroups)[number], EffectGroups>> {
    readonly bindings: Readonly<Record<string, string>>;
    readonly tiles: Readonly<Record<string, string>>;
    readonly projectiles: Readonly<Record<string, string | null>>;
    readonly projectileMounts: Readonly<Record<string, EffectMount>>;
    readonly unitEffects: EffectGroups;
    readonly unitProjectiles: EffectGroups;
    readonly skillProjectiles: EffectGroups;
    readonly unitSkillProjectiles: Readonly<Record<string, EffectGroups>>;
    readonly hits: Readonly<Record<string, string>>;
    readonly deaths: Readonly<Record<string, string>>;
    readonly prefabs: Readonly<Record<string, string>>;
    readonly meshes: Readonly<Record<string, string>>;
    readonly textures: Readonly<Record<string, TextureEntry>>;
}

interface Prefab {
    readonly effect: object;
    readonly textures: Map<string, THREE.Texture>;
}

function maskTexture(image: ImageTextures): THREE.Texture {
    if (!image.mask) {
        image.mask = image.color.clone();
        image.mask.premultiplyAlpha = false;
    }
    return image.mask;
}

function wrapping(value: string): THREE.Wrapping {
    switch (value) {
        case "repeat":
            return THREE.RepeatWrapping;
        case "mirror":
            return THREE.MirroredRepeatWrapping;
        default:
            return THREE.ClampToEdgeWrapping;
    }
}

function collectEffects(ids: Set<string>, binding: UnitEffectBinding, selected: readonly string[]) {
    function add(effects: readonly BoundEffect[] | undefined) {
        for (const effect of effects ?? []) {
            ids.add(effect.prefab);
        }
    }
    function actions(group: ActionEffects) {
        for (const binding of [
            group.attack,
            ...Object.values(group.actions ?? {}),
            ...Object.values(group.variants ?? {}),
        ]) {
            const ability = abilityEffects(binding);
            add(ability?.cast);
            add(ability?.hit);
        }
    }
    if (binding.start) {
        ids.add(binding.start.prefab);
    }
    if (binding.dead) {
        ids.add(binding.dead.prefab);
    }
    const common = new Set(Object.keys(binding.modes ?? {}));
    const modes = new Set([binding.default ?? "Default"]);
    for (const [id, skill] of Object.entries(binding.skills ?? {})) {
        const equipped = selected.includes(id);
        for (const pose of [skill.pose, skill.pose?.up, skill.pose?.down]) {
            for (const name of [pose?.base, pose?.active]) {
                if (!name) {
                    continue;
                }
                common.delete(name);
                if (equipped) {
                    modes.add(name);
                }
            }
        }
        if (equipped) {
            actions(skill);
            add(skill.cast);
            add(skill.hit);
            add(skill.healing);
            add(skill.sustained);
        }
    }
    for (const name of [...common, ...modes]) {
        const mode = binding.modes?.[name];
        if (mode) {
            actions(mode);
            mode.combat?.forEach(add);
        }
    }
}

export class FxAssets {
    private readonly base: URL;
    private readonly controller = new AbortController();
    private readonly loader = new THREE.TextureLoader();
    private readonly images = new Map<string, Promise<ImageTextures>>();
    private readonly meshes = new Map<string, Promise<Mesh | undefined>>();
    private readonly ready: Promise<void>;
    private readonly bindings = new Map<string, UnitEffectBinding>();
    private readonly loadingBindings = new Map<string, Promise<void>>();
    private readonly prepared = new Map<string, Prefab | null>();
    private readonly pending = new Map<string, Promise<void>>();
    private batch = 0;
    private manifest: Partial<Manifest> | undefined;

    constructor(baseUrl: string) {
        this.base = resourceBase(baseUrl);
        this.ready = this.loadManifest();
    }

    private async loadManifest(): Promise<void> {
        const response = await fetch(new URL("manifest.json", this.base), {
            signal: this.controller.signal,
        }).catch(() => null);
        if (response?.ok) {
            this.manifest = (await response.json().catch(() => undefined)) as
                Partial<Manifest> | undefined;
        }
    }

    lookup(group: "tiles" | "projectiles", key: string): string | null | undefined {
        return this.manifest?.[group]?.[key];
    }

    attachments(
        group: "projectileAreas" | "projectileLoops" | "projectileTargetLoops",
        key: string,
    ): readonly string[] {
        return this.manifest?.[group]?.[key] ?? [];
    }

    projectileMount(id: string): EffectMount | undefined {
        return this.manifest?.projectileMounts?.[id];
    }

    burstIds(source: EffectBurst["source"], key: string): readonly string[] | undefined {
        if (source === "prefab") {
            return [key];
        }
        if (!this.manifest) {
            return undefined;
        }
        if (source === "hits" || source === "deaths") {
            const id = this.manifest[source]?.[key];
            return id ? [id] : [];
        }
        return this.manifest[source]?.[key] ?? [];
    }

    resolveEffects(definitionId: string): UnitEffectBinding | undefined {
        return this.bindings.get(definitionId);
    }

    private loadBinding(id: string): Promise<void> {
        const url = resourceUrl(this.base, this.manifest?.bindings?.[id]);
        if (!url || this.bindings.has(id)) {
            return Promise.resolve();
        }
        let pending = this.loadingBindings.get(id);
        if (!pending) {
            const { signal } = this.controller;
            pending = fetch(url, { signal })
                .then(async (response) => {
                    if (!response.ok) {
                        return;
                    }
                    const table = (await response.json()) as UnitEffectBinding | null;
                    if (!signal.aborted && table) {
                        this.bindings.set(id, table);
                    }
                })
                .catch(() => undefined)
                .finally(() => this.loadingBindings.delete(id));
            this.loadingBindings.set(id, pending);
        }
        return pending;
    }

    async preload({ unitIds, skillIds = [], equippedSkills, terrains }: FxPreload): Promise<void> {
        const batch = ++this.batch;
        await this.ready;
        const manifest = this.manifest;
        if (!manifest) {
            return;
        }
        await Promise.all(unitIds.map((id) => this.loadBinding(id)));
        if (batch !== this.batch || this.controller.signal.aborted) {
            return;
        }
        const ids = new Set([
            ...Object.values(manifest.hits ?? {}),
            ...Object.values(manifest.deaths ?? {}),
        ]);
        for (const terrain of terrains) {
            const id = this.lookup("tiles", terrain);
            if (id) {
                ids.add(id);
            }
        }
        const projectiles = new Set<string>();
        for (const unit of unitIds) {
            for (const id of manifest.unitEffects?.[unit] ?? []) {
                ids.add(id);
            }
            const skill = equippedSkills?.get(unit);
            const selected = skill ? [skill] : skillIds;
            const binding = this.resolveEffects(unit);
            if (binding) {
                collectEffects(ids, binding, selected);
            }
            for (const key of manifest.unitProjectiles?.[unit] ?? []) {
                projectiles.add(key);
            }
            for (const id of selected) {
                for (const key of manifest.unitSkillProjectiles?.[unit]?.[id] ?? []) {
                    projectiles.add(key);
                }
            }
        }
        for (const skill of [...skillIds, ...(equippedSkills?.values() ?? [])]) {
            for (const key of manifest.skillProjectiles?.[skill] ?? []) {
                projectiles.add(key);
            }
        }
        for (const key of projectiles) {
            for (const group of projectileGroups) {
                for (const effect of manifest[group]?.[key] ?? []) {
                    ids.add(effect);
                }
            }
            const id = this.lookup("projectiles", key);
            if (id) {
                ids.add(id);
            }
        }

        const queue = ids.values();
        const warm = async () => {
            for (const id of queue) {
                if (this.controller.signal.aborted || batch !== this.batch) {
                    return;
                }
                if (this.prepared.get(id) === null) {
                    this.prepared.delete(id);
                }
                await this.prepare(id);
            }
        };
        await Promise.all(Array.from({ length: Math.min(6, ids.size) }, warm));
    }

    get(id: string): Prefab | null | undefined {
        if (!this.manifest) {
            return undefined;
        }
        if (!this.prepared.has(id)) {
            void this.prepare(id);
        }
        return this.prepared.get(id);
    }

    private prepare(id: string): Promise<void> {
        if (this.prepared.has(id)) {
            return Promise.resolve();
        }
        let pending = this.pending.get(id);
        if (!pending) {
            pending = this.load(id)
                .catch(() => null)
                .then((prefab) => {
                    this.pending.delete(id);
                    if (!this.controller.signal.aborted) {
                        this.prepared.set(id, prefab);
                    }
                });
            this.pending.set(id, pending);
        }
        return pending;
    }

    private async load(id: string): Promise<Prefab | null> {
        const url = resourceUrl(this.base, this.manifest?.prefabs?.[id]);
        if (!url) {
            return null;
        }
        const response = await fetch(url, { signal: this.controller.signal });
        if (!response.ok) {
            return null;
        }
        const data: unknown = await response.json();
        const meshes = new Map<string, Mesh>();
        if (
            this.manifest?.meshes &&
            typeof data === "object" &&
            data !== null &&
            "meshes" in data &&
            Array.isArray(data.meshes)
        ) {
            await Promise.all(
                data.meshes.map(async (key: unknown) => {
                    if (typeof key !== "string") {
                        return;
                    }
                    const url = resourceUrl(this.base, this.manifest?.meshes?.[key]);
                    if (!url) {
                        return;
                    }
                    let pending = this.meshes.get(key);
                    if (!pending) {
                        pending = fetch(url, { signal: this.controller.signal })
                            .then(async (response) =>
                                response.ok ? convertMesh(await response.json()) : undefined,
                            )
                            .catch(() => undefined);
                        this.meshes.set(key, pending);
                    }
                    const mesh = await pending;
                    if (mesh) {
                        meshes.set(key, mesh);
                    }
                }),
            );
        }
        const prefab = convertPrefab(data, meshes);
        if (!prefab || this.controller.signal.aborted) {
            return null;
        }
        const textures = new Map<string, THREE.Texture>();
        await Promise.all(
            [...prefab.textures].map(async ([binding, { key, usage }]) => {
                let pending = this.images.get(key);
                if (!pending) {
                    pending = this.loadTexture(key).catch((error: unknown) => {
                        this.images.delete(key);
                        throw error;
                    });
                    this.images.set(key, pending);
                }
                const image = await pending;
                textures.set(binding, usage === "color" ? image.color : maskTexture(image));
            }),
        );
        return { effect: prefab.effect, textures };
    }

    private async loadTexture(key: string): Promise<ImageTextures> {
        const entry = this.manifest?.textures?.[key];
        const url = resourceUrl(this.base, entry?.file);
        if (!entry || !url) {
            throw new Error(`Missing effect texture ${key}`);
        }
        const texture = await this.loader.loadAsync(url);
        // AUE unpremultiplies the main sample, but reads mask channels directly.
        texture.premultiplyAlpha = true;
        texture.wrapS = wrapping(entry.wrapU);
        texture.wrapT = wrapping(entry.wrapV);
        if (entry.filter === "point") {
            texture.magFilter = texture.minFilter = THREE.NearestFilter;
        }
        return { color: texture };
    }

    dispose(): void {
        this.controller.abort();
        for (const image of this.images.values()) {
            void image.then(
                ({ color, mask }) => {
                    color.dispose();
                    mask?.dispose();
                },
                () => undefined,
            );
        }
        this.images.clear();
        this.meshes.clear();
        this.pending.clear();
        this.bindings.clear();
        this.loadingBindings.clear();
        this.prepared.clear();
    }
}
