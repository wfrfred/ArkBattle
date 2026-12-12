// Contract: [焰尾](../../../../../docs/content/operators/vanguard/pioneer/flametail.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/vanguard/pioneer/flametail/parameters.js";
import { create } from "../../../../../dist/content/operators/vanguard/pioneer/flametail/unit.js";
import { create as createVulpis } from "../../../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/unit.js";
import { resolve as vulpisParameters } from "../../../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/parameters.js";
import * as gravel from "../../../../../dist/content/operators/specialist/executor/gravel/unit.js";
import { resolve as gravelParameters } from "../../../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { dodge, damageBlockOnce } from "../../../../../dist/core/effects/protection/index.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { update, remove, setHook } from "../../../../../dist/core/unit/index.js";
import { battle, emptyDeployment } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { attribute } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const config = overrides => resolve({ ...profile, ...overrides }, tables);
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const release = (state, ref) => state.events.some(e => e.type === "ACTION_RELEASED" && e.sourceUnitId === ref.id);
const hit = (state, target, type = "PHYSICAL", attackHit = null, options = null) => {
    const request = damage.createRequest({ source: null, target, applyWay: "MELEE", attackHit,
        parameters: { type, attack: { power: 1000 } } });
    return damage.apply(damage.output(damage.formula(state, request, request.source)), options);
};
const missed = result => result.value.type === "CANCELLED" && result.value.received.reason === "MISS";
const relocate = (state, ref, position) => update(update(state, ref, disappear()), ref, appear(position));
const trace = (state, ref, list) => update(state, ref, setHook(damage.completed, {
    id: "test/trace", priority: 0,
    invoke: (state, context, value) => {
        list.push({ target: context.request.target, tick: state.tick, hit: context.request.attackHit, outcome: context.outcome.type });
        return { state, value };
    },
}));
const forceEvade = (state, host) => effects.install(state, host, dodge(1, ["PHYSICAL", "ARTS"], 100), effectInitial);

test("T1 only records actual dodges; the next released attack uses capacity and independently hits its original targets after 0.2s", () => {
    const p = config({ module: { id: "uniequip_002_flamtl", level: 3 } });
    const source = placeOperator(battle(), create(p), [2, 1]);
    const a = target(source.state, [3, 1]);
    const b = target(a.state, [3, 1]);
    const c = target(b.state, [3, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-1, -2, 2), restrictions: [] },
    });
    const marker = state => effects.forHost(state, source.ref).find(e => e.definition.id === "flametail/counter-ready");
    const shield = effects.install(c.state, source.ref, damageBlockOnce(100), effectInitial);
    let state = hit(shield.state, source.ref, "PHYSICAL", "HIT_FAILED").state;
    state = hit(state, source.ref).state;
    assert.equal(marker(state), undefined);
    state = advanceUntil(state, current => release(current, source.ref), 40);
    near(10000 - hp(state, a.ref), p.attributes.attack);
    near(hp(state, b.ref), 10000);
    state = advanceTo(state, state.tick + 6);
    near(10000 - hp(state, a.ref), p.attributes.attack);

    const guaranteed = forceEvade(state, source.ref);
    const evade = hit(guaranteed.state, source.ref);
    assert.ok(missed(evade));
    state = hit(evade.state, source.ref).state;
    state = effects.remove(state, guaranteed.value);
    assert.ok(marker(state));
    // Cancelling the windup before release must not consume the pending attack.
    state = advanceUntil(state, current => actions.hasExecution(current, source.ref, null) &&
        actions.forUnit(current, source.ref).some(ref => ref.get(current).startedAtTick >= current.tick - 1), 70);
    state = actions.cancelForUnit(state, source.ref, "TEST");
    assert.ok(marker(state));
    const log = [];
    state = trace(state, b.ref, log);
    state = advanceUntil(state, current => release(current, source.ref), 80);
    const firstTick = state.tick;
    assert.equal(marker(state), undefined);
    near(10000 - hp(state, b.ref), p.attributes.attack * 1.2);
    near(hp(state, c.ref), 10000);
    state = relocate(state, b.ref, [7, 1]);
    state = advanceTo(state, firstTick + 5);
    near(10000 - hp(state, b.ref), p.attributes.attack * 1.2);
    state = advanceTo(state, firstTick + 6);
    near(10000 - hp(state, b.ref), p.attributes.attack * 2.4);
    assert.deepEqual(log.map(x => x.hit), ["HIT", null]);

    const aBefore = hp(state, a.ref);
    state = advanceUntil(state, current => release(current, source.ref), 70);
    near(aBefore - hp(state, a.ref), p.attributes.attack);
    near(hp(state, c.ref), 10000);
    const secondEvade = forceEvade(state, source.ref);
    state = hit(secondEvade.state, source.ref).state;
    state = effects.remove(state, secondEvade.value);
    state = advanceUntil(state, current => release(current, source.ref), 70);
    const before = hp(state, a.ref);
    state = retreat(state, source.ref);
    state = advanceTo(state, state.tick + 7);
    near(hp(state, a.ref), before);
});

test("S1 earns DP and consumes its guaranteed physical dodge only when that instance succeeds", () => {
    const p = config({ elite: 1, level: 70, skillLevel: 7 });
    const source = placeOperator(battle(), create(p), [2, 1]);
    let state = skills.modify(source.state, source.ref, 30, false).state;
    state = advanceUntil(state, current => current.deployment.dp.balance === 6, 50);
    const other = forceEvade(state, source.ref);
    const first = hit(other.state, source.ref);
    assert.ok(missed(first));
    state = effects.remove(first.state, other.value);
    const forbidden = hit(state, source.ref, "PHYSICAL", null, { exclude: [], forbidden: new Set(["MISS"]) });
    assert.equal(forbidden.value.type, "APPLIED");
    const owned = hit(forbidden.state, source.ref);
    assert.ok(missed(owned));
    assert.equal(hit(owned.state, source.ref).value.type, "APPLIED");
});

test("T2 covers distant Kazimierz operators and SOL-X returns the strongest provider's DP once on another Card's deployment", () => {
    const low = config({ module: { id: "uniequip_003_flamtl", level: 2 } });
    const high = config({ module: { id: "uniequip_003_flamtl", level: 3 } });
    const g = gravelParameters({ ...profile, level: 70 }, tables);
    let state = battle([], {
        rngState: 12,
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 90 } },
        initialCards: [{ definition: gravel.createCard(g), unitDefinition: gravel.create(g) }],
    });
    const outsider = placeOperator(state, createVulpis(vulpisParameters(profile, tables)), [5, 1]);
    const first = placeOperator(outsider.state, create(low), [1, 1]);
    const second = placeOperator(first.state, create(high), [2, 1]);
    const card = cards.ref(cards.all(second.state).find(entry => entry.unitDefinition.id === "char_237_gravel"));
    const before = second.state.deployment.dp.balance;
    assert.equal(before, 90);
    const placed = cards.deploy(second.state, { card, tilePosition: [7, 1], direction: "RIGHT", quote: null, restrictions: [] });
    assert.ok(placed.value);
    state = advanceTo(placed.state, placed.state.tick + 1);
    near(state.deployment.dp.balance, before - placed.value.get(state).deployable.cost + 3);
    const strongest = ref => effects.forHost(state, ref).find(e => e.source === second.ref && e.lifecycle === "ACTIVE" && e.definition.group?.id === "flametail/team-dodge" && e.definition.group.priority === high.teamDodge);
    assert.ok(strongest(first.ref));
    assert.ok(strongest(second.ref));
    assert.ok(strongest(placed.value));
    assert.equal(strongest(outsider.ref), undefined);
    // Seed 12 draws 0.288..., so only the strongest talent probability can cancel this hit.
    const result = hit(state, placed.value);
    assert.ok(missed(result));
    assert.equal(result.state.execution.rngState, next(state.execution.rngState).state);
    state = result.state;
    const candidates = [...effects.forHost(state, placed.value)].filter(e => e.source === first.ref || e.source === second.ref);
    assert.equal(candidates.filter(e => e.lifecycle === "ACTIVE" && e.definition.group?.id === "flametail/team-dodge").length, 1);
    state = retreat(state, second.ref);
    assert.ok(effects.forHost(state, placed.value).some(e => e.source === first.ref && e.lifecycle === "ACTIVE" && e.definition.group?.id === "flametail/team-dodge"));
});

test("S2 reselects on its second release in the same hit-sampled round and grants sticky, renewable range dodge", () => {
    const p = config({ skillIndex: 1 });
    const source = placeOperator(battle(), create(p), [2, 1]);
    const g = gravelParameters({ ...profile, level: 70 }, tables);
    const ally = placeOperator(source.state, gravel.create(g), [1, 1]);
    const a = target(ally.state, [4, 1]);
    const b = target(a.state, [6, 1]);
    const log = [];
    let state = trace(trace(b.state, a.ref, log), b.ref, log);
    state = update(state, source.ref, offense.setHitRateContribution("PHYSICAL", {
        id: "test/hit", group: null, value: [modifier({ finalScaler: 0.5 })],
    }));
    const seed = state.execution.rngState;
    state = chargeAndRequest(state, source.ref, 40);
    const started = source.ref.get(state).skill.activation.startedAtTick;
    const dodgeEffect = current => effects.forHost(current, ally.ref).find(e =>
        e.source === source.ref && e.definition.group?.id === "flametail/s2-dodge");
    state = advanceTo(state, started + 6);
    assert.equal(dodgeEffect(state), undefined);
    state = advanceTo(state, started + 7);
    assert.ok(dodgeEffect(state));
    state = advanceUntil(state, current => release(current, source.ref), 40);
    const firstTick = state.tick;
    assert.equal(log.length, 1);
    assert.equal(log[0].tick, started + 15);
    state = relocate(relocate(state, a.ref, [6, 1]), b.ref, [4, 1]);
    state = advanceTo(state, firstTick + 6);
    assert.equal(log.length, 2);
    assert.equal(log[1].tick, started + 21);
    assert.deepEqual(log.map(x => x.target), [a.ref, b.ref]);
    assert.equal(log[1].hit, log[0].hit);
    assert.equal(state.execution.rngState, next(seed).state);
    assert.equal(state.deployment.dp.balance, 13);
    assert.ok(isStunned(state, a.ref));
    assert.ok(isStunned(state, b.ref));
    assert.ok(dodgeEffect(state));
    state = relocate(state, ally.ref, [7, 2]);
    state = advanceTo(state, state.tick + 6);
    assert.ok(dodgeEffect(state));
    state = effects.clear(state, ally.ref);
    assert.equal(dodgeEffect(state), undefined);
    state = relocate(state, ally.ref, [1, 1]);
    state = advanceTo(state, state.tick + 6);
    assert.ok(dodgeEffect(state));
    state = advanceTo(state, started + 35);
    assert.notEqual(source.ref.get(state).skill.activation, null);
    state = advanceTo(state, started + 36);
    assert.equal(source.ref.get(state).skill.activation, null);
    state = advanceTo(state, started + 300);
    assert.ok(dodgeEffect(state));
    state = advanceTo(state, started + 301);
    assert.equal(dodgeEffect(state), undefined);
});

test("S3 has a six-frame startup, eight timed DP, enhanced capacity and dodge, but only T1 attacks are multi-target", () => {
    const p = config({ skillIndex: 2 });
    const source = placeOperator(battle(), create(p), [2, 1]);
    const a = target(source.state, [3, 1]);
    const b = target(a.state, [3, 1]);
    const c = target(b.state, [3, 1]);
    const baseInterval = actions.resolveBaseInterval(source.ref.get(c.state));
    let state = chargeAndRequest(c.state, source.ref, 16);
    const began = actions.forUnit(state, source.ref)[0].get(state).startedAtTick;
    state = advanceTo(state, began + 6);
    assert.equal(source.ref.get(state).skill.activation, null);
    near(offense.resolveAttack(state, source.ref.get(state)), p.attributes.attack);
    state = advanceTo(state, began + 7);
    near(offense.resolveAttack(state, source.ref.get(state)), p.attributes.attack * 1.9);
    assert.equal(resolveCapacity(source.ref.get(state).definition.blocker, source.ref.get(state).blocker), 3);
    near(actions.resolveBaseInterval(source.ref.get(state)), baseInterval * p.skill.intervalScale);
    state = advanceUntil(state, current => release(current, source.ref), 30);
    near(hp(state, b.ref), 10000);
    near(hp(state, c.ref), 10000);
    const evade = hit(state, source.ref, "ARTS");
    assert.ok(missed(evade));
    state = evade.state;
    state = advanceUntil(state, current => release(current, source.ref), 50);
    assert.ok(hp(state, b.ref) < 10000);
    assert.ok(hp(state, c.ref) < 10000);
    state = remove(remove(remove(state, a.ref, { reason: "SCRIPT" }), b.ref, { reason: "SCRIPT" }), c.ref, { reason: "SCRIPT" });
    state = advanceTo(state, began + 250);
    assert.equal(state.deployment.dp.balance, 8);
    near(offense.resolveAttack(state, source.ref.get(state)), p.attributes.attack);
    assert.equal(resolveCapacity(source.ref.get(state).definition.blocker, source.ref.get(state).blocker), 2);
});
