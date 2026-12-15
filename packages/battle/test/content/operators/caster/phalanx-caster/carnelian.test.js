// Contract: [卡涅利安](../../../../../../../docs/content/operators/caster/phalanx-caster/carnelian.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { vitality } from "../../../../helpers/attribute.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { isBound, isSluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttackPeriod } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import {
    finish,
    modify,
    resolveRecoverySpeed,
} from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { deployCarnelian, hp } from "./scenario.js";

test("S1 samples full charges before emptying SP and heals against the temporary PLX-X maximum", () => {
    const { state, ref, p } = deployCarnelian(0, { id: "uniequip_002_billro", level: 3 });
    const { maxHp, defense } = p.attributes;
    const wounded = damage(state, {
        source: null,
        target: ref,
        attackHit: null,
        parameters: parameters(maxHp * 0.95, "TRUE"),
    }).state;
    const ordinary = chargeAndRequest(wounded, ref, 22);
    assert.equal(ref.get(ordinary).skill.sp.value, 0);
    near(resolveDefense(ordinary, ref.get(ordinary)), defense * 3);
    near(hp(ordinary, ref), maxHp * 1.45 * 0.5);
    const denied = install(wounded, ref, healFree, effectInitial).state;
    near(hp(chargeAndRequest(denied, ref, 31), ref), maxHp * 1.9 * 0.05);
    const charged = chargeAndRequest(wounded, ref, 31);
    near(resolveDefense(charged, ref.get(charged)), defense * 4.15);
    near(hp(charged, ref), maxHp * 1.9 * 0.95);
    near(hp(advanceTo(charged, 601), ref), maxHp * 0.95);
});

test("one ready charge accelerates PLX-Y recovery, only two grant reduced taunt and S2 bind", () => {
    const { state, ref, p } = deployCarnelian(1, { id: "uniequip_003_billro", level: 3 });
    const ready = advanceTo(modify(state, ref, 15, false).state, 7);
    near(resolveRecoverySpeed(ready, ref.get(ready)), 2);
    const enemy = target(ready, [3, 1]);
    const normal = advanceTo(chargeAndRequest(enemy.state, ref, 0), 18);
    assert.ok(isSluggish(normal, enemy.ref) && !isBound(normal, enemy.ref));
    near(resolveTaunt(normal, ref.get(normal)), 0);
    const charged = advanceTo(chargeAndRequest(enemy.state, ref, 25), 18);
    assert.ok(isBound(charged, enemy.ref) && !isSluggish(charged, enemy.ref));
    near(resolveAttackPeriod(ref.get(charged)), 27);
    near(resolveAttack(charged, ref.get(charged)), p.attributes.attack * 1.2);
    near(resolveTaunt(charged, ref.get(charged)), -1);
    const end = finish(charged, ref.get(charged).skill.activation.ref);
    near(resolveTaunt(end, ref.get(end)), 0);
});

test("S3 marks before the hit, ramps on whole seconds, caps at five and clears on end", () => {
    const { state, ref, p } = deployCarnelian(2);
    const enemy = target(state, [4, 2], { vitality: vitality(100000) });
    const first = advanceTo(chargeAndRequest(enemy.state, ref, 51), 11);
    const atk = p.attributes.attack;
    near(hp(first, enemy.ref), 100000 - atk * 1.2);
    const before = advanceTo(first, 30);
    near(resolveAttack(before, ref.get(before)), atk);
    const incremented = advanceTo(before, 31);
    near(resolveAttack(incremented, ref.get(incremented)), atk * 1.14);
    const fifth = advanceTo(first, 251);
    near(hp(fifth, enemy.ref) - hp(advanceTo(fifth, 311), enemy.ref), atk * 2.4 * 2);
    const ended = finish(first, ref.get(first).skill.activation.ref);
    const next = advanceTo(chargeAndRequest(ended, ref, 56), 22);
    near(hp(next, enemy.ref), 100000 - atk * 2.4);
});
