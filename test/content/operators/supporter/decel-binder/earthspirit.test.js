// Contract: [Earthspirit](../../../../../docs/content/operators/supporter/decel-binder/earthspirit.md).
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
    current = skills.finish(current, host.get(current).skill.activation.ref);
    current = advanceTo(current, 115);
    assert.ok(
        first.ref.get(current).vitality.health.hp < 15000 ||
            second.ref.get(current).vitality.health.hp < 15000,
    );
});
test("Earthspirit's module and talent extend Quicksand sluggish across its 1.4s pulse interval", () => {
    const { state, ref: host } = caster({
        skillIndex: 1,
        skillLevel: 10,
        potential: 5,
        module: { id: "uniequip_002_skgoat", level: 3 },
    });
    const target = enemy(state, [2, 1]);
    let current = activate(target.state, host);
    assert.ok(slowed(current, target.ref));
    // Slow lasts 46 ticks while pulse interval is 42 ticks, keeping target continuously slowed.
    for (const tick of [41, 42, 46, 83, 84]) {
        current = advanceTo(current, tick);
        assert.ok(slowed(current, target.ref), `expected continuous sluggish at tick ${tick}`);
    }
});

test("Quicksand uses current attack range and resets its pulse schedule when contact is renewed", () => {
    const { state: initial, ref: host } = caster({ skillIndex: 1 });
    const target = enemy(initial, [2, 1]);
    let state = update(target.state, host, setTiles([]));
    state = activate(state, host);
    assert.equal(slowed(state, target.ref), undefined);

    state = update(state, host, setTiles([[1, 0]]));
    state = step(state, []);
    assert.ok(slowed(state, target.ref));
    assert.deepEqual(host.get(state).range.tiles, [[1, 0]]);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(target.ref.get(state).vitality.health.hp, 15000);

    state = update(state, host, setTiles([]));
    state = advanceTo(state, state.tick + 27);
    assert.equal(slowed(state, target.ref), undefined);
    // Re-entry immediately applies sluggish rather than waiting for the 42-tick repeat.
    state = update(state, host, setTiles([[1, 0]]));
    state = step(state, []);
    assert.ok(slowed(state, target.ref));
});

test("Earthspirit releases the ordinary attack after the scaled 0.5s pre-delay", () => {
    const { state: initial, ref: host } = caster({});
    const target = enemy(initial, [3, 1]);
    let state = step(target.state, []);
    const startedAt = host.get(state).action.actions.get("normal-attack").execution.startedAtTick;
    state = advanceTo(state, startedAt + 15);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    state = step(state, []);
    assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
});
