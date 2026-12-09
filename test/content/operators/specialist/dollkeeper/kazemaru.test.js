// Contract: [Kazemaru](../../../../../docs/content/operators/specialist/dollkeeper/kazemaru.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { all as cards } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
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
    state = advanceTo(state, 39);
    near(hp(state, ground.ref), 10000 - p.attributes.attack * p.damageScale);
    assert.equal(hp(state, air.ref), 10000);
    state = advanceTo(state, 61);
    near(resolveAttack(state, host.get(state)), p.attributes.attack * 1.15);
    state = advanceTo(state, 74);
    near(hp(state, air.ref), 10000 - p.attributes.attack * 1.15);
    state = advanceTo(state, 661);
    const returnNeighbor = target(state, [1, 2]);
    state = advanceTo(returnNeighbor.state, 721);
    assert.equal(hp(state, returnNeighbor.ref), 10000);
});

test("S1 replaces one attack and its max-HP LOSS can itself start the lethal transition", () => {
    let { state, host, p } = setup({ skillIndex: 0 });
    state = hit(state, host, hp(state, host) - 10).state;
    const enemy = target(state, [3, 1]);
    state = skills.modify(enemy.state, host, p.skill.cost, false).state;
    state = advanceUntil(state, current => phase(current, host) === "ENTERING", 39);
    assert.equal(phase(state, host), "ENTERING");
    assert.equal(hp(state, host), 1);
    near(hp(state, enemy.ref), 10000 - p.attributes.attack * p.skill.scale);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).skill.sp.value, 0);
});

test("S2 survives its own LOSS at 1 HP, selects the highest hatred eligible tile, and its independently scaled paper is removed on a real lethal transition before the owner retreats", () => {
    let { state, host, p } = setup({ module: moduleX });
    state = hit(state, host, hp(state, host) - 1).state;
    const other = target(state, [1, 1]);
    const preferred = target(other.state, [3, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    const dp = state.deployment.dp.balance;
    state = chargeAndActivate(preferred.state, host, p.skill.cost).state;
    assert.equal(phase(state, host), "BODY");
    assert.equal(hp(state, host), 1);
    const [paper] = papers(state);
    assert.ok(paper);
    assert.deepEqual(paper.get(state).occupancy.tile, [3, 1]);
    assert.equal(paper.get(state).definition.profession.base, "TOKEN");
    assert.equal(resolveCapacity(paper.get(state).definition.blocker, paper.get(state).blocker), 0);
    assert.equal(paper.get(state).deployable.card, null);
    assert.equal(state.deployment.slot.used, 1);
    assert.equal(Array.from(cards(state)).length, 1);
    near(resolveAttack(state, host.get(state)), p.attributes.attack * (1 + p.skill.attackBonus));
    near(resolveAttack(state, paper.get(state)), p.skill.paper.attributes.attack * (1 + p.skill.attackBonus));

    state = advanceTo(state, 7);
    near(hp(state, preferred.ref), 10000 - p.skill.paper.attributes.attack * (1 + p.skill.attackBonus) * p.skill.paper.damageScale);
    state = hit(state, host, 100000).state;
    assert.equal(phase(state, host), "ENTERING");
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(paper.get(state), undefined);
    assert.equal(state.deployment.dp.balance, dp);
    state = retreat(state, host);
    assert.equal(host.get(state), undefined);
    assert.equal(state.deployment.slot.used, 0);
    state = advanceTo(state, state.tick + 721);
    assert.equal(host.get(state), undefined);
    assert.equal(papers(state).length, 0);
});

test("S2 without a legal paper tile still activates normally", () => {
    let { state, host, p } = setup({}, { rows: 1, columns: 1 }, [0, 0]);
    state = chargeAndActivate(state, host, p.skill.cost).state;
    assert.equal(papers(state).length, 0);
    assert.ok(host.get(state).skill.activation);
    near(resolveAttack(state, host.get(state)), p.attributes.attack * (1 + p.skill.attackBonus));
    near(hp(state, host), p.attributes.maxHp * (1 - p.skill.hpRatio));
});

test("paper can retreat without refund; subsequent activation's own paper ends with the skill", () => {
    let { state, host, p } = setup();
    state = chargeAndActivate(state, host, p.skill.cost).state;
    const [first] = papers(state);
    assert.ok(first);
    const dp = state.deployment.dp.balance;
    state = retreat(state, first);
    assert.equal(first.get(state), undefined);
    assert.equal(state.deployment.dp.balance, dp);
    assert.ok(host.get(state).skill.activation);
    state = advanceTo(state, p.skill.durationTicks + 1);
    state = chargeAndActivate(state, host, p.skill.cost).state;
    const [next] = papers(state);
    assert.ok(next && next !== first);
    state = advanceTo(state, state.tick + p.skill.durationTicks + 1);
    assert.equal(next.get(state), undefined);
    assert.equal(host.get(state).skill.activation, null);
});
