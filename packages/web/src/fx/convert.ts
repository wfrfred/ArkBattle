import { record, list, enabled, num, vec3, curve, gradient } from "./fields.js";
import { material, bindMaterial } from "./material.js";
import { type Mesh, resolveMesh } from "./mesh.js";
import { particleLayer, linkSubEmitters } from "./particles.js";
import { nodeTransforms, transform } from "./transform.js";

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
    const nodes = list(prefab.nodes).map(record);
    const { matrices, active } = nodeTransforms(nodes, prefab.root);
    const systems = [];
    const tr = [];
    const mr = [];
    let w = 0;
    for (const node of nodes) {
        if (typeof node.id !== "number" || !active.has(node.id)) {
            continue;
        }
        const matrix = matrices.get(node.id)!;
        if (node.id === prefab.root) {
            for (const behaviour of list(node.behaviours).map(enabled)) {
                w = Math.max(w, num(record(behaviour?.fields)._delayToPlay));
            }
        }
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
        const layer = particleLayer(node, materials, matrices, meshes);
        if (layer) {
            const particle = { ...transform(matrix), ls: vec3(node.scale, 1), ...layer.particle };
            systems.push({ id: node.id, system: layer.system, particle });
        }
    }

    const links = linkSubEmitters(systems);
    const ps = systems.map(({ particle }, i) => ({ ...particle, ...links[i] }));
    const textures = new Map<string, TextureBinding>();
    function bind(key: string, usage: TextureBinding["usage"]) {
        const id = `${usage}:${key}`;
        textures.set(id, { key, usage });

        return id;
    }

    for (const item of [...ps, ...tr, ...mr]) {
        bindMaterial(item, bind);
    }
    for (const { trl } of ps) {
        if (trl) {
            bindMaterial(trl, bind);
        }
    }
    if (!textures.size) {
        return null;
    }
    const d = num(record(prefab.stats).duration, 1);
    return { effect: { w, d, ps, tr, mr }, textures };
}
