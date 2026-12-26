// Contract: [Kazemaru](../../../../../../../docs/content/operators/specialist/dollkeeper/kazemaru.md).
import { account } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { beforeReceive, sourceOutput } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { phase } from "../../../../../dist/content/operators/specialist/dollkeeper/trait.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, target } from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setup, hit, hp, moduleX, papers } from "./scenario.js";

test("appearance burst precedes X form attack contribution, covers ground only, and the doll can attack air", () => {
    let { state, host, p } = setup({ module: moduleX });
    const ground = target(state, [1, 1]);
    const air = target(ground.state, [3, 2], {
        layer: { type: "AIR" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    state = hit(air.state, host, 100000).state;
    state = advanceTo(state, 38);
    assert.equal(hp(state, ground.ref), 10000);
    const withdrawn = advanceTo(retreat(state, host), 61);
    assert.equal(hp(withdrawn, ground.ref), 10000);
    state = advanceTo(state, 39);
    assert.equal(phase(state, host), "ENTERING");
    near(hp(state, ground.ref), 10000 - p.attributes.attack * p.damageScale);
    assert.equal(hp(state, air.ref), 10000);
    state = advanceTo(state, 74);
    near(hp(state, ground.ref), 10000 - p.attributes.attack * p.damageScale);
    near(hp(state, air.ref), 10000 - p.attributes.attack * 1.15);
    state = advanceTo(state, 661);
    const returnNeighbor = target(state, [1, 2]);
    state = advanceTo(returnNeighbor.state, 721);
    assert.equal(hp(state, returnNeighbor.ref), 10000);

    state = hit(state, host, 100000).state;
    state = advanceTo(state, state.tick + 38);
    assert.equal(hp(state, returnNeighbor.ref), 10000);
    state = advanceTo(state, state.tick + 1);
    near(hp(state, returnNeighbor.ref), 10000 - p.attributes.attack * p.damageScale);
});

test("S1 replaces one attack and its max-HP LOSS can itself start the lethal transition", () => {
    let { state, host, p } = setup({ skillIndex: 0 });
    state = hit(state, host, hp(state, host) - 10).state;
    const enemy = target(state, [3, 1]);
    const phases = [];
    const observe = stage => ({
        id: "test/observe-phase", priority: 0,
        invoke(current, _context, value) {
            phases.push([stage, phase(current, host)]);
            return { state: current, value };
        },
    });
    state = update(enemy.state, host, setHook(sourceOutput, observe("output")));
    state = update(state, enemy.ref, setHook(beforeReceive, observe("receive")));
    state = skills.modify(state, host, p.skill.sp.cost.default, false).state;
    state = advanceUntil(state, current => phase(current, host) === "ENTERING", 39);
    assert.deepEqual(phases, [["output", "BODY"], ["receive", "ENTERING"]]);
    near(hp(state, enemy.ref), 10000 - p.attributes.attack * p.skill.scale);
    assert.equal(host.get(state).skill.activation, null);
});

test("S2 protects only its own LOSS, summons a paper at the highest taunt tile and clears it on lethal transition", () => {
    let { state, host, p } = setup({ module: moduleX });
    state = hit(state, host, hp(state, host) - 1).state;
    const other = target(state, [1, 1]);
    const preferred = target(other.state, [3, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    state = chargeAndActivate(preferred.state, host, p.skill.sp.cost.default).state;
    assert.equal(phase(state, host), "BODY");
    assert.equal(hp(state, host), 1);
    const [paper] = papers(state);
    assert.ok(paper);
    assert.deepEqual(paper.get(state).occupancy.tile, [3, 1]);
    assert.equal(account(state).slot.used, 1);

    state = advanceTo(state, 7);
    near(hp(state, preferred.ref), 10000 - p.skill.paper.attributes.attack * (1 + p.skill.attackBonus) * p.skill.paper.damageScale);
    state = hit(state, host, 100000).state;
    assert.equal(phase(state, host), "ENTERING");
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(paper.get(state), undefined);
});

test("S2 without a legal paper tile still activates normally", () => {
    let { state, host, p } = setup({}, { rows: 1, columns: 1 }, [0, 0]);
    state = chargeAndActivate(state, host, p.skill.sp.cost.default).state;
    assert.equal(papers(state).length, 0);
    assert.ok(host.get(state).skill.activation);
    near(hp(state, host), p.attributes.maxHp * (1 - p.skill.hpRatio));
});

test("paper can retreat without refund; subsequent activation's own paper ends with the skill", () => {
    let { state, host, p } = setup();
    state = chargeAndActivate(state, host, p.skill.sp.cost.default).state;
    const [first] = papers(state);
    assert.ok(first);
    const dp = account(state).dp.balance;
    state = retreat(state, first);
    assert.equal(first.get(state), undefined);
    assert.equal(account(state).dp.balance, dp);
    assert.ok(host.get(state).skill.activation);
    state = advanceTo(state, p.skill.durationTicks + 1);
    state = chargeAndActivate(state, host, p.skill.sp.cost.default).state;
    const [next] = papers(state);
    assert.ok(next && next !== first);
    state = advanceTo(state, state.tick + p.skill.durationTicks + 1);
    assert.equal(next.get(state), undefined);
    assert.equal(host.get(state).skill.activation, null);
});
