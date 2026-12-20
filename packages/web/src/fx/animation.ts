import { evalKeys } from "@aue/fx-curves";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { enabled, type Fields, isVec4, keys, list, num, record, type Vec4 } from "./fields.js";
import { delayTime, localTransform, transform } from "./transform.js";

type Track = "tint" | "ust" | "dst" | "amt" | "bw" | "xst" | "xi" | "wid";

export type Animation = {
    n: number;
    L: number;
    loop: boolean;
    tr?: number[];
    on?: number[];
} & Partial<Record<Track, number[]>>;

interface Clip {
    length: number;
    rate: number;
    loop: boolean;
    start: number;
}

interface Binding {
    clip: Clip;
    keys: Vec4[];
    stepped: boolean;
}

type Curves = Map<string, Binding>;

function bindClips(prefab: Fields, nodes: readonly Fields[]) {
    const clips = list(prefab.clips);
    const bindings = new Map<number, Curves>();
    for (const owner of nodes) {
        if (typeof owner.id === "number" && owner.id !== prefab.root) {
            const delay = delayTime(owner, false);
            if (delay > 0) {
                const curves = bindings.get(owner.id) ?? new Map<string, Binding>();
                curves.set("FxDelay", {
                    clip: { length: delay, rate: 1, loop: false, start: 0 },
                    keys: [
                        [0, 0, 0, 1e30],
                        [delay, 1, 1e30, 0],
                    ],
                    stepped: true,
                });
                bindings.set(owner.id, curves);
            }
        }
        for (const player of [enabled(owner.animator), enabled(owner.animation)]) {
            if (!player || player.playAutomatically === false) {
                continue;
            }
            const source = record(clips[num(player.default, -1)]);
            const clip = {
                length: num(source.length),
                rate: num(source.sampleRate, 30),
                loop: source.loop === true,
                start: num(source.start),
            };
            for (const raw of list(source.curves)) {
                const { node, property, type, keys: data } = record(raw);
                if (
                    typeof node !== "number" ||
                    typeof type !== "string" ||
                    typeof property !== "string" ||
                    !list(data).length
                ) {
                    continue;
                }
                const curves = bindings.get(node) ?? new Map<string, Binding>();
                const frames = keys(data);
                const stepped = frames.some(
                    ([, , i, o]) => Math.abs(i) >= 1e29 || Math.abs(o) >= 1e29,
                );
                curves.set(`${type}.${property}`, { clip, keys: frames, stepped });
                bindings.set(node, curves);
            }
        }
    }
    return bindings;
}

function sample(binding: Binding, time: number) {
    const { clip, keys } = binding;
    const t =
        clip.loop && clip.length > 0 && time > clip.length
            ? time % clip.length
            : Math.min(time, clip.length);
    // Exported times are rounded to six significant digits. Sample just past a stepped key.
    return evalKeys(keys, clip.start + t + (binding.stepped ? 1e-5 : 0)) ?? 0;
}

interface Hierarchy {
    matrix: (time: number) => Matrix4;
    motion: Set<Clip>;
    active: Binding[];
}

function hierarchy(
    node: Fields,
    root: boolean,
    curves: Curves,
    parent?: Hierarchy,
): Hierarchy | undefined {
    const active = curves.get("GameObject.m_IsActive");
    if (!root && node.active === false && !active) {
        return;
    }
    const { pos, rot, scale } = localTransform(node, root);
    const angles = new Euler().setFromQuaternion(rot, "YXZ");
    const updates: ((time: number) => void)[] = [];
    const motion = new Set(parent?.motion);
    function bind(field: string, target: Vector3 | Euler | Quaternion, factor = 1) {
        const before = updates.length;
        for (const axis of ["x", "y", "z", "w"] as const) {
            const binding = curves.get(`Transform.${field}.${axis}`);
            if (!binding) {
                continue;
            }
            if (axis === "w") {
                if (!(target instanceof Quaternion)) {
                    continue;
                }
                updates.push((time) => {
                    target.w = sample(binding, time);
                });
            } else {
                updates.push((time) => {
                    target[axis] = sample(binding, time) * factor;
                });
            }
            motion.add(binding.clip);
        }
        return updates.length > before;
    }
    if (!root) {
        bind("localPosition", pos);
    }
    bind("localScale", scale);
    const euler = bind("localEulerAnglesRaw", angles, Math.PI / 180);
    if (!euler) {
        bind("localRotation", rot);
    }
    const rotation = new Quaternion();
    const world = new Matrix4();
    let last = -1;
    function matrix(time: number) {
        if (last === time || (last >= 0 && !motion.size)) {
            return world;
        }
        last = time;
        for (const update of updates) {
            update(time);
        }
        if (euler) {
            rotation.setFromEuler(angles);
        } else {
            rotation.copy(rot).normalize();
        }
        world.compose(pos, rotation, scale);
        if (parent) {
            world.premultiply(parent.matrix(time));
        }
        return world;
    }
    const inherited = parent?.active ?? [];
    const delay = curves.get("FxDelay");
    return {
        matrix,
        motion,
        active: [...inherited, ...(active ? [active] : []), ...(delay ? [delay] : [])],
    };
}

function rendererTracks(node: Fields, curves: Curves, materials: unknown[], clips: Set<Clip>) {
    const tracks = new Map<Track, ((time: number) => number)[]>();
    const type = node.meshRenderer
        ? "MeshRenderer"
        : node.trailRenderer
          ? "TrailRenderer"
          : "ParticleSystemRenderer";
    const renderer = record(node.meshRenderer ?? node.trailRenderer ?? node.particleSystemRenderer);
    const material = record(materials[num(list(renderer.materials)[0], -1)]);
    const colors = record(material.colors);
    const floats = record(material.floats);
    const textures = record(material.textures);
    function add(track: Track, property: string, base: number[], suffixes = [""]) {
        const channels = base.map((_, i) => curves.get(`${type}.${property}${suffixes[i]!}`));
        if (!channels.some(Boolean)) {
            return;
        }
        tracks.set(
            track,
            base.map((value, i) => {
                const channel = channels[i];
                const factor = track === "tint" && i === 3 ? num(floats._Opacity, 1) : 1;
                if (!channel) {
                    return () => value * factor;
                }
                clips.add(channel.clip);
                return (t) => sample(channel, t) * factor;
            }),
        );
    }
    const color = colors._MainColor ? "_MainColor" : colors._TintColor ? "_TintColor" : "_Color";
    const tint = colors[color];
    add("tint", "material." + color, isVec4(tint) ? tint : [1, 1, 1, 1], [".r", ".g", ".b", ".a"]);
    function tiling(track: Track, texture: string) {
        const st = record(textures[texture]).st;
        add(track, `material.${texture}_ST`, isVec4(st) ? st : [1, 1, 0, 0], [
            ".x",
            ".y",
            ".z",
            ".w",
        ]);
    }
    tiling("ust", "_MainTex");
    tiling("dst", "_DissolveTex");
    tiling("xst", textures._DisturTex ? "_DisturTex" : "_DisturbTex");
    add("amt", "material._Amount", [0]);
    add("amt", "material._DissolveIntensity", [0]);
    add("bw", "material._BorderWidth", [0.1]);
    add("wid", "m_Parameters.widthMultiplier", [1]);
    add(
        "xi",
        "material._Intensity",
        [num(floats._IntensityU), num(floats._IntensityV)],
        ["U", "V"],
    );
    return tracks;
}

export function createAnimations(
    prefab: Fields,
    nodes: readonly Fields[],
): ReadonlyMap<number, Animation> {
    const result = new Map<number, Animation>();
    const bindings = bindClips(prefab, nodes);
    if (!bindings.size) {
        return result;
    }
    const materials = list(prefab.materials);
    const parents = new Map<number, Hierarchy>();
    for (const node of nodes) {
        if (typeof node.id !== "number") {
            continue;
        }
        const root = node.id === prefab.root;
        const parent = parents.get(num(node.parent, -1));
        if (!root && !parent) {
            continue;
        }
        const curves = bindings.get(node.id) ?? new Map<string, Binding>();
        const state = hierarchy(node, root, curves, parent);
        if (!state) {
            continue;
        }
        parents.set(node.id, state);
        const renderer = node.meshRenderer ?? node.trailRenderer ?? node.particleSystemRenderer;
        if (!renderer) {
            continue;
        }
        const clips = new Set(state.motion);
        for (const binding of state.active) {
            clips.add(binding.clip);
        }
        const tracks = curves.size ? rendererTracks(node, curves, materials, clips) : undefined;
        if (!clips.size) {
            continue;
        }

        // AUE has one clock per renderer. Never restart a one-shot with a nested loop.
        const sources = [...clips];
        const L = Math.max(0, ...sources.map((c) => c.length));
        const rate = Math.max(1, ...sources.map((c) => c.rate));
        const n = L > 0 ? Math.min(601, Math.max(2, Math.round(L * rate) + 1)) : 1;
        const an: Animation = { n, L, loop: sources.every((c) => c.loop) };
        if (state.motion.size) {
            an.tr = [];
        }
        if (state.active.length) {
            an.on = [];
        }
        for (let i = 0; i < n; i++) {
            const time = n === 1 ? 0 : L * (i / (n - 1));
            if (an.tr) {
                const { pos, M, scl } = transform(state.matrix(time));
                an.tr.push(...pos, ...M, ...scl);
            }
            an.on?.push(state.active.every((b) => sample(b, time) > 0.5) ? 1 : 0);
            if (tracks) {
                for (const [track, channels] of tracks) {
                    const data = (an[track] ??= []);
                    for (const channel of channels) {
                        data.push(channel(time));
                    }
                }
            }
        }
        result.set(node.id, an);
    }
    return result;
}
