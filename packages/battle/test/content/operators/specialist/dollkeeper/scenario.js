import assert from "node:assert/strict";
import { battle, player } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { create, createCard } from "../../../../../dist/content/operators/specialist/dollkeeper/kazemaru/unit.js";
import { resolve, operatorId, tokenId } from "../../../../../dist/content/operators/specialist/dollkeeper/kazemaru/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { all } from "../../../../../dist/core/unit/index.js";

import { deployOperator } from "../../../../helpers/scenario.js";
import { resolve as resolveSpecter } from "../../../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/parameters.js";
import * as specter from "../../../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/unit.js";
import { createRosterEffects } from "../../../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/talent.js";

const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
export const moduleX = { id: "uniequip_002_kazema", level: 3 };

export function setup(configuration = {}, options = {}, tile = [2, 1]) {
    const p = resolve({ ...base, ...configuration }, tables);
    const initial = battle([], {
        initialCards: [{ definition: createCard(p), unitDefinition: create(p) }],
        deployment: { costCeiling: 99, dp: { min: 0, max: 99, initial: 50, recoveryInterval: null }, slot: { limit: 1 } },
        ...options,
    });
    const card = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === operatorId).ref;
    const deployed = deployUnit(initial, { card, tilePosition: tile, direction: "RIGHT", quote: null });
    assert.ok(deployed.value);
    return { state: deployed.state, host: deployed.value, card, p };
}

export const hp = (battle, host) => host.get(battle).vitality.health.hp;
export const hit = (state, host, power) => damage(state, { source: null, target: host, attackHit: null, parameters: parameters(power, "TRUE") });
export const papers = state => all(state).filter(unit => unit.definition.id === tokenId).toArray().map(unit => unit.ref);

export const specterParameters = (skillIndex, module = null) =>
    resolveSpecter({ ...base, level: 90, potential: 5, skillIndex, module }, tables);

export function deploySpecter(skillIndex, module) {
    const p = specterParameters(skillIndex, module);
    const { state, ref } = deployOperator(specter, p, [2, 1], { rosterEffects: createRosterEffects(p) });
    return { state, host: ref, p };
}
