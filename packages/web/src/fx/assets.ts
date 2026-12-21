import { compileEffect, type Definition } from "@stronghold/effect";
import { builtinMesh, normalizeMesh } from "@stronghold/library";
import * as THREE from "three";
import {
    abilityEffects,
    type ActionEffects,
    type BoundEffect,
    type UnitEffectBinding,
} from "../presentation/effects.js";
import { resourceBase, resourceUrl } from "../resource-url.js";
import type { EffectBurst, EffectMount } from "../scene/index.js";
import type { FxPreload } from "./options.js";

interface TextureEntry {
    readonly file: string;
    readonly wrapU: string;
    readonly wrapV: string;
    readonly filter: string;
    readonly srgb: boolean;
    readonly mips?: number;
}

interface FxTexture {
    readonly image: TexImageSource;
    readonly info: TextureEntry;
}

type Mesh = NonNullable<ReturnType<typeof normalizeMesh>>;

class ResourceCache<T> {
    readonly loaded = new Map<string, T>();
    private readonly pending = new Map<string, Promise<void>>();

    ensure(key: string, load: () => Promise<T>): Promise<void> {
        if (this.loaded.has(key)) {
            return Promise.resolve();
        }
        let pending = this.pending.get(key);
        if (!pending) {
            pending = load()
                .then((value) => {
                    if (this.pending.has(key)) {
                        this.loaded.set(key, value);
                    }
                })
                .finally(() => this.pending.delete(key));
            this.pending.set(key, pending);
        }
        return pending;
    }

    clear(): void {
        this.pending.clear();
        this.loaded.clear();
    }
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
    private readonly loader = new THREE.ImageLoader();
    private readonly images = new ResourceCache<FxTexture>();
    private readonly meshes = new ResourceCache<Mesh>();
    private readonly ready: Promise<void>;
    private readonly bindings = new Map<string, UnitEffectBinding>();
    private readonly loadingBindings = new Map<string, Promise<void>>();
    private readonly definitions = new ResourceCache<Definition | null>();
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
            const manifest = (await response.json().catch(() => undefined)) as
                Partial<Manifest> | undefined;
            if (!this.controller.signal.aborted) {
                this.manifest = manifest;
            }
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
                if (this.definitions.loaded.get(id) === null) {
                    this.definitions.loaded.delete(id);
                }
                await this.prepare(id);
            }
        };
        await Promise.all(Array.from({ length: Math.min(6, ids.size) }, warm));
    }

    get(id: string): Definition | null | undefined {
        if (!this.manifest) {
            return undefined;
        }
        if (!this.definitions.loaded.has(id)) {
            void this.prepare(id);
        }
        return this.definitions.loaded.get(id);
    }

    private prepare(id: string): Promise<void> {
        return this.definitions.ensure(id, () => this.load(id).catch(() => null));
    }

    private async load(id: string): Promise<Definition | null> {
        const url = resourceUrl(this.base, this.manifest?.prefabs?.[id]);
        if (!url) {
            return null;
        }
        const response = await fetch(url, { signal: this.controller.signal });
        if (!response.ok) {
            return null;
        }
        const descriptor = (await response.json()) as {
            format?: string;
            version?: number;
            meshes?: string[];
        } | null;
        if (descriptor?.format !== "fx-prefab" || descriptor.version !== 1) {
            return null;
        }
        this.controller.signal.throwIfAborted();
        await Promise.all((descriptor.meshes ?? []).map((key) => this.loadMesh(key)));
        this.controller.signal.throwIfAborted();
        const definition = compileEffect(descriptor, this);
        await Promise.all(
            definition.textures.map((key) => this.images.ensure(key, () => this.loadTexture(key))),
        );
        return definition;
    }

    mesh(key: string): Mesh | null {
        if (!key || this.controller.signal.aborted) {
            return null;
        }
        if (!this.meshes.loaded.has(key) && key.startsWith("builtin:")) {
            const mesh = builtinMesh(key.slice(8));
            if (mesh) {
                this.meshes.loaded.set(key, mesh);
            }
        }
        return this.meshes.loaded.get(key) ?? null;
    }

    private loadMesh(key: string): Promise<void> {
        if (key.startsWith("builtin:") && this.mesh(key)) {
            return Promise.resolve();
        }
        return this.meshes.ensure(key, async () => {
            const url = resourceUrl(this.base, this.manifest?.meshes?.[key]);
            if (url) {
                const response = await fetch(url, { signal: this.controller.signal });
                const mesh = response.ok && normalizeMesh(await response.json());
                if (mesh) {
                    return mesh;
                }
            }
            throw new Error(`Missing effect mesh ${key}`);
        });
    }

    texture(key: string): FxTexture | null {
        return this.images.loaded.get(key) ?? null;
    }

    private async loadTexture(key: string): Promise<FxTexture> {
        const info = this.manifest?.textures?.[key];
        const url = resourceUrl(this.base, info?.file);
        if (!info || !url) {
            throw new Error(`Missing effect texture ${key}`);
        }
        return { image: await this.loader.loadAsync(url), info };
    }

    dispose(): void {
        this.controller.abort();
        this.manifest = undefined;
        this.images.clear();
        this.meshes.clear();
        this.bindings.clear();
        this.loadingBindings.clear();
        this.definitions.clear();
    }
}
