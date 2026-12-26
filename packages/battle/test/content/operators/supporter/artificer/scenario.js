import assert from "node:assert/strict";
import { operatorCard } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { battle, player } from "../../../../helpers/battle.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";

export const base = { elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 1, skillLevel: 10, module: null };

export function deploy(state, card, tilePosition, direction = "RIGHT") {
    const previous = card.get(state).units;
    state = cards.deploy(state, { card, tilePosition, direction, quote: null });
    const value = card.get(state).units.find(ref => !previous.includes(ref));
    assert.ok(value);
    return { state, value };
}

export function setup(parameters, unit, configuration, tile) {
    const p = parameters.resolve({ ...base, ...configuration }, tables);
    const initial = battle([], {
        initialCards: [operatorCard(unit, p)],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const ownerCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === parameters.operatorId).ref;
    const deviceCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === (parameters.tokenId ?? p.skill.device.id)).ref;
    const { state, value: owner } = deploy(initial, ownerCard, tile);
    return { p, initial, state, owner, ownerCard, deviceCard };
}
