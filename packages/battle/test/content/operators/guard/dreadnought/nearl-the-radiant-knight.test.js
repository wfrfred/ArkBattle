// Contract: [Nearl the Radiant Knight](../../../../../../../docs/content/operators/guard/dreadnought/nearl-the-radiant-knight.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    deployOperator,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/nearl-the-radiant-knight/parameters.js";
import * as nearl from "../../../../../dist/content/operators/guard/dreadnought/nearl-the-radiant-knight/unit.js";
import { tokenId } from "../../../../../dist/content/operators/guard/dreadnought/nearl-the-radiant-knight/summons/blazing-sun/parameters.js";
import { create as createCard } from "../../../../../dist/content/operators/common/card.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as unitHooks from "../../../../../dist/core/battle/unit-hook.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as hp from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { all, remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";

const profile = { elite: 2, level: 90, potential: 6, trust: 100, skillLevel: 10, skillIndex: 1, module: null };
const x3 = { id: "uniequip_002_nearl2", level: 3 };
const y3 = { id: "uniequip_003_nearl2", level: 3 };
const blockable = { volume: 1, restrictions: [] };
const holderDefinition = {
    id: "holder",
    hooks: Hooks.empty(),
    occupancy: { slot: "OCCUPANT" },
    blocker: { capacity: 1, rule: blocker.ground, calculateOffset: blocking.calculateOffset, restrictions: [] },
};

function extraCard(id, profession, groups) {
    return {
        definition: createCard({ cost: 1, redeployTime: 1 }),
        unitDefinition: {
            id,
            hooks: Hooks.empty(),
            profession: { ...profession, extra: [] },
            tags: { groups, filters: [] },
            occupancy: { slot: "OCCUPANT" },
            ownership: {},
            deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: null },
        },
    };
}
function roster(p) {
    const state = battle([], {
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 }, slot: { limit: 1 } },
        initialCards: [
            extraCard("kazimierz", { base: "SPECIALIST", sub: "EXECUTOR" }, ["kazimierz"]),
            extraCard("token", { base: "TOKEN", sub: null }, []),
            { definition: nearl.createCard(p), unitDefinition: nearl.create(p) },
            extraCard("other", { base: "GUARD", sub: "DREADNOUGHT" }, []),
        ],
    });
    const [knight, token, actor, other] = cards.all(state, player(state)).map(cards.ref);
    return { state, knight, token, actor, other };
}
function deploy(state, card, tilePosition) {
    const next = deployUnit(state, { card, tilePosition, direction: "RIGHT", quote: null });
    assert.ok(next.value);
    return next;
}
function hits(state, ref) {
    return state.events.filter((e) => e.type === "DAMAGE" && e.target === ref);
}

test("S2 ignores slots and intervening tokens, snapshots the combo through early withdrawal and Y3 recovery", () => {
    const p = resolve({ ...profile, module: y3 }, tables);
    const { state, knight, token, actor, other } = roster(p);
    const first = deploy(state, knight, [0, 0]);
    const summoned = deploy(retreat(first.state, first.value), token, [0, 0]);
    const enemy = target(summoned.state, [2, 1], { vitality: vitality(50000) });
    const self = deploy(enemy.state, actor, [1, 1]);
    assert.equal(account(self.state).slot.used, 1);
    assert.equal(account(self.state).dp.balance, account(enemy.state).dp.balance - p.attributes.cost);
    assert.equal(hits(self.state, enemy.ref).length, 2);
    near(hits(self.state, enemy.ref)[0].amount, p.attributes.attack * 2.6);
    const stuns = effects
        .forHost(self.state, enemy.ref)
        .filter((e) => e.definition === stun)
        .toArray();
    assert.equal(stuns.length, 1);
    assert.equal(stuns[0].expiration.duration, 120);
    const changed = deploy(retreat(self.state, summoned.value), other, [0, 0]);
    const saved = damage(changed.state, {
        source: null,
        target: self.value,
        nature: "LOSS",
        attackHit: null,
        parameters: parameters(20000, "TRUE"),
    });
    assert.equal(hits(saved.state, enemy.ref).length, 4);
    near(enemy.ref.get(saved.state).vitality.health.hp, 50000 - 4 * p.attributes.attack * 2.6);
    const withdrawn = retreat(saved.state, self.value);
    assert.equal(actor.get(withdrawn).supply.cooldown, p.attributes.redeployTime * 30);
});

test("S2 consumes only successful blocks, preserves death and applies the penalty for one recycle", () => {
    const p = resolve(profile, tables);
    const { state, ref, card } = deployOperator(nearl, p, [1, 1]);
    const request = hp.createRequest({
        source: null,
        target: ref,
        attackHit: null,
        applyWay: "NONE",
        parameters: parameters(100, "TRUE"),
    });
    const allowed = hp.apply(hp.output(hp.formula(state, request, null)), {
        forbidden: new Set(["BLOCKED"]),
        exclude: [],
    });
    assert.equal(allowed.value.application.hpLoss, 100);
    let current = allowed.state;
    for (let i = 0; i < 4; i++) {
        const blocked = hp.deal(current, request);
        assert.equal(blocked.value.received.reason, "BLOCKED");
        current = blocked.state;
    }
    const killed = damage(current, {
        source: null,
        target: ref,
        attackHit: null,
        parameters: parameters(9000, "TRUE"),
    });
    assert.equal(killed.value.killed, true);
    assert.equal(account(killed.state).dp.balance, account(state).dp.balance);
    const cooldown = p.attributes.redeployTime * 30;
    assert.equal(card.get(killed.state).supply.cooldown, cooldown * 1.25);
    assert.equal(cards.supply.resolveCooldown(card.get(killed.state)), cooldown);
    const next = deploy(advanceTo(killed.state, cooldown * 1.25), card, [1, 1]);
    const early = retreat(next.state, next.value);
    assert.equal(card.get(early).supply.cooldown, cooldown);
    assert.equal(card.get(retreat(state, ref)).supply.cooldown, cooldown * 1.25);
});

test("S2 timeout returns deployment points and recycles the card with the non-combo penalty", () => {
    const p = resolve(profile, tables);
    const { state, ref, card } = deployOperator(nearl, p, [1, 1]);
    const ended = advanceUntil(state, (s) => ref.get(s) === undefined, 820);
    assert.equal(ended.events.find((e) => e.type === "UNIT_REMOVED").reason, "RETREAT");
    assert.equal(account(ended).dp.balance, account(state).dp.balance + Math.floor(p.attributes.cost / 2));
    assert.equal(card.get(ended).supply.cooldown, p.attributes.redeployTime * 30 * 1.25);
});

test("S1 activates automatically and keeps attacking two tiles ahead", () => {
    const p = resolve({ ...profile, skillIndex: 0 }, tables);
    const { state, ref } = deployOperator(nearl, p, [1, 1]);
    const enemy = target(state, [3, 1]);
    const charged = skills.modify(enemy.state, ref, 60, false).state;
    const hit = advanceUntil(charged, (s) => hits(s, enemy.ref).length > 0, 60);
    near(hits(hit, enemy.ref)[0].amount, p.attributes.attack * 1.7);
    assert.equal(ref.get(hit).skill.activation.duration.type, "INFINITE");
});

test("S3 ranks tiles by enemy centers and Blazing Sun keeps its primary scale while the combo tracks Nearl", () => {
    const p = resolve({ ...profile, skillIndex: 2, module: x3 }, tables);
    const { state, ref } = deployOperator(nearl, p, [2, 1]);
    const front = target(state, [3, 1]);
    const outside = target(front.state, [3.55, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2), restrictions: [] },
    });
    const side = target(outside.state, [2, 2], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1), restrictions: [] },
    });
    const guard = placeOperator(side.state, holderDefinition, [3, 2]);
    const enemy = target(guard.state, [3, 2], { blockable, vitality: vitality(30000) });
    const weaken = setAttackContribution({
        id: "test/weaken-nearl", group: null, value: [modifier({ finalScaler: 0.5 })],
    });
    let current = blocking.acquire(enemy.state, guard.ref, enemy.ref);
    current = update(
        current,
        side.ref,
        setHook(hp.targetApplied, {
            id: "test/sword-source",
            priority: 0,
            invoke(state, { request }) {
                const sword = at(state.battlefield, [2, 2]).occupant;
                assert.equal(request.source, sword);
                assert.equal(request.killer, sword);
                return { state: update(state, ref, weaken), value: undefined };
            },
        }),
    );
    const active = chargeAndActivate(current, ref, 40);
    const sword = at(active.state.battlefield, [2, 2]).occupant;
    assert.equal(sword.get(active.state).definition.id, tokenId);
    assert.equal(hits(active.state, front.ref).length, 0);
    const blocked = hits(active.state, enemy.ref);
    assert.deepEqual(blocked.map((hit) => hit.damageType), ["TRUE", "TRUE"]);
    const power = p.attributes.attack * 2.4 * 1.1 * 1.15;
    near(blocked[0].amount, power);
    near(blocked[1].amount, power / 2);
    const control = effects.forHost(active.state, enemy.ref).find((e) => e.definition === stun);
    assert.equal(control.source, sword);
    assert.equal(control.expiration.duration, 90);
    assert.equal(sword.get(skills.finish(active.state, active.value)), undefined);
    assert.equal(sword.get(retreat(active.state, ref)), undefined);
});

test("S3 distinguishes third-party and owned blocks at release, even after the sword dies", () => {
    const p = resolve({ ...profile, skillIndex: 2, module: x3 }, tables);
    const { state, ref } = deployOperator(nearl, p, [2, 1]);
    const holder = placeOperator(state, holderDefinition, [4, 1]);
    const enemy = target(holder.state, [3.45, 1], {
        blockable,
        vitality: vitality(50000, { defense: attribute(1000) }),
    });
    const held = blocking.acquire(enemy.state, holder.ref, enemy.ref);
    const zeroAttack = unitHooks.setHook(held, unitHooks.entered, {
        id: "test/zero-sword-attack",
        priority: 0,
        accepts: (_, unit) => unit.definition.id === tokenId,
        invoke(state, sword) {
            const suppress = setAttackContribution({
                id: "test/zero-sword-attack", group: null, value: [modifier({ finalScaler: 0 })],
            });
            return { state: update(state, sword.ref, suppress), value: undefined };
        },
    });
    const active = chargeAndActivate(zeroAttack, ref, 40);
    const sword = at(active.state.battlefield, [3, 1]).occupant;
    const power = p.attributes.attack * 2.4 * 1.15;
    const entry = hits(active.state, enemy.ref);
    assert.equal(entry.length, 1);
    near(entry[0].amount, power * 1.1);
    const first = advanceUntil(active.state, (s) => hits(s, enemy.ref).length > 0, 40);
    assert.equal(hits(first, enemy.ref)[0].damageType, "PHYSICAL");
    near(hits(first, enemy.ref)[0].amount, power - 690);
    const released = remove(first, holder.ref, { reason: "SCRIPT" });
    const second = advanceUntil(released, (s) => hits(s, enemy.ref).length > 0, 60);
    assert.equal(blocking.blockerOf(second, enemy.ref), sword);
    assert.equal(hits(second, enemy.ref)[0].damageType, "TRUE");
    near(hits(second, enemy.ref)[0].amount, power);
    const killed = damage(second, {
        source: null,
        target: sword,
        attackHit: null,
        parameters: parameters(7000, "TRUE"),
    });
    const close = target(killed.state, [2, 1], { blockable });
    const third = advanceUntil(close.state, (s) => hits(s, close.ref).length > 0, 60);
    assert.equal(hits(third, close.ref)[0].damageType, "TRUE");
    assert.equal(
        all(third).some((u) => u.definition.id === tokenId),
        false,
    );
});

test("S3 remains active when no legal tile exists for Blazing Sun", () => {
    const p = resolve({ ...profile, skillIndex: 2 }, tables);
    const { state, ref } = deployOperator(nearl, p, [0, 0], { rows: 1, columns: 1 });
    const active = chargeAndActivate(state, ref, 40);
    assert.equal(active.value.get(active.state).lifecycle, "ACTIVE");
    near(resolveAttack(active.state, ref.get(active.state)), p.attributes.attack * 2.4);
    assert.equal(
        all(active.state).some((u) => u.definition.id === tokenId),
        false,
    );
});
