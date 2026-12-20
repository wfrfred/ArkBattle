import type { Animation } from "./animation.js";
import { curve, enabled, type Fields, isVec4, list, num, record, type Vec4 } from "./fields.js";

function on(value: unknown) {
    return value === true || num(value) > 0.5;
}

function texture(value: unknown, resetOffset = false) {
    const { tex, st } = record(value);
    if (typeof tex !== "string" || !tex) {
        return undefined;
    }
    const [u, v, x, y] = isVec4(st) ? st : [1, 1, 0, 0];
    const tiling: Vec4 = resetOffset ? [u, v, 0, 0] : [u, v, x, y];
    return { tex, st: tiling };
}

function tweener(behaviours: (Fields | undefined)[]) {
    const b = behaviours.find(
        (item) => item?.class === "FxUVTweener" || item?.class === "FxUVTweenerAdvance",
    );
    if (!b) {
        return undefined;
    }

    const f = record(b.fields);
    const duration = b.class === "FxUVTweenerAdvance" ? num(f.tweenAnmTime) : 0;
    const second = on(f.useSecondMap) ? f.secondMapName : undefined;
    const s = [num(f.xspeed), num(f.yspeed), 0, 0, 0, 0];
    const offset =
        second === "_DissolveTex" ? 2 : second === "_DisturTex" || second === "_DisturbTex" ? 4 : 0;
    if (offset) {
        s[offset] = num(f.secondXSpeed);
        s[offset + 1] = num(f.secondYSpeed);
    }
    return {
        reset: !on(f.keepInitOffset ?? 1),
        second,
        tw: s.some(Boolean)
            ? {
                  s,
                  T: duration > 0 ? duration : Number.MAX_VALUE,
                  rep: duration > 0 && on(f.tweenRepeat),
              }
            : undefined,
    };
}

function rotation(behaviour: Fields | undefined) {
    if (!behaviour) {
        return undefined;
    }
    const f = record(behaviour.fields);
    const matrices = [1, 2, 3, 4].map((i): Vec4 | null => {
        if (!on(f[`_rotateTex${i}`])) {
            return null;
        }
        const angle = (num(i === 1 ? (f.angle1 ?? f._angle1) : f[`_angle${i}`]) * Math.PI) / 180;
        if (!angle) {
            return null;
        }
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return [c, s, -s, c];
    });
    return matrices.some(Boolean) ? matrices : undefined;
}

function customData(node: Fields) {
    const data = enabled(record(node.particleSystem).CustomDataModule);
    if (!data) {
        return undefined;
    }
    const vector = (i: number) => {
        if (data[`mode${i}`] !== 1) {
            return undefined;
        }
        const count = Math.max(0, num(data[`vectorComponentCount${i}`], 4));
        return [0, 1, 2, 3].slice(0, count).map((j) => curve(data[`vector${i}_${j}`]));
    };
    const c1 = vector(0);
    const c2 = vector(1);
    return c1 || c2 ? { c1, c2 } : undefined;
}

function scrollSpeeds(uv: unknown, floats: Fields, legacy: boolean) {
    // Disturb Anchor uses _UVTween.zw for the noise map.
    if (legacy && isVec4(uv)) {
        const main: Vec4 = [uv[0], uv[1], 0, 0];
        return { main, noise: [uv[2], uv[3]] };
    }
    const main: Vec4 = isVec4(uv)
        ? uv
        : [
              num(floats._MainUSpeed),
              num(floats._MainVSpeed),
              num(floats._DissolveUSpeed),
              num(floats._DissolveVSpeed),
          ];
    return { main, noise: [num(floats._DisturbUSpeed), num(floats._DisturbVSpeed)] };
}

export interface MaterialSource {
    readonly node: Fields;
    readonly materials: readonly unknown[];
    readonly animation: Animation | undefined;
}

export function material(renderer: Fields, source: MaterialSource, slot = 0) {
    const { node, materials, animation } = source;
    const slots = list(renderer.materials);
    const m = record(materials[num(slots[slot], -1)] ?? materials[num(slots[0], -1)]);
    const textures = record(m.textures);
    const behaviours = list(node.behaviours).map(enabled);
    const tween = tweener(behaviours);
    const main = texture(textures._MainTex, tween?.reset);
    if (!main) {
        return null;
    }

    const colors = record(m.colors);
    const color = colors._MainColor ?? colors._TintColor ?? colors._Color;
    const [r, g, b, a] = isVec4(color) ? color : [1, 1, 1, 1];
    const floats = record(m.floats);
    const destination = list(record(list(m.passes)[0]).blend)[1] ?? floats._DstBlend;
    const keywords = list(m.keywords);
    const stream =
        on(floats._HGCustomVertexStream) || keywords.includes("_HGCUSTOMVERTEXSTREAM_ON");
    const cd = stream && slot === 0 ? customData(node) : undefined;
    const useMask = on(floats._UseDissolveTex ?? 1) && on(floats._ToggleUseDissolve ?? 1);
    const mask = useMask
        ? texture(textures._DissolveTex, tween?.reset && tween.second === "_DissolveTex")
        : undefined;
    const diss = mask && {
        ...mask,
        amount: num(floats._DissolveIntensity ?? floats._Amount),
        border: Math.max(0.0001, num(floats._BorderWidth, 0.1)),
        vc: typeof m.shader === "string" && m.shader.includes("VertexColor Major"),
        cd: stream,
    };

    const legacy = !!textures._DisturTex;
    const noiseKey = legacy ? "_DisturTex" : "_DisturbTex";
    const noise = texture(textures[noiseKey], tween?.reset && tween.second === noiseKey);
    const speed = scrollSpeeds(colors._UVTween, floats, legacy);
    const useWeight = on(floats._Weight ?? (legacy ? 0 : 1)) || keywords.includes("_WEIGHT_ON");
    const weight = useWeight ? texture(textures._WeightTex) : undefined;
    const intensity = [num(floats._IntensityU), num(floats._IntensityV)];
    const boost = cd?.c2?.[1];
    const scale = num(floats._DisturbScale);
    const mainInfluence = num(floats._DisturbInfluenceMainUV, scale > 0 ? scale : 1);
    const maskInfluence = mask ? num(floats._DisturbInfluenceDissolveUV) : 0;
    const st = main.st;
    // Origin and Anchor perturb UVs before tiling. AUE adds the displacement afterwards.
    const K: Vec4 = legacy
        ? [st[0], st[1], mask?.st[0] ?? 0, mask?.st[1] ?? 0]
        : [mainInfluence, mainInfluence, maskInfluence, maskInfluence];
    const animated = slot === 0 && animation?.xi?.some(Boolean);
    const dist =
        noise && (intensity.some(Boolean) || animated || boost?.sc || boost?.mn) && K.some(Boolean)
            ? {
                  ...noise,
                  I: intensity,
                  A: [num(floats._AnchorU), num(floats._AnchorV)],
                  K,
                  spd: speed.noise,
                  wt: weight?.tex,
                  wst: weight?.st,
                  cd: stream,
              }
            : undefined;
    // Weight and multiply share AUE's auxiliary sampler and UV pair.
    const ram = dist?.wt ? undefined : texture(textures._RamTex);
    return {
        tex: main.tex,
        blend: destination === "One" || destination === 1 ? "add" : "alpha",
        tint: [r, g, b, a * num(floats._Opacity, 1)],
        // AUE takes the plain-particle brightness path only without UV overrides.
        uvst: st[0] === 1 && st[1] === 1 && !st[2] && !st[3] ? undefined : st,
        uvspd: speed.main.some(Boolean) ? speed.main : undefined,
        tw: tween?.tw,
        uvrot: rotation(behaviours.find((b) => b?.class === "FxUVRotation")),
        diss,
        dist,
        mul: ram && { ...ram, a: floats._RamTexChannel === 1 },
        cd,
    };
}

export function bindMaterial(
    mat: NonNullable<ReturnType<typeof material>>,
    bind: (key: string, usage: "color" | "mask") => string,
): void {
    mat.tex = bind(mat.tex, "color");
    if (mat.diss) {
        mat.diss.tex = bind(mat.diss.tex, "mask");
    }
    if (mat.dist) {
        mat.dist.tex = bind(mat.dist.tex, "mask");
        if (mat.dist.wt) {
            mat.dist.wt = bind(mat.dist.wt, "mask");
        }
    }
    if (mat.mul) {
        mat.mul.tex = bind(mat.mul.tex, "mask");
    }
}
