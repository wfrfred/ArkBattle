// Contract: [Juggernaut](../../../../../../../docs/content/operators/defender/juggernaut/README.md).
import { create as createPenance } from "../../../../../dist/content/operators/defender/juggernaut/penance/unit.js";
import { resolve as resolvePenance } from "../../../../../dist/content/operators/defender/juggernaut/penance/parameters.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, removing, setHook, update, setPosition } from "../../../../../dist/core/unit/index.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { revive, selfDestruct } from "../../../../../dist/content/operators/vanguard/tactician/rally-point.js";
import { setup, deploy } from "../../vanguard/tactician/scenario.js";
import { battle } from "../../../../helpers/battle.js";
import { target, near, placeOperator } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { healing } from "../../../../../dist/core/battle/targeting/index.js";
import { acquire, release, relations } from "../../../../../dist/core/battle/blocking/index.js";

const ally = { side: { value: "ALLY" } };
const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
function juggernaut(state, tile, module = null) {
    return placeOperator(state, create(resolve({ ...base, module }, tables)), tile);
}

test("Juggernaut trait excludes a wounded unit from ordinary healing on entry", () => {
    const medic = target(battle(), [0, 0], ally);
    const ordinary = target(medic.state, [1, 0], ally);
    const branch = juggernaut(ordinary.state, [2, 0]);
    let state = branch.state;
    for (const ref of [ordinary.ref, branch.ref]) {
        const before = ref.get(state).vitality.health.hp;
        state = damage(state, { attackHit: null, source: null, target: ref, nature: "LOSS", parameters: parameters(100, "TRUE") }).state;
        assert.equal(ref.get(state).vitality.health.hp, before - 100);
    }
    const eligible = healing(medic.ref.get(state))(state);
    assert.equal(eligible(ordinary.ref.get(state)), true);
    assert.equal(eligible(branch.ref.get(state)), false);
});

test("UNY-X reduces ordinary damage only from its current blocked source", () => {
    const host = juggernaut(battle(), [1, 1], { id: "uniequip_002_branch", level: 1 });
    const source = target(host.state, [1.2, 1], { blockable: { volume: 1, restrictions: [] } });
    const other = target(source.state, [1.3, 1]);
    const state = acquire(other.state, host.ref, source.ref);
    const loss = (current, source) => damage(current, { attackHit: null,
        source, target: host.ref, parameters: parameters(100, "TRUE"),
    }).value.application.hpLoss;

    near(loss(state, source.ref), 85);
    assert.equal(loss(state, other.ref), 100);
    assert.equal(loss(release(state, relations(state, source.ref)), source.ref), 100);
});

test("UNY-Y samples allied operators on entry, departure and rally revival, ignoring movement alone", () => {
    const operator = { ...ally, profession: { base: "MEDIC", sub: "MEDIC", extra: [] } };
    const { state: initial, owner, tokenCard } = setup();
    const token = deploy(initial, tokenCard, [3, 1]);
    const point = selfDestruct(token.state, token.value);
    const config = resolvePenance({ ...base, module: { id: "uniequip_003_judge", level: 1 } }, tables);
    const { state, ref: host } = placeOperator(point, createPenance(config), [3, 2]);
    function check(current, scale) {
        near(resolveAttack(current, host.get(current)), config.attributes.attack * scale);
        near(resolveDefense(current, host.get(current)), config.attributes.defense * scale);
    }

    check(state, 1);
    const moved = update(state, owner, setPosition([1, 1]));
    check(moved, 1);
    const revived = revive(moved, token.value);
    check(revived, 1.08);
    for (const position of [[2, 3], [3, 2]]) {
        const adjacent = target(revived, position, operator);
        check(adjacent.state, 1);
        check(remove(adjacent.state, adjacent.ref, { reason: "RETREAT" }), 1.08);
    }

    const departing = update(revived, host, setHook(removing, {
        id: "test/arrival-during-retreat", priority: 1,
        invoke(state) {
            const adjacent = target(state, [2, 2], operator);
            check(adjacent.state, 1.08);
            return { state: adjacent.state, value: undefined };
        },
    }));
    remove(departing, host, { reason: "RETREAT" });
});
