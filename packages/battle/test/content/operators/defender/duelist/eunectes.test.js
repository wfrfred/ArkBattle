// Contract: [森蚺](../../../../../../../docs/content/operators/defender/duelist/eunectes.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../../dist/core/effect/index.js";
import {
    doze,
    hasImmunity,
    isStunned,
    stunImmunity,
} from "../../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolve } from "../../../../../dist/content/operators/defender/duelist/eunectes/parameters.js";
import * as eunectes from "../../../../../dist/content/operators/defender/duelist/eunectes/unit.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, chargeAndRequest, deployOperator, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { enemy } from "./scenario.js";

function setup(skillIndex, module = null) {
    const parameters = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...deployOperator(eunectes, parameters, [2, 1]), parameters };
}

test("Bravery switches from formula power to shelter at exactly half HP without changing S1 stats", () => {
    const { state, ref: host, parameters } = setup(0);
    const victim = enemy(advanceTo(state, 1));
    function hit(battle, source, target, type, power) {
        const request = damage.createRequest({
            source,
            target,
            attackHit: null,
            applyWay: "MELEE",
            parameters: { type, attack: { power } },
        });
        return damage.deal(battle, request).value.received.amount;
    }
    near(resolveAttack(victim.state, host.get(victim.state)), parameters.attributes.attack * 1.25);
    near(hit(victim.state, host, victim.ref, "PHYSICAL", 1000), 1150);
    const wounded = applyAdjustment(victim.state, {
        source: null,
        killer: null,
        target: host,
        delta: -host.get(state).vitality.health.hp / 2,
    }).state;
    const low = advanceTo(wounded, 2);
    near(resolveDefense(low, host.get(low)), parameters.attributes.defense * 1.25);
    near(hit(low, host, victim.ref, "PHYSICAL", 1000), 1000);
    near(hit(low, victim.ref, host, "ARTS", 100), 80);
    near(hit(low, victim.ref, host, "TRUE", 100), 100);
});

test("Eunectes S2 stuns current and newly blocked targets only for the lifetime of each relation", () => {
    const { state, ref: host, parameters } = setup(1);
    const victim = enemy(state);
    let current = blocking.acquire(victim.state, host, victim.ref);
    current = chargeAndRequest(current, host, parameters.skill.sp.cost.default);
    assert.ok(isStunned(current, victim.ref));
    current = blocking.release(current, blocking.relations(current, victim.ref));
    assert.equal(isStunned(current, victim.ref), false);
    current = blocking.acquire(current, host, victim.ref);
    assert.ok(isStunned(current, victim.ref));
    current = advanceTo(current, current.tick + 18 * 30 + 1);
    assert.equal(isStunned(current, victim.ref), false);
});

test("Eunectes S3 grants stats and regeneration during transformation, then only the timed mode and final stun", () => {
    const { state, ref: host, parameters } = setup(2, { id: "uniequip_002_zumama", level: 3 });
    const capacity = (battle) =>
        blocker.resolveCapacity(host.get(battle).definition.blocker, host.get(battle).blocker);
    near(skills.resolveRecoverySpeed(state, host.get(state)), 1.55);
    const wounded = applyAdjustment(state, {
        source: null,
        killer: null,
        target: host,
        delta: -1200,
    }).state;
    let current = chargeAndRequest(wounded, host, parameters.skill.sp.cost.default);
    const transformedAt = current.tick + 45;
    const finishedAt = transformedAt + 35 * 30;
    assert.equal(capacity(current), 3);
    current = advanceTo(current, transformedAt);
    assert.ok(hasImmunity(current, host, stunImmunity));
    assert.ok(host.get(current).vitality.health.hp > host.get(wounded).vitality.health.hp);
    current = advanceTo(current, transformedAt + 1);
    assert.equal(hasImmunity(current, host, stunImmunity), false);
    current = advanceTo(current, finishedAt);
    assert.equal(capacity(current), 3);
    current = advanceTo(current, finishedAt + 1);
    assert.equal(capacity(current), 1);
    assert.ok(isStunned(current, host));
    assert.equal(isStunned(advanceTo(current, finishedAt + 5 * 30 + 1), host), false);

    const dozing = install(state, host, doze, { ...effectInitial, expiration: duration(10) }).state;
    const skipped = chargeAndRequest(dozing, host, parameters.skill.sp.cost.default);
    assert.equal(capacity(skipped), 3);
    assert.equal(hasImmunity(skipped, host, stunImmunity), false);
    const last = advanceTo(skipped, skipped.tick + 35 * 30);
    assert.equal(capacity(last), 3);
    assert.ok(isStunned(advanceTo(last, last.tick + 1), host));
});

test("RA-α permits external SP in ordinary battles without granting mode-only recovery", () => {
    const { state, ref: host } = setup(1, { id: "uniequip_004_zumama", level: 3 });
    const recovered = skills.recover(state, host, "EXTERNAL", 1).state;
    assert.equal(host.get(recovered).skill.sp.value, host.get(state).skill.sp.value + 1);
    near(skills.resolveRecoveryMultiplier(recovered, host.get(recovered)), 0);
    const victim = enemy(recovered);
    const blocked = blocking.acquire(victim.state, host, victim.ref);
    near(skills.resolveRecoverySpeed(blocked, host.get(blocked)), 1.2);
});
