export interface SpineAnimationSequence {
    readonly begin?: string;
    readonly loop?: string;
    readonly end?: string;
    readonly idle?: string;
    readonly via?: "attack";
}

export type SpineAnimation = string | SpineAnimationSequence;

export interface SpineAnimations {
    readonly idle?: SpineAnimation;
    readonly deploy?: SpineAnimation;
    readonly attack?: SpineAnimation;
    readonly attackDown?: SpineAnimation;
    readonly skill?: SpineAnimation;
    readonly die?: SpineAnimation;
    readonly move?: SpineAnimation;
    readonly stun?: SpineAnimation;
    readonly skills?: Readonly<Record<string, SpineAnimation>>;
}

export interface SpineBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface SpineResource {
    readonly skeleton: string;
    readonly atlas: string;
    readonly textures: readonly string[];
    readonly premultipliedAlpha: boolean;
    readonly animations: SpineAnimations;
    readonly bounds?: SpineBounds;
    /** Authored overall model scale relative to the standard Spine tile scale. */
    readonly modelScale?: number;
    /** Authored vertical-to-horizontal model scale ratio. */
    readonly modelScaleY?: number;
}

export interface SpineUnitResources {
    readonly front: SpineResource;
    readonly back?: SpineResource;
}

export interface SpineResources {
    resolve(definitionId: string): SpineUnitResources | undefined;
    readonly runtime?: { readonly pixi: string; readonly spine: string };
}

const animationRoles = [
    "idle",
    "deploy",
    "attack",
    "attackDown",
    "skill",
    "die",
    "move",
    "stun",
] as const;

function record(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function animation(value: unknown): SpineAnimation | undefined {
    if (typeof value === "string") {
        return value.length > 0 ? value : undefined;
    }
    const source = record(value);
    if (source === undefined) {
        return undefined;
    }
    const entries = (["begin", "loop", "end", "idle"] as const).flatMap((key) => {
        const clip = source[key];
        return typeof clip === "string" && clip.length > 0 ? [[key, clip] as const] : [];
    });

    return entries.length > 0
        ? {
              ...Object.fromEntries(entries),
              ...(source.via === "attack" ? { via: "attack" as const } : {}),
          }
        : undefined;
}

function animations(value: unknown): SpineAnimations {
    const source = record(value) ?? {};
    const entries = animationRoles.flatMap((role) => {
        const clip = animation(source[role]);
        return clip !== undefined ? [[role, clip] as const] : [];
    });
    const skills = Object.entries(record(source.skills) ?? {}).flatMap(([key, value]) => {
        const clip = animation(value);
        return clip !== undefined ? [[key, clip] as const] : [];
    });

    return {
        ...Object.fromEntries(entries),
        ...(skills.length > 0 ? { skills: Object.fromEntries(skills) } : {}),
    };
}

/** A manifest's paths are relative to the supplied resource root, not the page. */
function resourceUrl(base: URL, value: unknown): string | undefined {
    if (typeof value !== "string" || value.length === 0) {
        return undefined;
    }
    try {
        const url = new URL(value, base);

        return url.origin === base.origin && url.pathname.startsWith(base.pathname)
            ? url.href
            : undefined;
    } catch {
        return undefined;
    }
}

function bounds(value: unknown): SpineBounds | undefined {
    const source = record(value);
    if (source === undefined) {
        return undefined;
    }
    const { x, y, width, height } = source;
    return typeof x === "number" &&
        Number.isFinite(x) &&
        typeof y === "number" &&
        Number.isFinite(y) &&
        typeof width === "number" &&
        Number.isFinite(width) &&
        width > 0 &&
        typeof height === "number" &&
        Number.isFinite(height) &&
        height > 0
        ? { x, y, width, height }
        : undefined;
}

/** Keep authored scale factors within Stronghold's documented usable ranges. */
export function normalizeSpineScale(value: unknown, axis: "base" | "vertical"): number | undefined {
    const [minimum, maximum] = axis === "base" ? [0.05, 20] : [0.2, 5];
    return typeof value === "number" && Number.isFinite(value) && value > minimum && value < maximum
        ? value
        : undefined;
}

function resource(base: URL, value: unknown): SpineResource | undefined {
    const source = record(value);
    if (source === undefined) {
        return undefined;
    }
    const skeleton = resourceUrl(base, source.skeleton);
    const atlas = resourceUrl(base, source.atlas);
    if (skeleton === undefined || atlas === undefined || !Array.isArray(source.textures)) {
        return undefined;
    }
    const textures: string[] = [];
    for (const entry of source.textures as unknown[]) {
        const url = resourceUrl(base, entry);
        if (url === undefined) {
            return undefined;
        }
        textures.push(url);
    }
    if (textures.length === 0) {
        return undefined;
    }
    const size = bounds(source.bounds);
    const modelScale = normalizeSpineScale(source.modelScale, "base");
    const modelScaleY = normalizeSpineScale(source.modelScaleY, "vertical");
    return {
        skeleton,
        atlas,
        textures,
        premultipliedAlpha: source.premultipliedAlpha === true,
        animations: animations(source.animations),
        ...(size === undefined ? {} : { bounds: size }),
        ...(modelScale === undefined ? {} : { modelScale }),
        ...(modelScaleY === undefined ? {} : { modelScaleY }),
    };
}

const emptyResources: SpineResources = { resolve: () => undefined };

/**
 * Load a normalized Spine manifest supplied by the caller. An unavailable or
 * incomplete asset source leaves the tactical renderer available.
 */
export async function loadSpineResources(
    baseUrl: string,
    fetcher: typeof fetch = fetch,
): Promise<SpineResources> {
    try {
        const base = new URL(
            baseUrl,
            typeof window === "undefined" ? undefined : window.location.href,
        );
        if (!base.pathname.endsWith("/")) {
            base.pathname += "/";
        }
        base.hash = "";
        base.search = "";
        const response = await fetcher(new URL("manifest.json", base).href);
        if (!response.ok) {
            return emptyResources;
        }
        const manifest = record(await response.json());
        const units = new Map<string, SpineUnitResources>();
        for (const [id, value] of Object.entries(record(manifest?.units) ?? {})) {
            const variants = record(value);
            const front = resource(base, variants?.front);
            if (front === undefined) {
                continue;
            }
            const back = resource(base, variants?.back);
            units.set(id, { front, ...(back === undefined ? {} : { back }) });
        }
        const runtime = record(manifest?.runtime);
        const pixi = resourceUrl(base, runtime?.pixi);
        const spine = resourceUrl(base, runtime?.spine);
        return {
            resolve: (id) => units.get(id),
            ...(pixi !== undefined && spine !== undefined ? { runtime: { pixi, spine } } : {}),
        };
    } catch {
        return emptyResources;
    }
}
