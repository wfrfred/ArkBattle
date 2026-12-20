import { Matrix4, Quaternion, Vector3 } from "three";
import { type Fields, enabled, isVec4, list, num, record, vec3 } from "./fields.js";

export function delayTime(node: Fields, root: boolean) {
    let delay = 0;
    for (const behaviour of list(node.behaviours).map(enabled)) {
        const fields = record(behaviour?.fields);
        if (root) {
            delay = Math.max(delay, num(fields._delayToPlay));
        }
        if (behaviour?.class === "FxDelay") {
            delay = Math.max(delay, num(fields._delayTime));
        }
    }
    return delay;
}

export function localTransform(node: Fields, root: boolean) {
    // Unity replaces the authored root position at spawn.
    const pos = root ? new Vector3() : new Vector3().fromArray(vec3(node.pos));
    const rot = isVec4(node.rot) ? new Quaternion(...node.rot).normalize() : new Quaternion();
    const scale = new Vector3().fromArray(vec3(node.scale, 1));
    return { pos, rot, scale };
}

export function nodeTransforms(nodes: readonly Fields[], rootId: unknown) {
    const matrices = new Map<number, Matrix4>();
    const active = new Set<number>();
    for (const node of nodes) {
        if (typeof node.id !== "number") {
            continue;
        }
        const root = node.id === rootId;
        const parentId = num(node.parent, -1);
        const parent = matrices.get(parentId);
        if (!root && !parent) {
            continue;
        }
        const { pos, rot, scale } = localTransform(node, root);
        const matrix = new Matrix4().compose(pos, rot, scale);
        matrices.set(node.id, parent ? matrix.premultiply(parent) : matrix);
        if (root || (node.active !== false && active.has(parentId))) {
            active.add(node.id);
        }
    }
    return { matrices, active };
}

export function transform(matrix: Matrix4) {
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
