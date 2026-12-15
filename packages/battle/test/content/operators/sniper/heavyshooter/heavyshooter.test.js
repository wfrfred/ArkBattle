// Contract: [重射手](../../../../../../../docs/content/operators/sniper/heavyshooter/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/sniper/heavyshooter/pozemka/unit.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import {
    advanceTo,
    advanceUntil,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { configuration, setup, x, y, evade, loss, deploy } from "./scenario.js";

test("Heavyshooters use ordinary hatred even with a closer airborne target", () => {
    const host = setup(0);
    const ground = target(host.state, [4, 3]);
    const air = target(ground.state, [3, 2], { layer: { type: "AIR" } });
    const state = advanceTo(air.state, 30);
    near(loss(state, ground.ref), host.parameters.attributes.attack);
    assert.equal(loss(state, air.ref), 0);
});

test("ARC-Y follows its own forward mark through flight, even inside another shooter's line", () => {
    const host = setup(0, y);
    const other = placeOperator(host.state, create(configuration(0)), [2, 3]);
    const enemy = target(other.state, [4, 2], { layer: { type: "AIR" } });
    const flight = advanceUntil(
        evade(enemy),
        (s) => s.events.some((e) => e.type === "ACTION_RELEASED" && e.sourceUnitId === host.ref.id),
        20,
    );
    const moved = update(flight, enemy.ref, setPosition([4, 3]));
    assert.equal(loss(advanceTo(moved, 30), enemy.ref), 0);
    near(loss(advanceTo(flight, 30), enemy.ref), host.parameters.attributes.attack * 1.05);
});

test("ARC-X reduces the operator cooldown alone and departure recalls her device", () => {
    const host = setup(2, x);
    const token = deploy(host.state, host.machine, [7, 1], "UP");
    const state = retreat(token.state, host.ref);
    assert.equal(token.ref.get(state), undefined);
    assert.equal(host.card.get(state).supply.cooldown, 45 * 30);
    assert.equal(host.machine.get(state).supply.cooldown, 40 * 30);
});
