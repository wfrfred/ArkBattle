// Contract: [Branch](../../../../../docs/content/operators/defender/juggernaut/branch.md), [Mudrock](../../../../../docs/content/operators/defender/juggernaut/mudrock.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { target, near, placeOperator } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import { create as createMudrock } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve as resolveMudrock } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { healing } from "../../../../../dist/core/battle/targeting/index.js";
import { acquire, release, relations, blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { fix, receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";

const ally = { side: { value: "ALLY" } };
const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
function juggernaut(state, tile, module = null) {
    return placeOperator(state, create(resolve({ ...base, module }, tables)), tile);
}

test("Juggernaut trait excludes a wounded unit from ordinary healing on entry", () => {
    const medic = target(battle(), [0, 0], ally);
    const ordinary = target(medic.state, [1, 0], ally);
    const mudrock = placeOperator(ordinary.state, createMudrock(resolveMudrock(base, tables)), [2, 0]);
    const branch = juggernaut(mudrock.state, [3, 0]);
    let state = branch.state;
    for (const ref of [ordinary.ref, mudrock.ref, branch.ref]) {
        const before = ref.get(state).vitality.health.hp;
        state = damage(state, { source: null, target: ref, nature: "LOSS", parameters: parameters(100, "TRUE") }).state;
        assert.equal(ref.get(state).vitality.health.hp, before - 100);
    }
    const eligible = healing(medic.ref.get(state))(state);
    assert.equal(eligible(ordinary.ref.get(state)), true);
    assert.equal(eligible(mudrock.ref.get(state)), false);
    assert.equal(eligible(branch.ref.get(state)), false);
});

test("UNY-X reduces ordinary damage only from its current blocked source", () => {
    const ordinary = juggernaut(battle(), [1, 1]);
    const ordinarySource = target(ordinary.state, [1.2, 1], { blockable: { volume: 1, restrictions: [] } });
    const held = acquire(ordinarySource.state, ordinary.ref, ordinarySource.ref);
    assert.equal(blockerOf(held, ordinarySource.ref), ordinary.ref);
    assert.equal(damage(held, {
        source: ordinarySource.ref, target: ordinary.ref, parameters: parameters(100, "TRUE"),
    }).value.application.hpLoss, 100);

    const host = juggernaut(battle(), [1, 1], { id: "uniequip_002_branch", level: 1 });
    const source = target(host.state, [1.2, 1], { blockable: { volume: 1, restrictions: [] } });
    const other = target(source.state, [1.3, 1]);
    const state = acquire(other.state, host.ref, source.ref);
    const loss = (current, source, nature = "DAMAGE") => damage(current, {
        source, target: host.ref, nature, parameters: parameters(100, "TRUE"),
    }).value.application.hpLoss;

    near(loss(state, source.ref), 85);
    assert.equal(loss(state, other.ref), 100);
    assert.equal(loss(state, null), 100);
    assert.equal(loss(state, source.ref, "LOSS"), 100);
    const fixed = update(state, host.ref, setHook(receiving, {
        id: "fixed", priority: 95,
        invoke: (current, _context, pending) => ({ state: current, value: fix(pending) }),
    }));
    assert.equal(loss(fixed, source.ref), 100);
    assert.equal(loss(release(state, relations(state, source.ref)), source.ref), 100);
});
