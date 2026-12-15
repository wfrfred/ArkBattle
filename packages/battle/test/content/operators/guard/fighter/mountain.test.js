// Contract: [Mountain](../../../../../../../docs/content/operators/guard/fighter/mountain.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import {
    deployOperator,
    target,
    chargeAndRequest,
    advanceUntil,
    advanceTo,
    near,
} from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/fighter/mountain/parameters.js";
import * as mountain from "../../../../../dist/content/operators/guard/fighter/mountain/unit.js";
import { queryUnit } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify, request } from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    resolveDefense,
    resolveRecoverySpeed,
} from "../../../../../dist/core/unit/capability/vitality/index.js";
import { isTrembling } from "../../../../../dist/core/effects/abnormal/index.js";

function setup(skillIndex, module = null, rngState = 9) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, module, skillIndex, skillLevel: 10 },
        tables,
    );
    return { ...deployOperator(mountain, p, [2, 1], { rngState }), p };
}

const hits = (state) => state.events.filter((e) => e.type === "DAMAGE");
const nextHit = (state) => advanceUntil(state, (current) => hits(current).length > 0, 60);

test("Mountain S1 shares one heavy punch and its three-second debuff across two targets", () => {
    const { state, ref, p } = setup(0, { id: "uniequip_002_f12yin", level: 3 });
    const first = target(state, [3, 1]);
    const second = target(first.state, [3, 1]);
    const third = target(second.state, [3, 1]);
    const hit = nextHit(modify(third.state, ref, 3, false).state);
    assert.deepEqual(
        hits(hit).map((e) => e.targetUnitId),
        [first.ref.id, second.ref.id],
    );
    for (const e of hits(hit)) near(e.amount, p.attributes.attack * 2.3 * 1.7);
    near(resolveAttack(hit, first.ref.get(hit)), 8.5);
    const expired = advanceTo(remove(hit, ref, { reason: "SCRIPT" }), hit.tick + 90);
    near(resolveAttack(expired, first.ref.get(expired)), 10);
});

test("Mountain S2 pays in both directions and fills the current block budget even at zero", () => {
    const { initial, state, ref, card, p } = setup(1);
    const defense = p.attributes.defense * 1.1;
    near(queryUnit(initial, card, resolveDefense), defense);
    const capacity = (value) =>
        blocker.setCapacityContribution({ id: "test/capacity", group: null, value: [value] });
    const boosted = update(state, ref, capacity({ type: "ADD", value: 1 }));
    let current = chargeAndRequest(boosted, ref, 5);
    near(resolveDefense(current, ref.get(current)), defense * 0.8);
    near(resolveRecoverySpeed(current, ref.get(current)), p.attributes.maxHp * 0.07);
    assert.equal(request(current, ref.get(current).skill.ref).value, false);
    for (let i = 0; i < 4; i++) current = target(current, [2, 1]).state;
    const blocked = target(current, [2.2, 1], { blockable: { volume: 1, restrictions: [] } });
    current = nextHit(acquire(blocked.state, ref, blocked.ref));
    assert.equal(hits(current).length, 3);
    assert.equal(hits(current)[0].targetUnitId, blocked.ref.id);
    current = nextHit(update(current, ref, capacity({ type: "ZERO" })));
    assert.equal(hits(current).length, 1);
    current = chargeAndRequest(current, ref, 5);
    near(resolveDefense(current, ref.get(current)), defense);
    near(resolveRecoverySpeed(current, ref.get(current)), 0);
    assert.deepEqual(ref.get(current).range.tiles, p.range);
});

test("Mountain S3 rolls once and pushes surviving targets only on the second strike", () => {
    const { state, ref, p } = setup(2, null, 115);
    const body = {
        locomotion: {
            speed: attribute(1),
            halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(1),
            restrictions: [],
            body: {
                shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                mass: 1,
                frictionFactor: 0,
            },
        },
    };
    const survivor = target(state, [2, 2], body, { locomotion: { mode: "WALK" } });
    const weak = target(
        survivor.state,
        [3, 1],
        { ...body, vitality: vitality(1) },
        { locomotion: { mode: "WALK" } },
    );
    const first = nextHit(chargeAndRequest(weak.state, ref, 40));
    assert.equal(weak.ref.get(first), undefined);
    assert.equal(survivor.ref.get(first).shiftable.unbalance, null);
    const second = nextHit(first);
    assert.equal(hits(second).length, 1);
    for (const s of [first, second])
        near(
            hits(s).find((e) => e.targetUnitId === survivor.ref.id).amount,
            p.attributes.attack * 2 * 1.6,
        );
    const [x, y] = survivor.ref.get(second).shiftable.unbalance.velocity;
    assert.equal(x, 0);
    assert.ok(y > 0);
});

test("Mountain X3 keeps a mid-round dodge for the following attack", () => {
    const { state, ref } = setup(0, { id: "uniequip_003_f12yin", level: 3 }, 13);
    const enemy = target(state, [3, 1]);
    const started = step(enemy.state, []);
    const dodged = damage(started, {
        source: enemy.ref,
        target: ref,
        attackHit: null,
        applyWay: "MELEE",
        parameters: parameters(500),
    });
    assert.equal(dodged.value.received.reason, "MISS");
    const first = nextHit(dodged.state);
    assert.equal(isTrembling(first, enemy.ref), false);
    const second = nextHit(first);
    assert.equal(isTrembling(second, enemy.ref), true);
});
