import assert from "node:assert/strict";
import * as THREE from "three";

/** Exercise foot-projected artwork and the independent occlusion plane. */
export function assertSpineVisualGeometry(mesh, BoardCamera) {
    const boardCamera = new BoardCamera();
    boardCamera.fitMap(9, 9, 1200, 800);
    const { camera } = boardCamera;
    assert.equal(mesh.rotation.x, 0);
    assert.equal(mesh.scale.y, 1, "do not stretch artwork to compensate camera pitch");
    assert.equal(mesh.material.depthTest, true, "the model still respects actual scene occlusion");
    const shader = { vertexShader: "#include <project_vertex>" };
    mesh.material.onBeforeCompile(shader, {});
    assert.match(shader.vertexShader, /vec3 image = anchor/);
    assert.match(
        shader.vertexShader,
        /gl_Position\.z = depthClip\.z \/ depthClip\.w \* gl_Position\.w/,
    );
    assert.ok(!shader.vertexShader.includes("#include <project_vertex>"));

    const { boundingSphere: bounds } = mesh.geometry;
    assert.ok(bounds !== null, "animated geometry has an explicit sorting bound");
    assert.equal(bounds.center.lengthSq(), 0, "the sort anchor stays at the actor's feet");
    const positions = mesh.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) {
        assert.ok(bounds.containsPoint(new THREE.Vector3().fromBufferAttribute(positions, i)));
    }

    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(camera.matrixWorld);
    for (const row of [0, 4, 8]) {
        // Off-center actors at the near and far edges still use the *foot's*
        // pixel-per-tile scale, unlike the old physical upright plane.
        const foot = new THREE.Vector3(2, 0.44, -row);
        const pixelScale =
            (1200 / 2) *
            (foot.clone().add(right).project(camera).x - foot.clone().project(camera).x);
        const head = foot.clone().addScaledVector(up, 400 / 320);
        const headScreen = head.clone().project(camera);
        const footScreen = foot.clone().project(camera);
        assert.ok(Math.abs(headScreen.x - footScreen.x) < 1e-6);
        assert.ok(Math.abs((headScreen.y - footScreen.y) * 400 - (pixelScale * 400) / 320) < 1e-6);
    }

    const foot = new THREE.Vector3(4, 0.02, -4);
    const rearTile = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.8, 0.96),
        new THREE.MeshBasicMaterial(),
    );
    rearTile.position.set(foot.x, 0.44 - 0.4, foot.z - 1);
    rearTile.updateMatrixWorld();
    const raycaster = new THREE.Raycaster();
    const imagePoint = foot.clone().addScaledVector(up, 0.7);
    raycaster.setFromCamera(imagePoint.clone().project(camera), camera);
    const depthPoint = raycaster.ray.intersectPlane(
        new THREE.Plane(new THREE.Vector3(0, 0, 1), -foot.z),
        new THREE.Vector3(),
    );
    const rear = raycaster.intersectObject(rearTile, false)[0];
    try {
        assert.ok(
            rear.distance < camera.position.distanceTo(imagePoint),
            "reproduce old rear-tile clipping",
        );
        assert.ok(depthPoint);
        assert.ok(
            rear.distance > camera.position.distanceTo(depthPoint),
            "separate upright depth removes rear-tile clipping",
        );
        assert.ok(
            depthPoint.clone().project(camera).distanceTo(imagePoint.clone().project(camera)) > 0,
        );
        const depthNdc = depthPoint.clone().project(camera);
        const imageNdc = imagePoint.clone().project(camera);
        assert.ok(
            Math.abs(depthNdc.x - imageNdc.x) < 1e-6 && Math.abs(depthNdc.y - imageNdc.y) < 1e-6,
            "depth correction cannot move the image",
        );
    } finally {
        rearTile.geometry.dispose();
        rearTile.material.dispose();
    }
}
