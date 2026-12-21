import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { skeleton } from "../vendor/aue/packages/spine/test/writer.js";
import { createWebServer } from "./web-server.mjs";

const skeletonScale = 0.0027;

// Real Spine 3.8 binary input, with a single rectangular region and two clips.
// Nothing is copied from any game/model asset.
function modelBytes(height = 500, version = "3.8.99", hits = []) {
    return skeleton((w) => {
        w.varint(1).string("root").floats([0, 0, 0, 1, 1, 0, 0, 0]).varint(0).bool(false);
        w.varint(1).string("body").varint(0).int32(-1).int32(-1).ref("body").varint(0);
        w.varint(0).varint(0).varint(0); // IK, transform, and path constraints.
        w.varint(1).varint(0).varint(1); // Default skin, slot 0, one attachment.
        w.ref("body").ref(null).byte(0).ref("body").floats([0, 0, height / 2, 1, 1, 200, height]).int32(-1);
        w.varint(0); // Named skins.
        w.varint(1).ref("OnAttack").varint(0).float(0).string(null).string(null);
        w.varint(2);
        w.string("idle").varint(0).varint(0).varint(0).varint(0).varint(0).varint(0).varint(0).varint(0);
        w.string("attack").varint(0).varint(1).varint(0).varint(1).byte(1).varint(2);
        w.floats([0, 0, 0]).byte(0).floats([1, 50, 100]); // Linear root translation.
        w.varint(0).varint(0).varint(0).varint(0).varint(0).varint(hits.length);
        for (const time of hits) w.float(time).varint(0).varint(0).float(0).bool(false);
    }, { version });
}

const atlas = `page.png
size: 100, 100
format: RGBA8888
filter: Linear,Linear
repeat: none
body
  rotate: false
  xy: 0, 0
  size: 100, 100
  orig: 100, 100
  offset: 0, 0
  index: -1
`;
const root = "https://spine.invalid/";
const resource = {
    skeleton: root + "model.skel",
    atlas: root + "model.atlas",
    textures: [root + "page.png"],
    premultipliedAlpha: true,
    animations: { idle: "idle", attack: "attack" },
};

function range(mesh, axis) {
    const positions = mesh.geometry.getAttribute("position");
    const values = Array.from({ length: positions.count }, (_, i) => positions.getComponent(i, axis));
    return [Math.min(...values), Math.max(...values)];
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} ≈ ${expected}`);
}

function assertFootBounds(mesh) {
    const { boundingSphere: sphere } = mesh.geometry;
    assert.ok(sphere !== null);
    assert.equal(sphere.center.lengthSq(), 0, "sort anchor stays at the foot, including translated poses");
    const positions = mesh.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) {
        assert.ok(new THREE.Vector3().fromBufferAttribute(positions, i).length() <= sphere.radius + 1e-6);
    }
}

function assertProjection(mesh, camera) {
    assert.equal(mesh.material[0].depthTest, true);
    assert.equal(mesh.material[0].depthWrite, false, "transparent slots must not occlude each other");
    assert.match(mesh.material[0].vertexShader, /gl_Position\.z = pole\.z \/ pole\.w \* gl_Position\.w/);
    assert.equal(mesh.scale.y, 1, "do not stretch artwork to compensate for camera pitch");
    const up = new THREE.Vector3(0, 1, 0).transformDirection(mesh.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(mesh.matrixWorld);
    const cameraUp = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    near(up.distanceTo(cameraUp), 0);
    for (const row of [0, 4, 8]) {
        // Image scale is computed at the feet, not from an upright plane in the world.
        const foot = new THREE.Vector3(2, 0.42 + 0.06, -row + 0.2);
        const pixelScale = 600 * (foot.clone().add(right).project(camera).x - foot.clone().project(camera).x);
        const head = foot.clone().addScaledVector(up, 400 * skeletonScale);
        const headScreen = head.clone().project(camera);
        const footScreen = foot.clone().project(camera);
        near(headScreen.x, footScreen.x);
        near((headScreen.y - footScreen.y) * 400, pixelScale * 400 * skeletonScale);
    }

    // A moving enemy near the north edge can still overlap the highland behind it.
    const foot = new THREE.Vector3(4, 0.06, -4.25 + 0.2);
    const rearTile = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), new THREE.MeshBasicMaterial());
    rearTile.position.set(foot.x, 0.42 - 0.4, -5);
    rearTile.updateMatrixWorld();
    const imagePoint = foot.clone().addScaledVector(up, 0.7);
    const polePoint = foot.clone().add(new THREE.Vector3(0, 0.7, 0));
    const imageNdc = imagePoint.clone().project(camera);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(imageNdc, camera);
    const rear = raycaster.intersectObject(rearTile, false)[0];
    try {
        assert.ok(rear, "view ray crosses the rear highland");
        const rearDepth = rear.point.clone().project(camera).z;
        assert.ok(rearDepth < imageNdc.z, "an uncorrected billboard would clip against the rear tile");
        assert.ok(polePoint.clone().project(camera).z < rearDepth, "AUE pole depth avoids rear-highland clipping");
    } finally {
        rearTile.geometry.dispose();
        rearTile.material.dispose();
    }
}

test("direct AUE runtime uses real Spine binary poses, preserves scale, and owns shared model resources", async () => {
    const server = await createWebServer();
    const globals = new Map(["fetch", "createImageBitmap"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    const install = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    const calls = { fetch: [], bitmaps: [] };
    let finishBitmap;
    let bitmapStarted;
    const pendingBitmap = new Promise((resolve) => { bitmapStarted = resolve; });

    install("fetch", async (url, { signal } = {}) => {
        calls.fetch.push(url);
        if (url.endsWith("slow.skel")) {
            return new Promise((_resolve, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason), { once: true });
            });
        }
        if (url.endsWith("small.skel")) return new Response(modelBytes(165));
        if (url.endsWith("instant.skel")) return new Response(modelBytes(500, "3.8.99", [0]));
        if (url.endsWith("wrong.skel")) return new Response(modelBytes(500, "4.1.0"));
        if (url.endsWith(".skel")) return new Response(modelBytes(500, "3.8.99", [0.25, 0.75]));
        if (url.endsWith("missing.atlas")) return new Response(atlas.replace("page.png", "unlisted.png"));
        if (url.endsWith("invalid.atlas")) return new Response(atlas.replace("100, 100", "NaN, 100"));
        if (url.endsWith(".atlas")) return new Response(atlas);
        return new Response(new Uint8Array([url.endsWith("pending/page.png") ? 2 : 1]));
    });
    install("createImageBitmap", async (blob, options) => {
        assert.deepEqual(options, { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
        if (new Uint8Array(await blob.arrayBuffer())[0] === 2) {
            bitmapStarted();
            await new Promise((resolve) => { finishBitmap = resolve; });
        }
        const bitmap = { width: 100, height: 100, closed: 0, close() { this.closed += 1; } };
        calls.bitmaps.push(bitmap);
        return bitmap;
    });

    let runtime;
    let renderer;
    try {
        const { createAueSpineRuntime } = await server.ssrLoadModule("/src/spine/aue-runtime.ts");
        const { SpineUnitRenderer } = await server.ssrLoadModule("/src/spine.ts");
        const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
        const boardCamera = new BoardCamera();
        boardCamera.fitMap(9, 9, 1200, 800);
        const { camera } = boardCamera;
        runtime = createAueSpineRuntime();
        const previous = runtime.preload([resource, {
            ...resource, skeleton: root + "slow.skel", atlas: root + "slow.atlas",
        }]);
        const front = { ...resource, modelScale: 0.5 };
        renderer = new SpineUnitRenderer({
            resourceBaseUrl: root,
            loadRuntime: () => runtime,
            loadResources: async () => ({ resolve: () => ({ front }) }),
        });
        await renderer.preload([{ definitionId: "fixture" }]);
        await previous;
        assert.equal(calls.bitmaps.length, 1);
        const model = renderer.resolveAnimation("fixture", "RIGHT", null);
        assert.equal(model.duration("idle"), 0);
        assert.equal(model.duration("attack"), 1);
        assert.equal(model.duration("missing"), undefined);
        assert.equal(model.binding.poses.modes.Default.idle, "idle");
        const [first, second, scaled] = await Promise.all([
            runtime.create(resource),
            runtime.create(resource),
            runtime.create({ ...resource, modelScale: 0.5, modelScaleY: 1.25 }),
        ]);
        assert.notEqual(first.object, second.object);
        for (const path of [resource.skeleton, resource.atlas, ...resource.textures]) {
            assert.equal(calls.fetch.filter(url => url === path).length, 1, path);
        }
        assert.equal(calls.bitmaps.length, 1);
        const mesh = first.object.children[0];
        const secondMesh = second.object.children[0];
        const scaledMesh = scaled.object.children[0];
        assert.ok(mesh instanceof THREE.Mesh);
        assert.notEqual(mesh.geometry, secondMesh.geometry);
        const texture = mesh.material[0].uniforms.map.value;
        assert.equal(texture, secondMesh.material[0].uniforms.map.value);
        assert.equal(texture, scaledMesh.material[0].uniforms.map.value);
        assert.equal(texture.flipY, false);
        assert.equal(texture.premultiplyAlpha, false);
        assert.equal(texture.colorSpace, THREE.NoColorSpace);
        let textureDisposals = 0;
        let geometryDisposals = 0;
        texture.addEventListener("dispose", () => { textureDisposals += 1; });
        mesh.geometry.addEventListener("dispose", () => { geometryDisposals += 1; });
        const [left, right] = range(mesh, 0);
        near(right - left, 200 * skeletonScale);
        near(first.headHeight, 500 * skeletonScale);
        near(range(mesh, 1)[0], 0);
        near(range(mesh, 1)[1], first.headHeight);
        near(scaled.headHeight, first.headHeight * 0.5 * 1.25);
        near(range(scaledMesh, 0)[1] - range(scaledMesh, 0)[0], (right - left) * 0.5);
        runtime.render(camera);
        mesh.updateWorldMatrix(true, false);
        assertProjection(mesh, camera);
        assertFootBounds(mesh);
        const positionVersion = mesh.geometry.attributes.position.version;
        runtime.render(camera);
        assert.equal(mesh.geometry.attributes.position.version, positionVersion, "unchanged pose does not refill geometry");
        const attack = { name: "attack", loop: false, localSeconds: 0.5 };
        first.sample(attack);
        runtime.render(camera);
        near(range(mesh, 0)[0], left + 25 * skeletonScale);
        near(range(mesh, 1)[0], 50 * skeletonScale);
        near(first.headHeight, 500 * skeletonScale, "HUD anchor remains stable through the attack");
        near(range(secondMesh, 0)[0], left, "actor poses are independent despite the shared model");
        assertFootBounds(mesh);
        assert.equal(first.bonePosition("missing", "current"), null);
        const version = mesh.geometry.attributes.position.version;
        const current = first.bonePosition("root", "current");
        const strike = first.bonePosition("root", "strike");
        near(current.distanceTo(mesh.localToWorld(new THREE.Vector3(25, 50, 0).multiplyScalar(skeletonScale))), 0);
        near(strike.distanceTo(current.clone().multiplyScalar(0.5)), 0);
        const earlier = first.bonePositionAt("root", "current", { ...attack, localSeconds: 0.25 }, true);
        near(earlier.distanceTo(mesh.localToWorld(new THREE.Vector3(-12.5, 25, 0).multiplyScalar(skeletonScale))), 0);
        assert.equal(first.bonePositionAt("root", "strike", { ...attack, name: "missing" }, false), null);
        first.sample({ ...attack });
        runtime.render(camera);
        assert.notEqual(current, first.bonePosition("root", "current"));
        near(first.bonePosition("root", "current").distanceTo(current), 0);
        assert.equal(mesh.geometry.attributes.position.version, version);
        near(range(mesh, 1)[0], 50 * skeletonScale);

        scaled.object.position.set(2, 3, -1);
        scaled.setFacing(true);
        scaled.sample({ ...attack, loop: true, localSeconds: 0.75 });
        first.setFacing(true);
        first.setOpacity(0.42);
        const unmirroredRight = range(mesh, 0)[1];
        runtime.render(camera);
        near(range(mesh, 0)[0], -unmirroredRight);
        const expected = new THREE.Vector3(-37.5 * 0.5, 75 * 0.5 * 1.25, 0).multiplyScalar(skeletonScale);
        near(scaled.bonePosition("root", "current").distanceTo(scaledMesh.localToWorld(expected)), 0);
        near(first.bonePosition("root", "current").x, -current.x);
        assert.equal(mesh.material[0].uniforms.arkbattleOpacity.value, 0.42);
        assert.match(mesh.material[0].fragmentShader, /gl_FragColor\.rgb \*= arkbattleOpacity/);
        assert.equal(secondMesh.material[0].uniforms.arkbattleOpacity.value, 1);
        first.sample({ ...attack, localSeconds: 0.1 });
        runtime.render(camera);
        near(range(mesh, 1)[0], 10 * skeletonScale);
        first.sample({ ...attack, name: "idle", localSeconds: 0 });
        runtime.render(camera);
        near(range(mesh, 1)[0], 0);
        first.setVisible(false);
        assert.equal(first.object.visible, false);
        first.setVisible(true);
        await runtime.preload([]);
        first.dispose();
        first.dispose();
        assert.equal(geometryDisposals, 1);
        assert.equal(textureDisposals, 0);
        assert.equal(calls.bitmaps[0].closed, 0);
        second.dispose();
        scaled.dispose();
        assert.equal(textureDisposals, 1);
        assert.equal(calls.bitmaps[0].closed, 1);

        const smallResource = { ...resource, skeleton: root + "small.skel" };
        const pendingClips = runtime.resolveClips(smallResource);
        assert.ok(pendingClips instanceof Promise);
        const small = await runtime.create(smallResource);
        assert.equal((await pendingClips).duration("attack"), 1);
        assert.equal(runtime.resolveClips(smallResource), await pendingClips);
        assert.equal(calls.fetch.filter(url => url === smallResource.skeleton).length, 1);
        await runtime.preload([]);
        near(small.headHeight, 165 * skeletonScale);
        small.sample({ ...attack, localSeconds: 0 });
        runtime.render(camera);
        near(small.bonePosition("root", "strike").length(), Math.hypot(25, 50) * skeletonScale);
        small.dispose();
        const instant = await runtime.create({ ...resource, skeleton: root + "instant.skel" });
        instant.sample({ ...attack, loop: true, localSeconds: 0.75 });
        runtime.render(camera);
        near(instant.bonePosition("root", "strike").length(), 0);
        instant.dispose();
        const straight = await runtime.create({ ...resource, premultipliedAlpha: false, modelScale: NaN, modelScaleY: 0 });
        near(straight.headHeight, 500 * skeletonScale);
        const straightMaterial = straight.object.children[0].material[0];
        straight.setOpacity(0.6);
        assert.equal(straightMaterial.uniforms.arkbattleOpacity.value, 0.6);
        assert.match(straightMaterial.fragmentShader, /gl_FragColor\.a \*= arkbattleOpacity/);
        assert.doesNotMatch(straightMaterial.fragmentShader, /gl_FragColor\.rgb \*= arkbattleOpacity/);
        straight.dispose();

        const beforeInvalid = calls.bitmaps.length;
        await assert.rejects(runtime.create({ ...resource, atlas: root + "missing.atlas" }), /Unlisted Spine atlas page/);
        assert.ok(!calls.fetch.includes(root + "unlisted.png"));
        await assert.rejects(runtime.create({ ...resource, atlas: root + "invalid.atlas" }), /Invalid Spine atlas page size/);
        assert.equal(calls.bitmaps.length, beforeInvalid);
        const wrong = { ...resource, skeleton: root + "wrong.skel" };
        await runtime.preload([wrong]);
        assert.equal(runtime.resolveClips(wrong), undefined);
        await assert.rejects(runtime.create(wrong), /not 3\.8/);
        assert.equal(calls.fetch.filter((url) => url === wrong.skeleton).length, 2);
        assert.equal(calls.bitmaps.at(-1).closed, 1, "invalid binary frees decoded images");

        // No preallocated actor atlas and no actor-count ceiling.
        const beforeMany = calls.fetch.filter((url) => url === resource.skeleton).length;
        const many = await Promise.all(Array.from({ length: 65 }, () => runtime.create(resource)));
        assert.equal(calls.fetch.filter((url) => url === resource.skeleton).length, beforeMany + 1);
        for (const actor of many) actor.dispose();
        const pendingFetch = runtime.create({ ...resource, skeleton: root + "slow.skel" });
        const pendingDecode = runtime.create({ ...resource, atlas: root + "pending/model.atlas", textures: [root + "pending/page.png"] });
        await pendingBitmap;
        const rejectedFetch = assert.rejects(pendingFetch);
        const rejectedDecode = assert.rejects(pendingDecode);
        runtime.dispose();
        finishBitmap();
        await Promise.all([rejectedFetch, rejectedDecode]);
        assert.ok(calls.bitmaps.every((bitmap) => bitmap.closed === 1), "all shared and late-decoded bitmaps close exactly once");
        await assert.rejects(runtime.create(resource), /disposed/);
    } finally {
        renderer?.dispose();
        runtime?.dispose();
        for (const [name, descriptor] of globals) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
        }
        await server.close();
    }
});
