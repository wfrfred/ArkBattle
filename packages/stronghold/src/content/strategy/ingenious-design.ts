import { sample } from "arkbattle/core/common/rng.js";
import { offerChoice } from "../../core/decision.js";
import type { EquipmentMergedContext } from "../../core/equipment/index.js";
import { updatePlayer, type MatchState } from "../../core/match.js";
import type { StrategyDefinition } from "../../core/strategy.js";

function offerEquipment(match: MatchState, { player }: EquipmentMergedContext): MatchState {
    const self = match.players[player]!;
    const listings = match.definition.shop?.equipment ?? [];
    const pool = listings
        .filter(
            ({ definition, weight }) =>
                (definition.tier ?? 1) <= self.shop.level + 1 && (weight ?? 1) > 0,
        )
        .map((item) => item.definition);
    if (pool.length < 3 || new Set(pool.map((item) => item.id)).size !== pool.length) {
        throw new RangeError(
            "Ingenious Design requires at least three distinct equipment candidates",
        );
    }

    const { state: rngState, value } = sample(self.rngState, pool, 3);
    match = updatePlayer(match, player, (current) => ({ ...current, rngState }));
    return offerChoice(match, player, {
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
    command: null,
    hooks: {
        equipmentMerged: [
            {
                accepts: (_, context) => context.upgradeOrdinal === 1,
                invoke: offerEquipment,
            },
        ],
    },
};
