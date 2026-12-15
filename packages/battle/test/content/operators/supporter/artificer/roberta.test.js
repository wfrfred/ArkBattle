// Contract: [Roberta](../../../../../../../docs/content/operators/supporter/artificer/roberta.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as robertaUnit from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as robertaParameters from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { deploy, setup } from "./scenario.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const module = { id: "uniequip_002_robrta", level: 3 };

test("Roberta S2 stops attacking and restores one machine only on normal completion", () => {
    const second = setup(robertaParameters, robertaUnit, { module }, [1, 0]);
    const victim = target(second.state, [2, 0]);
    let state = skill.modify(victim.state, second.owner, 100, false).state;
    state = skill.activate(state, skill.ref(second.owner.get(state).skill), null).state;
    const unit = second.owner.get(state);
    assert.equal(resolveCapacity(unit.definition.blocker, unit.blocker), second.p.attributes.blockCapacity + 1);

    const cancelled = skill.cancel(state, unit.skill.activation.ref);
    assert.equal(second.owner.get(cancelled).skill.activation, null);
    assert.equal(second.deviceCard.get(cancelled).supply.stock, 3);

    state = advanceTo(state, state.tick + second.p.skill.durationTicks);
    assert.equal(second.deviceCard.get(state).supply.stock, 3);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = advanceTo(state, state.tick + 1);
    assert.equal(second.deviceCard.get(state).supply.stock, 4);
    const after = second.owner.get(state);
    assert.equal(resolveCapacity(after.definition.blocker, after.blocker), second.p.attributes.blockCapacity);
    advanceUntil(state, current => victim.ref.get(current).vitality.health.hp < 10000, 100);
});

test("the same machine retains its remaining shield charges when the protected occupant changes", () => {
    let { state, owner, deviceCard, p } = setup(robertaParameters, robertaUnit, {}, [1, 0]);
    const other = placeOperator(state, robertaUnit.create(p), [4, 0]);
    state = other.state;
    const placed = deploy(state, deviceCard, [3, 0]);
    state = placed.state;
    const hit = damage(state, { attackHit: null, source: null, target: other.ref, parameters: parameters(50, "TRUE") });
    assert.equal(hit.value.received.reason, "BLOCKED");
    state = remove(hit.state, other.ref, { reason: "RETREAT" });
    const replacement = placeOperator(state, robertaUnit.create(p), [4, 0]);
    state = advanceTo(replacement.state, replacement.state.tick + 1);
    near(vitality.resolveDefense(state, replacement.ref.get(state)), p.attributes.defense * 1.33);
    const blocked = damage(state, { attackHit: null, source: null, target: replacement.ref, parameters: parameters(50, "TRUE") });
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(damage(blocked.state, { attackHit: null, source: null, target: replacement.ref, parameters: parameters(50, "TRUE") }).value.application.hpLoss, 50);
    assert.ok(owner.get(state));
    assert.ok(placed.value.get(state));
});
