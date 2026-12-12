// Contract: [Core caster](../../../../../docs/content/operators/caster/core-caster/README.md#分支验收).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { invincible } from "../../../../../dist/core/effects/protection/index.js";
import { create } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";

const max = { elite: 2, level: 90, skillIndex: 0, skillLevel: 10, potential: 1, trust: 100 };

test("CCR-Y gains SP during calculation against elite and boss targets even if the hit is rejected", () => {
    const parameters = resolve({ ...max, module: { id: "uniequip_003_amgoat", level: 1 } }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const normal = target(source.state, [3, 0]);
    const elite = target(normal.state, [4, 0], { rank: { value: "ELITE" } });
    const boss = target(elite.state, [5, 0], { rank: { value: "BOSS" } });
    const protectedState = install(boss.state, boss.ref, invincible, { source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
    const sp = (state) => source.ref.get(state).skill.sp.value;
    const hit = (state, target) => damage(state, { attackHit: null, parameters: damageParameters(100, "ARTS"), source: source.ref, target, applyWay: "RANGED" });
    const ordinary = hit(protectedState, normal.ref);
    assert.equal(sp(ordinary.state), sp(protectedState));
    const strong = hit(ordinary.state, elite.ref);
    assert.equal(elite.ref.get(strong.state).vitality.health.hp, 9900);
    assert.equal(sp(strong.state), sp(ordinary.state) + 1);
    const blocked = hit(strong.state, boss.ref);
    assert.equal(blocked.value.type, "REJECTED");
    assert.equal(sp(blocked.state), sp(strong.state) + 1);

    const request = hpDamage.createRequest({
        source: normal.ref, target: elite.ref, attackHit: null, applyWay: "RANGED",
        parameters: damageParameters(100, "ARTS"),
    });
    const formulated = hpDamage.formula(protectedState, request, source.ref);
    assert.equal(sp(formulated.state), sp(protectedState) + 1);
    assert.equal(formulated.request.source, normal.ref);
});


test("CCR-X supplies fixed arts penetration to ordinary projectile output", () => {
    const parameters = resolve({ ...max, module: { id: "uniequip_002_amgoat", level: 1 } }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const receiver = target(source.state, [3, 1], {
        vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
    });
    const state = advanceUntil(receiver.state, current => receiver.ref.get(current).vitality.health.hp < 10000, 90);
    const attack = resolveAttack(state, source.ref.get(state));
    near(receiver.ref.get(state).vitality.health.hp, 10000 - attack * 0.6);
});
