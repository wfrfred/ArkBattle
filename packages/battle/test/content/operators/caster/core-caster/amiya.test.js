// Contract: [Amiya](../../../../../../../docs/content/operators/caster/core-caster/amiya.md#关键机制与依据).
import { account } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/amiya/parameters.js";
import * as unit from "../../../../../dist/content/operators/caster/core-caster/amiya/unit.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

function deploy(skillIndex, module = null) {
    const config = resolve({ elite: 2, level: 80, potential: 1, trust: 100, skillIndex, skillLevel: 10, module }, tables);
    return { ...deployOperator(unit, config, [2, 1]), attack: config.attributes.attack };
}

test("Emotional Absorption pays the hit or the kill award independently of CCR-Y", () => {
    const host = deploy(2, { id: "uniequip_002_amiya", level: 3 });
    const elite = target(host.state, [3, 1], { rank: { value: "ELITE" }, vitality: vitality(300) });
    const strike = state => damage(state, {
        source: host.ref, target: elite.ref, attackHit: "HIT", applyWay: "RANGED", parameters: parameters(200, "ARTS"),
    }).state;
    const first = strike(elite.state);
    assert.equal(host.ref.get(first).skill.sp.value, 4);
    assert.equal(host.ref.get(strike(first)).skill.sp.value, 15);
});

test("Tactical Chant speeds up the ordinary volley with only one damaging projectile per round", () => {
    const host = deploy(0);
    const victim = target(host.state, [3, 1]);
    const active = chargeAndRequest(victim.state, host.ref, 30);
    const hp = state => victim.ref.get(state).vitality.health.hp;
    const first = advanceUntil(active, s => hp(s) < 10000, 30);
    assert.equal(first.tick, 24);
    near(hp(advanceTo(first, first.tick + 30)), 10000 - 2 * host.attack);
});

test("Spirit Burst automatically fires eight timed shots at the same enemy and ends in stun", () => {
    const host = deploy(1);
    const victim = target(host.state, [3, 1]);
    let state = skills.modify(victim.state, host.ref, 100, false).state;
    const hits = [];
    while (state.tick < 60) {
        state = advanceTo(state, state.tick + 1);
        for (const event of state.events) {
            if (event.type === "DAMAGE") {
                hits.push(state.tick);
                near(event.amount, host.attack * 0.6);
            }
        }
    }
    assert.deepEqual(hits, [35, 38, 41, 44, 47, 50, 53, 56]);
    const ended = skills.finish(state, skills.ref(host.ref.get(state).skill.activation));
    assert.ok(isStunned(ended, host.ref));
});

test("Chimera increases HP, deals true damage and retreats with refund and redeployment cooldown", () => {
    const host = deploy(2);
    const victim = target(host.state, [3, 1]);
    const paid = chargeAndRequest(victim.state, host.ref, 120);
    const maxHp = ({ definition, vitality }) => resolveMaxHp(definition.vitality, vitality);
    assert.equal(maxHp(host.ref.get(paid)), maxHp(host.ref.get(host.state)));
    const active = advanceTo(paid, 5);
    assert.equal(maxHp(host.ref.get(active)), 2 * maxHp(host.ref.get(host.state)));
    const hit = advanceUntil(active, s => s.events.some(e => e.type === "DAMAGE"), 45);
    const event = hit.events.find(e => e.type === "DAMAGE");
    assert.equal(event.damageType, "TRUE");
    near(event.amount, host.attack * 3.3);
    const ended = skills.finish(hit, skills.ref(host.ref.get(hit).skill.activation));
    assert.equal(host.ref.get(ended), undefined);
    assert.equal(account(ended).dp.balance, account(hit).dp.balance + 10);
    assert.ok(host.card.get(ended).supply.cooldown > 0);
});
