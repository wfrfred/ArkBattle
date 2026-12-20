import { list, record } from "./fields.js";

export interface Mesh {
    readonly v: number[];
    readonly f: number[];
    readonly uv: number[];
}

const quad: Mesh = {
    v: [-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0],
    uv: [0, 0, 1, 0, 0, 1, 1, 1],
    f: [0, 2, 1, 1, 2, 3],
};

export function resolveMesh(reference: unknown, meshes?: ReadonlyMap<string, Mesh>) {
    const source = record(reference);
    if (reference === "builtin:Quad" || source.builtin === "Quad") {
        return quad;
    }
    const key = typeof reference === "string" ? reference : source.mesh;
    return typeof key === "string" ? meshes?.get(key) : undefined;
}

export function convertMesh(input: unknown): Mesh | undefined {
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
    return { v, uv, f } as Mesh;
}
