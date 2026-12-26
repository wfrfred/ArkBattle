// Contract: [黍](../../../../../../../docs/content/operators/defender/guardian/shu.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { heal } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { get } from "../../../../../dist/core/battlefield/map/map.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isolate, teleportImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRangeTiles, setForwardExtendContribution } from "../../../../../dist/core/unit/capability/range/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { baseUnit } from "../../../../../dist/content/operators/common/unit.js";
import { resolve as resolveSaria } from "../../../../../dist/content/operators/defender/guardian/saria/parameters.js";
import * as saria from "../../../../../dist/content/operators/defender/guardian/saria/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/guardian/shu/parameters.js";
import { blinkImmunity } from "../../../../../dist/content/operators/defender/guardian/shu/s3/blink.js";
import * as shu from "../../../../../dist/content/operators/defender/guardian/shu/unit.js";
import { battle, emptyDeployment } from "../../../../helpers/battle.js";
import { createCardDefinition } from "../../../../helpers/deployable.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const config = { elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const x3 = { id: "uniequip_002_shu", level: 3 };
const y3 = { id: "uniequip_003_shu", level: 3 };

function deploy(skillIndex, module = null) {
    return deployOperator(shu, resolve({ ...config, skillIndex, module }, tables), [2, 1]);
}

function ally(state, position, base = "TOKEN") {
    return target(state, position, {
        side: { value: "ALLY" }, profession: { base, sub: null, extra: [] },
    });
}

function hurt(state, target, amount) {
    return applyAdjustment(state, { source: null, killer: null, target, delta: -amount }).state;
}

function start(state, host) {
    return advanceUntil(chargeAndRequest(state, host, 60),
        current => host.get(current).skill.activation !== null, 10);
}

function attach(state, target, definition) {
    return effects.install(state, target, definition, {
        source: null, scopes: [], enabled: true, durable: false, resistable: false,
        expiration: { type: "INFINITE" },
    });
}

function move(state, target, position) {
    return step(update(state, target, setPosition(position)), []);
}

const healed = state => state.events.some(event => event.type === "HEAL");
const recovery = (state, target) => resolveRecoverySpeed(state, target.get(state));
const attack = (state, target) => resolveAttack(state, target.get(state));

test("Shu's overflowing First Aid sows the cross once for tokens, excluding traps and diagonals", () => {
    const host = deploy(0);
    const patient = ally(host.state, [3, 1]);
    const adjacent = ally(patient.state, [4, 1]);
    const diagonal = ally(adjacent.state, [4, 2]);
    const trap = ally(diagonal.state, [3, 0], "TRAP");
    let state = hurt(trap.state, patient.ref, 5000);
    state = skills.modify(state, host.ref, 4, false).state;
    state = advanceUntil(state, current => host.ref.get(current).skill.activation !== null, 3);
    state = hurt(state, patient.ref, -5000);
    state = advanceUntil(state, healed, 23);
    state = step(state, []);
    near(recovery(state, adjacent.ref), 70);
    state = heal(state, { source: host.ref, target: patient.ref, parameters: { power: 100, multiplier: 1 } }).state;
    state = step(state, []);
    near(recovery(state, adjacent.ref), 70);
    near(recovery(state, host.ref), 70);
    near(recovery(state, diagonal.ref), 0);
    near(recovery(state, trap.ref), 0);
    near(recovery(retreat(state, host.ref), adjacent.ref), 0);
});

test("Shu S2 replaces attacks with two heals and rescales both X3's initial tile and later crops", () => {
    const host = deploy(1, x3);
    const first = ally(host.state, [3, 1]);
    const second = ally(first.state, [1, 1]);
    const third = ally(second.state, [2, 2]);
    const enemy = target(third.state, [2, 1]);
    near(recovery(enemy.state, host.ref), 80);
    near(recovery(enemy.state, first.ref), 0);
    let state = hurt(hurt(hurt(enemy.state, first.ref, 6000), second.ref, 5000), third.ref, 1000);
    state = start(state, host.ref);
    const self = host.ref.get(state);
    assert.equal(blocker.resolveCapacity(self.definition.blocker, self.blocker), 4);
    near(recovery(state, host.ref), 120);
    state = advanceUntil(state, healed, 22);
    assert.deepEqual(state.events.filter(e => e.type === "HEAL").map(e => e.target), [first.ref, second.ref]);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    const firstHeal = state.tick;
    const arts = state => damage(state, { source: null, target: first.ref, attackHit: null, parameters: parameters(100, "ARTS") }).value.received.amount;
    state = step(state, []);
    near(recovery(state, first.ref), 120);
    near(arts(state), 77.5);
    state = advanceUntil(state, healed, 80);
    assert.equal(state.tick - firstHeal, 75);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(recovery(state, first.ref), 80);
    near(recovery(state, host.ref), 80);
    near(arts(state), 85);
});

test("Shu S3 chooses the side heal at melee release and can start a healing round without an enemy", () => {
    const host = deploy(2);
    const enemy = target(host.state, [2, 1]);
    const patient = ally(enemy.state, [4, 1]);
    let state = start(patient.state, host.ref);
    state = advanceTo(state, 12);
    state = advanceUntil(hurt(state, patient.ref, 6000), healed, 16);
    assert.ok(enemy.ref.get(state).vitality.health.hp < 10000);
    assert.equal(state.events.find(e => e.type === "HEAL").target, patient.ref);
    state = remove(state, enemy.ref, { reason: "SCRIPT" });
    const hp = patient.ref.get(state).vitality.health.hp;
    state = advanceUntil(state, healed, 45);
    assert.ok(patient.ref.get(state).vitality.health.hp > hp + 500);
});

test("Shu S3 listens on unsowable tiles and counts blink-immune ground enemies for one ally bonus", () => {
    const host = deploy(2);
    const tile = [4, 1];
    const changed = updateTile(host.state, tile, {
        ...get(host.state.battlefield.map, tile).state, placement: "NONE", passability: "FLY_ONLY",
    });
    const patient = ally(changed, [3, 1]);
    const neighbor = ally(patient.state, tile);
    const air = target(neighbor.state, [3, 1], { layer: { type: "AIR" } });
    let state = start(hurt(air.state, patient.ref, 1000), host.ref);
    state = step(advanceUntil(state, healed, 23), []);
    near(recovery(state, neighbor.ref), 0);
    near(recovery(state, patient.ref), 70);
    near(attack(state, neighbor.ref), 10);
    const isolated = attach(state, neighbor.ref, allyUntargetable);
    const enemy = target(isolated.state, tile);
    state = step(attach(enemy.state, enemy.ref, blinkImmunity).state, []);
    near(attack(state, neighbor.ref), 12.5);
    assert.equal(resolveSpeed(host.ref.get(state)), 125);
    const other = target(state, tile);
    state = step(other.state, []);
    near(attack(state, neighbor.ref), 12.5);
    state = move(state, enemy.ref, [6, 1]);
    assert.deepEqual(enemy.ref.get(state).position, [6, 1]);
    near(attack(state, neighbor.ref), 12.5);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(attack(state, neighbor.ref), 10);
    near(recovery(state, patient.ref), 70);
    state = move(state, other.ref, [6, 1]);
    assert.deepEqual(other.ref.get(state).position, [6, 1]);
});

test("Shu S3 displays the healing area but limits melee to her tile and actual blocks", () => {
    const host = deploy(2);
    const active = start(host.state, host.ref);
    assert.equal(resolveRangeTiles(host.ref.get(active)).length, 21);
    const extended = update(active, host.ref, setForwardExtendContribution({
        id: "forward", group: null, value: [modifier({ addition: 1 })],
    }));
    const enemy = target(extended, [3, 1]);
    const patient = ally(enemy.state, [4, 1]);
    const state = advanceUntil(hurt(patient.state, patient.ref, 1400), healed, 23);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    const ended = skills.finish(active, host.ref.get(active).skill.activation.ref);
    assert.deepEqual(resolveRangeTiles(host.ref.get(ended)), [[0, 0]]);
});

test("Shu S3 keeps the first tile across crops, returns on diagonal distance and forgets vanished enemies", () => {
    const host = deploy(2);
    const patient = ally(host.state, [3, 1]);
    const seeded = heal(patient.state, { source: host.ref, target: patient.ref, parameters: { power: 1, multiplier: 1 } }).state;
    const enemy = target(seeded, [3.1, 1]);
    let state = start(enemy.state, host.ref);
    state = move(state, enemy.ref, [4, 1]);
    state = move(state, enemy.ref, [4, 2]);
    assert.deepEqual(enemy.ref.get(state).position, [3, 1]);
    const relocated = step(update(state, enemy.ref, appear([6, 1])), []);
    assert.deepEqual(enemy.ref.get(relocated).position, [3, 1]);

    const absent = update(state, enemy.ref, disappear());
    const throughPortal = step(update(absent, enemy.ref, appear([6, 1])), []);
    assert.deepEqual(enemy.ref.get(throughPortal).position, [6, 1]);
});

test("Shu S3 samples a fresh contact after reappearance on the same tile even if the first contact was immune", () => {
    const host = deploy(2, x3);
    const enemy = target(host.state, [2, 1]);
    const immune = attach(enemy.state, enemy.ref, blinkImmunity);
    const active = start(immune.state, host.ref);
    const exposed = effects.remove(active, immune.value);
    assert.deepEqual(enemy.ref.get(move(step(exposed, []), enemy.ref, [5, 1])).position, [5, 1]);

    const absent = update(exposed, enemy.ref, disappear());
    const back = step(update(absent, enemy.ref, appear([2, 1])), []);
    const returned = move(back, enemy.ref, [5, 1]);
    assert.deepEqual(enemy.ref.get(returned).position, [2, 1]);
});

test("Shu tests teleport immunity and exile only when a marked enemy changes root tile", () => {
    const host = deploy(2, x3);
    const enemy = target(host.state, [2, 1]);
    for (const definition of [teleportImmunity, isolate]) {
        const immune = attach(enemy.state, enemy.ref, definition);
        let state = start(immune.state, host.ref);
        state = move(state, enemy.ref, [4, 1]);
        assert.deepEqual(enemy.ref.get(state).position, [4, 1]);
        state = step(effects.remove(state, immune.value), []);
        assert.deepEqual(enemy.ref.get(state).position, [4, 1]);
        state = move(state, enemy.ref, [5, 1]);
        assert.deepEqual(enemy.ref.get(state).position, [2, 1]);
    }
});

test("Shu's mark survives temporary blink immunity and the delayed return preserves blocking", () => {
    const host = deploy(2);
    const patient = ally(host.state, [3, 1]);
    const seeded = heal(patient.state, { source: host.ref, target: patient.ref, parameters: { power: 1, multiplier: 1 } }).state;
    const enemy = target(seeded, [4, 1], { blockable: { volume: 1, restrictions: [] } });
    const active = start(enemy.state, host.ref);
    const immune = attach(active, enemy.ref, blinkImmunity);
    let state = move(immune.state, enemy.ref, [2, 1]);
    assert.deepEqual(enemy.ref.get(state).position, [2, 1]);
    state = advanceTo(state, state.tick + 7);
    assert.equal(blockerOf(state, enemy.ref), host.ref);
    state = move(effects.remove(state, immune.value), enemy.ref, [1, 1]);
    assert.deepEqual(enemy.ref.get(state).position, [4, 1]);
    assert.equal(blockerOf(state, enemy.ref), host.ref);
});

test("Four Sui cards grant ATK and periodic SP off field, while Shu Y3 counts live professions and awards its bonus once", () => {
    const p = resolve({ ...config, module: y3 }, tables);
    const ally = resolveSaria(config, tables);
    function member(id, base, sub) {
        return {
            definition: createCardDefinition(),
            unitDefinition: { ...baseUnit(id, { base, sub }, p), hooks: Hooks.empty() },
        };
    }
    const squad = {
        ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 },
        initialCards: [
            { definition: shu.createCard(p), unitDefinition: shu.create(p) },
            { definition: saria.createCard(ally), unitDefinition: saria.create(ally) },
            member("guard", "GUARD", "FIGHTER"), member("caster", "CASTER", "CORE_CASTER"),
        ].map(card => ({ card, associatedCards: [] })),
        initialEffects: shu.createRosterEffects(p), initialUnits: [],
    };
    const three = battle([], { deployments: [{ ...squad, id: "a" }, { ...squad, id: "b" }] });
    const [a, b] = three.deployments.keys();
    const [actor, teammate, guard, caster] = cards.all(three, a);
    const [otherShu, otherTeammate] = cards.all(three, b);
    near(cards.queryUnit(three, actor.ref, resolveAttack), p.attributes.attack);
    const fourth = cards.initialize(three, a, member("defender", "DEFENDER", "PROTECTOR"));
    const defender = fourth.value;
    const initial = cards.add(fourth.state, defender);
    const place = (state, card, col) => deployUnit(state, {
        card: card.ref, tilePosition: [col, 1], direction: "RIGHT", quote: null,
    });
    near(cards.queryUnit(initial, actor.ref, resolveAttack), p.attributes.attack * 1.16);
    near(cards.queryUnit(initial, otherShu.ref, resolveAttack), p.attributes.attack);
    const other = place(initial, otherTeammate, 0);
    assert.equal(other.value.get(advanceTo(other.state, 120)).skill.sp.value, 4);
    const placed = place(initial, teammate, 1);
    const unit = placed.value;
    const maxHp = state => resolveMaxHp(unit.get(state).definition.vitality, unit.get(state).vitality);
    let state = advanceTo(placed.state, 119);
    near(attack(state, unit), ally.attributes.attack * 1.16);
    assert.equal(unit.get(state).skill.sp.value, 3);
    state = advanceTo(state, 120);
    assert.equal(unit.get(state).skill.sp.value, 5);
    state = place(place(state, guard, 3).state, caster, 4).state;
    const host = place(state, actor, 2);
    state = step(host.state, []);
    near(maxHp(state), ally.attributes.maxHp * 1.16);
    near(attack(state, unit), ally.attributes.attack * 1.21);
    assert.equal(resolveSpeed(unit.get(state)), 100);
    const suiBonus = effects.forHost(state, host.value).find(effect => effect.definition.id === "shu/sui-recovery");
    const disabled = step(effects.setEnabled(state, effects.ref(suiBonus), false), []);
    near(attack(disabled, unit), ally.attributes.attack * 1.16);
    state = step(place(state, defender, 5).state, []);
    assert.equal(resolveSpeed(unit.get(state)), 116);
    near(attack(state, unit), ally.attributes.attack * 1.21);
    state = retreat(state, host.value);
    near(maxHp(state), ally.attributes.maxHp);
    near(attack(state, unit), ally.attributes.attack * 1.16);
    assert.equal(resolveSpeed(unit.get(state)), 100);
    assert.equal(unit.get(advanceTo(state, 240)).skill.sp.value, 10);
});
