// Contract: [Mon3tr](../../../../../../../docs/content/operators/medic/chain-medic/mon3tr.md).
import { account, battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get } from "../../../../../dist/core/battlefield/map/map.js";
import { canRedeploy, redeploy, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as healing from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import {
    canRetreat,
    resolvePlacement,
} from "../../../../../dist/core/unit/capability/deployable/index.js";
import { isInvincible, isUndead } from "../../../../../dist/core/effects/protection/index.js";
import { isAllyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { all } from "../../../../../dist/core/projectile/index.js";
import {
    normalTargets,
    isHealFree,
} from "../../../../../dist/content/operators/medic/chain-medic/targeting.js";
import { actionAttributes } from "../../../../../dist/content/common/capabilities.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { tables } from "../../../../helpers/tables.js";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/medic/chain-medic/mon3tr/parameters.js";
import * as mod from "../../../../../dist/content/operators/medic/chain-medic/mon3tr/unit.js";
import {
    deployOperator,
    placeOperator,
    target,
    chargeAndRequest,
    advanceTo,
    advanceUntil,
    near,
} from "../../../../helpers/scenario.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import {
    resolveSpeed,
    resolveBaseInterval,
} from "../../../../../dist/core/unit/capability/action/index.js";
import { hpRatio } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { remove } from "../../../../../dist/core/unit/index.js";
const origin = [1, 1],
    landing = [3, 1];
const config = {
    elite: 2,
    level: 90,
    potential: 6,
    trust: 100,
    skillLevel: 10,
    module: { id: "uniequip_002_monstr", level: 3 },
};
function setup(skillIndex) {
    const p = resolve({ ...config, skillIndex }, tables);
    const host = deployOperator(mod, p, origin, { columns: 9 });
    const tokenCard = cards.all(host.state, player(host.state)).find((card) => card.unitDefinition.id === tokenId).ref;
    return { ...host, p, tokenCard };
}
function summon(state, card, tilePosition = landing) {
    return deployUnit(state, { card, tilePosition, direction: null, quote: null });
}
function hit(state, target, amount) {
    return damage(state, {
        target,
        source: null,
        attackHit: null,
        parameters: parameters(amount, "TRUE"),
    }).state;
}
const heals = (state) => state.events.filter((e) => e.type === "HEAL");

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const ally = (state, position, overrides = {}) =>
    target(state, position, { side: { value: "ALLY" }, ...overrides });

test("Reconstruction uses the owner's range and a paused zero-slot card, loses HP and grants a removable aura", () => {
    const { state, tokenCard, ref, p } = setup(0);
    assert.equal(summon(state, tokenCard, [4, 1]).value, null);
    const token = summon(state, tokenCard, [2, 1]);
    assert.equal(canRedeploy(token.state, token.value, landing, null, "EXTERNAL"), true);
    assert.equal(canRedeploy(token.state, token.value, [4, 1], null, "EXTERNAL"), false);
    const next = advanceTo(token.state, 34);
    assert.equal(account(state).dp.balance - account(next).dp.balance, 3);
    assert.equal(account(state).slot.used, account(next).slot.used);
    assert.equal(tokenCard.get(next).supply.cooldown, 450);
    assert.equal(hp(next, token.value), 5433 - 16);
    near(resolveAttack(next, ref.get(next)), p.attributes.attack * 1.3);
    assert.equal(isHealFree(next, token.value), true);
    assert.deepEqual(normalTargets(next, ref.get(next)), []);
    const after = advanceTo(retreat(next, token.value), 35);
    assert.equal(account(after).dp.balance, account(next).dp.balance);
    assert.equal(tokenCard.get(after).supply.cooldown, 449);
    assert.equal(tokenCard.get(after).supply.stock, 1);
    near(resolveAttack(after, ref.get(after)), p.attributes.attack);
    const recalled = retreat(next, ref);
    assert.equal(token.value.get(recalled), undefined);
    assert.equal(cards.isListed(recalled, tokenCard.get(recalled)), false);
});

test("X3 holds two jumps after the free reconstruction, S1 pays for four recipients on the same attack clock", () => {
    const { state, tokenCard, ref, p } = setup(0);
    const token = summon(state, tokenCard);
    let ready = hit(token.state, token.value, 3000);
    const allies = [];
    for (let n = 0; n < 5; n++) {
        const unit = ally(ready, [4 + n, 1]);
        allies.push(unit.ref);
        ready = hit(unit.state, unit.ref, 4500);
    }
    const first = advanceUntil(ready, (s) => heals(s).length, 30);
    assert.equal(ref.get(first).skill.sp.value, 1);
    assert.deepEqual(
        heals(first).map((e) => e.target),
        [token.value, ...allies.slice(0, 3)],
    );
    [1, 1, 1, 0.85].forEach((scale, i) =>
        near(heals(first)[i].amount, p.attributes.attack * scale),
    );
    const charged = skills.modify(ready, ref, p.skill.sp.cost.default, true).state;
    const enhanced = advanceUntil(charged, (s) => heals(s).length, 30);
    assert.equal(ref.get(enhanced).skill.sp.value, 0);
    assert.deepEqual(
        heals(enhanced).map((e) => e.target),
        [token.value, ...allies.slice(0, 4)],
    );
    near(heals(enhanced)[4].amount, 2 * p.attributes.attack * 0.85 ** 2);
});

test("Overload prefers a full reconstruction and launches one independent chain there 18 ticks after impact", () => {
    const { state, ref, p, tokenCard } = setup(1);
    const sources = [];
    const ordinary = ally(state, [2, 1], {
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
        hooks: Hooks.empty().set(healing.targetApplied, {
            id: "test/source",
            priority: 0,
            invoke(battle, { request }) {
                sources.push(request.source);
                return { state: battle, value: undefined };
            },
        }),
    });
    const injured = hit(ordinary.state, ordinary.ref, 7000);
    const token = summon(injured, tokenCard);
    const started = chargeAndRequest(token.state, ref, 15);
    const flight = advanceUntil(started, (s) => all(s).some(() => true), 32);
    const [shot] = all(flight);
    assert.equal(shot.state.target, token.value);
    assert.equal(hp(flight, token.value), 5433);
    const impact = advanceUntil(flight, (s) => heals(s).length, 10);
    assert.equal(heals(impact)[0].target, token.value);
    near(resolveSpeed(ref.get(impact)), 100 + 22 * 2.8);
    near(resolveSpeed(ordinary.ref.get(impact)), 100 + 22 * 2.8);
    const echo = advanceUntil(impact, (s) => all(s).some(() => true), 20);
    const [extra] = all(echo);
    assert.equal(echo.tick - impact.tick, 18);
    assert.deepEqual(extra.position, landing);
    const second = advanceUntil(echo, (s) => heals(s).length, 3);
    assert.deepEqual(sources, [ref, ref]);
    near(heals(second)[1].amount, p.attributes.attack);
    for (let next = second; next.tick < second.tick + 23;) {
        next = advanceTo(next, next.tick + 1);
        assert.equal(heals(next).length, 0);
    }
    const gone = retreat(second, ref);
    near(resolveSpeed(ordinary.ref.get(gone)), 100 + 22 * 2.8);
    near(resolveSpeed(ordinary.ref.get(advanceTo(gone, gone.tick + 300))), 100);
    const fallback = advanceUntil(chargeAndRequest(injured, ref, 15), (s) => heals(s).length, 40);
    assert.equal(heals(fallback)[0].target, ordinary.ref);
});

function depart() {
    const setupState = setup(2);
    const { state, tokenCard, ref } = setupState;
    const charged = skills.modify(state, ref, 15, true).state;
    assert.equal(skills.request(charged, ref.get(charged).skill.ref).value, false);
    const token = summon(hit(charged, ref, 500), tokenCard);
    const cast = chargeAndRequest(token.state, ref, 15);
    assert.equal(token.value.get(cast), undefined);
    return { ...setupState, cast };
}

function assault() {
    const setupState = depart();
    const { cast, card, ref } = setupState;
    const away = advanceUntil(cast, (s) => !ref.get(s), 22);
    return {
        ...setupState,
        away,
        active: card.get(away).units[0],
        marker: at(away.battlefield, origin).occupant,
    };
}

function deny(state, tile) {
    return updateTile(state, tile, {
        ...get(state.battlefield.map, tile).state,
        placement: "NONE",
    });
}

test("A blocked outbound tile refunds the paid cast without creating a marker", () => {
    const { cast, ref, tokenCard } = depart();
    const rejected = advanceUntil(deny(cast, landing), (s) => !ref.get(s).skill.activation, 22);
    assert.equal(ref.get(rejected).skill.sp.value, 15);
    assert.equal(tokenCard.get(rejected).supply.stock, 1);
    assert.equal(at(rejected.battlefield, origin).occupant, ref);
});

test("A cardless Mon3tr can use her own reconstruction and return from a melee tile", () => {
    const initial = battle([], {
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const p = resolve({ ...config, skillIndex: 2 }, tables);
    const { state, ref } = placeOperator(initial, mod.create(p), origin);
    const [card] = cards.all(state, player(state));
    const melee = updateTile(state, landing, {
        ...get(state.battlefield.map, landing).state,
        placement: "MELEE",
    });
    const token = summon(melee, card.ref);
    const cast = chargeAndRequest(token.state, ref, 15);
    const away = advanceUntil(cast, (s) => !ref.get(s), 22);
    const active = at(away.battlefield, landing).occupant;
    assert.equal(active.get(away).deployable.card, null);
    assert.equal(active.get(away).deployable.additionalPlacement, "ALL");
    assert.equal(active.get(away).definition.deployable.placement, "RANGED");
    const home = hit(away, active, 100000);
    const returned = at(home.battlefield, origin).occupant;
    assert.equal(returned.get(home).deployable.card, null);
    assert.deepEqual([...cards.all(home, player(home))].map((entry) => entry.ref), [card.ref]);
    assert.equal(card.ref.get(home).owner.reference, returned);
    assert.equal(resolvePlacement(returned.get(home)), "RANGED");
    assert.equal(isUndead(home, returned), true);
});

test("External movement uses normal placement, ends the assault and removes the marker", () => {
    const { away, active, marker } = assault();
    const tile = [4, 1];
    const melee = updateTile(away, tile, {
        ...get(away.battlefield.map, tile).state,
        placement: "MELEE",
    });
    assert.equal(canRedeploy(melee, active, tile, null, "EXTERNAL"), false);
    assert.equal(canRedeploy(away, marker, tile, null, "EXTERNAL"), false);
    const moved = redeploy(away, active, tile, null, "EXTERNAL");
    assert.equal(marker.get(moved.state), undefined);
    const unit = moved.value.get(moved.state);
    assert.equal(unit.skill.activation, null);
    assert.equal(resolvePlacement(unit), "RANGED");
    assert.equal(isUndead(moved.state, moved.value), false);
});

test("Meltdown resumes the paid deadline on a new unit, strikes at capacity and heals once per release", () => {
    const { cast, ref, away, active, marker, p } = assault();
    const unit = active.get(away);
    assert.equal(unit.skill.activation.duration.endsAtTick, 750);
    assert.equal(unit.skill.sp.value, 0);
    assert.equal(
        away.events.some((e) => e.type === "SKILL_ACTIVATED"),
        false,
    );
    assert.equal(resolvePlacement(unit), "ALL");
    assert.equal(blocker.resolveCapacity(unit.definition.blocker, unit.blocker), 3);
    near(resolveBaseInterval(unit), 40.5);
    near(hpRatio(unit), hpRatio(ref.get(cast)));
    near(hp(away, active), hpRatio(unit) * (p.attributes.maxHp + 5000));
    assert.equal(isInvincible(away, marker), true);
    assert.equal(isAllyUntargetable(away, marker), true);
    assert.equal(isHealFree(away, marker), true);
    assert.equal(canRetreat(away, marker), false);
    const friend = ally(away, [4, 1]);
    let state = hit(friend.state, friend.ref, 5000);
    for (const x of [3.1, 3.2, 3.3, 3.4]) state = target(state, [x, 1]).state;
    state = advanceUntil(state, (s) => heals(s).length, 24);
    const damage = state.events.filter((e) => e.type === "DAMAGE" && e.target !== active);
    assert.equal(damage.length, 3);
    for (const event of damage) {
        assert.equal(event.damageType, "TRUE");
        near(event.amount, p.attributes.attack * 4.3);
    }
    assert.deepEqual(
        heals(state).map((e) => e.target),
        [active, friend.ref],
    );
    near(heals(state)[1].amount, p.attributes.attack * 4.3 * 0.5);
});

test("Meltdown releases its heal even when the locked enemy has left", () => {
    const { away, active } = assault();
    const enemy = target(away, [3.2, 1]);
    const locked = advanceTo(enemy.state, away.tick + 2);
    const empty = remove(locked, enemy.ref, { reason: "SCRIPT" });
    const released = advanceUntil(
        empty,
        (s) => s.events.some((e) => e.type === "ACTION_RELEASED"),
        24,
    );
    assert.deepEqual(
        heals(released).map((e) => e.target),
        [active],
    );
});

test("Expiry keeps the new reconstruction in range, lethal return recalls an outlying one and resets cooldown", () => {
    const { away, active, card, tokenCard, marker } = assault();
    const ready = advanceTo(away, 460);
    near(hp(ready, active), hp(away, active) - 146 * 8);
    const nearby = summon(ready, tokenCard, [3, 2]);
    const before = advanceTo(nearby.state, 750);
    const home = advanceTo(before, 751);
    const returned = card.get(home).units[0];
    assert.notEqual(returned, active);
    assert.equal(marker.get(home), undefined);
    assert.equal(at(home.battlefield, origin).occupant, returned);
    assert.equal(resolvePlacement(returned.get(home)), "RANGED");
    assert.equal(returned.get(home).skill.activation, null);
    assert.equal(returned.get(home).skill.sp.value, 0);
    near(hpRatio(returned.get(home)), hpRatio(active.get(before)));
    assert.equal(isUndead(home, returned), true);
    assert.equal(isUndead(advanceTo(home, 781), returned), false);
    assert.ok(nearby.value.get(home));
    const distant = summon(ready, tokenCard, [4, 1]);
    const saved = hpRatio(active.get(distant.state));
    const escaped = hit(distant.state, active, 100000);
    const healed = card.get(escaped).units[0];
    assert.equal(at(escaped.battlefield, origin).occupant, healed);
    near(hpRatio(healed.get(escaped)), saved);
    assert.equal(distant.value.get(escaped), undefined);
    assert.equal(tokenCard.get(escaped).supply.cooldown, 0);
    assert.equal(tokenCard.get(escaped).supply.stock, 1);
});

test("Meltdown requires its own marker and a valid home tile, while retreat skips the return", () => {
    const { away, active, marker, card } = assault();
    for (const invalid of [remove(away, marker, { reason: "SCRIPT" }), deny(away, origin)]) {
        const lost = hit(invalid, active, 100000);
        assert.equal(card.get(lost).units.length, 0);
        assert.equal(marker.get(lost), undefined);
        assert.ok(lost.events.some((e) => e.reason === "DEATH"));
    }
    const left = retreat(away, active);
    assert.equal(marker.get(left), undefined);
    assert.equal(card.get(left).units.length, 0);
});
