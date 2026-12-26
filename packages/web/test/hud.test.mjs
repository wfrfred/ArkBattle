import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as THREE from "three";
import { create as modifier } from "arkbattle/core/common/modifier.js";
import { update } from "arkbattle/core/unit/index.js";
import { setSpContribution } from "arkbattle/core/unit/capability/skill/index.js";
import { BoardPresentation } from "arkbattle-web";
import { BattleProjection, loadPresentation, projectBattleSnapshot } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { advanceTo, target } from "../../battle/test/helpers/scenario.js";
import { definition as skillDefinition } from "../../battle/test/helpers/skill.js";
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
    replaceChildren(...children) {
        for (const child of this.children) child.parent = null;
        this.children = [];
        this.append(...children);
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

async function board(t) {
    const { HudLayer } = await server.ssrLoadModule("/src/stage/hud-layer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const original = globalThis.document;
    globalThis.document = { createElement: () => new Element() };
    const host = new Element();
    const hud = new HudLayer(host);
    const camera = new BoardCamera();
    t.after(() => {
        hud.dispose();
        if (original === undefined) delete globalThis.document;
        else globalThis.document = original;
    });
    return {
        camera,
        sync(units, { surface = 0, head, width = 1200, height = 800 } = {}) {
            camera.fitMap(8, 12, width, height);
            hud.sync(units, [], camera, () => surface, width, height, head);
            return host.children[0].children[1].children;
        },
    };
}

test("one screen scale anchors each panel to its own floor, support or flight height", async (t) => {
    const { camera, sync } = await board(t);
    const { SUPPORT_LIFT_Y, AIR_HOVER_Y, HIGHLAND_Y } = await server.ssrLoadModule("/src/stage/space.ts");
    const near = unit("near", [5, 0]);
    const far = unit("far", [5, 7]);
    const support = unit("support", [3, 3], { occupancySlot: "SUPPORT" });
    const mounted = unit("mounted", [3, 3]);
    const flyer = unit("flyer", [7, 4], { side: "ENEMY", role: "ENEMY", layer: "AIR" });
    const entries = [near, far, support, mounted, flyer];
    const options = { surface: HIGHLAND_Y, width: 1200, height: 800 };
    const roots = sync(entries, options);
    const pose = (root) => find(root, "ark-unit-panel").style.transform;
    const scale = (root) => Number(pose(root).match(/scale\((.+)\)/)[1]);
    const checkFoot = (root, entry, y) => {
        const p = camera.worldToScreen(entry.position, y, options.width, options.height);
        assert.ok(pose(root).startsWith(`translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`));
    };
    checkFoot(roots[3], mounted, HIGHLAND_Y + SUPPORT_LIFT_Y);
    checkFoot(roots[4], flyer, AIR_HOVER_Y);
    const size = scale(roots[0]);
    assert.equal(size, scale(roots[1]));
    assert.ok(size > 0 && size * 125 < camera.farTileWidth);
    assert.equal(find(roots[0], "ark-unit-hud-bars").style.width, "125px");
    assert.equal(find(roots[4], "ark-unit-hud-bars").style.width, "105px");

    sync([near, mounted], options);
    checkFoot(roots[3], mounted, HIGHLAND_Y);
    sync([near], { width: 600, height: 400 });
    assert.equal(scale(roots[0]), size / 2);
});

test("the SP bar follows mid-cycle haste without granting the next point early", async (t) => {
    const { sync } = await board(t);
    const skill = skillDefinition();
    const ally = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        skill: { definition: { ...skill, sp: { ...skill.sp, initial: 1 } } },
    });
    function display(state) {
        const { units } = projectBattleSnapshot(state, String);
        const [root] = sync(units);
        const bar = find(root, "ark-bar ark-bar-sp");
        return [bar.children[0].style.width, units[0].skill.sp.current, units[0].skill.canActivate];
    }

    const normal = advanceTo(ally.state, 6);
    assert.deepEqual(display(normal), ["60.0%", 1, false]);
    const faster = update(normal, ally.ref, setSpContribution("recoverySpeed", {
        id: "haste", group: null, value: [modifier({ multiplier: 1 })],
    }));
    assert.deepEqual(display(advanceTo(faster, 9)), ["80.0%", 1, false]);
    assert.deepEqual(display(advanceTo(faster, 15)), ["100.0%", 2, true]);
});

test("a fixed SP pool without activation has no charge cost", () => {
    const skill = skillDefinition({
        activation: null,
        sp: {
            initial: 3, capacity: 5, recovery: { type: "NONE" },
            recoverySpeed: { default: 0, min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
    });
    const enemy = target(battle(), [1, 1], { skill: { definition: skill } });
    const { units } = projectBattleSnapshot(enemy.state, String);
    assert.deepEqual(units[0].skill.sp, { current: 3, max: 5, cost: null });
    assert.equal(units[0].skill.canActivate, false);
    assert.equal(units[0].skill.trigger, null);
});

test("an action-paid skill projects its discounted SP cost and caps the HUD fill", async (t) => {
    const { sync } = await board(t);
    const ally = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        skill: { definition: skillDefinition({ activation: null }) },
    });
    const state = update(ally.state, ally.ref, setSpContribution("cost", {
        id: "discount", group: null, value: [modifier({ addition: -1 })],
    }));
    const { units } = projectBattleSnapshot(state, String);
    const { current, max, cost } = units[0].skill.sp;
    assert.deepEqual({ current, max, cost }, { current: 2, max: 1, cost: 1 });
    const [root] = sync(units);
    assert.equal(find(root, "ark-bar ark-bar-sp").children[0].style.width, "100.0%");
});

test("manual readiness, skill budget and elemental recovery have independent anchors", async (t) => {
    const { sync } = await board(t);
    const sp = { current: 40, max: 40, cost: 20 };
    const skill = { sp, activation: null, startup: false, canActivate: false, trigger: "MANUAL" };
    const ep = { phase: "INJURY", type: "BURN", current: 75, max: 100 };
    const ally = unit("ally", [4, 4], { skill, ep });
    const [root] = sync([ally]);
    const panel = find(root, "ark-unit-panel");
    const bar = find(root, "ark-bar ark-bar-sp");
    const marker = find(root, "ark-unit-ready");
    const dial = find(root, "ark-element-dial");
    assert.equal(bar.children[0].style.width, "100.0%");
    assert.equal(marker.style.display, "none", "full SP alone does not grant activation");
    assert.match(dial.style.background, /270\.0deg/);
    assert.equal(find(root, "ark-unit-label"), undefined);
    const pose = panel.style.transform;

    sync([{ ...ally, skill: { ...skill, trigger: "AUTO", canActivate: true } }]);
    assert.equal(marker.style.display, "none", "automatic activation has no manual prompt");
    const ready = { ...ally, skill: { ...skill, sp: null, canActivate: true } };
    sync([ready], { head: () => new THREE.Vector3(1, 2, 0) });
    assert.equal(bar.style.display, "none");
    assert.equal(marker.style.display, "block", "free manual skills need no SP bar");
    assert.equal(panel.style.transform, pose, "debug head position cannot move the panel");
    assert.equal(find(root, "ark-unit-label").textContent, "ally");
    sync([{ ...ally, skill: { ...skill, startup: true } }], { head: () => new THREE.Vector3() });
    assert.equal(find(root, "ark-unit-badge").textContent, "STARTUP");
    assert.equal(marker.style.display, "none");

    const activate = (activation, ep = null) => sync([{ ...ally, skill: { ...skill, activation }, ep }]);
    activate({ type: "TIME", remainingTicks: 15, totalTicks: 60 });
    assert.equal(find(root, "ark-unit-hud-head"), undefined);
    assert.equal(bar.children[0].style.width, "25.0%");
    activate({ type: "AMMO", remaining: 2, initial: 5 });
    assert.equal(bar.children[0].style.width, "40.0%");
    assert.match(bar.style.maskImage, /20%/);
    activate({ type: "INFINITE" }, { phase: "BURST", type: "BURN", remaining: 50, duration: 100 });
    assert.equal(bar.children[0].style.width, "100.0%");
    assert.equal(bar.style.maskImage, "");
    assert.match(dial.style.background, /180\.0deg/);
    assert.equal(dial.style.top, "25.9px");
    const dense = { type: "AMMO", remaining: 20, initial: 40 };
    sync([{ ...ally, skill: { ...skill, activation: dense } }], { width: 2560, height: 1440 });
    assert.equal(bar.style.maskImage, "", "40 rounds have no separators even on a wide board");
    assert.equal(bar.children[0].style.width, "50.0%");
});

test("Quintus shows a long bar at full HP after the entrance delay", async (t) => {
    const { sync } = await board(t);
    const id = "enemy_1521_dslily";
    const content = await loadPresentation([id]);
    const initial = battle();
    const { state } = target(advanceTo(initial, 1), [5, 3], { id, rank: { value: "BOSS" } });
    const projection = new BattleProjection(initial, new BoardPresentation(), { content });
    projection.ingest(state);
    const render = (current) => sync(projection.snapshot(current, String).units);
    const early = advanceTo(state, 15);
    assert.equal(render(early).length, 0);
    const [root] = render(advanceTo(early, 55));
    const bars = find(root, "ark-unit-hud-bars");
    assert.ok(parseFloat(bars.style.width) > 600);
    assert.equal(find(root, "ark-bar ark-bar-hp").style.display, "block");
    projection.reset(early);
    assert.equal(render(early).length, 0);
});

test("enemy HP and ammo visibility change independently without leaking skill hints", async (t) => {
    const { sync } = await board(t);
    const { state } = target(battle(), [1, 1]);
    const snapshot = (content) => projectBattleSnapshot(state, String, content).units[0];
    const enemy = snapshot();
    const [root] = sync([enemy]);
    const bars = find(root, "ark-unit-hud-bars");
    const hp = find(root, "ark-bar ark-bar-hp");
    const ammo = find(root, "ark-bar ark-bar-sp");
    assert.equal(bars.style.display, "none", "ordinary enemies at full HP have no plate");
    sync([{ ...enemy, hp: { ...enemy.hp, current: enemy.hp.max / 2 } }]);
    assert.equal(hp.children[0].style.width, "50.0%");
    sync([{ ...enemy, hp: null }]);
    assert.equal(hp.style.display, "none");

    const shooter = snapshot({ alwaysShowHp: new Set([enemy.definitionId]) });
    const skill = { trigger: "MANUAL", canActivate: true, activation: null, startup: false };
    const rounds = (current, asAmmo) => sync([{ ...shooter, skill: { ...skill, sp: { current, max: 5, asAmmo, recoveryProgress: 0.5 } } }]);
    rounds(4, false);
    assert.equal(ammo.style.display, "none");
    assert.equal(find(root, "ark-unit-ready").style.display, "none");
    rounds(4, true);
    assert.equal(ammo.style.display, "block");
    assert.equal(ammo.children[0].style.width, "80.0%");
    rounds(0, true);
    assert.equal(ammo.style.display, "none");
    assert.equal(hp.style.display, "block");
    assert.equal(sync([{ ...enemy, present: false }]).length, 0);
});
