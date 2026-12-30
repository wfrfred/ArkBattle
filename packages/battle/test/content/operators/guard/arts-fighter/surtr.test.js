// Contract: [史尔特尔](../../../../../../../docs/content/operators/guard/arts-fighter/surtr.md).
import { account } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as units from "../../../../../dist/core/unit/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { hasExecution } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { apply } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { lossCommitting, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setRestriction, resolveRefund } from "../../../../../dist/core/unit/capability/deployable/index.js";
import { isUndead, undead } from "../../../../../dist/core/effects/protection/index.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/surtr/parameters.js";
import * as surtr from "../../../../../dist/content/operators/guard/arts-fighter/surtr/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";

function deploy(skillIndex, module = null) {
    const p = resolve({ elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module }, tables);
    return { ...deployOperator(surtr, p, [1, 1]), p };
}

test("Flameblast refills the paid round on a kill, but not when the victim survives", () => {
    const { state, ref, p } = deploy(0);
    const charged = skills.modify(state, ref, p.skill.sp.cost.default, false).state;
    for (const [maxHp, expected] of [[100, p.skill.sp.cost.default], [10000, 0]]) {
        const enemy = target(charged, [2, 1], { vitality: vitality(maxHp) });
        const after = advanceTo(enemy.state, 20);
        assert.equal(ref.get(after).skill.sp.value, expected);
    }
});

test("Molten Giant extends reach and counts surviving targets at release for its multiplier", () => {
    const { state, ref, p } = deploy(1);
    const active = chargeAndRequest(state, ref, p.skill.sp.cost.default);
    const primary = target(active, [3, 1]);
    const attack = resolveAttack(active, ref.get(active));
    const singleHp = 10000 - attack * p.skill.scale;
    near(primary.ref.get(advanceTo(primary.state, 20)).vitality.health.hp, singleHp);

    const secondary = target(primary.state, [2, 1]);
    const started = advanceUntil(secondary.state, s => hasExecution(s, ref, null), 10);
    const both = advanceTo(started, 20);
    for (const enemy of [primary, secondary]) near(enemy.ref.get(both).vitality.health.hp, 10000 - attack);

    const alone = damage(started, {
        source: null, target: secondary.ref, attackHit: null, parameters: parameters(10000, "TRUE"),
    }).state;
    near(primary.ref.get(advanceTo(alone, 20)).vitality.health.hp, singleHp);
});

function canSelectForHealing(state, ref) {
    const ally = target(state, [0, 1], { side: { value: "ALLY" } });
    return targeting.healing(ally.ref.get(ally.state))(ally.state)(ref.get(ally.state));
}

test("Twilight heals against the raised maximum, then progressively drains HP into Remnant", () => {
    const { ref, state, p } = deploy(2);
    const wounded = damage(state, { source: null, target: ref, attackHit: null, parameters: parameters(100, "TRUE") }).state;
    const requested = chargeAndRequest(wounded, ref, p.skill.sp.cost.default);
    const active = advanceUntil(requested, b => ref.get(b).skill.activation !== null, 24);
    const unit = ref.get(active);
    const hp = resolveMaxHp(unit.definition.vitality, unit.vitality);
    assert.equal(unit.vitality.health.hp, p.attributes.maxHp + 5000);
    const enemy = target(active, [2, 1]);
    const hit = advanceUntil(enemy.state, b => enemy.ref.get(b).vitality.health.hp < 10000, 16);
    assert.equal(hit.events.find(event => event.type === "DAMAGE" && event.target === enemy.ref).tick, 29);
    const after = advanceTo(hit, unit.skill.activation.startedAtTick + 13);
    near(ref.get(after).vitality.health.hp, hp * (1 - 0.04 * (0.2 + 0.4) / 60));
    const dying = advanceUntil(after, b => isUndead(b, ref), 800);
    assert.equal(ref.get(dying).skill.activation.ref, unit.skill.activation.ref);
    assert.equal(ref.get(dying).vitality.health.hp, 1);
    assert.equal(canSelectForHealing(dying, ref), false);
});

test("Remnant waits for the lethal loss when a nested hit reuses its request", () => {
    const { state, ref } = deploy(1);
    const ready = units.update(state, ref, units.setHook(lossCommitting, {
        id: "nested-hit", priority: 0,
        invoke(battle, { request, basis }, pending) {
            const nested = apply({
                state: units.update(battle, ref, units.removeHook(lossCommitting, "nested-hit")),
                request,
                value: { basis, initial: { type: "NORMAL", amount: 1 } },
            });
            assert.equal(nested.value.application.hpLoss, 1);
            assert.equal(isUndead(nested.state, ref), false);
            return { state: nested.state, value: pending };
        },
    }));
    const lethal = damage(ready, { source: null, target: ref, attackHit: null, parameters: parameters(50000, "TRUE") });
    assert.equal(lethal.value.application.after.hp, 1);
    assert.equal(isUndead(lethal.state, ref), true);
});

test("existing undead preserves Remnant, which later forces a refunded retreat even under a manual lock", () => {
    const {ref, card, state, p} = deploy(1, {id: "uniequip_003_surtr", level: 3});
    const guard = effects.install(state, ref, undead, {
        source: ref, scopes: [], expiration: {type: "INFINITE"}, enabled: true, resistable: false, durable: false,
    });
    const lethal = b => damage(b, {source: null, target: ref, attackHit: null, parameters: parameters(50000, "TRUE")});
    const rescued = lethal(guard.state).state;
    const unguarded = effects.remove(rescued, guard.value);
    assert.equal(isUndead(unguarded, ref), false);
    const ready = units.update(unguarded, ref, setRestriction("retreatRestrictions", {id: "lock", group: null, value: {allows: () => false}}));
    const {state: dying, value} = lethal(ready);
    assert.equal(value.application.after.hp, 1);
    assert.equal(isUndead(dying, ref), true);
    assert.equal(canSelectForHealing(dying, ref), true);
    const after = advanceTo(dying, dying.tick + p.remnant.ticks + 1);
    assert.equal(ref.get(after), undefined);
    assert.equal(account(after).dp.balance, account(dying).dp.balance + resolveRefund(ref.get(dying)));
    assert.ok(card.get(after).supply.cooldown > 0);
});
