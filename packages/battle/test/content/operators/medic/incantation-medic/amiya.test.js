// Contract: [阿米娅（医疗）](../../../../../../../docs/content/operators/medic/incantation-medic/amiya.md)
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionCapability } from "../../../../helpers/actions.js";
import { vitality } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { redeployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { damageBlockOnce, healFree } from "../../../../../dist/core/effects/protection/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import {
    resolveMaxHp,
    resolveRecoverySpeed,
} from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolve } from "../../../../../dist/content/operators/medic/incantation-medic/amiya/parameters.js";
import * as unit from "../../../../../dist/content/operators/medic/incantation-medic/amiya/unit.js";

function medic(skillIndex, module = null) {
    const p = resolve(
        {
            elite: 2,
            level: 80,
            potential: 6,
            trust: 100,
            skillIndex,
            skillLevel: 10,
            module,
        },
        tables,
    );

    return { ...deployOperator(unit, p, [2, 1]), attack: p.attributes.attack };
}

function patient(state, position, loss, maxHp = 10000) {
    const friend = target(state, position, { side: { value: "ALLY" }, vitality: vitality(maxHp) });
    const injured = applyAdjustment(friend.state, {
        source: null,
        killer: null,
        target: friend.ref,
        delta: -loss,
    });

    return { state: injured.state, ref: friend.ref };
}

const heals = (state) => state.events.filter((event) => event.type === "HEAL");

test("Empathy heals nearby allies before the trait reselects and still heals on a blocked shot", () => {
    const host = medic(0);
    const close = patient(host.state, [3, 1], 4000);
    const distant = patient(close.state, [5, 1], 3950);
    const enemy = target(distant.state, [4, 1]);
    const cast = chargeAndRequest(enemy.state, host.ref, 70);
    const firstShot = (state) => advanceUntil(state, (s) => heals(s).length > 0, 40);
    const received = heals(firstShot(cast));
    assert.deepEqual(
        received.map((event) => event.targetUnitId),
        [close.ref.id, distant.ref.id],
    );
    near(received[0].amount, host.attack * 0.25);
    near(received[1].amount, host.attack * 0.5);

    const shielded = install(cast, enemy.ref, damageBlockOnce(), effectInitial);
    assert.deepEqual(
        heals(firstShot(shielded.state)).map((event) => event.targetUnitId),
        [close.ref.id],
    );
});

test("Vision caps the opening bonus at five but heals per hit, then strikes two for true damage", () => {
    const host = medic(1);
    const ally = patient(host.state, [3, 1], 25000, 30000);
    const first = target(ally.state, [4, 1], { action: actionCapability() });
    let state = first.state;
    for (let i = 1; i < 6; i++) state = target(state, [4, 1]).state;
    state = advanceTo(chargeAndRequest(state, host.ref, 20), 1);
    const boosted = host.attack * 2.5;
    near(resolveAttack(state, host.ref.get(state)), boosted);

    const opening = advanceUntil(state, (s) => heals(s).length > 0, 40);
    assert.equal(heals(opening)[0].tick, 33);
    assert.deepEqual(
        heals(opening).map((event) => event.amount),
        Array(6).fill(boosted),
    );
    assert.equal(resolveSpeed(first.ref.get(opening)), 40);

    const after = advanceUntil(opening, (s) => heals(s).length > 0, 60);
    const hits = after.events.filter((event) => event.type === "DAMAGE");
    assert.deepEqual(
        hits.map((event) => [event.damageType, event.amount]),
        [
            ["TRUE", boosted],
            ["TRUE", boosted],
        ],
    );
    assert.equal(heals(after).length, 2);
    const ended = advanceTo(after, 961);
    near(resolveAttack(ended, host.ref.get(ended)), host.attack);
});

test("Vision spends its only use even when an empty cast is cancelled during payment", () => {
    const host = medic(1);
    const interrupted = update(
        host.state,
        host.ref,
        setHook(skills.spPaid, {
            id: "cancel-on-payment",
            priority: 0,
            invoke(state) {
                const active = host.ref.get(state).skill.activation;
                return { state: skills.cancel(state, active.ref), value: undefined };
            },
        }),
    );
    const cast = chargeAndRequest(interrupted, host.ref, 20);
    const next = redeployUnit(retreat(cast, host.ref), {
        card: host.card,
        tilePosition: [2, 1],
        direction: "RIGHT",
        quote: null,
    });
    const state = skills.modify(next.state, next.value, 20, true).state;
    assert.equal(skills.request(state, next.value.get(state).skill.ref).value, false);
});

test("Sincere Wishes grants global max HP and regenerates even unhealable late entrants during skills", () => {
    const host = medic(1, { id: "uniequip_002_amiya3", level: 3 });
    const cast = chargeAndRequest(host.state, host.ref, 20);
    const ally = patient(cast, [7, 1], 2000);
    const state = install(ally.state, ally.ref, healFree, effectInitial).state;
    const unit = ally.ref.get(state);
    near(resolveMaxHp(unit.definition.vitality, unit.vitality), 11000);
    near(resolveRecoverySpeed(state, unit), 385);

    const ended = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(resolveRecoverySpeed(ended, ally.ref.get(ended)), 0);
});
