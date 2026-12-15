import * as THREE from "three";
import { resourceBase, resourceUrl } from "../resource-url.js";
import { convertPrefab } from "./convert.js";

interface TextureEntry {
    readonly file: string;
    readonly wrapU: string;
    readonly wrapV: string;
    readonly filter: string;
}

interface Manifest {
    readonly tiles: Readonly<Record<string, string>>;
    readonly projectiles: Readonly<Record<string, string>>;
    readonly hits: Readonly<Record<string, string>>;
    readonly prefabs: Readonly<Record<string, string>>;
    readonly textures: Readonly<Record<string, TextureEntry>>;
}

interface Prefab {
    readonly effect: object;
    readonly textures: Map<string, THREE.Texture>;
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

export class FxAssets {
    private readonly base: URL;
    private readonly controller = new AbortController();
    private readonly loader = new THREE.TextureLoader();
    private readonly images = new Map<string, Promise<THREE.Texture>>();
    private readonly prepared = new Map<string, Prefab | null | undefined>();
    private manifest: Partial<Manifest> | undefined;

    constructor(baseUrl: string) {
        this.base = resourceBase(baseUrl);
        void this.loadManifest();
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

    lookup(group: "tiles" | "projectiles" | "hits", key: string): string | undefined {
        return this.manifest?.[group]?.[key];
    }

    get(id: string): Prefab | null | undefined {
        if (!this.prepared.has(id)) {
            this.prepared.set(id, undefined);
            void this.load(id).then(
                (prefab) => this.prepared.set(id, prefab),
                () => this.prepared.set(id, null),
            );
        }
        return this.prepared.get(id);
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
        const prefab = convertPrefab(await response.json());
        if (!prefab || this.controller.signal.aborted) {
            return null;
        }
        const textures = new Map<string, THREE.Texture>();
        await Promise.all(
            prefab.textures.map(async (key) => {
                let pending = this.images.get(key);
                if (!pending) {
                    pending = this.loadTexture(key);
                    this.images.set(key, pending);
                }
                textures.set(key, await pending);
            }),
        );
        return { effect: prefab.effect, textures };
    }

    private async loadTexture(key: string): Promise<THREE.Texture> {
        const entry = this.manifest?.textures?.[key];
        const url = resourceUrl(this.base, entry?.file);
        if (!entry || !url) {
            throw new Error(`Missing effect texture ${key}`);
        }
        // AUE's particle shader samples the authored channels directly.
        const texture = await this.loader.loadAsync(url);
        texture.wrapS = wrapping(entry.wrapU);
        texture.wrapT = wrapping(entry.wrapV);
        if (entry.filter === "point") {
            texture.magFilter = texture.minFilter = THREE.NearestFilter;
        }
        return texture;
    }

    dispose(): void {
        this.controller.abort();
        for (const image of this.images.values()) {
            void image.then(
                (texture) => {
                    texture.dispose();
                },
                () => undefined,
            );
        }
        this.images.clear();
        this.prepared.clear();
    }
}
