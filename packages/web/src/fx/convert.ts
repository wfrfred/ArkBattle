import { Matrix4, Quaternion, Vector3 } from "three";
import {
    type Fields,
    record,
    list,
    enabled,
    num,
    vec3,
    isVec4,
    curve,
    gradient,
    startColor,
    canEmit,
} from "./fields.js";
import { material, bindMaterial } from "./material.js";
import { type Mesh, resolveMesh } from "./mesh.js";
import { transform } from "./transform.js";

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

function particles(system: Fields, renderer: Fields, meshes?: ReadonlyMap<string, Mesh>) {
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

interface TextureBinding {
    readonly key: string;
    readonly usage: "color" | "mask";
}

export function convertPrefab(
    input: unknown,
    meshes?: ReadonlyMap<string, Mesh>,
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
            const mat = material(mesh, materials, node);
            if (mat) {
                mr.push({ ...transform(matrix), ...mat, mesh: geometry });
            }
        }
        const trail = enabled(node.trailRenderer);
        if (trail && trail.m_Emitting !== false && num(trail.m_Time) > 0) {
            const mat = material(trail, materials, node);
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
            const mat = p && material(renderer, materials, node);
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
        bindMaterial(item, bind);
    }
    if (!textures.size) {
        return null;
    }
    const d = num(record(prefab.stats).duration, 1);
    return { effect: { w, d, ps, tr, mr }, textures };
}
