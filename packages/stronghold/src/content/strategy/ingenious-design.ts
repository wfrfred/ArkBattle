import {
    equipmentMerged,
    offerChoice,
    pool,
    sample,
    type EquipmentMergedContext,
    type MatchState,
    type StrategyDefinition,
} from "../../core/index.js";

function offerEquipment(match: MatchState, { player }: EquipmentMergedContext): MatchState {
    const self = player.get(match)!;
    const candidates = pool
        .equipment(match)
        .filter(({ definition }) => definition.tier <= self.shop.level + 1)
        .map(({ definition }) => definition);
    const { state, value } = sample(match, player, candidates, 3);
    if (!value.length) {
        return state;
    }

    return offerChoice(state, player, {
        deliverTogether: false,
        source: ingeniousDesign.id,
        phase: "PREPARATION",
        remaining: 1,
        recruitment: false,
        options: value.map((definition) => ({
            id: definition.normal.id,
            price: 0,
            result: {
                type: "REWARD",
                reward: { definition, form: definition.normal, source: "POOL" },
            },
        })),
    });
}

export const ingeniousDesign: StrategyDefinition = {
    id: "band_equipment",
    initialCommand: null,
    initialize(self) {
        const hooks = self.hooks.set(equipmentMerged, {
            id: "ingenious-design/offer-equipment",
            priority: 0,
            accepts: (_, context) => context.upgradeOrdinal === 1,
            invoke: (match, context) => ({
                state: offerEquipment(match, context),
                value: undefined,
            }),
        });

        return { ...self, hooks };
    },
};
