import { type Matrix4, Vector3 } from "three";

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
