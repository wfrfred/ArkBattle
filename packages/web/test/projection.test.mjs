import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "arkbattle/core/hook.js";
import { install } from "arkbattle/core/effect/index.js";
import { disarm, forceDisarm, sleep } from "arkbattle/core/effects/abnormal/index.js";
import { barrier, damageBlockOnce } from "arkbattle/core/effects/protection/index.js";
import * as projectiles from "arkbattle/core/projectile/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { impact, launch } from "arkbattle/content/common/projectiles/event.js";
import { buildPreviewRanges, extractSceneEvents, projectBattleSnapshot, projectRangeTiles } from "arkbattle-web/integration";
import { vitality } from "../../battle/test/helpers/attribute.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { effectInitial } from "../../battle/test/helpers/effect.js";
import { target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { damage, parameters } from "../../battle/test/helpers/vitality.js";

test("projection derives visual roles from independent profession and rank, not side", () => {
    let state = battle();
    const cases = [
        [{ side: { value: "ALLY" }, rank: { value: "BOSS" } }, "ALLY", "ENEMY", null, "BOSS"],
        [{ side: { value: "ENEMY" }, profession: { base: "TOKEN", sub: null, extra: [] } }, "ENEMY", "SUMMON", null, null],
        [{ side: { value: "ENEMY" }, profession: { base: "TRAP", sub: null, extra: [] } }, "ENEMY", "DEVICE", null, null],
        [{ side: { value: "NEUTRAL" }, profession: { base: "GUARD", sub: "LORD", extra: [] } }, "NEUTRAL", "OPERATOR", "GUARD", null],
        [{ side: { value: "ENEMY" } }, "ENEMY", "OTHER", null, null],
    ];
    for (const [definition, side, role, profession, rank] of cases) {
        const initialized = units.initialize(state, {
            definition: { id: `visual/${role}`, hooks: Hooks.empty(), ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, initialized.value);
        const projected = projectBattleSnapshot(state, (id) => id).units.find(unit => unit.id === initialized.value.ref.id);
        assert.deepEqual([projected.side, projected.role, projected.profession, projected.rank], [side, role, profession, rank]);
    }
});

test("same-tick deaths and projectile termination preserve impact anchors and individual positions", () => {
    const tile = [2, 1];
    const platform = spawn(battle(), {
        id: "platform", hooks: Hooks.empty(), occupancy: { slot: "SUPPORT" },
    }, tile, { occupancy: { tile, direction: null } });
    const operator = spawn(platform.state, {
        id: "operator", hooks: Hooks.empty(), vitality: vitality(1),
        profession: { base: "GUARD", sub: "LORD", extra: [] }, occupancy: { slot: "OCCUPANT" },
    }, tile, { occupancy: { tile, direction: "UP" } });
    const flyer = spawn(operator.state, {
        id: "flyer", hooks: Hooks.empty(), vitality: vitality(1), side: { value: "ENEMY" },
        rank: { value: "NORMAL" }, layer: { type: "AIR" }, facing: { restrictions: [] },
    }, [3, 1], { facing: { direction: "LEFT" } });
    const shot = projectiles.initialize(flyer.state, {
        definition: { id: "shell" }, position: [3, 1], side: "ENEMY", state: {},
    });
    const ref = projectiles.ref(shot.value);
    let state = launch(shot.state, shot.value, flyer.ref);
    state = impact(state, shot.value, operator.ref, [2.1, 1]);
    state = projectiles.update(state, ref, { position: tile });
    state = projectiles.remove(state, ref, "ARRIVED");
    for (const target of [operator.ref, flyer.ref]) {
        state = damage(state, { source: null, target, attackHit: null, parameters: parameters(1, "TRUE") }).state;
        assert.equal(target.get(state), undefined);
    }
    const events = extractSceneEvents(state);
    const flight = events.filter(event => event.type.startsWith("PROJECTILE_"));
    const key = `proj:${shot.value.id}`;
    assert.deepEqual(flight.map(event => [event.type, event.projectileKey, event.kind, event.position]), [
        ["PROJECTILE_LAUNCHED", key, "shell", [3, 1]],
        ["PROJECTILE_IMPACT", key, "shell", [2.1, 1]],
        ["PROJECTILE_ENDED", key, "shell", tile],
    ]);
    const [hit, airHit] = events.filter(event => event.type === "IMPACT");
    assert.deepEqual(flight[1].target, { ...hit.target, position: [2.1, 1] });
    assert.deepEqual([hit.target.role, hit.target.tile, hit.target.occupancySlot, hit.target.deployDirection],
        ["OPERATOR", tile, "OCCUPANT", "UP"]);
    assert.deepEqual([airHit.target.role, airHit.target.layer, airHit.target.horizontalFacing],
        ["ENEMY", "AIR", "LEFT"]);
});

test("sleep grants invincibility and suppresses ordinary but not forced disarm", () => {
    const host = spawn(battle(), { id: "sleeper", hooks: Hooks.empty() }, [0, 0]);
    const disarmed = install(host.state, host.ref, disarm, effectInitial).state;
    const sleeping = install(disarmed, host.ref, sleep, effectInitial).state;
    const has = (state, kind) => projectBattleSnapshot(state, id => id).units[0].statuses.some(s => s.kind === kind);
    assert.equal(has(disarmed, "DISARM"), true);
    assert.equal(has(sleeping, "INVINCIBLE"), true);
    assert.equal(has(sleeping, "DISARM"), false);
    const forced = install(sleeping, host.ref, forceDisarm, effectInitial).state;
    assert.equal(has(forced, "DISARM"), true);
});

test("a standard single-use shield and a fractional barrier are visible independently", () => {
    const host = target(battle(), [1, 1]);
    const shielded = install(host.state, host.ref, damageBlockOnce(), effectInitial);
    const { state } = install(shielded.state, host.ref, barrier(0.25), effectInitial);
    const [unit] = projectBattleSnapshot(state, id => id).units;
    assert.ok(unit.statuses.some(status => status.kind === "SHIELD"));
    assert.equal(unit.statuses.find(status => status.kind === "BARRIER")?.amount, 0.25);
});

test("projectRangeTiles rotates RIGHT-facing offsets cleanly and clamps to map bounds", () => {
    const map = battle([], { rows: 4, columns: 8 }).battlefield.map;
    const relative = [
        [0, 0],
        [1, 0],
    ];

    assert.deepEqual(projectRangeTiles(map, [2, 2], relative, "UP"), [
        [2, 2],
        [2, 3],
    ]);
    assert.deepEqual(projectRangeTiles(map, [0, 0], relative, "LEFT"), [[0, 0]]);

    const allDirs = buildPreviewRanges(map, [5, 2], relative);
    assert.deepEqual(allDirs.RIGHT, [
        [5, 2],
        [6, 2],
    ]);
    assert.deepEqual(allDirs.DOWN, [
        [5, 2],
        [5, 1],
    ]);
});
