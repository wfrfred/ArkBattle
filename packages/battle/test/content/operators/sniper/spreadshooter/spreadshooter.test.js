// Contract: [Spreadshooter](../../../../../../../docs/content/operators/sniper/spreadshooter/README.md#共享程序与边界).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { resolve } from "../../../../../dist/content/operators/sniper/spreadshooter/aosta/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/spreadshooter/aosta/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";

test("Spreadshooters reselect at release, scale the near strip and reset cooldown on an empty range", () => {
    const p = resolve({ elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: {id: "uniequip_002_aosta", level: 1} }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const first = target(source.state, [2, 1]);
    const started = s => s.events.some(e => isContentEvent(e, attackStarted));
    const windup = advanceUntil(first.state, started, 70);
    const far = target(windup, [3, 1]);
    const air = target(far.state, [2, 2], { layer: { type: "AIR" } });
    const state = advanceUntil(air.state, s => s.events.some(e => e.type === "DAMAGE"), 70);
    const damage = state.events.filter(e => e.type === "DAMAGE");

    assert.equal(damage.length, 3);
    const amount = target => damage.find(e => e.targetUnitId === target.id).amount;
    near(amount(first.ref), p.attributes.attack * p.trait.scale);
    near(amount(far.ref), p.attributes.attack);
    near(amount(air.ref), p.attributes.attack * p.trait.scale);

    const outside = update(windup, first.ref, setPosition([5, 1]));
    const empty = advanceTo(outside, state.tick);
    assert.equal(first.ref.get(empty).vitality.health.hp, 10000);
    const returned = update(empty, first.ref, setPosition([2, 1]));
    assert.ok(started(step(returned, [])));
});
