import assert from "node:assert/strict";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/strategist/silverash-the-reignfrost/parameters.js";
import {
    create,
    createCard,
} from "../../../../../dist/content/operators/vanguard/strategist/silverash-the-reignfrost/unit.js";
import { create as operatorCard } from "../../../../../dist/content/operators/common/card.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { Hooks } from "../../../../../dist/core/hook.js";

export function ally(id, cost, groups = [], profession = { base: "GUARD", sub: "FIGHTER" }) {
    return {
        definition: operatorCard({ cost, placement: "MELEE", redeployTime: 4 }),
        unitDefinition: {
            id,
            hooks: Hooks.empty(),
            side: { value: "ALLY" },
            profession: { ...profession, extra: [] },
            tags: { groups, filters: [] },
            vitality: vitality(1000),
            offense: { attack: attribute(100) },
            occupancy: { slot: "OCCUPANT" },
            ownership: {},
            deployable: { placement: "MELEE", refund: null, retreatRestrictions: [] },
            skill: {
                definition: {
                    id: "test/skill",
                    activation: null,
                    initialize: (state) => ({ state, value: {} }),
                    sp: {
                        initial: 0,
                        capacity: 20,
                        recovery: { type: "NONE" },
                        recoverySpeed: attribute(0),
                        recoveryMultiplier: attribute(1),
                    },
                },
            },
        },
    };
}

export function squad(skillIndex, allies, moduleLevel = null) {
    const parameters = resolve(
        {
            elite: 2,
            level: 90,
            potential: 5,
            trust: 100,
            skillIndex,
            skillLevel: 10,
            module: moduleLevel === null ? null : { id: "uniequip_002_svash2", level: moduleLevel },
        },
        tables,
    );
    const input = {
        ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 200, max: 300 },
        initialCards: [{ definition: createCard(parameters), unitDefinition: create(parameters) }, ...allies],
        initialEffects: [], initialUnits: [],
    };
    return { input, parameters };
}

export function setup(skillIndex, allies, moduleLevel = null) {
    const { input, parameters } = squad(skillIndex, allies, moduleLevel);
    const state = battle([], { deployments: [{ ...input, id: "player" }] });
    const [owner, ...others] = cards.all(state, player(state)).map(cards.ref);
    return { state, owner, others, parameters };
}

export function deploy(state, card, tilePosition = [0, 0], direction = "RIGHT") {
    const result = deployUnit(state, { card, tilePosition, direction, quote: null });
    assert.ok(result.value);
    return result;
}

export function price(state, card) {
    return cards.dp.resolveCost(state, card.get(state));
}
