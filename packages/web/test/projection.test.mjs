import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "arkbattle/core/hook.js";
import { install } from "arkbattle/core/effect/index.js";
import { disarm, forceDisarm, sleep } from "arkbattle/core/effects/abnormal/index.js";
import { barrier, damageBlockOnce } from "arkbattle/core/effects/protection/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { buildPreviewRanges, projectBattleSnapshot, projectRangeTiles } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { effectInitial } from "../../battle/test/helpers/effect.js";
import { target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";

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
