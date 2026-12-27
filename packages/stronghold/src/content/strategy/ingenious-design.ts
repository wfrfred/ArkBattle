import {
    availableEquipment,
    offerChoice,
    sampleForPlayer,
    type EquipmentMergedContext,
    type MatchState,
    type StrategyDefinition,
} from "../../core/index.js";

function offerEquipment(match: MatchState, { player }: EquipmentMergedContext): MatchState {
    const self = match.players[player]!;
    const pool = availableEquipment(match)
        .filter(({ definition }) => definition.tier <= self.shop.level + 1)
        .map((item) => item.definition);
    if (!pool.length) {
        return match;
    }

    const { state, value } = sampleForPlayer(match, player, pool, 3);

    return offerChoice(state, player, {
        deliverTogether: false,
        source: ingeniousDesign.id,
        phase: "PREPARATION",
        remaining: 1,
        recruitment: false,
        options: value.map((definition) => ({
            id: definition.id,
            price: 0,
            result: { type: "REWARD", reward: { type: "EQUIPMENT", definition, source: "POOL" } },
        })),
    });
}

export const ingeniousDesign: StrategyDefinition = {
    id: "band_equipment",
    initialCommand: null,
    hooks: {
        equipmentMerged: [
            {
                accepts: (_, context) => context.upgradeOrdinal === 1,
                invoke: offerEquipment,
            },
        ],
    },
};
