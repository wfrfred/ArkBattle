import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as THREE from "three";
import { createWebServer } from "./web-server.mjs";

let server;
before(async () => {
    server = await createWebServer();
});
after(async () => {
    await server?.close();
});

class Element {
    children = [];
    style = {};
    parent = null;
    append(...children) {
        for (const child of children) {
            child.parent = this;
            this.children.push(child);
        }
    }
    remove() {
        if (this.parent !== null) {
            this.parent.children = this.parent.children.filter((child) => child !== this);
            this.parent = null;
        }
    }
    set innerHTML(value) {
        assert.equal(value, "");
        for (const child of this.children) child.parent = null;
        this.children = [];
    }
}

function find(node, className) {
    if (node.className === className) return node;
    for (const child of node.children) {
        const result = find(child, className);
        if (result !== undefined) return result;
    }
    return undefined;
}

function unit(key, position, overrides = {}) {
    return {
        key,
        id: 0,
        definitionId: key,
        label: key,
        side: "ALLY",
        role: "OPERATOR",
        rank: null,
        visualKind: "OPERATOR",
        occupancySlot: "OCCUPANT",
        profession: null,
        layer: "GROUND",
        position,
        tile: position,
        deployDirection: "RIGHT",
        horizontalFacing: "RIGHT",
        present: true,
        radius: 0.3,
        hp: { current: 25, max: 100 },
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
        attackPulse: 0,
        hitFlash: 0,
        ...overrides,
    };
}

test("unit bars follow stable feet, support elevation, flight height and camera depth", async () => {
    const { HudLayer } = await server.ssrLoadModule("/src/stage/hud-layer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const { SUPPORT_LIFT_Y, AIR_HOVER_Y, HIGHLAND_Y } =
        await server.ssrLoadModule("/src/stage/space.ts");
    const originalDocument = globalThis.document;
    globalThis.document = { createElement: () => new Element() };
    const host = new Element();
    const hud = new HudLayer(host);
    const camera = new BoardCamera();
    const width = 720,
        height = 480;
    camera.fitMap(8, 12, width, height);
    const near = unit("near", [5, 0]);
    const far = unit("far", [5, 7], {
        skill: {
            sp: { current: 10, max: 20, requirement: 20, cost: 20 },
            activation: null, startup: false, canActivate: false, trigger: "MANUAL",
        },
    });
    const support = unit("support", [3, 3], {
        occupancySlot: "SUPPORT",
        role: "DEVICE",
        visualKind: "PLATFORM",
    });
    const mounted = unit("mounted", [3, 3]);
    const flyer = unit("flyer", [7, 4], {
        side: "ENEMY",
        role: "ENEMY",
        rank: "NORMAL",
        layer: "AIR",
        occupancySlot: null,
        tile: null,
    });
    const boss = unit("boss", [9, 5], { side: "ENEMY", role: "ENEMY", rank: "BOSS" });
    const units = [near, far, support, mounted, flyer, boss];
    const head = new THREE.Vector3(0, 2, -2);
    const sync = (values) =>
        hud.sync(
            values,
            [],
            camera,
            () => HIGHLAND_Y,
            () => 1,
            width,
            height,
            () => head,
        );
    try {
        sync(units);
        const layer = host.children[0].children[1];
        const get = (entry, name) => find(layer.children[entry], name);
        const assertAnchor = (entry, expectedY) => {
            const pos = units[entry].position;
            const foot = new THREE.Vector3(pos[0], expectedY, -pos[1]);
            const projected = camera.projectWorldPoint(foot, width, height);
            const scale = camera.screenScale(foot, width, height);
            assert.equal(
                get(entry, "ark-unit-hud-bars").style.transform,
                `translate(${projected.x.toFixed(1)}px, ${(projected.y + 0.08 * scale.y).toFixed(1)}px) translateX(-50%)`,
            );
            assert.equal(
                get(entry, "ark-bar ark-bar-hp").style.width,
                `${(0.7 * scale.x).toFixed(1)}px`,
            );
        };
        assertAnchor(0, HIGHLAND_Y);
        assertAnchor(1, HIGHLAND_Y);
        const farScale = camera.screenScale(new THREE.Vector3(5, HIGHLAND_Y, -7), width, height);
        const hp = get(1, "ark-bar ark-bar-hp");
        const gap = get(1, "ark-unit-hud-bars").style.gap;
        assert.ok(
            Math.abs(parseFloat(hp.style.height) + parseFloat(gap) - 0.075 * farScale.y) < 0.1,
            "SP starts 0.075 tiles below the HP bar's top edge even at small scales",
        );
        assertAnchor(2, HIGHLAND_Y);
        assertAnchor(3, HIGHLAND_Y + SUPPORT_LIFT_Y);
        assertAnchor(4, AIR_HOVER_Y);
        assert.ok(
            parseFloat(get(0, "ark-bar ark-bar-hp").style.width) >
                parseFloat(get(1, "ark-bar ark-bar-hp").style.width),
        );
        assert.equal(get(0, "ark-bar ark-bar-hp").children[0].style.background, "#2f9fe0");
        assert.equal(get(2, "ark-bar ark-bar-hp").children[0].style.background, "#2f9fe0");
        assert.equal(get(4, "ark-bar ark-bar-hp").children[0].style.background, "#f0902c");
        assert.equal(get(5, "ark-bar ark-bar-hp").children[0].style.background, "#d8382e");
        // Model/head positions do not move the resource bars.
        const before = get(0, "ark-unit-hud-bars").style.transform;
        head.y += 1;
        sync(units);
        assert.equal(get(0, "ark-unit-hud-bars").style.transform, before);
        sync(units.filter((entry) => entry !== support));
        const remaining = layer.children.find(
            (entry) => find(entry, "ark-unit-label").textContent === mounted.key,
        );
        const lifted = find(remaining, "ark-unit-hud-bars").style.transform;
        const ground = camera.projectWorldPoint(
            new THREE.Vector3(3, HIGHLAND_Y, -3),
            width,
            height,
        );
        const scale = camera.screenScale(new THREE.Vector3(3, HIGHLAND_Y, -3), width, height);
        assert.equal(
            lifted,
            `translate(${ground.x.toFixed(1)}px, ${(ground.y + 0.08 * scale.y).toFixed(1)}px) translateX(-50%)`,
        );
    } finally {
        hud.dispose();
        globalThis.document = originalDocument;
    }
});

test("HUD separates SP fill, readiness, actual activation budget and EP recovery", async () => {
    const { HudLayer } = await server.ssrLoadModule("/src/stage/hud-layer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const originalDocument = globalThis.document;
    globalThis.document = { createElement: () => new Element() };
    const host = new Element();
    const hud = new HudLayer(host);
    const camera = new BoardCamera();
    camera.fitMap(8, 12, 1200, 800);
    const sp = { current: 40, max: 40, requirement: 20, cost: 20 };
    const skill = { sp, activation: null, startup: false, canActivate: false, trigger: "MANUAL" };
    const initial = unit("test", [4, 4], {
        skill,
        ep: { phase: "INJURY", type: "BURN", current: 75, max: 100 },
    });
    const sync = (overrides = {}) =>
        hud.sync(
            [{ ...initial, ...overrides }],
            [],
            camera,
            () => 0,
            () => 1,
            1200,
            800,
        );
    try {
        sync();
        const root = host.children[0].children[1].children[0];
        const bar = find(root, "ark-bar ark-bar-sp");
        const marker = find(root, "ark-unit-ready");
        const dial = find(root, "ark-element-dial");
        assert.equal(bar.children[0].style.width, "100.0%");
        assert.equal(
            marker.style.display,
            "none",
            "a full SP bar does not imply the skill can activate",
        );
        assert.match(dial.style.background, /270\.0deg/);
        assert.equal(dial.style.boxShadow, "none");
        sync({ skill: { ...skill, sp: { ...sp, current: 20 }, canActivate: true } });
        assert.equal(bar.children[0].style.width, "50.0%");
        assert.equal(marker.style.display, "block");
        sync({ skill: { ...skill, startup: true, sp: { ...sp, current: 20 } } });
        assert.equal(bar.children[0].style.width, "50.0%", "startup shows unpaid SP");
        assert.equal(marker.style.display, "none");
        assert.equal(find(root, "ark-unit-badge").textContent, "STARTUP");
        sync({ skill: { ...skill, trigger: "AUTO", canActivate: true } });
        assert.equal(marker.style.display, "none", "automatic skills are not manually ready");
        sync({ skill: { ...skill, sp: null, canActivate: true } });
        assert.equal(bar.style.display, "none");
        assert.equal(
            marker.style.display,
            "block",
            "a free manual skill needs no fictitious SP bar",
        );
        sync({
            skill: {
                ...skill,
                sp: null,
                activation: { type: "TIME", remainingTicks: 15, totalTicks: 60 },
            },
        });
        assert.equal(bar.style.display, "block");
        assert.equal(bar.children[0].style.width, "25.0%");
        assert.equal(marker.style.display, "none");
        sync({ skill: { ...skill, activation: { type: "AMMO", remaining: 2, initial: 5 } } });
        assert.equal(bar.children[0].style.width, "40.0%");
        assert.match(bar.style.maskImage, /20% - 1px/);
        sync({ skill: { ...skill, activation: { type: "AMMO", remaining: 3, initial: 5 } } });
        assert.equal(bar.children[0].style.width, "60.0%");
        assert.match(bar.style.maskImage, /20% - 1px/);
        sync({ skill: { ...skill, activation: { type: "AMMO", remaining: 2, initial: 4 } } });
        assert.equal(bar.children[0].style.width, "50.0%");
        assert.match(bar.style.maskImage, /25% - 1px/);
        sync({ skill: { ...skill, activation: { type: "AMMO", remaining: 50, initial: 100 } } });
        assert.equal(bar.children[0].style.width, "50.0%");
        assert.equal(bar.style.maskImage, "", "subpixel cells retain an accurate fill");
        sync({ skill: { ...skill, activation: { type: "AMMO", remaining: 1, initial: 5 } } });
        assert.match(bar.style.maskImage, /20% - 1px/);
        sync({
            skill: { ...skill, sp: null, activation: { type: "INFINITE" } },
            ep: { phase: "BURST", type: "BURN", remaining: 50, duration: 100 },
        });
        assert.equal(bar.children[0].style.width, "100.0%");
        assert.equal(bar.style.maskImage, "", "non-ammo durations are not segmented");
        assert.match(dial.style.background, /180\.0deg/);
        assert.notEqual(dial.style.boxShadow, "none");
        sync({ side: "ENEMY", skill: { ...skill, startup: true } });
        assert.equal(find(root, "ark-unit-badge"), undefined);
        assert.equal(bar.style.display, "none", "ordinary enemy SP stays hidden");
        sync({ side: "ENEMY", skill: { ...skill, activation: { type: "INFINITE" } } });
        assert.equal(bar.style.display, "none");
        sync({ side: "ENEMY", skill: { ...skill, sp: { current: 4, max: 5, asAmmo: true } } });
        assert.equal(bar.style.display, "block");
        assert.equal(bar.children[0].style.width, "80.0%");
        assert.match(bar.style.maskImage, /20% - 1px/);
        sync({ skill: null, ep: null });
        assert.equal(bar.style.display, "none");
        assert.equal(dial.style.display, "none");
        assert.equal(marker.style.display, "none");
    } finally {
        hud.dispose();
        globalThis.document = originalDocument;
    }
});

test("HudLayer hides and restores the HP bar when a reused unit key changes Vitality", async () => {
    const { HudLayer } = await server.ssrLoadModule("/src/stage/hud-layer.ts");
    const originalDocument = globalThis.document;
    globalThis.document = { createElement: () => new Element() };
    const host = new Element();
    let hud;
    try {
        hud = new HudLayer(host);
        const unit = {
            key: "unit:1",
            label: "Test",
            side: "ALLY",
            role: "OPERATOR",
            rank: null,
            visualKind: "OPERATOR",
            layer: "GROUND",
            position: [0, 0],
            occupancySlot: null,
            tile: null,
            present: true,
            hp: { current: 25, max: 100 },
            skill: null,
            ep: null,
            statuses: [],
        };
        const camera = {
            worldToScreen: () => ({ x: 0, y: 0, visible: true }),
            projectWorldPoint: () => ({ x: 0, y: 0, visible: true }),
            screenScale: () => ({ x: 60, y: 60 }),
        };
        const sync = (value) => hud.sync([value], [], camera, () => 0, () => 0, 100, 100);
        sync(unit);
        const unitLayer = host.children[0].children[1];
        const root = unitLayer.children[0];
        const head = root.children.find((node) => node.className === "ark-unit-hud-head");
        const bars = root.children.find((node) => node.className === "ark-unit-hud-bars");
        const hpBar = bars.children.find((node) => node.className === "ark-bar ark-bar-hp");
        assert.ok(hpBar);
        assert.equal(hpBar.style.display, "block");
        assert.equal(hpBar.children[0].style.width, "25.0%");
        sync({ ...unit, hp: null });
        assert.equal(hpBar.style.display, "none");
        sync({ ...unit, hp: { current: 75, max: 100 }, role: "ENEMY", side: "ENEMY", rank: "NORMAL" });
        assert.equal(hpBar.style.display, "block");
        assert.equal(hpBar.children[0].style.width, "75.0%");
        assert.equal(hpBar.children[0].style.background, "#f0902c");
        const anchor = new THREE.Vector3(3, 2, 1);
        const projectedPoints = [];
        camera.projectWorldPoint = (point) => {
            projectedPoints.push(point);
            return point === anchor ? { x: 20, y: 30, visible: true } : { x: 0, y: 0, visible: true };
        };
        hud.sync([unit], [], camera, () => 0, () => 0, 100, 100, () => anchor);
        assert.equal(projectedPoints[1], anchor);
        assert.equal(head.style.transform, "translate(20.0px, 30.0px) translate(-50%, -100%)");
        assert.equal(bars.style.transform, "translate(0.0px, 4.8px) translateX(-50%)");

        let projectedHeight = 0;
        camera.worldToScreen = (_world, height) => {
            projectedHeight = height;
            return { x: 0, y: 0, visible: true };
        };
        hud.sync([{ ...unit, role: "ENEMY", side: "ENEMY", layer: "AIR" }], [], camera, () => 0.42, () => 0.98, 100, 100);
        assert.ok(Math.abs(projectedHeight - (1.3 + 0.98)) < 1e-6, "enemy flight HUD uses the same road-plane base as its body");
        assert.ok(Math.abs(projectedPoints.at(-1).y - 1.3) < 1e-6);
        hud.sync([{ ...unit, layer: "AIR" }], [], camera, () => 0.42, () => 0.98, 100, 100);
        assert.ok(Math.abs(projectedHeight - (0.42 + 1.3 + 0.98)) < 1e-6);
        assert.ok(Math.abs(projectedPoints.at(-1).y - (0.42 + 1.3)) < 1e-6);
    } finally {
        hud?.dispose();
        if (originalDocument === undefined) {
            delete globalThis.document;
        } else {
            globalThis.document = originalDocument;
        }
    }
});
