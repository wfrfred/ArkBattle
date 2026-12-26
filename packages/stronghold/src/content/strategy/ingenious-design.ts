import {
    offerChoice,
    sampleForPlayer,
    type EquipmentMergedContext,
    type MatchState,
    type StrategyDefinition,
} from "../../core/index.js";

function offerEquipment(match: MatchState, { player }: EquipmentMergedContext): MatchState {
    const self = match.players[player]!;
    const listings = match.definition.shop?.equipment ?? [];
    const pool = listings
        .filter(({ definition, weight }) => definition.tier <= self.shop.level + 1 && weight > 0)
        .map((item) => item.definition);
    if (pool.length < 3 || new Set(pool.map((item) => item.id)).size !== pool.length) {
        throw new RangeError(
            "Ingenious Design requires at least three distinct equipment candidates",
        );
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
            result: { type: "REWARD", reward: { type: "EQUIPMENT", definition } },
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
