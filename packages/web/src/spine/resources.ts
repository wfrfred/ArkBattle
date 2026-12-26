import { resourceBase, resourceUrl } from "../resource-url.js";
import { adaptLegacyBinding } from "./legacy.js";
import type { AnimationBinding } from "../presentation/bindings.js";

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

export function idleName(animations: SpineAnimations): string {
    const idle = animations.idle;
    return typeof idle === "string" ? idle : (idle?.idle ?? idle?.loop ?? idle?.begin ?? "");
}

export interface SpineBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface SpineMount {
    /** Static offset from the unit root, in Three.js world units before mirroring. */
    readonly offset: readonly [number, number, number];
    readonly bone?: string;
}

export interface SpineMountGroup {
    readonly points: readonly SpineMount[];
    readonly random?: boolean;
}

export interface SpineMounts {
    readonly muzzle?: SpineMount;
    readonly hit?: SpineMount;
    readonly named?: Readonly<Record<string, SpineMount>>;
    readonly projectiles?: Readonly<Record<string, SpineMountGroup>>;
}

export interface SpineResource {
    readonly skeleton: string;
    readonly atlas: string;
    readonly textures: readonly string[];
    readonly premultipliedAlpha: boolean;
    readonly animations: SpineAnimations;
    readonly bounds?: SpineBounds;
    readonly mounts?: SpineMounts;
    /** Authored overall model scale relative to the standard Spine tile scale. */
    readonly modelScale?: number;
    /** Authored vertical-to-horizontal model scale ratio. */
    readonly modelScaleY?: number;
}

export interface SpineUnitResources {
    readonly front: SpineResource;
    readonly back?: SpineResource;
    loadBinding?(): Promise<AnimationBinding | undefined>;
}

export interface SpineResources {
    readonly shadowUrl?: string;
    resolve(definitionId: string): SpineUnitResources | undefined;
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

function mount(value: unknown): SpineMount | undefined {
    const point = record(value);
    const offset = point?.offset;
    if (!Array.isArray(offset) || offset.length !== 3 || !offset.every(Number.isFinite)) {
        return undefined;
    }
    const bone = point?.bone;
    return {
        offset: [offset[0], offset[1], offset[2]],
        ...(typeof bone === "string" && bone ? { bone } : {}),
    };
}

function mounts(value: unknown): SpineMounts | undefined {
    const source = record(value);
    if (!source) {
        return undefined;
    }
    const muzzle = mount(source.muzzle);
    const hit = mount(source.hit);
    const named = Object.entries(record(source.named) ?? {}).flatMap(([name, value]) => {
        const point = mount(value);
        return point ? [[name, point] as const] : [];
    });
    const groups = Object.entries(record(source.projectiles) ?? {}).flatMap(([key, value]) => {
        const group = record(value);
        const points = Array.isArray(group?.points)
            ? group.points.map(mount).filter((point) => point !== undefined)
            : [];
        return points.length ? [[key, { points, random: group?.random === true }] as const] : [];
    });
    return {
        ...(muzzle && { muzzle }),
        ...(hit && { hit }),
        ...(named.length && { named: Object.fromEntries(named) }),
        ...(groups.length && { projectiles: Object.fromEntries(groups) }),
    };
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
    const points = mounts(source.mounts);
    const modelScale = normalizeSpineScale(source.modelScale, "base");
    const modelScaleY = normalizeSpineScale(source.modelScaleY, "vertical");
    return {
        skeleton,
        atlas,
        textures,
        premultipliedAlpha: source.premultipliedAlpha === true,
        animations: animations(source.animations),
        ...(points && { mounts: points }),
        ...(size === undefined ? {} : { bounds: size }),
        ...(modelScale === undefined ? {} : { modelScale }),
        ...(modelScaleY === undefined ? {} : { modelScaleY }),
    };
}

const emptyResources: SpineResources = { resolve: () => undefined };

function entriesMatch(value: unknown, accepts: (entry: unknown) => boolean): boolean {
    const entries = record(value);
    return entries !== undefined && Object.values(entries).every(accepts);
}

function isName(value: unknown): boolean {
    return typeof value === "string" && value.length > 0;
}

function optionalName(value: unknown): boolean {
    return value === undefined || isName(value);
}

function isClip(value: unknown): boolean {
    const clip = record(value);
    return (
        !!clip &&
        isName(clip.name) &&
        typeof clip.loop === "boolean" &&
        typeof clip.speed === "number" &&
        Number.isFinite(clip.speed) &&
        clip.speed > 0
    );
}

function isTransitionTable(value: unknown): boolean {
    return entriesMatch(value, (targets) =>
        entriesMatch(targets, (key) => key === null || isName(key)),
    );
}

function isSequence(value: unknown): boolean {
    const part = record(value);
    return !!part && [part.begin, part.body, part.end].every(optionalName);
}

function isAttackBinding(value: unknown): boolean {
    const channel = record(value)?.channel;
    return isSequence(value) && (channel === undefined || isSequence(channel));
}

function isStrike(value: unknown): boolean {
    const variants = record(value)?.variants;
    return variants === undefined
        ? isAttackBinding(value)
        : Array.isArray(variants) && variants.length > 0 && variants.every(isAttackBinding);
}

function isAttack(value: unknown): boolean {
    const attack = record(value);
    if (attack?.byAction !== undefined) {
        return entriesMatch(attack.byAction, isAttackBinding);
    }
    if (attack?.byVariant !== undefined) {
        return entriesMatch(attack.byVariant, isAttackBinding);
    }
    return isStrike(value);
}

function directionalTable(
    value: unknown,
    accepts: (part: Record<string, unknown>) => boolean,
): boolean {
    return entriesMatch(value, (entry) => {
        const item = record(entry);
        if (!item) {
            return false;
        }
        return [item, item.up, item.down].every((view) => {
            if (view === undefined) {
                return true;
            }
            const part = record(view);
            return !!part && accepts(part);
        });
    });
}

function isMode(mode: Record<string, unknown>): boolean {
    return (
        [mode.begin, mode.transition].every(optionalName) &&
        (mode.attack === undefined || isAttack(mode.attack)) &&
        [mode.actions, mode.variants].every(
            (group) => group === undefined || entriesMatch(group, isStrike),
        ) &&
        (mode.transitions === undefined || isTransitionTable(mode.transitions))
    );
}

function isSkill(skill: Record<string, unknown>): boolean {
    return (
        optionalName(skill.begin) &&
        (skill.channel === undefined || isSequence(skill.channel)) &&
        (skill.cast === undefined ||
            (Array.isArray(skill.cast) && skill.cast.every(isAttackBinding))) &&
        (skill.attack === undefined || isStrike(skill.attack)) &&
        (skill.attackByMode === undefined || entriesMatch(skill.attackByMode, isStrike))
    );
}

function isBinding(
    entry: Record<string, unknown>,
): entry is Record<string, unknown> & AnimationBinding {
    const poses = record(entry.poses);
    const animations = record(entry.animations);
    return (
        !!poses &&
        !!animations &&
        entriesMatch(entry.clips, isClip) &&
        isTransitionTable(entry.transitions) &&
        optionalName(poses.default) &&
        directionalTable(poses.modes, (pose) =>
            [pose.idle, pose.move, pose.stun, pose.die].every(optionalName),
        ) &&
        (poses.skills === undefined ||
            directionalTable(poses.skills, (skill) =>
                [skill.base, skill.active].every(optionalName),
            )) &&
        optionalName(animations.deploy) &&
        (animations.events === undefined || entriesMatch(animations.events, isName)) &&
        directionalTable(animations.modes, isMode) &&
        (animations.skills === undefined || directionalTable(animations.skills, isSkill))
    );
}

function binding(value: unknown): AnimationBinding | undefined {
    const data = record(value);
    if (!data || ("operator" in data && "enemy" in data)) {
        return undefined;
    }
    const kind = "enemy" in data ? "enemy" : "operator";
    const entry = record(data[kind]);
    if (!entry) {
        return undefined;
    }
    if ("clips" in entry || "poses" in entry || "animations" in entry) {
        return isBinding(entry) ? entry : undefined;
    }
    return adaptLegacyBinding(entry, kind);
}

const BINDING_TIMEOUT_MS = 10_000;

function bindingLoader(url: string, fetcher: typeof fetch) {
    let pending: Promise<AnimationBinding | undefined> | undefined;
    async function load(): Promise<AnimationBinding | undefined> {
        const response = await fetcher(url, { signal: AbortSignal.timeout(BINDING_TIMEOUT_MS) });
        if (response.ok) {
            return binding(await response.json());
        }
        return undefined;
    }
    return () => {
        pending ??= load()
            .catch(() => undefined)
            .then((binding) => {
                if (!binding) {
                    pending = undefined;
                }
                return binding;
            });
        return pending;
    };
}

/**
 * Load a normalized Spine manifest supplied by the caller. An unavailable or
 * incomplete asset source leaves the tactical renderer available.
 */
export async function loadSpineResources(
    baseUrl: string,
    fetcher: typeof fetch = fetch,
): Promise<SpineResources> {
    try {
        const base = resourceBase(baseUrl);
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
            const url = resourceUrl(base, variants?.binding);
            units.set(id, {
                front,
                ...(back === undefined ? {} : { back }),
                ...(url && { loadBinding: bindingLoader(url, fetcher) }),
            });
        }
        const shadowUrl = resourceUrl(base, manifest?.shadow);
        return { ...(shadowUrl && { shadowUrl }), resolve: (id) => units.get(id) };
    } catch {
        return emptyResources;
    }
}
