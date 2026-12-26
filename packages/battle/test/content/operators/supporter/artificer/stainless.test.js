// Contract: [白铁](../../../../../../../docs/content/operators/supporter/artificer/stainless.md).
import { player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as stainless from "../../../../../dist/content/operators/supporter/artificer/stainless/parameters.js";
import * as unit from "../../../../../dist/content/operators/supporter/artificer/stainless/unit.js";
import { resolve as roberta } from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import { create as createRoberta } from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import { resolve as irene } from "../../../../../dist/content/operators/guard/swordmaster/irene/parameters.js";
import { create as createIrene } from "../../../../../dist/content/operators/guard/swordmaster/irene/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { blockSpRecovery } from "../../../../../dist/core/effects/abnormal/index.js";
import { allyUntargetable, invisible } from "../../../../../dist/core/effects/visibility.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { base, deploy, setup as deployOwner } from "./scenario.js";

const x = { id: "uniequip_002_ironmn", level: 3 };
const y = { id: "uniequip_003_ironmn", level: 3 };
const initial = {
    source: null,
    scopes: [],
    enabled: true,
    durable: false,
    resistable: false,
    expiration: { type: "INFINITE" },
};

function setup(skillIndex, module = null, tile = [1, 1], overrides = {}) {
    return deployOwner(stainless, unit, { skillIndex, module, ...overrides }, tile);
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const sp = (state, ref) => ref.get(state).skill.sp.value;
const hit = (state, source, target, attackHit = null) =>
    damage(state, {
        source,
        target,
        attackHit,
        parameters: parameters(500),
    });

test("The unlocked skill supplies just its own card and clamps the elite-one grant", () => {
    const { state, deviceCard } = setup(1, null, [0, 0], { elite: 1, skillLevel: 7 });
    assert.deepEqual(
        Array.from(cards.all(state, player(state)), (c) => c.unitDefinition.id),
        [stainless.operatorId, "token_10027_ironmn_pile2"],
    );
    assert.equal(deviceCard.get(state).supply.stock, 2);
    assert.equal(deviceCard.get(state).definition.supply.activeLimit, 2);
});

test("S1 boosts both existing and newly deployed platforms without scaling CRA-Y speed", () => {
    const { state, owner, deviceCard, p } = setup(0, y);
    const first = deploy(state, deviceCard, [0, 1]);
    near(resolveAttack(first.state, owner.get(first.state)), p.attributes.attack * 1.12);
    let current = chargeAndRequest(first.state, owner, 45);
    assert.equal(deviceCard.get(current).supply.stock, 3);
    assert.equal(deviceCard.get(current).supply.cooldown, 150);
    near(resolveAttack(current, owner.get(current)), p.attributes.attack * 1.48);
    const second = deploy(advanceTo(current, 150), deviceCard, [1, 0], "UP");
    current = second.state;
    near(resolveAttack(current, owner.get(current)), p.attributes.attack * 1.96);
    assert.equal(resolveSpeed(owner.get(current)), p.attributes.attackSpeed + 12);
    const enemy = target(current, [2, 1]);
    current = advanceTo(enemy.state, 164);
    near(hp(current, enemy.ref), 10000 - p.attributes.attack * 1.96 * 2);
    current = advanceTo(current, 601);
    assert.equal(first.value.get(current), undefined);
    assert.equal(second.value.get(current), undefined);
    near(resolveAttack(current, owner.get(current)), p.attributes.attack);
});

test("CRA-X gives the extra initial device, shares one SP bonus and recycles only nearby devices", () => {
    const { state, owner, deviceCard } = setup(0, x);
    assert.equal(deviceCard.get(state).supply.stock, 4);
    const far = deploy(state, deviceCard, [5, 1]);
    let current = remove(far.state, far.value, { reason: "RETREAT" });
    assert.equal(deviceCard.get(current).supply.stock, 3);
    const first = deploy(advanceTo(current, 300), deviceCard, [0, 1]);
    const second = deploy(advanceTo(first.state, 600), deviceCard, [1, 0]);
    near(resolveRecoverySpeed(second.state, owner.get(second.state)), 1.2);
    current = remove(second.state, first.value, { reason: "RETREAT" });
    assert.equal(deviceCard.get(current).supply.stock, 2);
    near(resolveRecoverySpeed(current, owner.get(current)), 1.2);
    current = chargeAndRequest(current, owner, 45);
    current = advanceTo(current, 1201);
    assert.equal(deviceCard.get(current).supply.stock, 4);
    near(resolveRecoverySpeed(current, owner.get(current)), 1);
});

test("S2 loss is autonomous, each mode waits a full SP period and a denied pulse is lost", () => {
    const { state, owner, deviceCard } = setup(1, null, [0, 0]);
    const supply = deploy(state, deviceCard, [2, 1]);
    const empty = advanceTo(supply.state, 31);
    assert.equal(hp(empty, supply.value), 1992);
    const ally = placeOperator(empty, createIrene(irene(base, tables)), [3, 1]);
    const before = sp(ally.state, ally.ref);
    let current = advanceTo(ally.state, 136);
    assert.equal(sp(current, ally.ref), before);
    current = advanceTo(current, 137);
    assert.equal(sp(current, ally.ref), before + 1);
    current = chargeAndRequest(current, owner, 55);
    assert.equal(deviceCard.get(current).supply.stock, 2);
    const blocked = effects.install(current, ally.ref, blockSpRecovery, initial);
    const health = hp(current, supply.value);
    current = advanceTo(blocked.state, 198);
    assert.equal(hp(current, supply.value), health - 32);
    current = effects.remove(current, blocked.value);
    current = advanceTo(current, 257);
    assert.equal(sp(current, ally.ref), before + 1);
    current = advanceTo(current, 258);
    assert.equal(sp(current, ally.ref), before + 2);
    current = advanceTo(current, 1038);
    assert.equal(deviceCard.get(current).supply.stock, 3);
});

test("S2 uses block capacity for the enhanced melee volley", () => {
    const { state, owner, p } = setup(1);
    const first = target(state, [2, 1]);
    const second = target(first.state, [2, 1]);
    const third = target(second.state, [2, 1]);
    const active = chargeAndRequest(advanceTo(third.state, 8), owner, 50);
    near(resolveDefense(active, owner.get(active)), p.attributes.defense * 1.6);
    const current = advanceTo(active, 23);
    for (const enemy of [first, second])
        near(hp(current, enemy.ref), 10000 - p.attributes.attack * 1.6);
    assert.equal(hp(current, third.ref), 10000);
});

test("Two prototypes stack rear mitigation and speed while the owner can attack the front one", () => {
    const { state, owner, deviceCard, p } = setup(2, y);
    const first = deploy(state, deviceCard, [2, 1]);
    const second = deploy(advanceTo(first.state, 300), deviceCard, [1, 2], "UP");
    const current = second.state;
    assert.equal(sp(current, first.value), 5);
    assert.equal(hp(current, first.value), 6000);
    assert.equal(resolveSpeed(owner.get(current)), p.attributes.attackSpeed + 12);
    const defense = resolveDefense(current, owner.get(current));
    const after = damage(current, {
        source: null,
        target: owner,
        attackHit: null,
        parameters: parameters(defense + 100),
    });
    near(hp(current, owner) - hp(after.state, owner), 64);
});

test("A different artificer repairs after cancellation, while failed hits give no HIT SP", () => {
    const { state, deviceCard } = setup(2, null, [0, 0]);
    const other = placeOperator(state, createRoberta(roberta(base, tables)), [1, 1]);
    const cannon = deploy(other.state, deviceCard, [2, 1]);
    const enemy = target(cannon.state, [4, 1]);
    let current = advanceUntil(enemy.state, (s) => hp(s, cannon.value) < 6000, 220);
    assert.equal(sp(current, cannon.value), 0);
    assert.equal(hp(current, cannon.value), 5850);
    current = advanceTo(current, current.tick + 11);
    const failed = hit(current, other.ref, cannon.value, "HIT_FAILED");
    assert.equal(failed.value.received.reason, "HIT_FAILED");
    assert.equal(sp(failed.state, cannon.value), 0);
    assert.equal(hp(failed.state, cannon.value), 5910);
    const repaired = hit(failed.state, other.ref, cannon.value);
    assert.equal(repaired.value.received.reason, "UNHURTABLE");
    assert.equal(sp(repaired.state, cannon.value), 1);
    assert.equal(hp(repaired.state, cannon.value), 5970);
});

test("The enemy DEFAULT prototype holds full SP for a visible target and both impacts borrow live host ATK", () => {
    const { state, deviceCard, owner, p } = setup(2, null, [0, 1]);
    const cannon = deploy(state, deviceCard, [2, 1]);
    const hidden = target(cannon.state, [3, 1]);
    let current = effects.install(hidden.state, hidden.ref, invisible, initial).state;
    const gun = cannon.value.get(current);
    assert.equal(gun.side.value, "ENEMY");
    assert.equal(gun.targetable.category, "DEFAULT");
    assert.equal(allowsRestrictions(current, hidden.ref.get(current))(gun), false);
    for (let i = 0; i < 5; i++) current = hit(current, owner, cannon.value).state;
    current = advanceTo(current, 5);
    assert.equal(sp(current, cannon.value), 5);
    const primary = target(current, [5, 1], {
        vitality: vitality(10000, { defense: attribute(300) }),
    });
    const secondary = target(primary.state, [5, 2], {
        vitality: vitality(10000, { defense: attribute(100) }),
        layer: { type: "AIR" },
    });
    current = effects.install(secondary.state, primary.ref, allyUntargetable, initial).state;
    for (const ref of [primary.ref, secondary.ref]) {
        current = update(
            current,
            ref,
            setHook(targetApplied, {
                id: "check-cannon",
                priority: 0,
                invoke(state, { request }) {
                    assert.equal(request.source, cannon.value);
                    assert.equal(request.applyWay, "RANGED");
                    return { state, value: undefined };
                },
            }),
        );
    }
    current = advanceTo(current, 9);
    assert.equal(sp(current, cannon.value), 0);
    current = chargeAndRequest(current, owner, 35);
    assert.equal(deviceCard.get(current).supply.stock, 3);
    assert.equal(deviceCard.get(current).supply.cooldown, 591);
    assert.equal(resolveSpeed(owner.get(current)), p.attributes.attackSpeed + 55);
    current = advanceTo(current, 18);
    const power = p.attributes.attack * 1.55;
    near(hp(current, primary.ref), 10000 - (power * 3 - 300));
    near(hp(current, secondary.ref), 10000 - (power * 1.5 - 100));
    assert.equal(hp(current, hidden.ref), 10000);
    assert.equal(cannon.value.get(remove(current, owner, { reason: "RETREAT" })), undefined);
});

test("Platforms distinguish a deployed owner from a standalone owner of the same type", () => {
    const { state, owner, ownerCard, deviceCard, p } = setup(0);
    const other = placeOperator(state, ownerCard.get(state).unitDefinition, [5, 1]);
    const otherCard = cards.all(other.state, player(other.state)).find(
        card => card.owner?.type === "UNIT" && card.owner.reference === other.ref,
    );
    const first = deploy(other.state, deviceCard, [0, 1]);
    const second = deploy(first.state, otherCard.ref, [4, 1]);
    const active = chargeAndRequest(second.state, owner, 45);
    near(resolveAttack(active, owner.get(active)), p.attributes.attack * 1.48);
    near(resolveAttack(active, other.ref.get(active)), p.attributes.attack * 1.12);
    const ended = advanceTo(active, 601);
    assert.equal(first.value.get(ended), undefined);
    assert.equal(second.value.get(ended).lifecycle, "ACTIVE");
});
