// Contract: [Bellone](../../../../../../../docs/content/operators/guard/fighter/bellone.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle, account } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import {
    placeOperator,
    deployOperator,
    target,
    chargeAndRequest,
    advanceUntil,
    advanceTo,
    near,
} from "../../../../helpers/scenario.js";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/guard/fighter/bellone/parameters.js";
import * as bellone from "../../../../../dist/content/operators/guard/fighter/bellone/unit.js";
import { excludesDeparture } from "../../../../../dist/content/common/effects/platform.js";
import { deepsea } from "../../../../../dist/content/terrain/condition.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { redeploy, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { get } from "../../../../../dist/core/battlefield/map/map.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { isIsolated, isSluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { update, remove, removing, setHook, setPosition } from "../../../../../dist/core/unit/index.js";
import {
    resolveAttack,
    setAttackContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    resolveDefense,
    hpRatio,
} from "../../../../../dist/core/unit/capability/vitality/index.js";

const profile = {
    elite: 2,
    level: 90,
    potential: 1,
    trust: 100,
    module: null,
    skillIndex: 0,
    skillLevel: 10,
};
const moduleY = { id: "uniequip_002_demetr", level: 3 };
const origin = [2, 2];
const armored = { vitality: vitality(1_000_000, { defense: attribute(100) }) };

function setup(skillIndex, options = {}, construction = bellone) {
    const p = resolve({ ...profile, skillIndex }, tables);
    return { ...deployOperator(construction, p, origin, { rows: 5, columns: 7, ...options }), p };
}
function hit(state, ref, power, type = "TRUE", source = null) {
    return damage(state, {
        attackHit: null,
        source,
        target: ref,
        applyWay: "MELEE",
        parameters: parameters(power, type),
    });
}
function nextDeployment(state, card, previous, limit = 20) {
    return advanceUntil(
        state,
        (current) => card.get(current).units.some((unit) => unit !== previous),
        limit,
    );
}
function away() {
    const { state, ref, card } = setup(2);
    const enemy = target(state, [4, 2], armored);
    const moved = nextDeployment(chargeAndRequest(enemy.state, ref, 35), card, ref);
    return {
        state: moved,
        card,
        ref: card.get(moved).units[0],
        bond: at(moved.battlefield, origin).occupant,
    };
}

test("Bellone S1 applies both DEF layers before damage and resamples the victim's HP", () => {
    const { state, ref, p } = setup(0);
    const enemy = target(state, [3, 2], { vitality: vitality(10000, { defense: attribute(100) }) });
    const ready = skills.modify(enemy.state, ref, 3, false).state;
    const first = advanceTo(ready, 8);
    const base = p.attributes.attack * 2.5;
    near(enemy.ref.get(first).vitality.health.hp, 10000 - (base - 93));
    const second = advanceTo(first, 14);
    near(
        second.events.find((e) => e.type === "DAMAGE").amount,
        (base - 86) * (1 + (0.28 * (base - 93)) / 8000),
    );
});

test("the strongest family debuff wins until its own ten-second deadline", () => {
    const strong = placeOperator(
        battle(),
        bellone.create(resolve({ ...profile, module: moduleY }, tables)),
        [0, 1],
    );
    const enemy = target(strong.state, [1, 1], armored);
    const stacked = advanceUntil(
        enemy.state,
        (s) => resolveDefense(s, enemy.ref.get(s)) === 60,
        140,
    );
    const remaining = remove(stacked, strong.ref, { reason: "RETREAT" });
    const weak = placeOperator(remaining, bellone.create(resolve(profile, tables)), [1, 1]);
    const both = advanceTo(weak.state, weak.state.tick + 130);
    near(resolveDefense(both, enemy.ref.get(both)), 60);
    const expired = advanceTo(both, stacked.tick + 300);
    near(resolveDefense(expired, enemy.ref.get(expired)), 65);
});

test("Bellone S2 derives sluggish at eight layers and drops to five on the next check", () => {
    const { state, ref } = setup(1);
    const enemy = target(state, [4, 2], armored);
    const active = chargeAndRequest(enemy.state, ref, 22);
    const full = advanceUntil(active, (s) => isSluggish(s, enemy.ref), 125);
    near(resolveDefense(full, enemy.ref.get(full)), 44);
    for (const stopped of [
        skills.finish(full, ref.get(full).skill.activation.ref),
        retreat(full, ref),
    ]) {
        assert.ok(isSluggish(stopped, enemy.ref));
        const cleared = advanceUntil(stopped, (s) => !isSluggish(s, enemy.ref), 4);
        near(resolveDefense(cleared, enemy.ref.get(cleared)), 65);
    }
});

test("Bellone S2 projectiles pursue their original targets after retreat", () => {
    const { state, ref } = setup(1);
    let impact;
    const enemy = target(state, [4, 2], {
        ...armored,
        hooks: Hooks.empty().set(targetApplied, {
            id: "test/impact",
            priority: 0,
            invoke(state, { request }) {
                impact = request;
                return { state, value: undefined };
            },
        }),
    });
    const other = target(enemy.state, [4, 1], armored);
    const started = chargeAndRequest(other.state, ref, 22);
    const launched = advanceUntil(started, (s) => projectiles.all(s).toArray().length === 2, 20);
    const moved = update(retreat(launched, ref), enemy.ref, setPosition([6, 2]));
    const first = advanceUntil(moved, (s) => resolveDefense(s, other.ref.get(s)) < 100, 12);
    near(resolveDefense(first, enemy.ref.get(first)), 100);
    const second = advanceUntil(first, (s) => resolveDefense(s, enemy.ref.get(s)) < 100, 10);
    near(resolveDefense(second, enemy.ref.get(second)), 93);
    assert.ok(enemy.ref.get(second).vitality.health.hp < 1_000_000);
    assert.equal(impact.source, null);
    assert.equal(impact.killer, ref);
});

test("street instinct steps down once per second and cannot evade true damage", () => {
    const { state, ref } = setup(0, { rngState: 1 });
    assert.equal(hit(state, ref, 500, "ARTS").value.received.reason, "MISS");
    assert.equal(hit(state, ref, 500, "TRUE").value.type, "APPLIED");
    assert.equal(hit(advanceTo(state, 301), ref, 500, "PHYSICAL").value.type, "APPLIED");
});

test("S3 redeploys in place when the target leaves range, then reselects after two idle checks", () => {
    const { state, ref, card } = setup(2);
    const enemy = target(state, [4, 3]);
    const started = chargeAndRequest(enemy.state, ref, 35);
    const flight = advanceUntil(started, (s) => ref.get(s).skill.activation, 10);
    const corner = update(flight, enemy.ref, setPosition([4, 4]));
    const first = nextDeployment(corner, card, ref);
    const owner = card.get(first).units[0];
    assert.deepEqual(owner.get(first).position, origin);
    const back = update(first, enemy.ref, setPosition([4, 3]));
    const idle = advanceTo(back, first.tick + 29);
    assert.equal(card.get(idle).units[0], owner);
    const moved = nextDeployment(idle, card, owner, 8);
    assert.deepEqual(card.get(moved).units[0].get(moved).position, [4, 3]);
});

test("an ally's elite kill resumes S3 around the original tile with one payment and a fresh unit", () => {
    const payments = [];
    const starts = [];
    const construction = {
        ...bellone,
        create(p) {
            const definition = bellone.create(p);
            const observe = (list) => ({
                id: "test/observe",
                priority: 0,
                invoke(state, { event }) {
                    list.push(event);
                    return { state, value: undefined };
                },
            });
            return {
                ...definition,
                hooks: definition.hooks
                    .set(skills.spPaid, observe(payments))
                    .set(skills.activationStarted, observe(starts)),
            };
        },
    };
    const { state, ref, card, p } = setup(2, { rngState: 17 }, construction);
    const elite = target(state, [4, 2], { ...armored, rank: { value: "ELITE" } });
    const first = nextDeployment(chargeAndRequest(elite.state, ref, 35), card, ref);
    const owner = card.get(first).units[0];
    const active = owner.get(first).skill.activation;
    const bond = at(first.battlefield, origin).occupant;
    assert.equal(bond.get(first).definition.id, tokenId);
    assert.ok(isIsolated(first, bond));
    const next = target(first, [0, 2], armored);
    const ally = spawn(
        next.state,
        { id: "ally", hooks: Hooks.empty(), side: { value: "ALLY" } },
        [1, 0],
    );
    let current = advanceTo(ally.state, active.startedAtTick + 294);
    assert.equal(hit(current, owner, 500, "ARTS").value.type, "APPLIED");
    current = update(
        current,
        owner,
        setAttackContribution({
            id: "test/boost",
            group: null,
            value: [modifier({ addition: 200 })],
        }),
    );
    current = hit(current, owner, p.attributes.maxHp / 2).state;
    current = hit(current, elite.ref, 1_000_000, "TRUE", ally.ref).state;
    const second = nextDeployment(current, card, owner, 8);
    const replacement = card.get(second).units[0];
    const unit = replacement.get(second);
    assert.equal(hit(second, replacement, 500, "ARTS").value.received.reason, "MISS");
    assert.equal(owner.get(second), undefined);
    assert.deepEqual(unit.position, [0, 2]);
    assert.equal(at(second.battlefield, origin).occupant, bond);
    assert.notEqual(unit.skill.activation.ref, active.ref);
    assert.equal(unit.skill.activation.duration.endsAtTick - (second.tick - 1), 600);
    assert.equal(unit.skill.sp.value, 0);
    near(hpRatio(unit), 0.5);
    near(resolveAttack(second, unit), p.attributes.attack * 2.7);
    assert.equal(starts.length, 1);
    assert.deepEqual(
        payments.map((p) => p.amount),
        [35],
    );
    assert.equal(account(second).dp.balance, account(state).dp.balance);
    assert.equal(account(second).slot.used, 1);
    assert.equal(card.get(second).dp.stage, 0);

    const lost = remove(current, bond, { reason: "SCRIPT" });
    const pursued = nextDeployment(lost, card, owner, 8);
    assert.deepEqual(card.get(pursued).units[0].get(pursued).position, [0, 2]);
    const rebuilt = at(pursued.battlefield, origin).occupant;
    assert.equal(rebuilt.get(pursued).definition.id, tokenId);
    assert.notEqual(rebuilt, bond);
});

test("cardless S3 keeps Bond through pursuit and releases it on return or external movement", () => {
    const p = resolve({ ...profile, skillIndex: 2 }, tables);
    const { state, ref } = placeOperator(battle([], { rows: 5 }), bellone.create(p), origin);
    const enemy = target(state, [4, 2], armored);
    const moved = advanceUntil(chargeAndRequest(enemy.state, ref, 35), (s) => !ref.get(s), 20);
    const owner = at(moved.battlefield, [4, 2]).occupant;
    const bond = at(moved.battlefield, origin).occupant;
    assert.equal(owner.get(moved).deployable.card, null);
    assert.equal(owner.get(moved).skill.activation.state.bond, bond);
    assert.equal(bond.get(moved).ownership.deployment, ref.get(state).ownership.deployment);

    const external = redeploy(moved, owner, [3, 2], null, "EXTERNAL");
    assert.equal(external.value.get(external.state).skill.activation, null);
    assert.equal(bond.get(external.state), undefined);

    const ending = skills.finish(moved, owner.get(moved).skill.activation.ref);
    const returned = advanceUntil(ending, (s) => !owner.get(s), 10);
    assert.equal(bond.get(returned), undefined);
    const home = at(returned.battlefield, origin).occupant.get(returned);
    assert.equal(home.skill.activation, null);
    assert.equal(home.skill.sp.value, 0);
});

test("S3 clears Bond if the next landing closes during departure", () => {
    const { state, ref, card } = setup(2);
    const enemy = target(state, [4, 2], armored);
    const first = nextDeployment(chargeAndRequest(enemy.state, ref, 35), card, ref);
    const owner = card.get(first).units[0];
    const bond = at(first.battlefield, origin).occupant;
    const destination = [0, 2];
    const moved = update(first, enemy.ref, setPosition(destination));
    const armed = update(moved, owner, setHook(removing, {
        id: "test/close-landing",
        priority: 0,
        invoke(state) {
            const tile = get(state.battlefield.map, destination);
            return {
                state: updateTile(state, destination, { ...tile.state, placement: "NONE" }),
                value: undefined,
            };
        },
    }));
    const failed = advanceUntil(armed, (s) => !owner.get(s), 50);
    assert.equal(card.get(failed).units.length, 0);
    assert.equal(bond.get(failed), undefined);
});

test("a lethal commit leaves one HP before Bellone returns without resuming", () => {
    const { state, ref, card, bond } = away();
    const lethal = hit(state, ref, 100000).state;
    assert.equal(ref.get(lethal).vitality.health.hp, 1);
    assert.equal(ref.get(lethal).skill.activation, null);
    const protectedState = hit(lethal, ref, 100000).state;
    const returned = nextDeployment(protectedState, card, ref);
    const unit = card.get(returned).units[0].get(returned);
    assert.deepEqual(unit.position, origin);
    assert.equal(unit.vitality.health.hp, 1);
    assert.equal(unit.skill.activation, null);
    assert.equal(unit.skill.sp.value, 0);
    assert.equal(bond.get(returned), undefined);
});

test("S3 spares the platform for the owner and Bond and preserves an external site change on expiry", () => {
    const departures = [];
    const platform = {
        id: "support",
        hooks: Hooks.empty(),
        occupancy: {
            slot: "SUPPORT",
            onOccupantRemoved(state, pair) {
                if (excludesDeparture(state, pair)) {
                    departures.push(pair.occupant.ref);
                    return state;
                }
                return remove(state, pair.support.ref, { reason: "SCRIPT" });
            },
        },
    };
    const { state, ref, card } = setup(2, {
        initialUnits: [
            {
                definition: platform,
                position: origin,
                initial: { occupancy: { tile: origin, direction: null } },
                hooks: Hooks.empty(),
            },
        ],
    });
    const enemy = target(state, [4, 2], armored);
    const moved = nextDeployment(chargeAndRequest(enemy.state, ref, 35), card, ref);
    const owner = card.get(moved).units[0];
    const { occupant: bond, support } = at(moved.battlefield, origin);
    const changed = updateTile(moved, origin, {
        ...get(moved.battlefield.map, origin).state,
        siteCondition: deepsea,
    });
    const ending = skills.extendTime(changed, owner.get(changed).skill.activation.ref, -900);
    const returned = nextDeployment(ending, card, owner);
    assert.deepEqual(departures, [ref, bond]);
    assert.equal(at(returned.battlefield, origin).support, support);
    assert.equal(get(returned.battlefield.map, origin).state.siteCondition, deepsea);
    const home = card.get(returned).units[0];
    assert.deepEqual(home.get(returned).position, origin);
    assert.equal(support.get(retreat(returned, home)), undefined);
});

test("returning without Bond or to an unbuildable origin forces defeat without a withdrawal refund", () => {
    const { state, ref, card, bond } = away();
    const blocked = updateTile(state, origin, {
        ...get(state.battlefield.map, origin).state,
        placement: "NONE",
    });
    const lost = remove(state, bond, { reason: "SCRIPT" });
    for (const current of [lost, blocked]) {
        const ending = skills.finish(current, ref.get(current).skill.activation.ref);
        const failed = advanceUntil(ending, (s) => !ref.get(s), 10);
        assert.equal(
            failed.events.find((e) => e.type === "UNIT_REMOVED" && e.unit.ref === ref).reason,
            "DEATH",
        );
        assert.equal(card.get(failed).units.length, 0);
        assert.equal(account(failed).dp.balance, account(state).dp.balance);
        assert.equal(bond.get(failed), undefined);
    }
});
