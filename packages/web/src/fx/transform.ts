import { Matrix4, Quaternion, Vector3 } from "three";
import { type Fields, isVec4, num, vec3 } from "./fields.js";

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
        // Unity replaces the authored root position at spawn.
        const matrix = new Matrix4().compose(
            root ? new Vector3() : new Vector3().fromArray(vec3(node.pos)),
            isVec4(node.rot) ? new Quaternion(...node.rot).normalize() : new Quaternion(),
            new Vector3().fromArray(vec3(node.scale, 1)),
        );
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
