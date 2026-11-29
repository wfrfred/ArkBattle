import assert from "node:assert/strict";
import * as THREE from "three";

/** Exercise the production Spine plane and sort bounds with the real board camera. */
export function assertSpineVisualGeometry(mesh, BoardCamera) {
    const boardCamera = new BoardCamera();
    boardCamera.fitMap(9, 9, 1200, 800);
    const { camera } = boardCamera;
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const cosPitch = Math.abs(direction.z);
    const sinPitch = Math.abs(direction.y);

    assert.equal(mesh.rotation.x, 0, "the Spine plane must stand upright on its tile");
    assert.ok(Math.abs(mesh.scale.y - 1 / cosPitch) < 1e-6, "compensate for the oblique camera");
    assert.equal(mesh.material.depthTest, true, "the model still respects actual scene occlusion");

    const { boundingSphere: bounds } = mesh.geometry;
    assert.ok(bounds !== null, "animated geometry has an explicit sorting bound");
    assert.equal(bounds.center.lengthSq(), 0, "the sort anchor stays at the actor's feet");
    const positions = mesh.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) {
        const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
        assert.ok(bounds.containsPoint(vertex), "the sorting bound still encloses the pose");
    }

    const foot = new THREE.Vector3(4, 0.02, -4);
    const rearTileGeometry = new THREE.BoxGeometry(0.96, 0.8, 0.96);
    const rearTileMaterial = new THREE.MeshBasicMaterial();
    const rearTile = new THREE.Mesh(rearTileGeometry, rearTileMaterial);
    rearTile.position.set(foot.x, 0.44 - 0.4, foot.z - 1);
    rearTile.updateMatrixWorld();
    const raycaster = new THREE.Raycaster();
    const occludedByRearTile = (point) => {
        const ndc = point.clone().project(camera);
        raycaster.setFromCamera(ndc, camera);
        const intersection = raycaster.intersectObject(rearTile, false)[0];
        return (
            intersection !== undefined && intersection.distance < camera.position.distanceTo(point)
        );
    };

    try {
        mesh.updateMatrix();
        const localPoint = new THREE.Vector3(0, 0.7, 0);
        const originalBillboardPoint = new THREE.Vector3(0, 0.7 * cosPitch, -0.7 * sinPitch).add(
            foot,
        );
        assert.ok(
            occludedByRearTile(originalBillboardPoint),
            "the fixture reproduces the rear-tile clipping bug",
        );
        const uprightPoint = localPoint.applyMatrix4(mesh.matrix).add(foot);
        assert.equal(
            occludedByRearTile(uprightPoint),
            false,
            "a raised tile behind the actor cannot cut through its body",
        );
    } finally {
        rearTileGeometry.dispose();
        rearTileMaterial.dispose();
    }
}
