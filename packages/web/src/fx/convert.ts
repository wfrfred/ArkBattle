import { createAnimations } from "./animation.js";
import { record, list, enabled, num, vec3, curve, gradient } from "./fields.js";
import { material, bindMaterial } from "./material.js";
import { type Mesh, resolveMesh } from "./mesh.js";
import { particleLayer, linkSubEmitters } from "./particles.js";
import { delayTime, nodeTransforms, transform } from "./transform.js";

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
    const animations = createAnimations(prefab, nodes);
    const systems = [];
    const tr = [];
    const mr = [];
    let w = 0;
    for (const node of nodes) {
        if (typeof node.id !== "number") {
            continue;
        }
        if (node.id === prefab.root) {
            w = delayTime(node, true);
        }
        const an = animations.get(node.id);
        const matrix = matrices.get(node.id);
        const visible = an?.on ? an.on.some(Boolean) : active.has(node.id);
        if (!matrix || !visible) {
            continue;
        }
        const source = { node, materials, animation: an };
        const mesh = enabled(node.meshRenderer);
        const geometry = resolveMesh(node.meshFilter, meshes);
        if (mesh && geometry) {
            const mat = material(mesh, source);
            if (mat) {
                mr.push({ ...transform(matrix), an, ...mat, mesh: geometry });
            }
        }
        const trail = enabled(node.trailRenderer);
        if (trail && trail.m_Emitting !== false && num(trail.m_Time) > 0) {
            const mat = material(trail, source);
            const params = record(trail.m_Parameters);
            const width = num(params.widthMultiplier, 1);
            if (mat && (width > 0 || an?.wid?.some((w) => w > 0))) {
                tr.push({
                    ...transform(matrix),
                    an,
                    ...mat,
                    time: num(trail.m_Time),
                    width,
                    wcurve: curve({ curve: params.widthCurve }, 1),
                    grad: gradient(params.colorGradient),
                    texMode: num(params.textureMode),
                });
            }
        }
        const layer = particleLayer(source, matrices, meshes);
        if (layer) {
            const particle = {
                ...transform(matrix),
                an,
                ls: vec3(node.scale, 1),
                ...layer.particle,
            };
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
