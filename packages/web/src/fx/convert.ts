import { Matrix4, Quaternion, Vector3 } from "three";

type Fields = Record<string, unknown>;
type Vec4 = [number, number, number, number];

const quad = {
    v: [-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0],
    uv: [0, 0, 1, 0, 0, 1, 1, 1],
    f: [0, 2, 1, 1, 2, 3],
};

function record(value: unknown): Fields {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Fields)
        : {};
}

function list(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
}

function enabled(value: unknown): Fields | undefined {
    const fields = record(value);
    if (value && fields.enabled !== false && fields.m_Enabled !== false) {
        return fields;
    }
    return undefined;
}

function num(value: unknown, fallback = 0): number {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function vec3(value: unknown, fallback = 0) {
    const [x, y, z] = list(value);
    return [num(x, fallback), num(y, fallback), num(z, fallback)];
}

function isVec4(value: unknown): value is Vec4 {
    return Array.isArray(value) && value.length === 4 && value.every(Number.isFinite);
}

function keys(value: unknown): Vec4[] {
    return list(value).map((key) => {
        const [time, v, incoming, outgoing] = list(key);
        // Unity's infinite tangents are null in JSON. AUE holds the key at slopes >= 1e29.
        return [num(time), num(v), num(incoming, 1e30), num(outgoing, 1e30)];
    });
}

function curve(value: unknown, fallback = 0) {
    const m = record(value);
    if (Array.isArray(m.curve)) {
        return { st: 1, sc: num(m.scalar, 1), cx: keys(m.curve) };
    }
    if (Array.isArray(m.maxCurve)) {
        return {
            st: 2,
            sc: num(m.scalar, 1),
            cx: keys(m.maxCurve),
            cn: keys(m.minCurve),
        };
    }
    if (typeof m.max === "number") {
        return { st: 3, sc: num(m.max), mn: num(m.min) };
    }
    return { st: 0, sc: num(value, fallback) };
}

function canEmit(m: ReturnType<typeof curve>) {
    if (!m.cx) {
        return m.sc > 0 || (m.mn ?? 0) > 0;
    }
    return (
        m.sc !== 0 &&
        [...m.cx, ...(m.cn ?? [])].some(
            ([, v, i, o]) =>
                v !== 0 || (i !== 0 && Math.abs(i) < 1e29) || (o !== 0 && Math.abs(o) < 1e29),
        )
    );
}

function gradient(value: unknown) {
    const source = record(value);
    // Prefab keys start with time. AUE interpolates the channels preceding the time.
    const c = list(source.color)
        .filter(isVec4)
        .map(([t, r, g, b]) => [r, g, b, t]);
    const a = list(source.alpha).map((key) => {
        const [t, alpha] = list(key);
        return [num(alpha, 1), num(t)];
    });
    return c.length && a.length ? { c, a } : undefined;
}

function startColor(value: unknown) {
    const m = record(value);
    if (isVec4(m.min) && isVec4(m.max)) {
        return { st: 2, cmin: m.min, cmax: m.max };
    }
    if (m.maxGradient) {
        return { st: 3, gmin: gradient(m.minGradient), gmax: gradient(m.maxGradient) };
    }
    if (m.gradient || m.random) {
        return { st: m.random ? 4 : 1, gmax: gradient(m.gradient ?? m.random) };
    }
    return { st: 0, cmax: isVec4(value) ? value : [1, 1, 1, 1] };
}

function tiling(value: unknown): Vec4 {
    return isVec4(value) ? value : [1, 1, 0, 0];
}

function material(renderer: Fields, materials: unknown[]) {
    const m = record(materials[num(list(renderer.materials)[0], -1)]);
    const textures = record(m.textures);
    const main = record(textures._MainTex);
    if (typeof main.tex !== "string" || !main.tex) {
        return null;
    }
    const colors = record(m.colors);
    const color = colors._MainColor ?? colors._TintColor ?? colors._Color;
    const [r, g, b, a] = isVec4(color) ? color : [1, 1, 1, 1];
    const floats = record(m.floats);
    const destination = list(record(list(m.passes)[0]).blend)[1] ?? floats._DstBlend;
    const mask = record(textures._DissolveTex);
    const useMask = floats._UseDissolveTex !== 0 && floats._ToggleUseDissolve !== 0;
    const diss =
        useMask && typeof mask.tex === "string" && mask.tex
            ? {
                  tex: mask.tex,
                  st: tiling(mask.st),
                  amount: num(floats._DissolveIntensity ?? floats._Amount),
                  border: Math.max(0.0001, num(floats._BorderWidth, 0.1)),
                  vc: typeof m.shader === "string" && m.shader.includes("VertexColor Major"),
              }
            : undefined;
    const st = tiling(main.st);
    const speed = isVec4(colors._UVTween)
        ? colors._UVTween
        : [
              num(floats._MainUSpeed),
              num(floats._MainVSpeed),
              num(floats._DissolveUSpeed),
              num(floats._DissolveVSpeed),
          ];
    return {
        tex: main.tex,
        blend: destination === "One" || destination === 1 ? "add" : "alpha",
        tint: [r, g, b, a * num(floats._Opacity, 1)],
        // AUE takes the plain-particle brightness path only without UV overrides.
        uvst: st[0] === 1 && st[1] === 1 && !st[2] && !st[3] ? undefined : st,
        uvspd: speed.some(Boolean) ? speed : undefined,
        diss,
    };
}

function shape(module: Fields | undefined) {
    if (!module) {
        return { on: false };
    }
    return {
        on: true,
        type: num(module.type),
        angle: num(module.angle),
        len: num(module.length),
        radius: num(record(module.radius).value),
        arc: num(record(module.arc).value, 360),
        thick: num(module.radiusThickness, 1),
        pos: vec3(module.m_Position),
        rot: vec3(module.m_Rotation),
        box: vec3(module.m_Scale, 1),
        randDir: num(module.randomDirectionAmount),
        sph: num(module.sphericalDirectionAmount),
    };
}

function motion(module: Fields | undefined) {
    return (
        module && {
            x: curve(module.x),
            y: curve(module.y),
            z: curve(module.z),
            world: module.inWorldSpace === true,
        }
    );
}

function resolveMesh(reference: unknown, meshes?: ReadonlyMap<string, typeof quad>) {
    const source = record(reference);
    if (reference === "builtin:Quad" || source.builtin === "Quad") {
        return quad;
    }
    const key = typeof reference === "string" ? reference : source.mesh;
    return typeof key === "string" ? meshes?.get(key) : undefined;
}

function particles(system: Fields, renderer: Fields, meshes?: ReadonlyMap<string, typeof quad>) {
    const initial = enabled(system.InitialModule);
    const emission = enabled(system.EmissionModule);
    const mode = num(renderer.m_RenderMode);
    const mesh = mode === 4 ? resolveMesh(renderer.m_Mesh, meshes) : undefined;
    if (
        !initial ||
        !emission ||
        initial.startSize === 0 ||
        initial.startLifetime === 0 ||
        system.playOnAwake === false ||
        (!mesh && mode !== 0 && mode !== 1)
    ) {
        return null;
    }

    const dur = num(system.lengthInSec, 1);
    const speedMul = num(system.simulationSpeed, 1);
    const max = num(initial.maxNumParticles, 1000);
    const rate = curve(emission.rateOverTime);
    const rateD = curve(emission.rateOverDistance);
    const bursts = list(emission.m_Bursts)
        .map(record)
        .filter((b) => b.probability !== 0)
        .map((b) => ({
            t: num(b.time),
            n: curve(b.countCurve),
            cycles: num(b.cycleCount, 1),
            iv: num(b.repeatInterval, 0.01),
        }))
        .filter((b) => b.t < dur && canEmit(b.n));
    if (
        dur <= 0 ||
        speedMul <= 0 ||
        max <= 0 ||
        (!canEmit(rate) && !canEmit(rateD) && !bursts.length)
    ) {
        return null;
    }

    const size = enabled(system.SizeModule);
    const spin = enabled(system.RotationModule);
    const color = record(enabled(system.ColorModule)?.gradient);
    const limit = enabled(system.ClampVelocityModule);
    const sheet = enabled(system.UVModule);
    return {
        dur,
        speedMul,
        max,
        rate,
        rateD,
        bursts,
        mesh,
        loop: system.looping === true,
        delay: curve(system.startDelay),
        space: num(system.moveWithTransform),
        scaling: num(system.scalingMode),
        life: curve(initial.startLifetime, 1),
        speed: curve(initial.startSpeed),
        gravity: curve(initial.gravityModifier),
        size: curve(initial.startSize, 1),
        size3D: initial.size3D === true,
        sizeY: curve(initial.startSizeY, 1),
        sizeZ: curve(initial.startSizeZ, 1),
        rot: curve(initial.startRotation),
        rot3D: initial.rotation3D === true,
        rotX: curve(initial.startRotationX),
        rotY: curve(initial.startRotationY),
        color: startColor(initial.startColor),
        shape: shape(enabled(system.ShapeModule)),
        sizeOL: size && curve(size.curve, 1),
        sizeOLY: size?.separateAxes ? curve(size.y, 1) : undefined,
        sizeOLZ: size?.separateAxes ? curve(size.z, 1) : undefined,
        rotOL: spin && curve(spin.curve),
        rotOLX: spin?.separateAxes ? curve(spin.x) : undefined,
        rotOLY: spin?.separateAxes ? curve(spin.y) : undefined,
        col: gradient(color.gradient ?? color.maxGradient),
        damp: limit && { v: curve(limit.magnitude), d: num(limit.dampen) },
        vel: motion(enabled(system.VelocityModule)),
        force: motion(enabled(system.ForceModule)),
        uv: sheet && {
            x: Math.max(1, num(sheet.tilesX)),
            y: Math.max(1, num(sheet.tilesY)),
            cycles: num(sheet.cycles, 1),
            f: curve(sheet.frameOverTime),
            start: curve(sheet.startFrame),
        },
        render: {
            mode,
            align: num(renderer.m_RenderAlignment),
            fudge: num(renderer.m_SortingFudge),
            lengthScale: num(renderer.m_LengthScale, 1),
            velScale: num(renderer.m_VelocityScale),
        },
    };
}

function transform(matrix: Matrix4) {
    // Normalize the columns separately to preserve shear from rotated, nonuniform parents.
    const x = new Vector3().setFromMatrixColumn(matrix, 0);
    const y = new Vector3().setFromMatrixColumn(matrix, 1);
    const z = new Vector3().setFromMatrixColumn(matrix, 2);
    const scl = [x.length(), y.length(), z.length()];
    x.normalize();
    y.normalize();
    z.normalize();
    return {
        pos: new Vector3().setFromMatrixPosition(matrix).toArray(),
        M: [x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z],
        scl,
    };
}

export function convertMesh(input: unknown): typeof quad | undefined {
    const data = record(input);
    const v = list(data.positions);
    const uv = list(data.uv0);
    const f = list(list(data.submeshes)[0]);
    const count = v.length / 3;
    if (
        data.format !== "fx-mesh" ||
        data.version !== 2 ||
        !Number.isInteger(count) ||
        !count ||
        uv.length !== count * 2 ||
        !f.length ||
        f.length % 3 ||
        !v.every(Number.isFinite) ||
        !uv.every(Number.isFinite) ||
        !f.every((i) => typeof i === "number" && Number.isInteger(i) && i >= 0 && i < count)
    ) {
        return undefined;
    }
    return { v, uv, f } as typeof quad;
}

interface TextureBinding {
    readonly key: string;
    readonly usage: "color" | "mask";
}

export function convertPrefab(
    input: unknown,
    meshes?: ReadonlyMap<string, typeof quad>,
): {
    readonly effect: object;
    readonly textures: ReadonlyMap<string, TextureBinding>;
} | null {
    const prefab = record(input);
    if (prefab.format !== "fx-prefab" || prefab.version !== 1) {
        return null;
    }
    const materials = list(prefab.materials);
    const matrices = new Map<number, Matrix4>();
    const ps = [];
    const tr = [];
    const mr = [];
    let w = 0;
    // Spawn activates the prefab root. An inactive child still excludes its entire subtree.
    for (const node of list(prefab.nodes).map(record)) {
        const root = node.id === prefab.root;
        if (typeof node.id !== "number" || (!root && node.active === false)) {
            continue;
        }
        const parent = node.parent === null ? new Matrix4() : matrices.get(num(node.parent, -1));
        if (!parent) {
            continue;
        }
        if (root) {
            for (const behaviour of list(node.behaviours).map(enabled)) {
                w = Math.max(w, num(record(behaviour?.fields)._delayToPlay));
            }
        }
        const ls = vec3(node.scale, 1);
        const matrix = new Matrix4()
            .compose(
                // Unity replaces the authored root position at spawn.
                root ? new Vector3() : new Vector3().fromArray(vec3(node.pos)),
                isVec4(node.rot) ? new Quaternion(...node.rot).normalize() : new Quaternion(),
                new Vector3().fromArray(ls),
            )
            .premultiply(parent);
        matrices.set(node.id, matrix);

        const mesh = enabled(node.meshRenderer);
        const geometry = resolveMesh(node.meshFilter, meshes);
        if (mesh && geometry) {
            const mat = material(mesh, materials);
            if (mat) {
                mr.push({ ...transform(matrix), ...mat, mesh: geometry });
            }
        }
        const trail = enabled(node.trailRenderer);
        if (trail && trail.m_Emitting !== false && num(trail.m_Time) > 0) {
            const mat = material(trail, materials);
            const params = record(trail.m_Parameters);
            const width = num(params.widthMultiplier, 1);
            if (mat && width > 0) {
                tr.push({
                    ...transform(matrix),
                    ...mat,
                    time: num(trail.m_Time),
                    width,
                    wcurve: curve({ curve: params.widthCurve }, 1),
                    grad: gradient(params.colorGradient),
                    texMode: num(params.textureMode),
                });
            }
        }
        const system = enabled(node.particleSystem);
        const renderer = enabled(node.particleSystemRenderer);
        if (system && renderer) {
            const p = particles(system, renderer, meshes);
            const mat = p && material(renderer, materials);
            if (p && mat) {
                ps.push({ ...transform(matrix), ls, ...mat, ...p });
            }
        }
    }

    const textures = new Map<string, TextureBinding>();
    function bind(key: string, usage: TextureBinding["usage"]) {
        const id = `${usage}:${key}`;
        textures.set(id, { key, usage });

        return id;
    }

    for (const item of [...ps, ...tr, ...mr]) {
        item.tex = bind(item.tex, "color");
        if (item.diss) {
            item.diss.tex = bind(item.diss.tex, "mask");
        }
    }
    if (!textures.size) {
        return null;
    }
    const d = num(record(prefab.stats).duration, 1);
    return { effect: { w, d, ps, tr, mr }, textures };
}
