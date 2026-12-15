// Contract: [Earthspirit](../../../../../../../docs/content/operators/supporter/decel-binder/earthspirit.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import { step } from "../../../../../dist/core/battle/step.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { vitality } from "../../../../helpers/attribute.js";
import { placeOperator, target, chargeAndActivate, advanceTo } from "../../../../helpers/scenario.js";

const base = {
    elite: 2,
    level: 70,
    potential: 1,
    trust: 100,
    module: null,
    skillLevel: 10,
    skillIndex: 0,
};
const caster = config => placeOperator(battle(), create(resolve({ ...base, ...config }, tables)), [1, 1]);
const enemy = (state, position) => target(state, position, { layer: { type: "AIR" }, vitality: vitality(15000) });

function activate(state, host) {
    const activated = chargeAndActivate(state, host, 100);
    assert.ok(activated.value);
    return activated.state;
}
const slowed = (state, target) =>
    forHost(state, target).find((e) => e.definition === sluggish && e.lifecycle === "ACTIVE");

test("Quicksand stops attacks, pulses independently for each entrant, and stops emitting on skill end", () => {
    const { state, ref: host } = caster({ skillIndex: 1, skillLevel: 1, elite: 1, level: 1 });
    const first = enemy(state, [2, 1]);
    let current = activate(first.state, host);
    assert.ok(slowed(current, first.ref));
    current = advanceTo(current, 15);
    const second = enemy(current, [2, 2]);
    current = step(second.state, []);
    assert.ok(slowed(current, second.ref));
    current = advanceTo(current, 30);
    assert.equal(slowed(current, first.ref), undefined);
    assert.ok(slowed(current, second.ref));
    current = advanceTo(current, 57);
    assert.ok(slowed(current, first.ref));
    assert.equal(slowed(current, second.ref), undefined);
    assert.equal(first.ref.get(current).vitality.health.hp, 15000);
    assert.equal(second.ref.get(current).vitality.health.hp, 15000);
    current = update(current, host, setTiles([]));
    current = advanceTo(current, 85);
    assert.equal(slowed(current, first.ref), undefined);
    current = update(current, host, setTiles([[1, 0]]));
    current = step(current, []);
    assert.ok(slowed(current, first.ref));
    current = skills.finish(current, host.get(current).skill.activation.ref);
    current = advanceTo(current, 150);
    assert.ok(
        first.ref.get(current).vitality.health.hp < 15000 ||
            second.ref.get(current).vitality.health.hp < 15000,
    );
});
