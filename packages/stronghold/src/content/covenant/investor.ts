import {
    activeCovenants,
    setGainCountContribution,
    type CovenantDefinition,
} from "../../core/index.js";

export const investor: CovenantDefinition = {
    id: "INVESTOR",
    area: "BOARD_AND_BENCH",
    tiers: [
        { count: 3, maxCount: null, layers: 0 },
        { count: 3, maxCount: null, layers: 100 },
    ],
    milestones: [],
    rewardBasis: "TOTAL",
    rewardInterval: null,
    initialize(self) {
        return setGainCountContribution(self, {
            id: "INVESTOR",
            group: null,
            value(match, { player }) {
                const active = activeCovenants(match, player).find(
                    ({ definition }) => definition.id === "INVESTOR",
                );

                if (!active) {
                    return 1;
                }

                return active.tier === 2 ? 3 : 2;
            },
        });
    },
};
