import { Matrix3, type Matrix4, Vector3 } from "three";
import {
    curve,
    enabled,
    type Fields,
    gradient,
    isVec4,
    list,
    num,
    record,
    startColor,
    vec3,
    canEmit,
} from "./fields.js";
import { type Mesh, resolveMesh } from "./mesh.js";
import { material, type MaterialSource } from "./material.js";

function collision(module: Fields | undefined, matrices: ReadonlyMap<number, Matrix4>) {
    if (!module || num(module.type) !== 0) {
        return undefined;
    }

    const planes: number[][] = [];
    for (const value of list(module.m_Planes)) {
        const { node, component } = record(value);
        if (typeof node !== "number" || (component && component !== "Transform")) {
            continue;
        }
        const matrix = matrices.get(node);
        if (!matrix) {
            continue;
        }

        const normal = new Vector3(0, 1, 0).applyNormalMatrix(
            new Matrix3().getNormalMatrix(matrix),
        );
        if (!normal.lengthSq()) {
            continue;
        }
        const point = new Vector3().setFromMatrixPosition(matrix);
        planes.push([...point.toArray(), ...normal.toArray()]);
    }
    if (!planes.length) {
        return undefined;
    }
    return {
        pl: planes,
        b: curve(module.m_Bounce, 1),
        d: curve(module.m_Dampen),
        rs: num(module.radiusScale, 1),
    };
}

function particleMotion(system: Fields, matrices: ReadonlyMap<number, Matrix4>) {
    const noise = enabled(system.NoiseModule);
    const velocity = enabled(system.InheritVelocityModule);
    return {
        noise: noise && {
            s: curve(noise.strength, 1),
            sy: noise.separateAxes === true ? curve(noise.strengthY, 1) : undefined,
            sz: noise.separateAxes === true ? curve(noise.strengthZ, 1) : undefined,
            f: num(noise.frequency, 0.5),
            d: noise.damping === true,
            o: num(noise.octaves, 1),
            om: num(noise.octaveMultiplier, 0.5),
            os: num(noise.octaveScale, 2),
            sc: curve(noise.scrollSpeed),
            p: curve(noise.positionAmount, 1),
        },
        inh: velocity && num(velocity.m_Mode) === 0 ? { c: curve(velocity.m_Curve) } : undefined,
        coll: collision(enabled(system.CollisionModule), matrices),
    };
}

function trailGradient(value: unknown) {
    const m = record(value);
    const color = m.max ?? value;
    if (isVec4(color)) {
        const [r, g, b, a] = color;
        return { c: [[r, g, b, 0]], a: [[a, 0]] };
    }
    return gradient(m.gradient ?? m.maxGradient ?? m.random);
}

function particleTrail(system: Fields) {
    const trail = enabled(system.TrailModule);
    if (!trail || num(trail.mode) !== 0 || num(trail.ratio, 1) <= 0) {
        return undefined;
    }
    return {
        ratio: num(trail.ratio, 1),
        life: curve(trail.lifetime, 1),
        minDist: num(trail.minVertexDistance),
        texMode: num(trail.textureMode),
        sizeW: trail.sizeAffectsWidth === true,
        inhCol: trail.inheritParticleColor === true,
        w: curve(trail.widthOverTrail, 1),
        colL: trailGradient(trail.colorOverLifetime),
        colT: trailGradient(trail.colorOverTrail),
    };
}

interface BirthLink {
    i: number;
    type: 0;
    p: number;
    inh: number;
}

interface ParticleLinks {
    sub?: BirthLink[];
    subOf?: number;
}

interface ParticleSystem {
    id: number;
    system: Fields;
}

export function linkSubEmitters(systems: readonly ParticleSystem[]) {
    const indices = new Map(systems.map(({ id }, i) => [id, i]));
    const links = systems.map(({ system }) => {
        const births: BirthLink[] = [];
        for (const value of list(enabled(system.SubModule)?.subEmitters)) {
            const link = record(value);
            const { node, component } = record(link.emitter);
            if (
                link.type !== 0 ||
                typeof node !== "number" ||
                (component && component !== "ParticleSystem")
            ) {
                continue;
            }
            const i = indices.get(node);
            const p = num(link.emitProbability, 1);
            if (i === undefined || p <= 0 || births.some((b) => b.i === i)) {
                continue;
            }
            births.push({ i, type: 0, p, inh: num(link.properties) & 15 });
        }
        return births;
    });

    // AUE disables autonomous emission for every subOf, so discard all edges of a cycle.
    function reaches(i: number, target: number, seen = new Set<number>()): boolean {
        if (i === target) {
            return true;
        }
        if (seen.has(i)) {
            return false;
        }
        seen.add(i);
        return links[i]?.some((link) => reaches(link.i, target, seen)) ?? false;
    }

    const result: ParticleLinks[] = systems.map(() => ({}));
    links.forEach((births, parent) => {
        for (const link of births) {
            if (reaches(link.i, parent)) {
                continue;
            }
            (result[parent]!.sub ??= []).push(link);
            result[link.i]!.subOf ??= parent;
        }
    });
    return result;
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

export function particleLayer(
    source: MaterialSource,
    matrices: ReadonlyMap<number, Matrix4>,
    meshes?: ReadonlyMap<string, Mesh>,
) {
    const { node } = source;
    const system = enabled(node.particleSystem);
    const renderer = enabled(node.particleSystemRenderer);
    if (!system || !renderer) {
        return null;
    }
    const initial = enabled(system.InitialModule);
    const emission = enabled(system.EmissionModule);
    const mode = num(renderer.m_RenderMode);
    const trail = particleTrail(system);
    const visibleTrail = trail && (!trail.sizeW || initial?.startSize !== 0) && canEmit(trail.w);
    const mesh = mode === 4 ? resolveMesh(renderer.m_Mesh, meshes) : undefined;
    if (
        !initial ||
        !emission ||
        (initial.startSize === 0 && !visibleTrail) ||
        initial.startLifetime === 0 ||
        system.playOnAwake === false ||
        (!mesh && mode !== 0 && mode !== 1 && !(mode === 5 && visibleTrail))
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

    const trailMaterial = visibleTrail && material(renderer, source, 1);
    const mat = material(renderer, source, mode === 5 ? 1 : 0);
    if (!mat || (initial.startSize === 0 && !trailMaterial)) {
        return null;
    }
    const size = enabled(system.SizeModule);
    const spin = enabled(system.RotationModule);
    const color = record(enabled(system.ColorModule)?.gradient);
    const limit = enabled(system.ClampVelocityModule);
    const sheet = enabled(system.UVModule);
    const particle = {
        ...mat,
        ...particleMotion(system, matrices),
        trl: trail && trailMaterial ? { ...trailMaterial, ...trail } : undefined,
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
    return { system, particle };
}
