// Contract: [Dusk](../../../../../../../docs/content/operators/caster/splash-caster/dusk.md).
import { player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { healing } from "../../../../../dist/core/battle/targeting/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { all, ref, remove } from "../../../../../dist/core/unit/index.js";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/caster/splash-caster/dusk/parameters.js";
import * as dusk from "../../../../../dist/content/operators/caster/splash-caster/dusk/unit.js";
import { vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const y = { id: "uniequip_003_dusk", level: 3 };

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 200, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...deployOperator(dusk, p, [2, 1]), p };
}

const tokens = (state) =>
    all(state)
        .filter((unit) => unit.definition.id === tokenId)
        .toArray();
const hits = (state) => state.events.filter((event) => event.type === "DAMAGE");
const impact = (state) => advanceUntil(state, (current) => hits(current).length > 0, 100);
const wound = (state, target, amount) =>
    damage(state, { attackHit: null, source: null, target, parameters: parameters(amount, "TRUE") })
        .state;

test("Dusk S1 refunds a lost lock and spends the saved charge on a wider primary-first splash", () => {
    const caster = setup(0);
    const charged = skills.modify(caster.state, caster.ref, caster.p.skill.sp.cost.default, false).state;
    const lost = target(charged, [3, 1]);
    const started = advanceTo(lost.state, 1);
    assert.equal(caster.ref.get(started).skill.sp.value, 0);
    const empty = remove(started, lost.ref, { reason: "EXIT" });
    const ready = advanceUntil(
        empty,
        (state) => caster.ref.get(state).skill.activation === null,
        45,
    );
    assert.ok(caster.ref.get(ready).skill.sp.value >= caster.p.skill.sp.cost.default);
    assert.equal(tokens(ready).length, 0);
    const outer = target(ready, [5.5, 1]);
    const main = target(outer.state, [4, 1]);
    const state = impact(main.state);
    assert.deepEqual(
        hits(state).map((e) => e.target),
        [main.ref, outer.ref],
    );
    near(hits(state)[0].amount, caster.p.attributes.attack * 2.5);
    assert.deepEqual(
        tokens(state).map((unit) => unit.position),
        [[4, 1]],
    );
});

test("Finishing Touch is spent even on an occupied tile", () => {
    const caster = setup(1);
    const first = target(caster.state, [2, 1]);
    const state = impact(first.state);
    assert.equal(tokens(state).length, 0);
    const next = target(remove(state, first.ref, { reason: "EXIT" }), [3, 1]);
    assert.equal(tokens(impact(next.state)).length, 0);
});

test("Dusk S2 hits each eligible unit once, amplifies strictly below half and summons only once", () => {
    const caster = setup(1);
    const half = target(caster.state, [5, 2]);
    const below = target(half.state, [5, 1], { layer: { type: "AIR" } });
    const outside = target(below.state, [6, 1]);
    const injured = wound(wound(outside.state, half.ref, 5000), below.ref, 5001);
    const state = impact(chargeAndRequest(injured, caster.ref, caster.p.skill.sp.cost.default));
    assert.equal(hits(state).length, 2);
    const power = caster.p.attributes.attack * 1.55;
    near(hits(state).find((e) => e.target === half.ref).amount, power);
    near(hits(state).find((e) => e.target === below.ref).amount, power * 1.3);
    assert.deepEqual(
        tokens(state).map((unit) => unit.position),
        [[5, 2]],
    );
});

test("Y finds two sites in facing order, both Freelings return SP and follow the owner off field", () => {
    const caster = setup(2, y);
    const enemy = target(caster.state, [2, 1], { vitality: vitality(1) });
    const state = impact(enemy.state);
    assert.deepEqual(
        tokens(state).map((unit) => unit.position),
        [
            [3, 1],
            [1, 1],
        ],
    );
    const card = cards.all(caster.initial, player(caster.initial)).find((member) => member.unitDefinition.id === tokenId);
    assert.equal(card.owner.reference, caster.card);
    assert.ok(tokens(state).every((unit) => unit.deployable.card === card.ref));
    assert.equal(cards.isInHand(state, card.ref.get(state)), false);
    const before = advanceTo(state, state.tick + 43);
    const after = advanceTo(before, before.tick + 2);
    assert.equal(caster.ref.get(after).skill.sp.value - caster.ref.get(before).skill.sp.value, 2);
    assert.equal(tokens(remove(after, caster.ref, { reason: "RETREAT" })).length, 0);
});

test("Dusk and Freeling kills build one deployment's Mastery", () => {
    const caster = setup(1);
    const enemy = target(caster.state, [3, 1], { vitality: vitality(1) });
    const first = impact(enemy.state);
    const base = caster.p.attributes.attack;
    near(resolveAttack(first, caster.ref.get(first)), base * 1.02);
    const second = target(first, [3, 1], { vitality: vitality(1) });
    const result = impact(second.state);
    assert.equal(second.ref.get(result), undefined);
    near(resolveAttack(result, caster.ref.get(result)), base * 1.04);
});

test("S3 favors the unblocked target and paints only its tile", () => {
    const caster = setup(2);
    const held = target(caster.state, [3, 1], { blockable: { volume: 1, restrictions: [] } });
    const first = impact(held.state);
    const free = target(advanceTo(first, first.tick + 2), [4, 1]);
    assert.ok(held.ref.get(free.state).blockable.relation);
    const active = chargeAndRequest(free.state, caster.ref, caster.p.skill.sp.cost.default);
    const state = advanceUntil(active, (current) => tokens(current).length === 2, 45);
    assert.deepEqual(
        tokens(state).map((unit) => unit.position),
        [
            [3, 1],
            [4, 1],
        ],
    );
    assert.deepEqual(
        hits(state).map((e) => e.target),
        [free.ref, held.ref],
    );
});

test("Ordinary S3 heals a Freeling in place, preserving its block and SP phase past the original deadline", () => {
    const caster = setup(2, y);
    const enemy = target(caster.state, [3, 1], {
        vitality: vitality(100000),
        blockable: { volume: 1, restrictions: [] },
    });
    const first = impact(enemy.state);
    const [main, other] = tokens(first).map(ref);
    const aged = advanceTo(first, first.tick + 700);
    const wounded = wound(aged, main, 500);
    assert.equal(healing(caster.ref.get(wounded))(wounded)(main.get(wounded)), false);
    const activation = chargeAndRequest(wounded, caster.ref, 100);
    const healed = advanceUntil(
        activation,
        (state) =>
            state.events.some(
                (e) => e.type === "HEAL" && e.target === main && e.amount === 500,
            ),
        45,
    );
    assert.equal(main.get(healed).vitality.health.hp, 2397);
    assert.equal(enemy.ref.get(healed).blockable.relation.blocker, main);
    const end = skills.finish(healed, skills.ref(caster.ref.get(healed).skill.activation));
    const before = advanceTo(end, first.tick + 764);
    assert.equal(other.get(before), undefined);
    assert.ok(main.get(before));
    const after = advanceTo(before, before.tick + 1);
    assert.equal(caster.ref.get(after).skill.sp.value - caster.ref.get(before).skill.sp.value, 1);
});
