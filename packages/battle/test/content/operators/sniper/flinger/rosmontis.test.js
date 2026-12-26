// Contract: [Rosmontis](../../../../../../../docs/content/operators/sniper/flinger/rosmontis.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/sniper/flinger/rosmontis/parameters.js";
import * as rosmontis from "../../../../../dist/content/operators/sniper/flinger/rosmontis/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { all, remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

function profile(skillIndex, module = null) {
    return resolve(
        { elite: 2, level: 90, potential: 5, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
}
const bom = { id: "uniequip_002_rosmon", level: 3 };
const hits = (state) => state.events.filter((event) => event.type === "DAMAGE");
const shields = (state) =>
    all(state)
        .filter((unit) => unit.definition.id === tokenId)
        .toArray();
const blockable = { volume: 1, restrictions: [] };

test("S1 applies Arts before the physical primary to each victim, leaving aftershocks physical", () => {
    const config = profile(0, { id: "uniequip_003_rosmon", level: 3 });
    const source = placeOperator(battle(), rosmontis.create(config), [1, 1]);
    const first = target(source.state, [3, 1]);
    const second = target(first.state, [3, 1.4]);
    let state = skills.modify(second.state, source.ref, config.skill.sp.cost.default, false).state;
    state = advanceUntil(state, (current) => hits(current).length, 20);
    for (const victim of [first, second]) {
        const damage = hits(state).filter((event) => event.target === victim.ref);
        assert.deepEqual(
            damage.map((event) => event.damageType),
            ["ARTS", "PHYSICAL"],
        );
        near(damage[0].amount, config.attributes.attack * 1.8);
    }
    state = advanceUntil(state, (current) => hits(current).length, 6);
    assert.deepEqual(
        hits(state).map((event) => event.damageType),
        ["PHYSICAL", "PHYSICAL"],
    );
});

test("stability spends one caster selection until the field has no caster", () => {
    const config = profile(0);
    const caster = {
        side: { value: "ALLY" },
        profession: { base: "CASTER", sub: "CORE_CASTER", extra: [] },
        offense: { attack: attribute(100) },
    };
    const first = target(battle(), [0, 0], caster);
    const second = target(first.state, [0, 1], caster);
    const source = placeOperator(second.state, rosmontis.create(config), [1, 1]);
    const power = (state, host) => resolveAttack(state, host.get(state));
    const [chosen, other] = [first.ref, second.ref].sort(
        (a, b) => power(source.state, b) - power(source.state, a),
    );
    near(power(source.state, chosen), 108);
    let state = remove(source.state, chosen, { reason: "RETREAT" });
    near(power(state, other), 100);
    near(power(state, source.ref), config.attributes.attack * 1.08);
    state = remove(state, other, { reason: "RETREAT" });
    near(power(state, source.ref), config.attributes.attack);
    const fresh = target(state, [0, 1], caster);
    near(power(fresh.state, fresh.ref), 108);
    state = remove(fresh.state, source.ref, { reason: "RETREAT" });
    near(power(state, fresh.ref), 100);
});

test("S2 shells each wait 1.2s at the input point, reroll stun and survive the caster", () => {
    const config = profile(1, bom);
    const source = placeOperator(battle([], { rngState: 9 }), rosmontis.create(config), [1, 1]);
    const input = target(source.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(input.state, source.ref, 100), 1);
    const first = projectiles.all(state).toArray();
    assert.equal(first.length, 1);
    assert.ok(!projectiles.hasSlowable(first[0]) && !projectiles.hasEliminatable(first[0]));
    state = advanceTo(remove(state, input.ref, { reason: "SCRIPT" }), 23);
    assert.equal(projectiles.all(state).toArray().length, 5);
    state = remove(state, source.ref, { reason: "RETREAT" });
    const late = target(advanceTo(state, 36), [4.3, 1]);
    state = advanceTo(late.state, 37);
    assert.equal(hits(state)[0].tick, 36);
    near(hits(state)[0].amount, config.attributes.attack * 1.55);
    assert.ok(isStunned(state, late.ref));
    const newcomer = target(remove(state, late.ref, { reason: "SCRIPT" }), [3, 1]);
    state = newcomer.state;
    for (let i = 0; i < 4; i++) {
        state = advanceUntil(state, (current) => hits(current).length, 6);
        assert.equal(hits(state).length, 1);
        near(hits(state)[0].amount, config.attributes.attack * 1.55 * 0.5);
        assert.equal(isStunned(state, newcomer.ref), i > 0);
    }
});

test("S3 on a single free tile overlaps two blocked centers and only the air primary hits air", () => {
    const source = placeOperator(battle([], { rows: 1, columns: 3 }), rosmontis.create(profile(2)), [0, 0]);
    const ally = target(
        source.state,
        [2, 0],
        {
            side: { value: "ALLY" },
            occupancy: { slot: "OCCUPANT" },
            blocker: {
                rule: blocker.air,
                capacity: 1,
                restrictions: [],
                calculateOffset: blocking.calculateOffset,
            },
        },
        { occupancy: { tile: [2, 0], direction: "RIGHT" } },
    );
    const air = target(ally.state, [2, 0], { blockable, layer: { type: "AIR" } });
    const extra = target(air.state, [0, 0], { blockable });
    const ground = target(extra.state, [1, 0], { blockable });
    const neighbor = target(ground.state, [1.5, 0]);
    let state = chargeAndRequest(neighbor.state, source.ref, 100);
    assert.equal(shields(state).length, 1);
    state = advanceUntil(state, (current) => hits(current).length, 12);
    const count = (host) => hits(state).filter((event) => event.target === host).length;
    assert.equal(blocking.blockerOf(state, extra.ref), source.ref);
    assert.equal(count(air.ref), 1);
    assert.equal(count(neighbor.ref), 2);
    state = advanceUntil(state, (current) => hits(current).length, 6);
    assert.equal(count(air.ref), 0);
    assert.equal(count(neighbor.ref), 2);
    assert.equal(shields(remove(state, source.ref, { reason: "RETREAT" })).length, 0);
});

test("equipment lands on enemies, stuns on appearance and reduces defense only while blocking", () => {
    const config = profile(2, bom);
    const source = deployOperator(rosmontis, config, [1, 1]);
    const victim = target(source.state, [3, 1], {
        blockable,
        vitality: vitality(30000, { defense: attribute(550) }),
    });
    let state = chargeAndRequest(victim.state, source.ref, 100);
    const [shield] = shields(state);
    assert.deepEqual(shield.position, [3, 1]);
    assert.equal(shields(state).length, 2);
    assert.equal(shield.deployable.card.get(source.initial).owner.reference, source.card);
    assert.equal(cards.isInHand(state, shield.deployable.card.get(state)), false);
    assert.ok(forHost(state, shield.ref).some((effect) => effect.definition === healFree));
    state = advanceTo(state, 4);
    assert.equal(isStunned(state, victim.ref), false);
    state = advanceTo(state, 5);
    assert.ok(isStunned(state, victim.ref));
    near(resolveDefense(state, victim.ref.get(state)), 390);
    state = advanceUntil(state, (current) => hits(current).length, 8);
    near(hits(state)[0].amount, config.attributes.attack * 1.75 - (390 - 235));
    state = skills.finish(state, source.ref.get(state).skill.activation.ref);
    assert.equal(shields(state).length, 0);
    near(resolveDefense(state, victim.ref.get(state)), 550);
});

test("S3 still starts without a legal tile", () => {
    const config = profile(2);
    const source = placeOperator(battle([], { rows: 1, columns: 1 }), rosmontis.create(config), [0, 0]);
    const state = chargeAndRequest(source.state, source.ref, 100);
    assert.equal(shields(state).length, 0);
    near(resolveAttack(state, source.ref.get(state)), config.attributes.attack * 1.75);
});
