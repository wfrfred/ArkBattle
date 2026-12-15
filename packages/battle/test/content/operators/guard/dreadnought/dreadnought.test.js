// Contract: [Dreadnought](../../../../../../../docs/content/operators/guard/dreadnought/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, deployOperator, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/skadi/parameters.js";
import * as skadi from "../../../../../dist/content/operators/guard/dreadnought/skadi/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { increaseHp, lossCommitting } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as units from "../../../../../dist/core/unit/index.js";

const config = { elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10 };

test("DRE-X follows either side of the victim's current block, independently of the attacker", () => {
    const p = resolve({ ...config, module: { id: "uniequip_003_skadi", level: 1 } }, tables);
    const actor = placeOperator(battle(), skadi.create(p), [1, 1]);
    const enemy = target(actor.state, [2, 1], { blockable: { volume: 1, restrictions: [] } });
    const block = { capacity: 1, rule: blocker.ground, calculateOffset: blocking.calculateOffset, restrictions: [] };
    const holder = target(enemy.state, [2, 1], { blocker: block, side: { value: "ALLY" } });
    const strike = (state, victim) =>
        damage(state, {
            source: actor.ref,
            target: victim,
            attackHit: "HIT",
            applyWay: "MELEE",
            parameters: parameters(100),
        });
    const held = blocking.acquire(holder.state, holder.ref, enemy.ref);
    const inbound = strike(held, enemy.ref);
    near(inbound.value.application.hpLoss, 115);
    const released = blocking.release(inbound.state, blocking.relations(inbound.state));
    near(strike(released, enemy.ref).value.application.hpLoss, 100);

    const opposing = target(actor.state, [2, 1], { blocker: block });
    const ally = target(opposing.state, [2, 1], {
        side: { value: "ALLY" },
        blockable: { volume: 1, restrictions: [] },
    });
    const outgoing = blocking.acquire(ally.state, opposing.ref, ally.ref);
    near(strike(outgoing, opposing.ref).value.application.hpLoss, 115);
});

test("DRE-Y preserves a prior save, commits the lethal loss before recovery and renews on redeployment", () => {
    const p = resolve({ ...config, module: { id: "uniequip_002_skadi", level: 1 } }, tables);
    const actor = deployOperator(skadi, p, [1, 1]);
    const hit = (state, target) =>
        damage(state, { source: null, target, attackHit: null, parameters: parameters(10000, "TRUE") });
    const guard = effects.install(actor.state, actor.ref, undead, effectInitial);
    let state = hit(guard.state, actor.ref).state;
    assert.equal(actor.ref.get(state).vitality.health.hp, 1);
    state = increaseHp(effects.remove(state, guard.value), actor.ref, 500).state;
    state = units.update(
        state,
        actor.ref,
        units.setHook(lossCommitting, {
            id: "test/earlier-save",
            priority: -1000,
            invoke: (state) => ({ state, value: { hp: 100, minusHp: 0 } }),
        }),
    );
    state = hit(state, actor.ref).state;
    assert.equal(actor.ref.get(state).vitality.health.hp, 100);
    state = units.update(state, actor.ref, units.removeHook(lossCommitting, "test/earlier-save"));
    const revived = hit(state, actor.ref);
    assert.equal(revived.value.application.hpLoss, 99);
    const current = actor.ref.get(revived.state);
    near(current.vitality.health.hp, p.attributes.maxHp * 0.4);
    assert.equal(resolveSpeed(current), 130);
    const killed = hit(revived.state, actor.ref);
    assert.equal(killed.value.killed, true);
    state = advanceTo(killed.state, killed.state.tick + actor.card.get(killed.state).supply.cooldown);
    const next = deployUnit(state, { card: actor.card, tilePosition: [1, 1], direction: "RIGHT", quote: null });
    assert.equal(hit(next.state, next.value).value.killed, false);
    assert.equal(next.value.get(units.remove(next.state, next.value, { reason: "SCRIPT" })), undefined);
});
