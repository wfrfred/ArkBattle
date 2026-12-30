// Contract: [Andreana](../../../../../../../docs/content/operators/sniper/deadeye/andreana.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { createCardDefinition } from "../../../../helpers/deployable.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { forHost, remove } from "../../../../../dist/core/effect/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/sniper/deadeye/andreana/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/sniper/deadeye/andreana/unit.js";
import { createRosterEffects } from "../../../../../dist/content/operators/sniper/deadeye/andreana/talent.js";
import * as specter from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import { resolve as resolveSpecter } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as attributes from "../../../../../dist/core/unit/attribute.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };

test("Abyssal Intuition reaches later hunter cards before deployment and leaves with its roster effect", () => {
    const p = resolve({ ...configuration, module: { id: "uniequip_002_cuttle", level: 3 } }, tables);
    const teammate = resolveSpecter({ ...configuration, skillIndex: 0 }, tables);
    const token = {
        id: "abyssal-token", hooks: Hooks.empty(), side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] }, tags: { groups: ["abyssal"], filters: [] },
        occupancy: { slot: "OCCUPANT" }, ownership: {}, deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: null },
        action: { speed: attribute(100, 20), interval: attribute(30), engagementAttack: null, definitions: [] },
    };
    const initial = battle([], {
        rosterEffects: createRosterEffects(p),
        initialCards: [
            { definition: createCard(p), unitDefinition: create(p) },
            { definition: createCardDefinition(), unitDefinition: token },
        ],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [source, summon] = cards.all(initial, player(initial));
    const [intuition] = forHost(initial, player(initial));
    const sample = (state, card) => cards.queryUnit(state, card.ref, (_, unit) => resolveSpeed(unit));
    near(sample(initial, source), p.attributes.attackSpeed + p.speed);
    assert.equal(sample(initial, summon), 100);

    const added = cards.initialize(initial, player(initial), {
        definition: specter.createCard(teammate), unitDefinition: specter.create(teammate),
    });
    const state = cards.add(added.state, added.value);
    const base = teammate.attributes.attackSpeed;
    near(sample(state, added.value), base + p.speed);
    const deployed = deployUnit(state, { card: added.value.ref, tilePosition: [2, 1], direction: "RIGHT", quote: null });
    assert.ok(deployed.value);
    near(resolveSpeed(deployed.value.get(deployed.state)), base + p.speed);

    const withoutBonus = remove(deployed.state, intuition.ref);
    near(sample(withoutBonus, added.value), base);
    near(resolveSpeed(deployed.value.get(withoutBonus)), base);
});

test("Restricting Shots excludes injured targets, slows the eligible target, and restores ordinary selection", () => {
    const p = resolve(configuration, tables);
    const actor = placeOperator(battle(), create(p), [1, 1]);
    const wounded = target(actor.state, [2, 1]);
    const healthy = target(wounded.state, [3, 1], { vitality: vitality(10000, {defense: attribute(100)}), locomotion: {halfBodyWidth: 0, speed: attribute(1), steeringParameters: {steeringFactor: 1, maxSteeringForce: 1}} }, {locomotion: {mode: "WALK"}});
    const request = damage.createRequest({attackHit: null,source: null, target: wounded.ref, applyWay: "NONE", parameters: {type: "TRUE", attack: {power: 5100}}});
    let state = damage.deal(healthy.state, request).state;
    const half = damage.createRequest({attackHit: null,source: null, target: healthy.ref, applyWay: "NONE", parameters: {type: "TRUE", attack: {power: 5000}}});
    state = damage.deal(state, half).state;
    state = chargeAndRequest(state, actor.ref, 100);
    state = advanceUntil(state, current => actor.ref.get(current).skill.activation !== null, 20);
    const active = skills.ref(actor.ref.get(state).skill.activation);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 180);
    assert.equal(state.events.find(event => event.type === "DAMAGE").target, healthy.ref);
    const unit = healthy.ref.get(state);
    near(attributes.resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit), p.skill.slowScale);
    state = skills.finish(state, active);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 180);
    assert.equal(state.events.find(event => event.type === "DAMAGE").target, wounded.ref);
});
