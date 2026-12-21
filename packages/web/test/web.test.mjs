import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as THREE from "three";
import { create as createPlatform } from "arkbattle/content/devices/shooting-platform.js";
import { standard } from "arkbattle/content/common/projectiles/tracking.js";
import { projectBattleSnapshot } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { createWebServer } from "./web-server.mjs";

let server;
before(async () => {
    server = await createWebServer();
});
after(async () => {
    await server?.close();
});

test("TacticalUnitRenderer distinguishes co-tile SUPPORT platform and OCCUPANT operator via Three.js raycast and renders shield presence", async () => {
    const { TacticalUnitRenderer } = await server.ssrLoadModule("/src/stage/unit-renderer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const { SUPPORT_LIFT_Y, HIGHLAND_Y, AIR_HOVER_Y } = await server.ssrLoadModule("/src/stage/space.ts");

    const renderer = new TacticalUnitRenderer();
    const camera = new BoardCamera();
    camera.fitMap(6, 10, 1280, 720);
    assert.equal(camera.camera.fov, 40);
    const pitch = Math.asin(Math.abs(camera.camera.getWorldDirection(new THREE.Vector3()).y));
    assert.ok(Math.abs(THREE.MathUtils.radToDeg(pitch) - 60) < 1e-6);

    const baseUnit = {
        id: 1,
        profession: null,
        rank: null,
        layer: "GROUND",
        position: [3, 2],
        tile: [3, 2],
        deployDirection: null,
        horizontalFacing: null,
        present: true,
        radius: 0.25,
        hp: { current: 2500, max: 2500 },
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
        attackPulse: 0,
        hitFlash: 0,
    };
    const platform = {
        ...baseUnit,
        key: "unit:platform",
        definitionId: "trap_1106_achplat",
        label: "射击台",
        side: "ALLY",
        role: "DEVICE",
        visualKind: "PLATFORM",
        occupancySlot: "SUPPORT",
    };
    const operator = {
        ...baseUnit,
        key: "unit:operator",
        id: 2,
        definitionId: "char_208_melan",
        label: "玫兰莎",
        side: "ALLY",
        role: "OPERATOR",
        visualKind: "OPERATOR",
        occupancySlot: "OCCUPANT",
        deployDirection: "RIGHT",
        horizontalFacing: "RIGHT",
        statuses: [{ kind: "SHIELD" }],
    };

    // Platform created first (worst-case insertion order), operator mounted on the same tile.
    renderer.sync([platform, operator], () => 0, 0.016);
    renderer.group.updateMatrixWorld(true);
    const [platformRoot, mountedOperatorRoot] = renderer.group.children;
    const platformBody = platformRoot.children[0].children[0];
    const platformBox = new THREE.Box3().setFromObject(platformBody);
    const platformSize = platformBox.getSize(new THREE.Vector3());
    assert.equal(SUPPORT_LIFT_Y, 0.465);
    assert.ok(Math.abs(platformSize.y - SUPPORT_LIFT_Y) < 1e-6);
    assert.ok(Math.abs(platformSize.x - 0.94) < 1e-6);
    assert.ok(Math.abs(platformBox.max.y - mountedOperatorRoot.position.y) < 1e-6, "occupant feet must coincide with the platform's real top");
    const { OverlayRenderer } = await server.ssrLoadModule("/src/stage/overlay-mesh.ts");
    const { EMPTY_OVERLAY } = await import("arkbattle-web");
    const overlays = new OverlayRenderer();
    overlays.sync({ ...EMPTY_OVERLAY, selectedUnitKey: operator.key }, [platform, operator], [], () => 0, () => 0, 0);
    assert.ok(Math.abs(overlays.group.children[1].position.y - (SUPPORT_LIFT_Y + 0.04)) < 1e-6);
    overlays.dispose();

    // Ray aiming at operator body/head must select the operator, never the shooting platform.
    const camPos = camera.camera.position.clone();
    for (const targetY of [SUPPORT_LIFT_Y + 0.3, SUPPORT_LIFT_Y + 0.65]) {
        const dir = new THREE.Vector3(3, targetY, -2).sub(camPos).normalize();
        const ray = new THREE.Raycaster(camPos, dir);
        assert.equal(renderer.pickUnit(ray), "unit:operator");
    }

    // Ray aiming at the exposed rim of the shooting platform selects the platform independently.
    const rimDir = new THREE.Vector3(3.44, SUPPORT_LIFT_Y / 2, -2).sub(camPos).normalize();
    const rimRay = new THREE.Raycaster(camPos, rimDir);
    assert.equal(renderer.pickUnit(rimRay), "unit:platform");

    // Verify a shield status activates the shield ring visual.
    let operatorRoot;
    for (const child of renderer.group.children) {
        if (child.position.y > 0.2) {
            operatorRoot = child;
        }
    }
    assert.ok(operatorRoot !== undefined);
    const bodyGroup = operatorRoot.children[0];
    const visibleTorus = bodyGroup.children.some(
        (mesh) => mesh instanceof THREE.Mesh && mesh.geometry instanceof THREE.TorusGeometry && mesh.visible,
    );
    assert.equal(visibleTorus, true, "shield presence must display shield ring");

    // A replay fork may reuse a unit key for another profession without changing its visual kind.
    const baseRing = operatorRoot.children.find(
        (child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.RingGeometry,
    );
    assert.ok(baseRing);
    renderer.sync([platform, { ...operator, profession: "MEDIC" }], () => 0, 0.016);
    assert.ok(renderer.group.children.includes(operatorRoot), "same visual kind need not recreate the model");
    assert.equal(baseRing.material.color.getHex(), 0xa7f3d0, "base ring must use the current profession");
    assert.equal(bodyGroup.children[0].material.color.getHex(), 0x10b981);
    assert.equal(bodyGroup.children[1].material.color.getHex(), 0xa7f3d0);

    const flyer = { ...operator, key: "unit:flyer", role: "ENEMY", side: "ENEMY", visualKind: "ENEMY", rank: "NORMAL", layer: "AIR", occupancySlot: null, tile: null };
    const flyingSummon = { ...operator, key: "unit:summon", role: "SUMMON", visualKind: "SUMMON", layer: "AIR", occupancySlot: null, tile: null };
    const crate = { ...platform, key: "unit:crate", visualKind: "CRATE", occupancySlot: "OCCUPANT" };
    renderer.sync([flyer, flyingSummon, crate], () => HIGHLAND_Y, 0);
    renderer.group.updateMatrixWorld(true);
    const [flyerRoot, summonRoot, crateRoot] = renderer.group.children;
    assert.equal(AIR_HOVER_Y, 1.3);
    assert.ok(Math.abs(flyerRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6, "enemy flight is relative to the road, not raised terrain");
    assert.ok(Math.abs(summonRoot.position.y - (HIGHLAND_Y + AIR_HOVER_Y + 0.02)) < 1e-6);
    const crateBodySize = new THREE.Box3().setFromObject(crateRoot.children[0].children[0]).getSize(new THREE.Vector3());
    assert.ok(Math.abs(crateBodySize.x - 0.84) < 1e-6 && Math.abs(crateBodySize.y - 0.74) < 1e-6);
    renderer.sync([flyer, flyingSummon, crate], () => 0, 0);
    assert.ok(Math.abs(flyerRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6);
    assert.ok(Math.abs(summonRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6);

    renderer.dispose();
});

test("BoardPresentation snaps position on APPEAR without interpolating from disappeared coordinates", async () => {
    const { BoardPresentation, EMPTY_OVERLAY } = await import("arkbattle-web");

    const map = { rows: 3, columns: 3, tiles: [], markers: [] };
    const unitBase = {
        key: "unit:1",
        id: 1,
        definitionId: "enemy_test",
        label: "Test",
        side: "ENEMY",
        role: "ENEMY",
        rank: "NORMAL",
        visualKind: "ENEMY",
        occupancySlot: null,
        profession: null,
        layer: "GROUND",
        tile: null,
        deployDirection: null,
        horizontalFacing: "LEFT",
        radius: 0.2,
        hp: { current: 100, max: 100 },
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
    };
    const prev = {
        tick: 10,
        map,
        units: [{ ...unitBase, present: false, position: [0, 0] }],
        projectiles: [],
    };
    const curr = {
        tick: 11,
        map,
        units: [{ ...unitBase, present: true, position: [2, 2] }],
        projectiles: [],
    };

    const presentation = new BoardPresentation();
    presentation.reset(prev, 10 / 30);
    presentation.begin(curr, 11 / 30);
    presentation.settle();
    const scene = presentation.frame(0.5, EMPTY_OVERLAY);
    assert.deepEqual(scene.units[0].position, [2, 2]);
});

test("ProceduralBoardSurface uses banker's rounding for half-tile elevation and places foundation below hole tiles", async (t) => {
    const { ProceduralBoardSurface } = await server.ssrLoadModule("/src/stage/board-mesh.ts");
    const { HOLE_Y, HIGHLAND_Y, LOWLAND_Y, roundToEven } = await server.ssrLoadModule(
        "/src/stage/space.ts",
    );

    assert.equal(roundToEven(2.5), 2);
    assert.equal(roundToEven(1.5), 2);

    const surface = new ProceduralBoardSurface();
    t.after(() => surface.dispose());
    surface.sync({
        rows: 2,
        columns: 4,
        tiles: [
            { col: 2, row: 1, elevation: "LOWLAND", placement: "MELEE", terrain: "NORMAL", allowsBlocking: true, walkCost: 1 },
            { col: 3, row: 1, elevation: "HIGHLAND", placement: "RANGED", terrain: "NORMAL", allowsBlocking: false, walkCost: 1 },
            { col: 1, row: 1, elevation: "LOWLAND", placement: "NONE", terrain: "HOLE", allowsBlocking: false, walkCost: 1 },
        ],
        markers: [],
    });

    assert.equal(surface.surfaceHeightAt([2.5, 1]), LOWLAND_Y);
    assert.equal(HIGHLAND_Y, 0.42);
    assert.equal(surface.surfaceHeightAt([3, 1]), HIGHLAND_Y);
    assert.equal(surface.surfaceHeightAt([1, 1]), HOLE_Y);
    for (const tileGroup of surface.group.children[1].children) {
        for (const mesh of tileGroup.children.slice(0, 2)) {
            assert.equal(mesh.geometry.parameters.width, 1, "tile body and cap span the entire logical cell");
            assert.equal(mesh.geometry.parameters.depth, 1);
        }
    }

    const slabGroup = surface.group.children[0];
    const slab = slabGroup.children[0];
    slab.geometry.computeBoundingBox();
    const slabTopY = slab.position.y + slab.geometry.boundingBox.max.y;
    assert.ok(slabTopY < HOLE_Y, `foundation top (${slabTopY}) must be below HOLE_Y (${HOLE_Y})`);

    // A platform raises combat elevation while the board keeps the original ground height.
    const position = [2, 1];
    const platform = createPlatform({ maxHp: 100, recoverySpeed: 0, taunt: -1, groupTags: [] });
    const { state } = spawn(battle(), platform, position, { occupancy: { tile: position, direction: null } });
    const snapshot = projectBattleSnapshot(state, (id) => id);
    const ground = snapshot.map.tiles.find(tile => tile.col === position[0] && tile.row === position[1]);
    assert.equal(ground.placement, "RANGED");
    surface.sync(snapshot.map);
    assert.equal(surface.tileTopHeight(position), LOWLAND_Y);
});

test("resolveDirectionFromProjection hits all four visible arrows even on narrow viewports where arrows are 16-19px away", async () => {
    const { resolveDirectionFromProjection } = await server.ssrLoadModule("/src/stage/pointer.ts");

    const narrowWheel = {
        center: { x: 195, y: 100 },
        arrows: {
            UP: { x: 195, y: 84 },
            RIGHT: { x: 214, y: 100 },
            DOWN: { x: 195, y: 116 },
            LEFT: { x: 176, y: 100 },
        },
    };

    assert.equal(resolveDirectionFromProjection(195, 84, narrowWheel).direction, "UP");
    assert.equal(resolveDirectionFromProjection(214, 100, narrowWheel).direction, "RIGHT");
    assert.equal(resolveDirectionFromProjection(195, 116, narrowWheel).direction, "DOWN");
    assert.equal(resolveDirectionFromProjection(176, 100, narrowWheel).direction, "LEFT");
    assert.equal(resolveDirectionFromProjection(195, 100, narrowWheel).direction, null);
    assert.equal(resolveDirectionFromProjection(320, 100, narrowWheel).direction, "RIGHT");
});

test("pointer hover and release use the visible arrows, including changes during a press", async (t) => {
    const { PointerController } = await server.ssrLoadModule("/src/stage/pointer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const { PICKER_ARM_OFFSET, PICKER_Y_OFFSET } = await server.ssrLoadModule("/src/stage/space.ts");
    const camera = new BoardCamera();
    camera.fitMap(6, 10, 800, 600);
    const canvas = new EventTarget();
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 });
    const originalWindow = globalThis.window;
    globalThis.window = new EventTarget();
    const hovered = [];
    const confirmed = [];
    const pointer = new PointerController(canvas, camera, { tileTopHeight: () => 0 }, {}, {
        onDirectionHover: (direction) => hovered.push(direction),
        onDirectionConfirm: (direction) => confirmed.push(direction),
    });
    t.after(() => {
        pointer.dispose();
        globalThis.window = originalWindow;
    });
    const show = (allowedDirections) => pointer.setScene({
        overlay: { directionPicker: { tile: [4, 2], allowedDirections, direction: null } },
    });
    const right = (type) => {
        const { x, y } = camera.worldToScreen([4 + PICKER_ARM_OFFSET, 2], PICKER_Y_OFFSET, 800, 600);
        const target = type === "pointerdown" ? canvas : window;
        target.dispatchEvent(Object.assign(new Event(type), {
            button: 0, pointerId: 1, pointerType: "mouse", clientX: x, clientY: y,
        }));
    };
    show(["RIGHT"]);
    right("pointerdown");
    assert.equal(hovered.at(-1), "RIGHT");
    // The direction disappeared and returned between two rendered frames.
    show(["RIGHT"]);
    right("pointermove");
    assert.deepEqual(hovered, ["RIGHT", "RIGHT"]);
    show(["LEFT"]);
    right("pointerup");
    right("pointerdown");
    assert.equal(hovered.at(-1), null);
    right("pointerup");
    assert.deepEqual(confirmed, []);
    show(["RIGHT"]);
    right("pointerdown");
    right("pointerup");
    assert.deepEqual(confirmed, ["RIGHT"]);
});

test("a tracking shot flies chest to chest across a pit without following the intervening terrain", async () => {
    const { ProjectileLayout } = await server.ssrLoadModule("/src/stage/projectiles.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const board = new BoardCamera();
    board.fitMap(4, 6, 1000, 700);
    const launch = standard({ id: "shot", speedPerSecond: 3, lifetimeTicks: 60 }, (state) => state);
    const shooter = target(battle(), [0, 1]);
    const flyer = target(shooter.state, [4, 1], { layer: { type: "AIR" } });
    const { state } = launch(flyer.state, shooter.ref, flyer.ref, {});
    const scene = projectBattleSnapshot(state, String);
    const layout = new ProjectileLayout();
    const at = x => layout.place({
        ...scene,
        projectiles: [{ ...scene.projectiles[0], previousPosition: [0, 1], position: [x, 1] }],
    }, ([x]) => x === 0 ? 0.42 : -0.34, board.camera)[0].position;

    const chest = new THREE.Vector3(0, 0.4, 0).applyQuaternion(board.camera.quaternion);
    assert.ok(at(0).distanceTo(chest.clone().add(new THREE.Vector3(0, 0.48, -0.8))) < 1e-6);
    assert.ok(at(2).distanceTo(chest.clone().add(new THREE.Vector3(2, 0.92, -0.8))) < 1e-6);
});

test("a shot keeps its original muzzle and converges on the moving hit point along the simulated path", async () => {
    const { ProjectileLayout } = await server.ssrLoadModule("/src/stage/projectiles.ts");
    const layout = new ProjectileLayout();
    const camera = new THREE.PerspectiveCamera();
    const shooter = { key: "s", position: [0, 0], present: true };
    const target = { key: "t", position: [4, 0], present: true };
    const mounts = {
        launchAnchor: unit => new THREE.Vector3(unit.position[0] + 1, 2, 0),
        hitAnchor: unit => new THREE.Vector3(unit.position[0], 1, -0.5),
    };
    const at = (position, previousPosition = [0, 0]) => layout.place({
        tick: 1, units: [shooter, target],
        projectiles: [{ key: "p", sourceKey: "s", targetKey: target.key, position, previousPosition }],
    }, () => 0, camera, mounts)[0].position.toArray();

    assert.deepEqual(at([0, 0]), [1, 2, 0]);
    shooter.position = [-1, 0];
    target.position = [6, 0];
    assert.deepEqual(at([3, 1]), [3.5, 1.5, -1.25]);
    assert.deepEqual(at([6, 0]), [6, 1, -0.5]);
    target.key = "next";
    target.position = [9, 0];
    assert.deepEqual(at([6, 0], [6, 0]), [6, 1, -0.5], "a bounce leaves the prior hit point");
});

test("a persistent link can be reconstructed without a launch event and disappears with its endpoint", async () => {
    const { ProjectileLayout } = await server.ssrLoadModule("/src/stage/projectiles.ts");
    const layout = new ProjectileLayout();
    const camera = new THREE.PerspectiveCamera();
    const link = { key: "ray", linked: true, targetKey: "spring", position: [1, 0] };
    const target = { key: "spring", present: true, position: [5, 0] };
    const place = units => layout.place({ tick: 80, units, projectiles: [link] }, () => 0, camera);
    const [shot] = place([target]);
    assert.equal(shot.linkOrigin.distanceTo(shot.position), 4);
    assert.equal(place([]).length, 0);
});

test("OverlayRenderer pools highlights and projectiles, hides off-canvas ghost, and renders picker above terrain without depth occlusion", async () => {
    const { OverlayRenderer } = await server.ssrLoadModule("/src/stage/overlay-mesh.ts");
    const { PICKER_Y_OFFSET } = await server.ssrLoadModule("/src/stage/space.ts");
    const { EMPTY_OVERLAY } = await import("arkbattle-web");

    const overlays = new OverlayRenderer();
    const highlights = Array.from({ length: 12 }, (_, i) => ({
        position: [i % 6, Math.floor(i / 6)],
        kind: "DEPLOY_VALID",
    }));
    const projectiles = [{ key: "proj:1", position: new THREE.Vector3(3, 0.4, -2), heading: 0, side: "ALLY", kind: "bolt" }];
    const overlay = {
        ...EMPTY_OVERLAY,
        highlights,
        dragGhost: { label: "Melantha", side: "ALLY", tile: null, valid: false, worldPosition: null },
        directionPicker: {
            tile: [4, 2],
            allowedDirections: ["RIGHT"],
            direction: "RIGHT",
            previewRanges: { UP: [], RIGHT: [], DOWN: [], LEFT: [] },
            label: "Melantha",
        },
    };

    overlays.sync(overlay, [], projectiles, () => 0, () => 0, 0.016);
    const highlightsGroup = overlays.group.children[0];
    const projectilesGroup = overlays.group.children[2];
    const ghostGroup = overlays.group.children[3];
    const pickerGroup = overlays.group.children[4];

    assert.equal(ghostGroup.visible, false, "off-canvas drag ghost must be hidden");
    assert.equal(pickerGroup.position.y, PICKER_Y_OFFSET);
    const arrows = pickerGroup.children.filter((child) => child.visible && child.position.length() > 0);
    assert.equal(arrows.length, 1);
    assert.ok(arrows[0].position.x > 0);
    for (const child of pickerGroup.children) {
        assert.equal(child.material.depthTest, false);
        assert.ok(child.renderOrder > 0);
        assert.equal(child.position.y, 0);
    }

    const firstHighlightChildren = [...highlightsGroup.children];
    for (const child of firstHighlightChildren) {
        assert.ok(child.renderOrder < 0, "tile highlighting is drawn below transparent actors");
        assert.equal(child.material.depthWrite, false);
    }
    const firstProj = projectilesGroup.children[0];

    overlays.sync(overlay, [], projectiles, () => 0, () => 0, 0.016);
    for (let i = 0; i < firstHighlightChildren.length; i++) {
        assert.strictEqual(highlightsGroup.children[i], firstHighlightChildren[i]);
    }
    assert.strictEqual(projectilesGroup.children[0], firstProj, "projectile mesh must be reused across frames");

    overlays.dispose();
});
